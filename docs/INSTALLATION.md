# Installation Guide

> **Verification Status:** **Windows (Node 26, Python 3.15)** is the currently verified platform. **macOS and Linux remain unverified** until CI tests pass in `.github/workflows/ci.yml`.

## Prerequisites
- **Node.js** `>= 20` (no `npm install` needed — zero runtime npm dependencies)
- **Python** `>= 3.10` with `venv` and `pip`

## Windows (PowerShell)
```powershell
cd codenomad-font-studio
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm start
```

## macOS / Linux
```bash
cd codenomad-font-studio
python3 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
npm start
```

Open **`http://127.0.0.1:4173`**.

## Custom Port or Interface
```bash
PORT=4180 npm start
```
The server defaults to `HOST=127.0.0.1`. Do not bind to `0.0.0.0` on untrusted networks.

## WOFF2 Processing
`requirements.txt` installs `fonttools[woff]`, which includes **Brotli** and **Zopfli** for reading/writing `.woff` and `.woff2` font files.

## Troubleshooting
- **Python venv not found:** `scripts/run-inventory.mjs` checks `.venv/Scripts/python.exe` (Windows) and `.venv/bin/python` (macOS/Linux), then falls back to `python` / `python3`.
- **Port already in use:** Run with `PORT=4180 npm start`.
