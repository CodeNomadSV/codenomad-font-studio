# Architecture Overview

CodeNomad Font Studio uses a minimal, zero-dependency Node.js backend paired with a local Python FontTools scanner and a vanilla HTML/CSS/JS frontend.

```mermaid
flowchart TB
  subgraph Browser["Browser (Offline / Localhost)"]
    UI["app/index.html + styles.css + app.js<br/>Lazy FontFace loader + cache"]
  end
  subgraph Server["Node.js Built-in HTTP Server (scripts/server.mjs)"]
    SEC["Security Layer<br/>Host check · CSRF Origin check · CSP · Path containment"]
    API["REST API<br/>/api/inventory · /api/fonts/import · /api/brands · /api/backup · /api/export/*"]
  end
  subgraph Scanner["Python Venv (scripts/inventory.py)"]
    FT["FontTools + Brotli + Zopfli<br/>name · OS/2 · fvar · cmap · GSUB · GPOS · SHA-256"]
  end
  subgraph LocalDisk["Gitignored Local Storage (data/)"]
    UF["data/user-fonts/"]
    RP["data/reports/ (JSON & CSV)"]
    CFG["data/brands.json & data/studio-state.json"]
  end

  UI <-->|127.0.0.1:4173| SEC
  SEC --> API
  API --> UF
  API --> CFG
  API --> RP
  API -->|spawn shell:false| FT
  FT -->|read-only| UF
  FT -->|write| RP
```

## Key Design Decisions
- **Zero npm runtime dependencies:** Reduces supply-chain risk and eliminates `node_modules` bloat.
- **Lazy Font Loading:** Only the active page (24 faces) loads `FontFace` blobs on demand and caches them in memory.
- **Safe Local-Only Persistence:** All user-specific fonts, reports, brands, and preferences live under gitignored `data/`.
