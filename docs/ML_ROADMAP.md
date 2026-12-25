# Machine Learning Roadmap — Intelligent Font Pairing & Recommendation Engine

> **Status: PLANNED FUTURE FEATURE — NOT IMPLEMENTED IN v0.1.0**
>
> This document outlines a staged research and engineering plan for adding a **local-first**, explainable typography recommendation engine to **CodeNomad Font Studio** in future releases. No ML dependencies, models, or datasets are bundled in `v0.1.0`.

---

## 1. Vision & Scope

Designers working across Persian, Arabic, and Latin scripts routinely struggle to find harmonious font pairings that preserve baseline balance, stroke contrast, visual voice, and legibility across video and editorial formats.

The planned engine will assist — never replace — human creative judgment across:
- **Persian–Persian pairing** (display headline + readable editorial body + subtitle)
- **Persian–Latin pairing** (matching Persian visual density, x-height rhythm, and modulation with Latin sans/serif/mono)
- **Latin–Latin pairing** (classical contrast, Swiss neo-grotesk, technical mono systems)
- **Font similarity search** ("find fonts visually or structurally close to this one")
- **Brand-aware typography recommendations** (anchored to palette temperature, contrast, design system mood, and target aspect ratio)
- **Content-aware recommendations** (editorial essay vs. financial data vs. kinetic Reels vs. scientific explainer)
- **User preference learning** (local-only feedback from favorites, shortlists, and Brand Lab assignments)
- **Explainable recommendation scores** (transparent factor breakdown instead of opaque black-box rankings)
- **Local-first inference** (CPU/ONNX-friendly runtime so user font libraries never leave the machine)

---

## 2. Planned Technical Stack

| Layer | Planned Tooling | Role |
|---|---|---|
| Structural metadata & geometry | **Python + FontTools** | Metrics (`UPM`, `ascender`, `descender`, `x-height`, `cap-height`), stem estimates, `OS/2` weights/PANOSE, `GSUB/GPOS`, `fvar` axes |
| Real shaping & glyph rendering | **HarfBuzz (`uharfbuzz`) + Pillow** | Accurate Persian/Arabic cursive joining, `ZWNJ`, lam-alef, and mixed-bidi specimen rasterization |
| Baseline scoring & classical ML | **scikit-learn** | Feature standardization, cosine/Euclidean similarity, gradient-boosted compatibility scoring, clustering |
| Visual embeddings & deep ranking | **PyTorch** | Siamese/contrastive CNN or ViT glyph encoders trained on rendered specimen patches + cross-script alignment |
| Local vector search | **FAISS / hnswlib / SQLite-VSS** | Sub-10ms nearest-neighbor lookup across 1,000–50,000 local font faces |
| Explainability & serving | **FastAPI or local worker IPC** | Returns ranked candidates with per-dimension scores and plain-language rationale to the local UI |

---

## 3. Feature Engineering & Multi-Modal Embeddings

### A. Metadata & Metric Features (Structured Vector)
- Script & shaping readiness (`پ چ ژ گ ک ی`, Persian numerals, `ZWNJ`, `GSUB arab`, `FAR ` lang system)
- Proportions: `x-height / UPM`, `cap-height / UPM`, ascender/descender ratio, mean advance width (normalized)
- Stroke & weight: `OS/2.usWeightClass`, italic/oblique angle, contrast ratio proxy (horizontal vs. vertical stem density)
- Classification tags: geometric / humanist / editorial / calligraphic / display / mono

### B. Visual Font Embeddings (HarfBuzz + Pillow → PyTorch)
Render standardized, un-watermarked **Shaped Specimen Strips** using HarfBuzz + FreeType/Pillow (never raw unshaped glyphs for Persian!):
- **Persian strip:** `هنر ترکیب رنگ‌ها — می‌توانیم شبکه‌های عصبی` + isolated & medial forms + `۰۱۲۳۴۵۶۷۸۹`
- **Latin strip:** `Hamburgefontsiv 0123456789` + uppercase/lowercase rhythm + punctuation
- Encode strips into compact normalized vectors (e.g., 128–256 dims) via a lightweight contrastive encoder so visually similar Persian and Latin fonts sit near each other in shared embedding space.

