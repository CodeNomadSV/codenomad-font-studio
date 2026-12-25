#!/usr/bin/env node
/**
 * Release privacy & leak audit for codenomad-font-studio.
 * Verifies every file listed in PUBLICATION_ALLOWLIST.txt contains:
 * - Zero font binaries or secret files
 * - Zero absolute local file paths, emails, or credential/API-key signatures
 * - Zero virtual environment, cache, or data/ artifacts
 * - Zero matches against an optional gitignored .privacy-blocklist.local.txt
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const ALLOWLIST_PATH = path.join(ROOT, "PUBLICATION_ALLOWLIST.txt");
const LOCAL_BLOCKLIST_PATH = path.join(ROOT, ".privacy-blocklist.local.txt");

const FORBIDDEN_EXTS = new Set([".ttf", ".otf", ".woff", ".woff2", ".ttc", ".fon", ".env", ".pem", ".key", ".p12", ".pyc"]);
const TEXT_EXTS = new Set([".md", ".txt", ".json", ".mjs", ".js", ".py", ".html", ".css", ".yml", ".yaml", ".toml", ""]);

const FORBIDDEN_PATTERNS = [
  { label: "Absolute Windows user path", re: /[A-Z]:\\Users\\/i },
  { label: "Absolute macOS/Linux home path", re: /\/(Users|home)\/[a-zA-Z0-9._-]+\// },
  { label: "Email address", re: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/ },
  { label: "API key / token pattern", re: /\b(sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16})\b/ },
];

// Optional local-only blocklist (never committed, ignored by .gitignore via *.local.txt rule or user placement)
if (fs.existsSync(LOCAL_BLOCKLIST_PATH)) {
  const customTerms = fs
    .readFileSync(LOCAL_BLOCKLIST_PATH, "utf-8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
  for (const term of customTerms) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    FORBIDDEN_PATTERNS.push({ label: "Local blocklist match", re: new RegExp(escaped, "i") });
  }
}

const allowlistLines = fs
  .readFileSync(ALLOWLIST_PATH, "utf-8")
  .split(/\r?\n/)
  .map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"));

const findings = [];
const missing = [];

for (const rel of allowlistLines) {
  const full = path.resolve(ROOT, rel);
  if (rel.startsWith("data/") || rel.startsWith(".venv/") || rel.includes("__pycache__")) {
    findings.push(`${rel}: Forbidden runtime directory listed in allowlist.`);
    continue;
  }
  const ext = path.extname(rel).toLowerCase();
  if (FORBIDDEN_EXTS.has(ext)) {
    findings.push(`${rel}: Forbidden binary/secret file extension (${ext}).`);
    continue;
  }
  if (!fs.existsSync(full)) {
    missing.push(rel);
    continue;
  }
  if (TEXT_EXTS.has(ext) || path.basename(rel).startsWith(".")) {
    const content = fs.readFileSync(full, "utf-8");
    for (const rule of FORBIDDEN_PATTERNS) {
      if (rule.re.test(content)) {
        findings.push(`${rel}: Matched ${rule.label}`);
      }
    }
  }
}

const strayFonts = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if ([".venv", "node_modules", ".git", "data"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (FORBIDDEN_EXTS.has(path.extname(entry.name).toLowerCase())) {
      strayFonts.push(path.relative(ROOT, full).replace(/\\/g, "/"));
    }
  }
};
walk(ROOT);

console.log(`Allowlist entries: ${allowlistLines.length}`);
console.log(`Missing files: ${missing.length}`);
if (missing.length) missing.forEach((m) => console.log(`  MISSING: ${m}`));
console.log(`Stray binary/secret files: ${strayFonts.length}`);
if (strayFonts.length) strayFonts.forEach((s) => console.log(`  STRAY: ${s}`));
console.log(`Policy findings: ${findings.length}`);
if (findings.length) findings.forEach((f) => console.log(`  FAIL: ${f}`));

if (findings.length || strayFonts.length) process.exit(1);
if (missing.length && process.argv.includes("--strict")) process.exit(1);
console.log("Privacy & release audit PASSED.");
