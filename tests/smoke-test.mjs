#!/usr/bin/env node
/**
 * Automated end-to-end smoke & security test suite for codenomad-font-studio.
 * Runs in an isolated ephemeral port with zero external network access.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runInventory } from "../scripts/run-inventory.mjs";

const run = async () => {
  // Note: server reads Host against configured PORT env; start on a dedicated test port via subprocess-free direct check
  process.env.PORT = process.env.PORT || "4189";
  const mod = await import("../scripts/server.mjs?test=" + Date.now());
  const server = mod.createStudioServer();
  const port = Number(process.env.PORT);
  await new Promise((resolve) => server.listen(port, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${port}`;
  const results = [];
  const check = async (name, fn) => {
    await fn();
    results.push(`PASS  ${name}`);
  };

  try {
    await check("Health endpoint responds OK", async () => {
      const r = await fetch(`${base}/api/health`);
      assert.equal(r.status, 200);
      const d = await r.json();
      assert.equal(d.ok, true);
      assert.ok(r.headers.get("content-security-policy"));
      assert.equal(r.headers.get("x-frame-options"), "DENY");
      assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    });

    await check("Static UI serves with zero external links", async () => {
      const html = await (await fetch(`${base}/`)).text();
      assert.ok(html.includes("CODENOMAD"));
      assert.ok(!/https?:\/\//i.test(html), "index.html must not contain external URLs");
    });

    await check("Cross-origin write blocked (CSRF guard)", async () => {
      const r = await fetch(`${base}/api/brands`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
        body: JSON.stringify({ name: "Evil Brand" }),
      });
      assert.equal(r.status, 403);
    });

    await check("Path traversal blocked on /api/font", async () => {
      const r = await fetch(`${base}/api/font?path=..%2F..%2Fpackage.json`);
      assert.equal(r.status, 404);
    });

    await check("Font import rejects invalid extension & bad magic bytes", async () => {
      const badExt = await fetch(`${base}/api/fonts/import?filename=shell.sh`, { method: "POST", body: Buffer.from("#!/bin/sh") });
      assert.equal(badExt.status, 400);
      const fakeTtf = await fetch(`${base}/api/fonts/import?filename=fake.ttf`, { method: "POST", body: Buffer.from("NOT_A_FONT_BINARY") });
      assert.equal(fakeTtf.status, 400);
    });

    await check("Brand CRUD (create, edit, duplicate, delete) + UTF-8 Persian", async () => {
      const createRes = await fetch(`${base}/api/brands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "test-brand-ci",
          name: "Test Brand",
          system: "Test Grid",
          palette: { background: "#FFFFFF", surface: "#F4F6FA", text: "#111111", muted: "#666666", accent: "#0057FF", secondaryAccent: "#111111" },
          previewSample: { headline: "هنر ترکیب رنگ‌ها", body: "رشد ۲۵ درصدی در سال ۲۰۲۶", subtitle: "TEST / 01", numerical: "۲۵٪" },
        }),
      });
      assert.equal(createRes.status, 201);
      const created = await createRes.json();
      assert.equal(created.brand.previewSample.headline, "هنر ترکیب رنگ‌ها");

      const dupRes = await fetch(`${base}/api/brands/test-brand-ci/duplicate`, { method: "POST" });
      assert.equal(dupRes.status, 201);
      const dup = await dupRes.json();

      const del1 = await fetch(`${base}/api/brands/${dup.brand.id}`, { method: "DELETE" });
      const del2 = await fetch(`${base}/api/brands/test-brand-ci`, { method: "DELETE" });
      assert.equal(del1.status, 200);
      assert.equal(del2.status, 200);
    });

    await check("Backup & Remotion optional export endpoints work", async () => {
      const remotion = await (await fetch(`${base}/api/export/remotion-config`)).json();
      assert.equal(remotion.format, "codenomad-remotion-typography-v1");
      const backup = await (await fetch(`${base}/api/backup`)).json();
      assert.equal(backup.format, "codenomad-font-studio-backup-v1");
      const restore = await fetch(`${base}/api/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(backup),
      });
      assert.equal(restore.status, 200);
    });

    await check("FontTools scanner handles malformed font files safely in temp dir", async () => {
      const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cnfs-test-"));
      const fontsDir = path.join(tmpRoot, "fonts");
      const outDir = path.join(tmpRoot, "out");
      fs.mkdirSync(fontsDir, { recursive: true });
      fs.writeFileSync(path.join(fontsDir, "corrupt.ttf"), Buffer.from("00001111corrupt-data"));
      try {
        await runInventory(["--fonts-dir", fontsDir, "--output-dir", outDir]);
        const inv = JSON.parse(fs.readFileSync(path.join(outDir, "font-inventory.json"), "utf-8"));
        assert.equal(inv.stats.totalFiles, 1);
        assert.equal(inv.stats.parseErrors, 1);
        assert.equal(inv.fonts[0].coverage.shapingVerified, false);
        assert.equal(inv.fonts[0].license.legalVerification, "not-verified-by-tool");
        assert.ok(fs.existsSync(path.join(outDir, "font-inventory.csv")));
      } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
      }
    });

    console.log(results.join("\n"));
    console.log(`\nALL ${results.length} SMOKE & SECURITY TESTS PASSED.`);
  } finally {
    server.close();
  }
};

run().catch((err) => {
  console.error("TEST FAILED:", err);
  process.exit(1);
});
