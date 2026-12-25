# User Guide

## 1. First Run & Onboarding
When launched with an empty library, CodeNomad Font Studio displays an **Onboarding Banner** and empty-state card directing you to **Import / Scan**. No proprietary fonts are bundled.

## 2. Importing & Scanning Local Fonts
- **In-Browser Import:** Drag or select `.ttf`, `.otf`, `.woff`, or `.woff2` files (max `20 MB` each). Each file is checked against both extension whitelist and binary magic bytes, then saved locally to `data/user-fonts/`.
- **Click “Run Local Font Scan”:** Runs `scripts/inventory.py` via your local `.venv` and extracts metadata into `data/reports/`.
- **CLI Scanning (Any Folder):**
  ```bash
  node scripts/run-inventory.mjs --fonts-dir ./my-fonts --output-dir ./data/reports
  ```

## 3. Catalog & Persian Shaping QA
- Switch between **Grid** and **List** views and toggle **Group by family**.
- Filter by category, weight, license metadata status, Persian core glyphs (`پ چ ژ گ ک ی`), Persian numerals (`۰–۹`), ZWNJ half-space (`U+200C`), `GSUB arab`, variable fonts, favorites, or shortlists.
- Use the **Sample Presets** dropdown to test realistic Persian sentences, mixed RTL/LTR strings, ZWNJ words (`می‌شود`, `شبکه‌های`), and lam-alef ligatures (`لا، لأ، لإ`).
- Always confirm Persian shaping visually — metadata coverage is **never** proof of shaping correctness.

## 4. Comparing Fonts (Up to 4)
Click **+ Compare** on any font card and switch to **Compare** to view synchronized Headline, Body, Subtitle, and Numerical specimens alongside `GSUB` / `GPOS` / `FAR ` / missing-Persian-glyph indicators.

## 5. Brand Lab (CRUD)
- Start with 6 fictional demonstration brands (`Kherad Press`, `Sadaf Color`, `Rahnavard Data`, `Faraz Studio`, `Negar Labs`, `Dastan Works`).
- Create, edit name/system/colors, duplicate, import JSON, export JSON/Markdown, or delete any brand.
- Assign fonts to **6 roles**: `primary`, `secondary`, `headline`, `body`, `subtitle`, `numerical`.
- Preview live **9:16 vertical** and **16:9 horizontal** video typography frames with safe-area guides.

## 6. Backup & Restore
Use **Export / Backup ▾** in the top bar to download a complete workspace snapshot (`brands.json`, `favorites`, `shortlists`) and restore it on another machine.