### C. Readability, Hierarchy & Compatibility Scoring
Proposed interpretable composite score (weights configurable per brand/content type):

```text
CompatibilityScore(H, B, C) =
    w1 * WeightHierarchyScore(H, B)      # Sufficient contrast between headline & body
  + w2 * MetricHarmonyScore(H, B)        # Compatible apparent size & vertical rhythm
  + w3 * StyleContrastScore(H, B)        # Avoid uncanny near-duplicate clashes
  + w4 * ScriptReadinessScore(H, B, C)   # Persian/Latin/digit/ZWNJ completeness for content C
  + w5 * ReadabilityScore(B, C)          # Open counters, generous spacing, mobile-safe stroke weight
  + w6 * BrandFitScore(H, B, brand)      # Alignment with brand mood & palette energy
  + w7 * UserPreferenceBias(H, B)        # Local feedback from favorites/shortlists
```

Every recommendation displays its **component scores and rationale** (e.g., *"+92% weight hierarchy (800 vs. 400), +88% Persian-Latin apparent-size match, caution: body font lacks ZWNJ fallback check"*).

---

## 4. Staged Implementation Plan

| Stage | Milestone | Deliverable |
|---|---|---|
| **Stage 1 — Heuristic Engine** | Deterministic rule-based scorer | FontTools + HarfBuzz metric extractor, readability/hierarchy scoring, explainable Persian/Latin pairing rules |
| **Stage 2 — Similarity Search** | Local vector catalog | Metadata + rendered patch embeddings (Pillow/scikit-learn), local `hnswlib`/FAISS index |
| **Stage 3 — Learned Compatibility** | Cross-script ranking model | PyTorch contrastive/Siamese visual encoder + labeled pairing dataset + calibrated ranking head |
| **Stage 4 — Personalization** | Local feedback loop | Opt-in on-device preference updates from Brand Lab choices, favorites, and rejections |
| **Stage 5 — Production Packaging** | Offline desktop/CLI UX | Quantized ONNX inference on CPU with reproducible evaluation benchmark |

---

## 5. Dataset Requirements & Evaluation

- **Training / Benchmark Sources:** Curate **only independently licensed open-source fonts** (e.g., SIL OFL families with verified license texts) and designer-annotated pairing judgments covering Persian-Persian, Persian-Latin, and Latin-Latin sets.
- **Evaluation Metrics:**
  - Retrieval: `Recall@5`, `MRR`, `nDCG@10` on held-out expert pairings
  - Perceptual checks: Blind A/B designer preference tests across 9:16 mobile & 16:9 desktop frames
  - Script balance: Separate error slices for **Persian calligraphic**, **Persian geometric**, **Persian editorial**, **Arabic-only**, and **Latin** families
  - Latency & footprint: Target `< 50 ms` query time on CPU with `< 100 MB` model footprint

---

## 6. Licensing, Privacy & Ethics

- **Local-only processing:** User-imported proprietary fonts are never uploaded or used to train shared models without explicit, separate opt-in consent.
- **Clean training sets:** Shared open-source model weights must be trained **exclusively** on fonts whose licenses explicitly permit rendering/analysis for derivative ML research, with full attribution records.
- **No false legal guarantees:** Recommendation outputs continue to surface `legalVerification: "not-verified-by-tool"` badges alongside license metadata.

---

## 7. Key Research Challenges

1. **Persian–Latin Optical Balance:** Persian x-height/baseline rhythm differs fundamentally from Latin; naive point-size matching fails visually.
2. **Shaping-Aware Visual Features:** Standard glyph CNNs ignore cursive context; HarfBuzz shaping is mandatory before rasterizing Persian samples.
3. **Scarcity of Labeled Persian Pairing Data:** High-quality expert-curated Persian–Persian and Persian–Latin pairing datasets are far smaller than Latin datasets.
4. **Subjective Brand Taste:** "Good pairing" shifts sharply between minimalist editorial, energetic social video, financial briefing, and literary storytelling.
5. **Licensing Ambiguity in the Wild:** Real user font archives contain unverified or demo fonts that must be flagged and excluded from redistributable bundles or shared training runs.

---

*Contributions, literature pointers, and evaluation dataset proposals are welcome via [GitHub Issues](https://github.com/CodeNomadSV/codenomad-font-studio/issues).*
