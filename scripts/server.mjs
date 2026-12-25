#!/usr/bin/env node
/**
 * CodeNomad Font Studio — Hardened local-first HTTP & REST API server.
 *
 * Security controls:
 * - Binds strictly to 127.0.0.1 by default (localhost only).
 * - Strict Host header validation (mitigates DNS rebinding).
 * - Strict Origin / Sec-Fetch-Site checks on all mutating endpoints (mitigates CSRF).
 * - Strict Content-Security-Policy & security headers.
 * - Canonical path containment checks on all file reads/writes.
 * - Magic-byte + extension + size validation on uploaded font files.
 * - Zero telemetry, zero external requests.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInventory } from "./run-inventory.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 4173);

const APP_DIR = path.resolve(ROOT, "app");
const DATA_DIR = path.resolve(ROOT, "data");
const USER_FONTS_DIR = path.resolve(DATA_DIR, "user-fonts");
const SAMPLE_FONTS_DIR = path.resolve(ROOT, "sample-fonts");
const REPORTS_DIR = path.resolve(DATA_DIR, "reports");
const BRANDS_PATH = path.resolve(DATA_DIR, "brands.json");
const STATE_PATH = path.resolve(DATA_DIR, "studio-state.json");
const DEMO_BRANDS_PATH = path.resolve(ROOT, "examples", "demo-brands.json");

const MAX_JSON_BODY = 2 * 1024 * 1024; // 2 MB
const MAX_FONT_FILE_BYTES = 20 * 1024 * 1024; // 20 MB per font
const BRAND_ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{3,8}$/;
const ALLOWED_ROLES = new Set(["primary", "secondary", "headline", "body", "subtitle", "numerical"]);
const ALLOWED_FONT_EXTS = new Set([".ttf", ".otf", ".woff", ".woff2"]);

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy":
    "default-src 'self'; font-src 'self' data:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'",
};

let scanInProgress = false;

const ensureDataDirs = () => {
  for (const d of [DATA_DIR, USER_FONTS_DIR, REPORTS_DIR]) {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  }
  if (!fs.existsSync(BRANDS_PATH) && fs.existsSync(DEMO_BRANDS_PATH)) {
    fs.copyFileSync(DEMO_BRANDS_PATH, BRANDS_PATH);
  }
};

const sendJson = (res, statusCode, payload) => {
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload, null, 2));
};

const sendText = (res, statusCode, text, contentType = "text/plain; charset=utf-8") => {
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  });
  res.end(text);
};

const isInsideDir = (candidate, parentDir) => {
  const rel = path.relative(parentDir, candidate);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
};

const isAllowedHost = (req) => {
  const host = String(req.headers.host || "").toLowerCase();
  return (
    host === `127.0.0.1:${PORT}` ||
    host === `localhost:${PORT}` ||
    host === `[::1]:${PORT}` ||
    (HOST !== "127.0.0.1" && host === `${HOST.toLowerCase()}:${PORT}`)
  );
};

const isSameOriginWriteAllowed = (req) => {
  const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return true; // Local CLI / non-browser client
  try {
    const parsed = new URL(origin);
    return (
      (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost" || parsed.hostname === HOST) &&
      String(parsed.port || (parsed.protocol === "https:" ? "443" : "80")) === String(PORT)
    );
  } catch {
    return false;
  }
};

const hasValidFontMagic = (buf, ext) => {
  if (!Buffer.isBuffer(buf) || buf.length < 4) return false;
  const sigHex = buf.subarray(0, 4).toString("hex");
  const sigAscii = buf.subarray(0, 4).toString("ascii");
  if (ext === ".ttf") return sigHex === "00010000" || sigAscii === "true" || sigAscii === "typ1";
  if (ext === ".otf") return sigAscii === "OTTO";
  if (ext === ".woff") return sigAscii === "wOFF";
  if (ext === ".woff2") return sigAscii === "wOF2";
  return false;
};

const sanitizeFilename = (raw) => {
  const base = path.basename(String(raw || ""));
  const ext = path.extname(base).toLowerCase();
  const stem = path
    .basename(base, path.extname(base))
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  if (!stem || !ALLOWED_FONT_EXTS.has(ext)) return null;
  return `${stem}${ext}`;
};

const resolveSafeFontPath = (relativePath) => {
  if (typeof relativePath !== "string" || !relativePath.trim() || relativePath.includes("\0")) return null;
  const norm = relativePath.replace(/\\/g, "/");
  if (norm.startsWith("/") || norm.includes("..")) return null;

  let root = null;
  let inner = "";
  if (norm.startsWith("user-fonts/")) {
    root = USER_FONTS_DIR;
    inner = norm.slice("user-fonts/".length);
  } else if (norm.startsWith("sample-fonts/")) {
    root = SAMPLE_FONTS_DIR;
    inner = norm.slice("sample-fonts/".length);
  } else {
    return null;
  }
  const resolved = path.resolve(root, inner);
  if (!isInsideDir(resolved, root)) return null;
  const ext = path.extname(resolved).toLowerCase();
  if (!ALLOWED_FONT_EXTS.has(ext)) return null;
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) return null;
  return resolved;
};

const readBodyBuffer = (req, maxBytes) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error(`Payload exceeds limit (${Math.round(maxBytes / (1024 * 1024))} MB).`));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });

const readJsonBody = async (req, maxBytes = MAX_JSON_BODY) => {
  const buf = await readBodyBuffer(req, maxBytes);
  try {
    return JSON.parse(buf.toString("utf-8"));
  } catch {
    throw new Error("Invalid JSON body.");
  }
};

const loadJson = (filePath, fallback) => {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf-8"));
  } catch {
    return fallback;
  }
};

const emptyInventory = () => ({
  schemaVersion: "1.0.0",
  generatedAt: null,
  extractor: "fontTools",
  stats: {
    totalFiles: 0,
    totalFontEntries: 0,
    totalFamilies: 0,
    totalSizeBytes: 0,
    totalSizeMB: 0,
    variableFontEntries: 0,
    persianCompleteEntries: 0,
    persianWithPersianDigits: 0,
    persianWithZWNJ: 0,
    persianWithGSUBArab: 0,
    exactDuplicateGroups: 0,
    reclaimableDuplicateMB: 0,
    logicalDuplicateGroups: 0,
    parseErrors: 0,
    byCategory: {},
    byFormat: {},
    byLicenseStatus: {},
  },
  disclaimer: {
    shaping: "Glyph coverage and GSUB/GPOS metadata do NOT prove correct Persian shaping.",
    licensing: "Embedded metadata is NOT legal proof of commercial or redistribution rights.",
  },
  fonts: [],
});

const loadBrands = () => {
  ensureDataDirs();
  const data = loadJson(BRANDS_PATH, null);
  if (data && data.brands && typeof data.brands === "object") return data;
  return loadJson(DEMO_BRANDS_PATH, { schemaVersion: "1.0.0", updatedAt: new Date().toISOString(), brands: {} });
};

const saveBrands = (doc) => {
  ensureDataDirs();
  doc.updatedAt = new Date().toISOString();
  fs.writeFileSync(BRANDS_PATH, JSON.stringify(doc, null, 2) + "\n", "utf-8");
  return doc;
};

const sanitizeBrand = (id, input) => {
  if (!BRAND_ID_RE.test(id)) throw new Error(`Invalid brand id '${id}'. Use lowercase letters, digits, and hyphens.`);
  if (!input || typeof input !== "object") throw new Error("Brand payload must be an object.");
  const name = String(input.name || "").trim().slice(0, 64);
  if (!name) throw new Error("Brand name is required.");
  const pal = input.palette || {};
  const cleanPalette = {
    background: HEX_COLOR_RE.test(pal.background) ? pal.background : "#F4F6FA",
    surface: HEX_COLOR_RE.test(pal.surface) ? pal.surface : "#FFFFFF",
    text: HEX_COLOR_RE.test(pal.text) ? pal.text : "#121316",
    muted: HEX_COLOR_RE.test(pal.muted) ? pal.muted : "#5C6069",
    accent: HEX_COLOR_RE.test(pal.accent) ? pal.accent : "#0057FF",
    secondaryAccent: HEX_COLOR_RE.test(pal.secondaryAccent) ? pal.secondaryAccent : "#121316",
  };
  const roles = {};
  for (const r of ALLOWED_ROLES) {
    const src = input.roles?.[r] || {};
    const relPath = typeof src.relativePath === "string" ? src.relativePath.trim() : "";
    if (relPath && !resolveSafeFontPath(relPath)) {
      throw new Error(`Role '${r}' references disallowed or missing font path: ${relPath}`);
    }
    const w = Number(src.weight);
    roles[r] = {
      family: String(src.family || "").slice(0, 100),
      relativePath: relPath,
      weight: Number.isFinite(w) ? Math.max(100, Math.min(900, Math.round(w))) : 400,
      style: src.style === "italic" ? "italic" : "normal",
      numerals: src.numerals === "fa" ? "fa" : "en",
      notes: String(src.notes || "").slice(0, 240),
    };
  }
  const ps = input.previewSample || {};
  return {
    id,
    name,
    system: String(input.system || "Custom System").slice(0, 64),
    positioning: String(input.positioning || "").slice(0, 200),
    palette: cleanPalette,
    roles,
    previewSample: {
      headline: String(ps.headline || "هنر ترکیب رنگ‌ها").slice(0, 160),
      body: String(ps.body || "طراحی سیستم‌های تایپوگرافی دوزبانه با پشتیبانی کامل از حروف‌چینی فارسی.").slice(0, 320),
      subtitle: String(ps.subtitle || "STRATEGY / IDENTITY / GROWTH").slice(0, 160),
      numerical: String(ps.numerical || "رشد ۲۵ درصدی · 2026").slice(0, 160),
    },
  };
};

const loadStudioState = () =>
  loadJson(STATE_PATH, {
    favorites: [],
    shortlists: { "Default Shortlist": [] },
    onboardingDismissed: false,
    updatedAt: null,
  });

const saveStudioState = (input) => {
  ensureDataDirs();
  const favorites = Array.isArray(input?.favorites)
    ? Array.from(new Set(input.favorites.filter((x) => typeof x === "string").slice(0, 2000)))
    : [];
  const shortlists = {};
  if (input?.shortlists && typeof input.shortlists === "object") {
    for (const [k, v] of Object.entries(input.shortlists)) {
      const cleanKey = String(k).trim().slice(0, 64);
      if (!cleanKey || !Array.isArray(v)) continue;
      shortlists[cleanKey] = Array.from(new Set(v.filter((x) => typeof x === "string").slice(0, 1000)));
    }
  }
  const clean = {
    favorites,
    shortlists,
    onboardingDismissed: Boolean(input?.onboardingDismissed),
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(STATE_PATH, JSON.stringify(clean, null, 2) + "\n", "utf-8");
  return clean;
};

const buildRemotionExport = (brandsDoc) => {
  const out = {
    format: "codenomad-remotion-typography-v1",
    exportedAt: new Date().toISOString(),
    note: "Copy only licensed, verified fonts into your Remotion project's public/fonts/ directory before rendering.",
    brands: {},
  };
  for (const [id, b] of Object.entries(brandsDoc.brands || {})) {
    const fontRoles = {};
    for (const [rk, rv] of Object.entries(b.roles || {})) {
      fontRoles[rk] = {
        family: rv.family || "",
        publicPath: rv.relativePath ? `fonts/${path.basename(rv.relativePath)}` : "",
        weight: rv.weight || 400,
        style: rv.style || "normal",
        numerals: rv.numerals || "en",
      };
    }
    out.brands[id] = { name: b.name, system: b.system, palette: b.palette, fontRoles };
  }
  return out;
};

const buildBrandsMarkdown = (brandsDoc) => {
  const lines = ["# Brand Typography Report", "", `- Updated: \`${brandsDoc.updatedAt || ""}\``, ""];
  for (const b of Object.values(brandsDoc.brands || {})) {
    lines.push(`## ${b.name} — ${b.system}`, "", b.positioning || "", "", "| Role | Family | Path | Weight | Numerals |", "|---|---|---|---:|---|");
    for (const rk of ALLOWED_ROLES) {
      const r = b.roles?.[rk] || {};
      lines.push(`| \`${rk}\` | ${r.family || "—"} | \`${r.relativePath || "unassigned"}\` | ${r.weight ?? "—"} | ${r.numerals || "—"} |`);
    }
    lines.push("");
  }
  return lines.join("\n");
};

const serveFile = (res, filePath, cacheControl = "no-cache") => {
  const ext = path.extname(filePath).toLowerCase();
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": MIME_MAP[ext] || "application/octet-stream",
    "Content-Length": stat.size,
    "Cache-Control": cacheControl,
  });
  fs.createReadStream(filePath).pipe(res);
};

export const createStudioServer = () =>
  http.createServer(async (req, res) => {
    try {
      if (!isAllowedHost(req)) {
        return sendJson(res, 403, { error: "Forbidden Host header (localhost only)." });
      }
      if (["POST", "PUT", "DELETE", "PATCH"].includes(req.method || "") && !isSameOriginWriteAllowed(req)) {
        return sendJson(res, 403, { error: "Cross-origin write blocked." });
      }

      const urlObj = new URL(req.url || "/", `http://${HOST}:${PORT}`);
      const pathname = urlObj.pathname;

      if (req.method === "GET" && pathname === "/api/health") {
        return sendJson(res, 200, {
          ok: true,
          version: "0.1.0",
          host: HOST,
          port: PORT,
          scanInProgress,
          hasInventory: fs.existsSync(path.join(REPORTS_DIR, "font-inventory.json")),
        });
      }

      if (req.method === "GET" && pathname === "/api/inventory") {
        const p = path.join(REPORTS_DIR, "font-inventory.json");
        return fs.existsSync(p) ? serveFile(res, p, "no-store") : sendJson(res, 200, emptyInventory());
      }

      if (req.method === "GET" && pathname === "/api/duplicates") {
        const p = path.join(REPORTS_DIR, "duplicate-report.json");
        return fs.existsSync(p)
          ? serveFile(res, p, "no-store")
          : sendJson(res, 200, { exactDuplicateGroupsCount: 0, logicalDuplicateGroupsCount: 0, exactDuplicates: [], logicalDuplicates: [] });
      }

      if (req.method === "GET" && pathname === "/api/classification") {
        const p = path.join(REPORTS_DIR, "classification-report.json");
        return fs.existsSync(p) ? serveFile(res, p, "no-store") : sendJson(res, 200, { categories: {}, byLicenseStatus: {} });
      }

      if (req.method === "POST" && pathname === "/api/inventory/scan") {
        if (scanInProgress) return sendJson(res, 409, { error: "A scan is already running." });
        scanInProgress = true;
        try {
          ensureDataDirs();
          const result = await runInventory(["--output-dir", REPORTS_DIR]);
          return sendJson(res, 200, { ok: true, output: result.stdout.trim() });
        } finally {
          scanInProgress = false;
        }
      }

      // Import a single validated font file into data/user-fonts/
      if (req.method === "POST" && pathname === "/api/fonts/import") {
        const rawFilename = urlObj.searchParams.get("filename") || "";
        const cleanName = sanitizeFilename(rawFilename);
        if (!cleanName) {
          return sendJson(res, 400, { error: "Invalid filename or unsupported format. Allowed: .ttf, .otf, .woff, .woff2" });
        }
        const ext = path.extname(cleanName).toLowerCase();
        const buf = await readBodyBuffer(req, MAX_FONT_FILE_BYTES);
        if (!hasValidFontMagic(buf, ext)) {
          return sendJson(res, 400, { error: "File magic bytes do not match a valid font binary." });
        }
        ensureDataDirs();
        let targetName = cleanName;
        let targetPath = path.resolve(USER_FONTS_DIR, targetName);
        let counter = 1;
        while (fs.existsSync(targetPath)) {
          const stem = path.basename(cleanName, ext);
          targetName = `${stem}-${counter++}${ext}`;
          targetPath = path.resolve(USER_FONTS_DIR, targetName);
        }
        if (!isInsideDir(targetPath, USER_FONTS_DIR)) {
          return sendJson(res, 403, { error: "Target path rejected." });
        }
        fs.writeFileSync(targetPath, buf);
        return sendJson(res, 201, { ok: true, filename: targetName, relativePath: `user-fonts/${targetName}`, sizeBytes: buf.length });
      }

      if (req.method === "GET" && pathname === "/api/font") {
        const safePath = resolveSafeFontPath(urlObj.searchParams.get("path") || "");
        if (!safePath) return sendJson(res, 404, { error: "Font not found or path not permitted." });
        return serveFile(res, safePath, "private, max-age=86400, immutable");
      }

      // Brand CRUD
      if (req.method === "GET" && pathname === "/api/brands") {
        return sendJson(res, 200, loadBrands());
      }

      if (req.method === "POST" && pathname === "/api/brands") {
        const body = await readJsonBody(req);
        const doc = loadBrands();
        const rawId = String(body.id || body.name || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
        if (!BRAND_ID_RE.test(rawId)) return sendJson(res, 400, { error: "Invalid brand id." });
        if (doc.brands[rawId]) return sendJson(res, 409, { error: `Brand '${rawId}' already exists.` });
        doc.brands[rawId] = sanitizeBrand(rawId, body);
        return sendJson(res, 201, { ok: true, brand: doc.brands[rawId], brands: saveBrands(doc) });
      }

      if (req.method === "POST" && pathname === "/api/brands/import") {
        const body = await readJsonBody(req);
        if (!body || typeof body.brands !== "object") return sendJson(res, 400, { error: "Expected JSON with 'brands' object." });
        const doc = loadBrands();
        const imported = [];
        for (const [id, b] of Object.entries(body.brands)) {
          doc.brands[id] = sanitizeBrand(id, b);
          imported.push(id);
        }
        return sendJson(res, 200, { ok: true, imported, brands: saveBrands(doc) });
      }

      const brandMatch = pathname.match(/^\/api\/brands\/([a-z0-9][a-z0-9-]{0,47})(\/duplicate)?$/);
      if (brandMatch) {
        const [, brandId, isDup] = brandMatch;
        const doc = loadBrands();
        if (req.method === "PUT" && !isDup) {
          const body = await readJsonBody(req);
          doc.brands[brandId] = sanitizeBrand(brandId, body);
          return sendJson(res, 200, { ok: true, brand: doc.brands[brandId], brands: saveBrands(doc) });
        }
        if (req.method === "DELETE" && !isDup) {
          if (!doc.brands[brandId]) return sendJson(res, 404, { error: "Brand not found." });
          delete doc.brands[brandId];
          return sendJson(res, 200, { ok: true, brands: saveBrands(doc) });
        }
        if (req.method === "POST" && isDup) {
          const src = doc.brands[brandId];
          if (!src) return sendJson(res, 404, { error: "Brand not found." });
          let nextId = `${brandId}-copy`.slice(0, 48);
          let n = 2;
          while (doc.brands[nextId]) nextId = `${brandId}-copy-${n++}`.slice(0, 48);
          doc.brands[nextId] = { ...structuredClone(src), id: nextId, name: `${src.name} Copy` };
          return sendJson(res, 201, { ok: true, brand: doc.brands[nextId], brands: saveBrands(doc) });
        }
      }

      // Studio state (favorites, shortlists, onboarding)
      if (req.method === "GET" && pathname === "/api/studio-state") {
        return sendJson(res, 200, loadStudioState());
      }
      if (req.method === "POST" && pathname === "/api/studio-state") {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, state: saveStudioState(body) });
      }

      // Backup & Restore
      if (req.method === "GET" && pathname === "/api/backup") {
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": 'attachment; filename="codenomad-font-studio-backup.json"',
          "Cache-Control": "no-store",
        });
        return res.end(
          JSON.stringify(
            { format: "codenomad-font-studio-backup-v1", exportedAt: new Date().toISOString(), brands: loadBrands(), studioState: loadStudioState() },
            null,
            2,
          ),
        );
      }

      if (req.method === "POST" && pathname === "/api/restore") {
        const body = await readJsonBody(req);
        if (!body || body.format !== "codenomad-font-studio-backup-v1" || !body.brands?.brands) {
          return sendJson(res, 400, { error: "Invalid backup format." });
        }
        const cleanedBrands = { schemaVersion: "1.0.0", updatedAt: new Date().toISOString(), brands: {} };
        for (const [id, b] of Object.entries(body.brands.brands)) {
          cleanedBrands.brands[id] = sanitizeBrand(id, b);
        }
        saveBrands(cleanedBrands);
        const state = saveStudioState(body.studioState || {});
        return sendJson(res, 200, { ok: true, brands: cleanedBrands, studioState: state });
      }

      // Exports
      if (req.method === "GET" && pathname.startsWith("/api/export/")) {
        const kind = pathname.slice("/api/export/".length);
        if (kind === "remotion-config") {
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": 'attachment; filename="remotion-typography.json"',
            "Cache-Control": "no-store",
          });
          return res.end(JSON.stringify(buildRemotionExport(loadBrands()), null, 2));
        }
        if (kind === "brands-json") {
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": 'attachment; filename="brands.json"',
            "Cache-Control": "no-store",
          });
          return res.end(JSON.stringify(loadBrands(), null, 2));
        }
        if (kind === "brands-md") {
          res.writeHead(200, {
            ...SECURITY_HEADERS,
            "Content-Type": "text/markdown; charset=utf-8",
            "Content-Disposition": 'attachment; filename="brands-report.md"',
            "Cache-Control": "no-store",
          });
          return res.end(buildBrandsMarkdown(loadBrands()));
        }
        const fileMap = {
          "inventory-json": "font-inventory.json",
          "inventory-csv": "font-inventory.csv",
          "duplicates-json": "duplicate-report.json",
          "classification-json": "classification-report.json",
        };
        const targetName = fileMap[kind];
        if (!targetName) return sendJson(res, 404, { error: "Unknown export type." });
        const full = path.join(REPORTS_DIR, targetName);
        if (!fs.existsSync(full)) return sendJson(res, 404, { error: "Report not generated yet. Run a scan first." });
        res.writeHead(200, {
          ...SECURITY_HEADERS,
          "Content-Type": MIME_MAP[path.extname(targetName)] || "application/octet-stream",
          "Content-Disposition": `attachment; filename="${targetName}"`,
          "Cache-Control": "no-store",
        });
        return fs.createReadStream(full).pipe(res);
      }

      // Static UI files
      if (req.method === "GET") {
        const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        if (rel.includes("..") || rel.includes("\0")) return sendText(res, 403, "Forbidden");
        const resolved = path.resolve(APP_DIR, rel);
        if (isInsideDir(resolved, APP_DIR) && fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
          return serveFile(res, resolved, "no-cache");
        }
        return sendText(res, 404, "Not Found");
      }

      return sendText(res, 405, "Method Not Allowed");
    } catch (err) {
      return sendJson(res, err.message?.includes("limit") ? 413 : 400, { error: err?.message || "Bad request" });
    }
  });

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  ensureDataDirs();
  const server = createStudioServer();
  server.listen(PORT, HOST, () => {
    if (HOST !== "127.0.0.1" && HOST !== "localhost" && HOST !== "::1") {
      console.warn(`WARNING: Server bound to non-localhost interface (${HOST}). Do not expose personal fonts publicly.`);
    }
    console.log(`\nCodeNomad Font Studio v0.1.0 running at http://${HOST}:${PORT} (localhost-only default)\n`);
  });
}
