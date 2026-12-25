# Font Licensing Guide

## Critical Distinction: Metadata ≠ Legal Verification

CodeNomad Font Studio reads embedded OpenType `name` (copyright, license description, license URL) and `OS/2.fsType` tables using FontTools. These fields are labeled as:
- `open-notice` — An open-license keyword appears in the font's metadata.
- `unknown` — No clear license notice was found.
- `restricted` — Restricted `fsType` bit or demo/trial/personal-use language detected.

Every record also carries:
```json
"legalVerification": "not-verified-by-tool"
```

**Embedded metadata can be outdated, incomplete, or inaccurate. Local availability never grants commercial or redistribution rights.**

## Checklist Before Using or Redistributing a Font
1. Identify the exact official foundry or upstream repository.
2. Read the accompanying `OFL.txt`, `LICENSE`, or commercial EULA directly.
3. Confirm whether embedding in **video renders**, **websites**, **apps**, or **open-source repos** is permitted.
4. Keep the required copyright and license notice file alongside any redistributed OFL font.
5. Never bundle unverified commercial or OS-supplied fonts (e.g., system fonts) into public repositories.
