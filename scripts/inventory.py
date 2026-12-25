#!/usr/bin/env python3
"""Read-only FontTools inventory, duplicate detector, and classifier
for CodeNomad Font Studio.

Usage:
  python scripts/inventory.py
  python scripts/inventory.py --fonts-dir ./data/user-fonts --output-dir ./data/reports

Guarantees:
- Never modifies, moves, renames, or deletes source font files.
- Handles malformed or corrupted font files safely without crashing.
- Never treats glyph coverage or GSUB/GPOS presence as proof of correct Persian shaping.
- Never treats embedded metadata as legal proof of commercial or redistribution rights.
"""

from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from fontTools.ttLib import TTCollection, TTFont

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_FONTS_DIR = PROJECT_ROOT / "data" / "user-fonts"
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "data" / "reports"

FONT_EXTENSIONS = {".ttf", ".otf", ".ttc", ".woff", ".woff2"}
LEGACY_EXTENSIONS = {".fon"}
SIDECAR_EXTENSIONS = {".txt", ".md"}

PERSIAN_SPECIFIC = [0x067E, 0x0686, 0x0698, 0x06AF, 0x06A9, 0x06CC]  # پ چ ژ گ ک ی
ARABIC_CORE_LETTERS = [
    0x0627, 0x0628, 0x062A, 0x062B, 0x062C, 0x062D, 0x062E, 0x062F,
    0x0630, 0x0631, 0x0632, 0x0633, 0x0634, 0x0635, 0x0636, 0x0637,
    0x0638, 0x0639, 0x063A, 0x0641, 0x0642, 0x0644, 0x0645, 0x0646,
    0x0647, 0x0648, 0x0621, 0x0622, 0x0626, 0x0624,
]
ARABIC_FALLBACK_YEH_KAF = [0x0643, 0x064A]
PERSIAN_DIGITS = list(range(0x06F0, 0x06FA))
ARABIC_INDIC_DIGITS = list(range(0x0660, 0x066A))
LATIN_UPPER = list(range(0x0041, 0x005B))
LATIN_LOWER = list(range(0x0061, 0x007B))
LATIN_DIGITS = list(range(0x0030, 0x003A))
LATIN_EXTENDED_SAMPLE = list(range(0x00C0, 0x0100))

WEIGHT_NAMES = {
    100: "Thin", 200: "ExtraLight", 250: "ExtraLight", 300: "Light", 350: "Light",
    400: "Regular", 500: "Medium", 600: "SemiBold", 700: "Bold", 800: "ExtraBold",
    900: "Black", 950: "ExtraBlack",
}

