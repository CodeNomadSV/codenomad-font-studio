# Changelog

All notable changes to **CodeNomad Font Studio** will be documented in this file.

## [0.1.0] — 2026-12-26

### Added
- Standalone, local-first font management and brand typography studio (zero npm runtime dependencies).
- Read-only FontTools metadata scanner (`scripts/inventory.py`) with WOFF/WOFF2 (Brotli/Zopfli) support.
- Persian, Arabic, and Latin glyph coverage analyzer (`پ چ ژ گ ک ی`, Persian numerals `۰–۹`, `ZWNJ`, `ZWJ`, punctuation, `GSUB`/`GPOS` script and feature tables).
- Explicit non-verification disclaimers for Persian shaping (`shapingVerified: false`) and embedded license strings (`legalVerification: "not-verified-by-tool"`).
- SHA-256 exact duplicate detection and separate family/weight/style logical duplicate detection.
- Hardened localhost-only Node server (`scripts/server.mjs`) with `Host` validation, CSRF guards, strict CSP, path containment, and magic-byte validated font import.
- First-run onboarding banner and empty-library state.
- Paginated Catalog (Grid/List, family grouping, variable font axis controls, favorites, shortlists, realistic Persian/mixed RTL-LTR shaping presets).
- Side-by-side comparison for up to 4 fonts.
- Brand Lab with 6 fictional demo brands and full CRUD (create, edit, duplicate, import, export, delete), custom palette editor, 6 typography roles, and live 9:16 & 16:9 video preview frames.
- Local backup/restore JSON and optional Remotion-compatible typography config export.
- Bilingual `README.md` (English) and `README.fa.md` (Persian), full docs suite, `PUBLICATION_ALLOWLIST.txt`, automated smoke tests, privacy audit script, and GitHub Actions CI workflow.
