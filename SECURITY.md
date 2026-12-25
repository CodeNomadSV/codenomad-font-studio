# Security Policy

## Security Model
CodeNomad Font Studio is designed as a **localhost-only** (`127.0.0.1`) tool. It is **not** designed to be exposed directly to the public internet.

Built-in protections include:
- Localhost-only default binding (`127.0.0.1`)
- `Host` header validation to mitigate DNS-rebinding attacks
- `Origin` and `Sec-Fetch-Site` validation on all mutating endpoints (`POST`, `PUT`, `DELETE`, `PATCH`)
- Strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Referrer-Policy: no-referrer`
- Canonical path containment checks on every file read and write
- Extension whitelist (`.ttf`, `.otf`, `.woff`, `.woff2`) and binary magic-byte validation on imports
- `20 MB` per-file upload limit and `2 MB` JSON body limit
- Subprocess execution via `spawn(..., { shell: false })` with explicit argument arrays

## Supported Versions
| Version | Supported |
|---|---|
| `0.1.x` | ✅ Yes |

## Reporting a Vulnerability
Please **do not** open a public GitHub issue for security vulnerabilities. Use GitHub's **Private Vulnerability Reporting** feature at `https://github.com/CodeNomadSV/codenomad-font-studio/security/advisories/new` once the repository is published, or provide a minimal reproduction without attaching personal or proprietary font files.
