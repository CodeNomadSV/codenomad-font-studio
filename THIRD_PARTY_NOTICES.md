# Third-Party Notices

CodeNomad Font Studio's own source code is released under the **MIT License** (see [LICENSE](./LICENSE)).

This repository ships **zero font binaries** and **zero npm runtime dependencies**.

The Python metadata scanner uses the following third-party open-source packages (installed locally by the user via `requirements.txt`):

| Package | License | Repository |
|---|---|---|
| **fontTools** | MIT License | https://github.com/fonttools/fonttools |
| **Brotli** *(via `fonttools[woff]`)* | MIT License | https://github.com/google/brotli |
| **Zopfli** *(via `fonttools[woff]`)* | Apache License 2.0 | https://github.com/google/zopfli |

## User-Imported Fonts
Any font files imported into `data/user-fonts/` or placed in `sample-fonts/` remain governed solely by their respective font licenses. See [docs/FONT_LICENSING.md](./docs/FONT_LICENSING.md) and [sample-fonts/README.md](./sample-fonts/README.md).