RESTRICTED_PATTERNS = re.compile(
    r"\b(demo|trial|evaluation|personal use only|for personal use|non[- ]?commercial|"
    r"unlicensed|not for commercial|sample only|test font)\b",
    re.IGNORECASE,
)
OPEN_LICENSE_PATTERNS = re.compile(
    r"(SIL Open Font License|Open Font License|OFL\b|Apache License|MIT License|"
    r"GNU General Public License|CC0|Creative Commons|Public Domain|Ubuntu Font Licence)",
    re.IGNORECASE,
)
SERIF_HINT_RE = re.compile(
    r"\b(serif|garamond|bodoni|didot|baskerville|caslon|georgia|times|palatino|"
    r"cambria|constantia|bookman|century|playfair|cormorant|merriweather|lora|"
    r"cinzel|fraunces|minion|sabon|trajan|sitka|sylfaen|calisto|perpetua|rockwell|slab|antiqua|roman)\b",
    re.IGNORECASE,
)
MONO_HINT_RE = re.compile(
    r"\b(mono|consolas|courier|menlo|monaco|fira code|jetbrains|inconsolata|"
    r"source code|cascadia|fixed|typewriter|hack|terminal)\b",
    re.IGNORECASE,
)
DISPLAY_HINT_RE = re.compile(
    r"\b(display|poster|headline|title|banner|black|ultra|outline|shadow|border|"
    r"sketch|inline|stencil|grunge|comic|script|brush|hand|callig|fancy|decorative|"
    r"nastaliq|tholoth|impact|bebas)\b",
    re.IGNORECASE,
)
SANS_HINT_RE = re.compile(
    r"\b(sans|grotesk|grotesque|gothic|helvetica|arial|verdana|tahoma|calibri|"
    r"segoe|inter|roboto|open sans|noto sans|corbel|candara|trebuchet|gill|futura|avenir)\b",
    re.IGNORECASE,
)
ARABIC_SHAPING_FEATURES = {"init", "medi", "fina", "isol", "rlig", "ccmp", "calt", "liga", "mark", "mkmk", "curs", "locl"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def get_name_id(name_table: Any, name_id: int) -> str:
    if name_table is None:
        return ""
    candidates: list[tuple[int, str]] = []
    for rec in name_table.names:
        if rec.nameID != name_id:
            continue
        try:
            text = rec.toUnicode().replace("\x00", "").strip()
        except Exception:
            continue
        if not text:
            continue
        if rec.platformID == 3 and rec.platEncID in (1, 10) and rec.langID == 0x0409:
            prio = 0
        elif rec.platformID == 3 and rec.platEncID in (1, 10):
            prio = 1
        elif rec.platformID == 0:
            prio = 2
        elif rec.platformID == 1 and rec.langID == 0:
            prio = 3
        else:
            prio = 4
        candidates.append((prio, text))
    if not candidates:
        return ""
    candidates.sort(key=lambda item: item[0])
    return candidates[0][1]


def weight_label(weight_class: int | None) -> str:
    if weight_class is None:
        return "Unknown"
    if weight_class in WEIGHT_NAMES:
        return WEIGHT_NAMES[weight_class]
    nearest = min(WEIGHT_NAMES.keys(), key=lambda k: abs(k - weight_class))
    return f"{WEIGHT_NAMES[nearest]} ({weight_class})"


def decode_fstype(fs_type: int | None) -> list[str]:
    if fs_type is None:
        return []
    if fs_type == 0:
        return ["installable"]
    flags: list[str] = []
    if fs_type & 0x0002:
        flags.append("restricted_license")
    if fs_type & 0x0004:
        flags.append("preview_and_print")
    if fs_type & 0x0008:
        flags.append("editable")
    if fs_type & 0x0100:
        flags.append("no_subsetting")
    if fs_type & 0x0200:
        flags.append("bitmap_only")
    return flags or [f"bitmask_{fs_type}"]


def extract_ot_tables(tt: TTFont) -> dict[str, Any]:
    tables = set(tt.keys())
    has_gsub = "GSUB" in tables
    has_gpos = "GPOS" in tables
    gsub_features: set[str] = set()
    gpos_features: set[str] = set()
    scripts: set[str] = set()
    lang_systems: set[str] = set()

    for tbl_name, feat_set in (("GSUB", gsub_features), ("GPOS", gpos_features)):
        if tbl_name not in tables:
            continue
        try:
            tbl = tt[tbl_name].table
            if getattr(tbl, "ScriptList", None):
                for sr in tbl.ScriptList.ScriptRecord:
                    scripts.add(sr.ScriptTag.strip())
                    if sr.Script and getattr(sr.Script, "LangSysRecord", None):
                        for lsr in sr.Script.LangSysRecord:
                            lang_systems.add(lsr.LangSysTag.strip())
            if getattr(tbl, "FeatureList", None):
                for fr in tbl.FeatureList.FeatureRecord:
                    feat_set.add(fr.FeatureTag.strip())
        except Exception:
            pass

    all_features = sorted(gsub_features | gpos_features)
    return {
        "hasGSUB": has_gsub,
        "hasGPOS": has_gpos,
        "hasArabScript": "arab" in scripts,
        "hasFarsiLang": any(tag.upper().startswith("FAR") for tag in lang_systems),
        "scripts": sorted(scripts),
        "langSystems": sorted(lang_systems),
        "gsubFeatures": sorted(gsub_features),
        "gposFeatures": sorted(gpos_features),
        "featureCount": len(all_features),
        "arabShapingFeatures": sorted(ARABIC_SHAPING_FEATURES & (gsub_features | gpos_features)),
    }


def extract_variable_axes(tt: TTFont) -> list[dict[str, Any]]:
    if "fvar" not in tt:
        return []
    name_tbl = tt["name"] if "name" in tt else None
    axes: list[dict[str, Any]] = []
    try:
        for axis in tt["fvar"].axes:
            axis_name = get_name_id(name_tbl, axis.axisNameID) if name_tbl else axis.axisTag
            axes.append({
                "tag": axis.axisTag,
                "name": axis_name or axis.axisTag,
                "min": round(float(axis.minValue), 3),
                "default": round(float(axis.defaultValue), 3),
                "max": round(float(axis.maxValue), 3),
            })
    except Exception:
        pass
    return axes


def extract_license(filename: str, name_tbl: Any, os2_tbl: Any) -> dict[str, Any]:
    copyright_txt = get_name_id(name_tbl, 0)
    trademark_txt = get_name_id(name_tbl, 7)
    license_desc = get_name_id(name_tbl, 13)
    license_url = get_name_id(name_tbl, 14)
    fs_type = int(os2_tbl.fsType) if os2_tbl is not None and hasattr(os2_tbl, "fsType") else None
    embedding_flags = decode_fstype(fs_type)

    combined = " ".join([copyright_txt, trademark_txt, license_desc, license_url, filename])
    is_restricted = bool(RESTRICTED_PATTERNS.search(combined)) or "restricted_license" in embedding_flags
    has_open_notice = bool(OPEN_LICENSE_PATTERNS.search(f"{license_desc} {license_url} {copyright_txt}"))

    if is_restricted:
        status = "restricted"
        reason = "Embedded restricted fsType flag or demo/trial/personal-use notice detected."
    elif has_open_notice:
        status = "open-notice"
        reason = "Open-license string found in embedded metadata. Embedded metadata alone is NOT legal proof — verify upstream license text before redistribution."
    else:
        status = "unknown"
        reason = "No unambiguous license notice found in metadata; local availability does not grant commercial or redistribution rights."

    return {
        "status": status,
        "legalVerification": "not-verified-by-tool",
        "reason": reason,
        "copyright": copyright_txt[:400],
        "trademark": trademark_txt[:250],
        "licenseDescription": license_desc[:500],
        "licenseUrl": license_url[:300],
        "fsType": fs_type,
        "embeddingFlags": embedding_flags,
    }


def extract_coverage(tt: TTFont) -> dict[str, Any]:
    cmap_best: dict[int, str] = {}
    try:
        cmap_best = tt.getBestCmap() or {}
    except Exception:
        pass
    cps = set(cmap_best.keys())

    persian_present = [cp for cp in PERSIAN_SPECIFIC if cp in cps]
    persian_missing = [chr(cp) for cp in PERSIAN_SPECIFIC if cp not in cps]
    arabic_present = [cp for cp in ARABIC_CORE_LETTERS if cp in cps]
    fallback_yk = [cp for cp in ARABIC_FALLBACK_YEH_KAF if cp in cps]
    fa_digits = [cp for cp in PERSIAN_DIGITS if cp in cps]
    ar_digits = [cp for cp in ARABIC_INDIC_DIGITS if cp in cps]
    latin_upper = [cp for cp in LATIN_UPPER if cp in cps]
    latin_lower = [cp for cp in LATIN_LOWER if cp in cps]
    latin_digits = [cp for cp in LATIN_DIGITS if cp in cps]
    latin_ext = [cp for cp in LATIN_EXTENDED_SAMPLE if cp in cps]

    persian_pct = round(100.0 * len(persian_present) / len(PERSIAN_SPECIFIC), 1)
    arabic_pct = round(100.0 * len(arabic_present) / len(ARABIC_CORE_LETTERS), 1)
    fa_digits_pct = round(100.0 * len(fa_digits) / len(PERSIAN_DIGITS), 1)
    latin_total = len(LATIN_UPPER) + len(LATIN_LOWER) + len(LATIN_DIGITS)
    latin_pct = round(100.0 * (len(latin_upper) + len(latin_lower) + len(latin_digits)) / latin_total, 1)

    return {
        "totalCodepoints": len(cps),
        "persianSpecificCount": len(persian_present),
        "persianSpecificTotal": len(PERSIAN_SPECIFIC),
        "persianSpecificMissing": persian_missing,
        "persianSpecificPct": persian_pct,
        "arabicCorePct": arabic_pct,
        "arabicFallbackYehKafCount": len(fallback_yk),
        "arabicBlockCount": sum(1 for cp in cps if 0x0600 <= cp <= 0x06FF),
        "persianDigitsCount": len(fa_digits),
        "persianDigitsPct": fa_digits_pct,
        "arabicIndicDigitsCount": len(ar_digits),
        "hasZWNJ": 0x200C in cps,
        "hasZWJ": 0x200D in cps,
        "hasPersianComma": 0x060C in cps,
        "hasPersianSemicolon": 0x061B in cps,
        "hasPersianQuestionMark": 0x061F in cps,
        "hasGuillemets": (0x00AB in cps) and (0x00BB in cps),
        "latinBasicPct": latin_pct,
        "latinExtendedPct": round(100.0 * len(latin_ext) / len(LATIN_EXTENDED_SAMPLE), 1),
        "supportsPersian": persian_pct == 100.0 and arabic_pct >= 90.0,
        "supportsArabic": arabic_pct >= 80.0,
        "supportsLatin": latin_pct >= 90.0,
        "shapingVerified": False,
        "shapingNote": "Glyph coverage and GSUB/GPOS presence do NOT prove correct Persian shaping; inspect visually in Font Studio.",
    }


def classify_font(entry: dict[str, Any]) -> tuple[str, list[str]]:
    tags: list[str] = []
    if entry["isVariable"]:
        tags.append("variable-fonts")
    if entry["format"] == "fon" or entry.get("parseError"):
        return "unclassified", sorted(set(tags + ["unclassified"]))

    cov = entry["coverage"]
    blob = f"{entry['typographicFamily']} {entry['family']} {entry['fullName']} {entry['filename']}"
    if cov["supportsArabic"] or cov["arabicBlockCount"] >= 20:
        if DISPLAY_HINT_RE.search(blob):
            tags.append("display")
        tags.append("persian-arabic")
        return "persian-arabic", sorted(set(tags))
    if not cov["supportsLatin"]:
        return "unclassified", sorted(set(tags + ["unclassified", "non-latin-or-symbol"]))
    if entry.get("isFixedPitch") or entry.get("panoseProportion") == 9 or MONO_HINT_RE.search(blob):
        return "monospace", sorted(set(tags + ["monospace"]))
    if DISPLAY_HINT_RE.search(blob) or entry.get("sFamilyClassMajor") in (9, 10):
        return "display", sorted(set(tags + ["display"]))
    if SERIF_HINT_RE.search(blob) or entry.get("sFamilyClassMajor") in (1, 2, 3, 4, 5, 7):
        return "latin-serif", sorted(set(tags + ["latin-serif"]))
    if SANS_HINT_RE.search(blob) or entry.get("sFamilyClassMajor") == 8:
        return "latin-sans-serif", sorted(set(tags + ["latin-sans-serif"]))
    return "latin-sans-serif", sorted(set(tags + ["latin-sans-serif", "heuristic-default"]))


def make_error_entry(
    path: Path,
    rel_path: str,
    file_hash: str,
    file_size: int,
    error_msg: str,
    ttc_index: int | None,
) -> dict[str, Any]:
    entry_id = hashlib.sha1(f"{rel_path}#{ttc_index}".encode("utf-8")).hexdigest()[:12]
    return {
        "id": entry_id,
        "filename": path.name,
        "relativePath": rel_path,
        "ttcIndex": ttc_index,
        "format": path.suffix.lower().lstrip("."),
        "outlineFormat": "unknown",
        "sizeBytes": file_size,
        "sha256": file_hash,
        "family": path.stem,
        "typographicFamily": path.stem,
        "subfamily": "Unknown",
        "typographicSubfamily": "Unknown",
        "fullName": path.stem,
        "postScriptName": "",
        "version": "",
        "manufacturer": "",
        "designer": "",
        "weightClass": None,
        "weightName": "Unknown",
        "isItalic": False,
        "isBold": False,
        "isFixedPitch": False,
        "isVariable": False,
        "variableAxes": [],
        "openType": {
            "hasGSUB": False, "hasGPOS": False, "hasArabScript": False,
            "hasFarsiLang": False, "scripts": [], "langSystems": [],
            "gsubFeatures": [], "gposFeatures": [], "featureCount": 0,
            "arabShapingFeatures": [],
        },
        "coverage": {
            "totalCodepoints": 0, "persianSpecificCount": 0, "persianSpecificTotal": 6,
            "persianSpecificMissing": [chr(c) for c in PERSIAN_SPECIFIC],
            "persianSpecificPct": 0.0, "arabicCorePct": 0.0,
            "arabicFallbackYehKafCount": 0, "arabicBlockCount": 0,
            "persianDigitsCount": 0, "persianDigitsPct": 0.0,
            "arabicIndicDigitsCount": 0, "hasZWNJ": False, "hasZWJ": False,
            "hasPersianComma": False, "hasPersianSemicolon": False,
            "hasPersianQuestionMark": False, "hasGuillemets": False,
            "latinBasicPct": 0.0, "latinExtendedPct": 0.0,
            "supportsPersian": False, "supportsArabic": False, "supportsLatin": False,
            "shapingVerified": False,
            "shapingNote": f"Could not parse font safely: {error_msg}",
        },
        "license": {
            "status": "unknown",
            "legalVerification": "not-verified-by-tool",
            "reason": f"Malformed or unreadable font file ({error_msg}).",
            "copyright": "", "trademark": "", "licenseDescription": "",
            "licenseUrl": "", "fsType": None, "embeddingFlags": [],
        },
        "hasFaNumHint": False,
        "browserPreviewable": False,
        "parseError": error_msg,
        "category": "unclassified",
        "tags": ["unclassified", "parse-error"],
    }


def extract_single_ttfont(
    tt: TTFont, path: Path, rel_path: str, file_hash: str, file_size: int, ttc_index: int | None
) -> dict[str, Any]:
    name_tbl = tt["name"] if "name" in tt else None
    os2_tbl = tt["OS/2"] if "OS/2" in tt else None
    head_tbl = tt["head"] if "head" in tt else None
    post_tbl = tt["post"] if "post" in tt else None

    legacy_family = get_name_id(name_tbl, 1)
    typographic_family = get_name_id(name_tbl, 16) or legacy_family
    legacy_subfamily = get_name_id(name_tbl, 2)
    typographic_subfamily = get_name_id(name_tbl, 17) or legacy_subfamily
    full_name = get_name_id(name_tbl, 4) or f"{typographic_family} {typographic_subfamily}".strip()
    ps_name = get_name_id(name_tbl, 6)

    weight_class = int(os2_tbl.usWeightClass) if os2_tbl is not None and hasattr(os2_tbl, "usWeightClass") else 400
    mac_style = int(head_tbl.macStyle) if head_tbl is not None and hasattr(head_tbl, "macStyle") else 0
    fs_selection = int(os2_tbl.fsSelection) if os2_tbl is not None and hasattr(os2_tbl, "fsSelection") else 0
    is_italic = bool((mac_style & 0x02) or (fs_selection & 0x01) or re.search(r"italic|oblique", f"{legacy_subfamily} {typographic_subfamily}", re.IGNORECASE))
    is_bold = bool((mac_style & 0x01) or (fs_selection & 0x20) or weight_class >= 600)
    is_fixed_pitch = bool(post_tbl.isFixedPitch) if post_tbl is not None and hasattr(post_tbl, "isFixedPitch") else False

    panose_proportion = None
    s_family_class_major = None
    if os2_tbl is not None:
        if hasattr(os2_tbl, "panose"):
            try:
                panose_proportion = int(os2_tbl.panose.bProportion)
            except Exception:
                pass
        if hasattr(os2_tbl, "sFamilyClass"):
            try:
                s_family_class_major = (int(os2_tbl.sFamilyClass) >> 8) & 0xFF
            except Exception:
                pass

    axes = extract_variable_axes(tt)
    ext = path.suffix.lower().lstrip(".")
    glyph_format = "cff2" if "CFF2" in tt else "cff" if "CFF " in tt else "glyf" if "glyf" in tt else "other"
    entry_id = hashlib.sha1(f"{rel_path}#{ttc_index if ttc_index is not None else 0}".encode("utf-8")).hexdigest()[:12]

    entry: dict[str, Any] = {
        "id": entry_id,
        "filename": path.name,
        "relativePath": rel_path,
        "ttcIndex": ttc_index,
        "format": ext,
        "outlineFormat": glyph_format,
        "sizeBytes": file_size,
        "sha256": file_hash,
        "family": legacy_family or path.stem,
        "typographicFamily": typographic_family or legacy_family or path.stem,
        "subfamily": legacy_subfamily or "Regular",
        "typographicSubfamily": typographic_subfamily or legacy_subfamily or "Regular",
        "fullName": full_name or path.stem,
        "postScriptName": ps_name,
        "version": get_name_id(name_tbl, 5),
        "manufacturer": get_name_id(name_tbl, 8),
        "designer": get_name_id(name_tbl, 9),
        "weightClass": weight_class,
        "weightName": weight_label(weight_class),
        "isItalic": is_italic,
        "isBold": is_bold,
        "isFixedPitch": is_fixed_pitch,
        "isVariable": len(axes) > 0,
        "variableAxes": axes,
        "panoseProportion": panose_proportion,
        "sFamilyClassMajor": s_family_class_major,
        "openType": extract_ot_tables(tt),
        "coverage": extract_coverage(tt),
        "license": extract_license(path.name, name_tbl, os2_tbl),
        "hasFaNumHint": bool(re.search(r"(fanum|-fd\b|_fd\b|farsinum)", path.name, re.IGNORECASE)),
        "browserPreviewable": ext in {"ttf", "otf", "woff", "woff2"} and ttc_index is None,
        "parseError": None,
    }
    primary_cat, tags = classify_font(entry)
    entry["category"] = primary_cat
    entry["tags"] = tags
    return entry


def build_entries(path: Path, base_dir: Path, source_prefix: str) -> list[dict[str, Any]]:
    rel_inside = str(path.relative_to(base_dir)).replace("\\", "/")
    rel_path = f"{source_prefix}/{rel_inside}" if source_prefix else rel_inside
    file_size = path.stat().st_size
    file_hash = sha256_file(path)
    ext = path.suffix.lower()

    if ext in LEGACY_EXTENSIONS:
        entry = make_error_entry(path, rel_path, file_hash, file_size, "Legacy bitmap .fon font (not supported in browsers)", None)
        entry["parseError"] = None
        entry["outlineFormat"] = "bitmap"
        entry["tags"] = ["unclassified", "legacy-bitmap"]
        return [entry]

    if ext == ".ttc":
        coll = None
        entries: list[dict[str, Any]] = []
        try:
            coll = TTCollection(str(path), lazy=True)
            for idx, tt in enumerate(coll.fonts):
                try:
                    entries.append(extract_single_ttfont(tt, path, rel_path, file_hash, file_size, ttc_index=idx))
                except Exception as exc:
                    entries.append(make_error_entry(path, rel_path, file_hash, file_size, f"TTC[{idx}]: {exc}", idx))
            return entries
        except Exception as exc:
            return [make_error_entry(path, rel_path, file_hash, file_size, f"TTC error: {exc}", None)]
        finally:
            if coll is not None:
                for tt in coll.fonts:
                    try:
                        tt.close()
                    except Exception:
                        pass

    try:
        with TTFont(str(path), lazy=True) as tt:
            return [extract_single_ttfont(tt, path, rel_path, file_hash, file_size, ttc_index=None)]
    except Exception as exc:
        return [make_error_entry(path, rel_path, file_hash, file_size, str(exc), None)]


def scan_directories(font_dirs: list[tuple[Path, str]], output_dir: Path) -> dict[str, Any]:
    output_dir.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, Any]] = []
    file_hash_map: dict[str, list[dict[str, Any]]] = defaultdict(list)
    total_files = 0
    total_bytes = 0

    for root_dir, prefix in font_dirs:
        if not root_dir.exists() or not root_dir.is_dir():
            continue
        all_files = sorted(p for p in root_dir.rglob("*") if p.is_file() and p.suffix.lower() in (FONT_EXTENSIONS | LEGACY_EXTENSIONS))
        for path in all_files:
            total_files += 1
            total_bytes += path.stat().st_size
            f_entries = build_entries(path, root_dir, prefix)
            entries.extend(f_entries)
            file_hash_map[f_entries[0]["sha256"]].append({
                "filename": path.name,
                "relativePath": f_entries[0]["relativePath"],
                "sizeBytes": path.stat().st_size,
                "subfontCount": len(f_entries),
                "family": f_entries[0]["typographicFamily"],
            })

    # Exact SHA-256 duplicates
    exact_dupes: list[dict[str, Any]] = []
    reclaimable = 0
    exact_paths: set[str] = set()
    for sha, files in file_hash_map.items():
        if len(files) > 1:
            reclaim = sum(c["sizeBytes"] for c in files[1:])
            reclaimable += reclaim
            for f in files:
                exact_paths.add(f["relativePath"])
            exact_dupes.append({
                "sha256": sha,
                "count": len(files),
                "reclaimableBytes": reclaim,
                "primary": files[0],
                "copies": files[1:],
            })
    exact_dupes.sort(key=lambda g: g["reclaimableBytes"], reverse=True)

    # Logical duplicates
    logical_raw: dict[tuple[str, int | None, bool], list[dict[str, Any]]] = defaultdict(list)
    for e in entries:
        e["isExactDuplicateFile"] = e["relativePath"] in exact_paths
        key = (e["typographicFamily"].strip().lower(), e["weightClass"], e["isItalic"])
        logical_raw[key].append(e)

    logical_dupes: list[dict[str, Any]] = []
    logical_paths: set[str] = set()
    for (fam, w, it), items in logical_raw.items():
        unique_hashes = {m["sha256"] for m in items}
        if len(items) > 1 and len(unique_hashes) > 1:
            for m in items:
                logical_paths.add(m["relativePath"])
            logical_dupes.append({
                "key": f"{fam}|{w}|{'italic' if it else 'normal'}",
                "family": items[0]["typographicFamily"],
                "weightClass": w,
                "weightName": weight_label(w),
                "isItalic": it,
                "distinctFiles": len(unique_hashes),
                "members": [
                    {
                        "relativePath": m["relativePath"],
                        "filename": m["filename"],
                        "format": m["format"],
                        "sizeBytes": m["sizeBytes"],
                        "persianSpecificPct": m["coverage"]["persianSpecificPct"],
                    }
                    for m in items
                ],
            })
    for e in entries:
        e["isPotentialLogicalDuplicate"] = e["relativePath"] in logical_paths

    cat_counts = Counter(e["category"] for e in entries)
    format_counts = Counter(e["format"] for e in entries)
    lic_counts = Counter(e["license"]["status"] for e in entries)
    families = sorted({e["typographicFamily"] for e in entries})
    variable_entries = [e for e in entries if e["isVariable"]]
    persian_ready = [e for e in entries if e["coverage"]["supportsPersian"]]
    parse_errors = [e for e in entries if e["parseError"]]

    generated_at = dt.datetime.now(dt.timezone.utc).isoformat()
    sorted_fonts = sorted(entries, key=lambda e: (e["typographicFamily"].lower(), e["weightClass"] or 999, e["isItalic"], e["filename"].lower()))

    inventory = {
        "schemaVersion": "1.0.0",
        "generatedAt": generated_at,
        "extractor": "fontTools",
        "stats": {
            "totalFiles": total_files,
            "totalFontEntries": len(entries),
            "totalFamilies": len(families),
            "totalSizeBytes": total_bytes,
            "totalSizeMB": round(total_bytes / (1024 * 1024), 2),
            "variableFontEntries": len(variable_entries),
            "persianCompleteEntries": len(persian_ready),
            "persianWithPersianDigits": sum(1 for e in persian_ready if e["coverage"]["persianDigitsPct"] == 100.0),
            "persianWithZWNJ": sum(1 for e in persian_ready if e["coverage"]["hasZWNJ"]),
            "persianWithGSUBArab": sum(1 for e in persian_ready if e["openType"]["hasArabScript"]),
            "exactDuplicateGroups": len(exact_dupes),
            "reclaimableDuplicateMB": round(reclaimable / (1024 * 1024), 2),
            "logicalDuplicateGroups": len(logical_dupes),
            "parseErrors": len(parse_errors),
            "byCategory": dict(cat_counts),
            "byFormat": dict(format_counts),
            "byLicenseStatus": dict(lic_counts),
        },
        "disclaimer": {
            "shaping": "Glyph coverage and GSUB/GPOS metadata do NOT prove correct Persian shaping. Always inspect visually.",
            "licensing": "Embedded font metadata is NOT legal proof of commercial or redistribution rights.",
        },
        "fonts": sorted_fonts,
    }

    (output_dir / "font-inventory.json").write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding="utf-8")

    csv_cols = [
        "id", "filename", "relativePath", "format", "sizeBytes", "sha256",
        "typographicFamily", "typographicSubfamily", "postScriptName",
        "weightClass", "weightName", "isItalic", "isVariable", "category",
        "persianSpecificPct", "arabicCorePct", "persianDigitsPct", "hasZWNJ",
        "latinBasicPct", "hasGSUB", "hasGPOS", "hasArabScript", "hasFarsiLang",
        "shapingVerified", "licenseStatus", "isExactDuplicateFile", "parseError",
    ]
    with (output_dir / "font-inventory.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=csv_cols)
        writer.writeheader()
        for e in sorted_fonts:
            writer.writerow({
                "id": e["id"], "filename": e["filename"], "relativePath": e["relativePath"],
                "format": e["format"], "sizeBytes": e["sizeBytes"], "sha256": e["sha256"],
                "typographicFamily": e["typographicFamily"], "typographicSubfamily": e["typographicSubfamily"],
                "postScriptName": e["postScriptName"], "weightClass": "" if e["weightClass"] is None else e["weightClass"],
                "weightName": e["weightName"], "isItalic": e["isItalic"], "isVariable": e["isVariable"],
                "category": e["category"], "persianSpecificPct": e["coverage"]["persianSpecificPct"],
                "arabicCorePct": e["coverage"]["arabicCorePct"], "persianDigitsPct": e["coverage"]["persianDigitsPct"],
                "hasZWNJ": e["coverage"]["hasZWNJ"], "latinBasicPct": e["coverage"]["latinBasicPct"],
                "hasGSUB": e["openType"]["hasGSUB"], "hasGPOS": e["openType"]["hasGPOS"],
                "hasArabScript": e["openType"]["hasArabScript"], "hasFarsiLang": e["openType"]["hasFarsiLang"],
                "shapingVerified": e["coverage"]["shapingVerified"], "licenseStatus": e["license"]["status"],
                "isExactDuplicateFile": e["isExactDuplicateFile"], "parseError": e["parseError"] or "",
            })

    dup_payload = {
        "generatedAt": generated_at,
        "exactDuplicateGroupsCount": len(exact_dupes),
        "reclaimableMB": round(reclaimable / (1024 * 1024), 2),
        "logicalDuplicateGroupsCount": len(logical_dupes),
        "exactDuplicates": exact_dupes,
        "logicalDuplicates": logical_dupes,
    }
    (output_dir / "duplicate-report.json").write_text(json.dumps(dup_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Classification summary
    class_summary: dict[str, Any] = {}
    for cat in ("persian-arabic", "latin-sans-serif", "latin-serif", "display", "monospace", "variable-fonts", "unclassified"):
        subset = variable_entries if cat == "variable-fonts" else [e for e in entries if e["category"] == cat]
        fams = sorted({e["typographicFamily"] for e in subset})
        class_summary[cat] = {
            "entryCount": len(subset),
            "familyCount": len(fams),
            "sampleFamilies": fams[:20],
        }
    (output_dir / "classification-report.json").write_text(
        json.dumps({"generatedAt": generated_at, "categories": class_summary, "byLicenseStatus": dict(lic_counts)}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return inventory


def main() -> int:
    parser = argparse.ArgumentParser(description="CodeNomad Font Studio read-only FontTools scanner.")
    parser.add_argument("--fonts-dir", action="append", default=[], help="Directory to scan (repeatable). Defaults to data/user-fonts and sample-fonts.")
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR), help="Directory to write report files.")
    args = parser.parse_args()

    output_dir = Path(args.output_dir).resolve()
    if args.fonts_dir:
        targets: list[tuple[Path, str]] = []
        for idx, raw in enumerate(args.fonts_dir):
            p = Path(raw).resolve()
            targets.append((p, p.name if len(args.fonts_dir) > 1 else ""))
    else:
        targets = [
            (DEFAULT_FONTS_DIR, "user-fonts"),
            (PROJECT_ROOT / "sample-fonts", "sample-fonts"),
        ]

    inv = scan_directories(targets, output_dir)
    s = inv["stats"]
    print(f"Scan complete: {s['totalFiles']} files, {s['totalFontEntries']} faces, {s['totalFamilies']} families, {s['parseErrors']} parse errors.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
