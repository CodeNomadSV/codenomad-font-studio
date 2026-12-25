# CodeNomad Font Studio

**A local-first, privacy-focused font management and brand typography studio with advanced Persian, Arabic, RTL, and multilingual support.**

English · [فارسی (README.fa.md)](./README.fa.md)

![License: MIT](https://img.shields.io/badge/license-MIT-0057FF.svg)
![Version](https://img.shields.io/badge/version-v0.1.0-0B1020.svg)
![Node](https://img.shields.io/badge/node-%3E%3D20-339933.svg)
![Python](https://img.shields.io/badge/python-%3E%3D3.10-3776AB.svg)
![Zero Telemetry](https://img.shields.io/badge/privacy-local--first%20%7C%20zero%20telemetry-22C55E.svg)

---

## Screenshots

| Catalog & First-Run Onboarding | Brand Lab (RTL + 9:16 / 16:9 Previews) |
|---|---|
| ![Catalog & Onboarding](./docs/screenshots/catalog-onboarding.png) | ![Brand Lab RTL](./docs/screenshots/brand-lab-rtl.png) |

*Screenshots show only fictional demonstration brands and safe system UI fonts — no private font binaries are distributed.*

---

## Why CodeNomad Font Studio?

Most font managers treat Persian, Arabic, and RTL scripts as an afterthought. **CodeNomad Font Studio** puts bilingual typography, shaping verification, brand role assignment, and strict local privacy at the center — with **zero npm runtime dependencies**, **zero external font requests**, and **zero telemetry**.

### Key Features
- **FontTools Metadata Extraction:** Family, typographic family, PostScript name, weight, italic/bold, format, file size, and variable font axes (`fvar`).
- **Persian, Arabic & Multilingual Analysis:** Checks `پ چ ژ گ ک ی`, core Arabic coverage, Persian numerals (`۰–۹`), ZWNJ half-space (`U+200C`), ZWJ, punctuation, Latin coverage, and `GSUB` / `GPOS` script & feature tables (`arab`, `FAR `, etc.).
- **Honest Shaping QA:** Glyph coverage **never** marks shaping as verified. Realistic Persian test sentences, mixed RTL/LTR strings, ZWNJ tests, and lam-alef strings let you verify shaping visually.
- **Exact & Logical Duplicate Detection:** SHA-256 byte-exact grouping plus separate family/weight/style logical duplicate detection — never deletes files automatically.
- **On-Demand Performance:** Paginated catalog (24 faces/page) with lazy `FontFace` loading and client-side caching so 1,000+ font libraries stay fast.
- **Side-by-Side Comparison:** Compare up to 4 fonts simultaneously with Headline, Body, Subtitle, and Numerical specimens.
- **Brand Lab (Full CRUD):** 6 fictional demo brands out of the box. Create, edit, duplicate, import, export, and delete custom brands, tweak palettes, assign 6 typography roles (`primary`, `secondary`, `headline`, `body`, `subtitle`, `numerical`), and preview live **9:16** and **16:9** video frames.
- **Favorites, Shortlists, Backup & Restore:** Persist workspace state locally under gitignored `data/`.
- **Exports:** Inventory JSON/CSV, Duplicate Report, Classification Report, Brands JSON/Markdown, and **optional Remotion-compatible typography JSON**.
- **No Bundled Proprietary Fonts:** Ships with zero font binaries — see [sample-fonts/README.md](./sample-fonts/README.md) for official upstream SIL OFL sources.

---

## Architecture

```mermaid
flowchart LR
  UI["Browser UI (app/)<br/>Zero external requests"] <-->|HTTP localhost 127.0.0.1| SRV["Hardened Node Server<br/>scripts/server.mjs<br/>(Host/CSRF/CSP/Magic Bytes)"]
  SRV --> FS["Local Files Only<br/>data/user-fonts/<br/>sample-fonts/"]
  SRV --> DATA["Workspace JSON<br/>data/brands.json<br/>data/studio-state.json"]
  SRV -->|spawn args array| PY["Python venv Scanner<br/>scripts/inventory.py<br/>(FontTools + Brotli)"]
  PY --> REP["Reports<br/>data/reports/*.json, *.csv"]
  REP --> SRV
```

---

## Quick Start

> **Platform Testing Status:** **Windows (Node 26, Python 3.15)** is the currently verified platform. **macOS and Linux remain unverified** until CI tests pass on GitHub Actions (`.github/workflows/ci.yml`).

### Prerequisites
- **Node.js** `>= 20`
- **Python** `>= 3.10` (with `venv` and `pip`)

### Windows (PowerShell)
```powershell
git clone https://github.com/CodeNomadSV/codenomad-font-studio.git
cd codenomad-font-studio
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
npm start
```

### macOS / Linux
```bash
git clone https://github.com/CodeNomadSV/codenomad-font-studio.git
cd codenomad-font-studio
python3 -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt
npm start
```

Then open **`http://127.0.0.1:4173`**.

See [docs/INSTALLATION.md](./docs/INSTALLATION.md) for troubleshooting, WOFF2 support, and custom port configuration.

---

## Common Commands

| Command | Purpose |
|---|---|
| `npm start` | Launch local Font Studio on `http://127.0.0.1:4173` |
| `npm run scan` | Scan `data/user-fonts/` and `sample-fonts/` via FontTools |
| `npm test` | Run automated smoke & security tests |
| `npm run audit:privacy` | Verify allowlist contains zero secrets, paths, or font binaries |
| `npm run check` | Syntax-check all JavaScript modules |

Headless CLI scanning:
```bash
node scripts/run-inventory.mjs --fonts-dir ./path/to/fonts --output-dir ./data/reports
```

---

## Privacy, Security & Licensing

- **100% Local-First:** Server binds strictly to `127.0.0.1` by default. No uploads, analytics, CDN fonts, or external calls.
- **Security Controls:** `Host` validation (DNS-rebinding defense), `Origin`/`Sec-Fetch-Site` checks (CSRF defense), strict `CSP`, canonical path containment, font magic-byte validation, and `20 MB` per-file upload limit. See [SECURITY.md](./SECURITY.md).
- **Licensing Distinction:** FontTools extracts embedded `name`/`OS/2` metadata as **informational hints only** (`legalVerification: "not-verified-by-tool"`). Never treat embedded strings or local file presence as proof of commercial or redistribution rights. See [docs/FONT_LICENSING.md](./docs/FONT_LICENSING.md).

---

## Documentation

- [Installation Guide](./docs/INSTALLATION.md)
- [User Guide](./docs/USER_GUIDE.md)
- [Architecture Overview](./docs/ARCHITECTURE.md)
- [Font Licensing Guide](./docs/FONT_LICENSING.md)
- [Optional Remotion Integration](./docs/REMOTION_INTEGRATION.md)
- [ML Font Pairing Roadmap (Planned — Future)](./docs/ML_ROADMAP.md)
- [Release Notes v0.1.0](./docs/RELEASE_NOTES_v0.1.0.md)
- [Third-Party Notices](./THIRD_PARTY_NOTICES.md)
- [Contributing](./CONTRIBUTING.md)
- [Report an Issue](https://github.com/CodeNomadSV/codenomad-font-studio/issues)

---

## Known Limitations (v0.1.0)

- **English UI controls:** Application menus, buttons, and filters are currently in English, while Persian and Arabic RTL text previews, shaping tests, numerals, and `README.fa.md` are fully supported.
- **No bundled font binaries:** Zero fonts are shipped in v0.1.0 to avoid redistributing unverified binaries; import your own licensed fonts locally.
- **Visual shaping verification required:** Persian glyph coverage and `GSUB/GPOS` tables do **not** guarantee correct shaping (`shapingVerified` is always `false`).
- **License metadata is informational:** Embedded font license strings do **not** constitute legal verification (`legalVerification: "not-verified-by-tool"`).
- **Platform status:** Verified on **Windows** only; **macOS and Linux** remain unverified until CI passes.

---

## Roadmap

- [ ] Dedicated Arabic/Persian HarfBuzz shaping diagnostic view (optional native helper)
- [ ] In-browser WOFF2 subsetting & optimization preview (FontTools + Brotli)
- [ ] Multi-font specimen PDF/SVG export sheet
- [ ] Direct folder-picker integration for scanning arbitrary local directories in-app
- [ ] Full bilingual Persian UI chrome toggle (`fa` / `en`)
- [ ] **Planned Future Research:** Local-first ML font pairing & compatibility engine — *(not implemented in v0.1.0; see [docs/ML_ROADMAP.md](./docs/ML_ROADMAP.md))*

---

## License

Original source code is licensed under the **MIT License** — Copyright (c) 2026 **CodeNomad**. See [LICENSE](./LICENSE) and [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
