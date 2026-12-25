#!/usr/bin/env node
/**
 * Cross-platform launcher for scripts/inventory.py.
 * Automatically prefers a local .venv inside this repository on Windows, macOS, and Linux.
 */

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

export function resolvePythonExecutable() {
  const candidates = [
    path.join(ROOT, ".venv", "Scripts", "python.exe"),
    path.join(ROOT, ".venv", "bin", "python"),
    path.join(ROOT, ".venv", "bin", "python3"),
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return process.platform === "win32" ? "python" : "python3";
}

export function runInventory(extraArgs = []) {
  const python = resolvePythonExecutable();
  const script = path.join(ROOT, "scripts", "inventory.py");
  return new Promise((resolve, reject) => {
    const child = spawn(python, [script, ...extraArgs], {
      cwd: ROOT,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d.toString()));
    child.stderr.on("data", (d) => (stderr += d.toString()));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr, python });
      else reject(new Error(stderr.trim() || stdout.trim() || `Scanner exited with code ${code}`));
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runInventory(process.argv.slice(2))
    .then(({ stdout }) => {
      process.stdout.write(stdout);
    })
    .catch((err) => {
      console.error("[inventory error]", err.message);
      process.exit(1);
    });
}
