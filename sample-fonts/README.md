# Sample Fonts (Not Bundled)

To respect font authors and avoid redistributing unverified binaries, **CodeNomad Font Studio ships with zero font files in this repository.**

You can import your own licensed fonts directly in the UI (**Import Fonts** tab) or copy them into `sample-fonts/` / `data/user-fonts/` and run `npm run scan`.

---

## Recommended Freely Licensed Upstream Sources

Always download directly from the official project repositories and keep the accompanying `OFL.txt` / `LICENSE` notice alongside each font family. Verify current license terms before commercial use or redistribution.

### Persian & Arabic
| Font Family | License (verify upstream) | Official Upstream |
|---|---|---|
| **Vazirmatn** | SIL OFL 1.1 | https://github.com/rastikerdar/vazirmatn |
| **Estedad** | SIL OFL 1.1 | https://github.com/aminabedi68/Estedad |
| **Sahel** | SIL OFL 1.1 | https://github.com/rastikerdar/sahel-font |
| **Noto Sans Arabic** | SIL OFL 1.1 | https://github.com/notofonts/arabic |

### Latin Display, Sans, Serif & Monospace
| Font Family | License (verify upstream) | Official Upstream |
|---|---|---|
| **Inter** | SIL OFL 1.1 | https://github.com/rsms/inter |
| **Space Grotesk** | SIL OFL 1.1 | https://github.com/floriankarsten/space-grotesk |
| **Bodoni Moda** | SIL OFL 1.1 | https://github.com/indestructible-type/Bodoni |
| **JetBrains Mono** | SIL OFL 1.1 | https://github.com/JetBrains/JetBrainsMono |

---

## How to Import Locally

1. Download any `.ttf`, `.otf`, `.woff`, or `.woff2` files you are licensed to use.
2. Start CodeNomad Font Studio (`npm start`) and open `http://127.0.0.1:4173`.
3. Open **Import / Scan**, then either:
   - Upload font files directly (validated by extension + magic bytes, max `20 MB` per file, saved locally under `data/user-fonts/`), **or**
   - Drop fonts into `data/user-fonts/` (or any local folder you point the scanner at) and click **Scan Library**.

> **Note:** Local files placed inside `sample-fonts/` or `data/user-fonts/` are ignored by `.gitignore` and are never uploaded anywhere.
