/* CodeNomad Font Studio v0.1.0 — Local-first, zero external requests, lazy FontFace loader */
(() => {
  const PAGE_SIZE = 24;
  const MAX_COMPARE = 4;

  const SAMPLE_PRESETS = [
    { label: "FA: هنر ترکیب رنگ‌ها", text: "هنر ترکیب رنگ‌ها", dir: "rtl" },
    { label: "FA: اقتصاد در نقطه عطف", text: "اقتصاد در نقطه عطف", dir: "rtl" },
    { label: "FA: از ایده تا اجرا", text: "از ایده تا اجرا", dir: "rtl" },
    { label: "FA: هوش مصنوعی چگونه یاد می‌گیرد؟", text: "هوش مصنوعی چگونه یاد می‌گیرد؟", dir: "rtl" },
    { label: "FA: هر داستان از یک کشمکش آغاز می‌شود.", text: "هر داستان از یک کشمکش آغاز می‌شود.", dir: "rtl" },
    { label: "FA: استراتژی، هویت و رشد", text: "استراتژی، هویت و رشد", dir: "rtl" },
    { label: "FA: یادگیری ماشین و شبکه‌های عصبی", text: "یادگیری ماشین و شبکه‌های عصبی", dir: "rtl" },
    { label: "FA: رشد ۲۵ درصدی در سال ۲۰۲۶", text: "رشد ۲۵ درصدی در سال ۲۰۲۶", dir: "rtl" },
    { label: "Shaping QA: حروف + نیم‌فاصله + لا", text: "می‌توانیم گرافیک حرفه‌ای بسازیم — پ چ ژ گ ک ی — لا، لأ، لإ — ۰۱۲۳۴۵۶۷۸۹", dir: "rtl" },
    { label: "Mixed RTL/LTR: Strategy / Identity", text: "سیستم Faraz Studio / Cobalt Grid — رشد +۱۴۲٪ در Q4 2026", dir: "rtl" },
    { label: "EN Display: Strategy / Identity / Growth", text: "Strategy / Identity / Growth — Precision Motion 0123456789", dir: "ltr" },
    { label: "EN Math: a = σ(Wx + b)", text: "a = σ(Wx + b) · 0.82 / 72.4% · #0057FF · RGB(0, 87, 255)", dir: "ltr" },
  ];

  const CATEGORY_LABELS = {
    all: "All",
    "persian-arabic": "Persian & Arabic",
    "latin-sans-serif": "Latin Sans",
    "latin-serif": "Latin Serif",
    display: "Display",
    monospace: "Monospace",
    "variable-fonts": "Variable",
    unclassified: "Unclassified",
  };

  const state = {
    inventory: { stats: { totalFiles: 0, totalFontEntries: 0, totalFamilies: 0, byLicenseStatus: {} }, fonts: [] },
    duplicates: { exactDuplicates: [], logicalDuplicates: [] },
    classification: { categories: {} },
    brandsDoc: { brands: {} },
    studioState: { favorites: [], shortlists: { "Default Shortlist": [] }, onboardingDismissed: false },
    activeTab: "catalog",
    activeBrandId: null,
    category: "all",
    page: 1,
    viewMode: "grid",
    compareIds: [],
    axisOverrides: {},
    loadedFonts: new Map(),
  };

  const $ = (id) => document.getElementById(id);

  const escapeHtml = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const formatBytes = (b) => (!b ? "0 B" : b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`);

  const toast = (msg, isErr = false) => {
    const el = $("toast");
    el.textContent = msg;
    el.style.background = isErr ? "#dc2626" : "";
    el.style.color = isErr ? "#fff" : "";
    el.classList.remove("hidden");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add("hidden"), 2800);
  };

  const switchTab = (target) => {
    state.activeTab = target;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === target));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${target}`));
    if (target === "compare") renderCompare();
    if (target === "brands") renderBrandLab();
    if (target === "reports") renderReports();
  };

  const getFontById = (id) => state.inventory.fonts.find((f) => f.id === id) || null;
  const getFontByPath = (p) => (p ? state.inventory.fonts.find((f) => f.relativePath === p && f.ttcIndex === null) || null : null);

  const loadLocalFont = (relPath) => {
    if (!relPath) return Promise.resolve({ familyName: null, error: "Unassigned" });
    if (state.loadedFonts.has(relPath)) return state.loadedFonts.get(relPath);
    const cssName = `CNFS_${relPath.replace(/[^a-zA-Z0-9]/g, "_")}`;
    const url = `/api/font?path=${encodeURIComponent(relPath)}`;
    const p = (async () => {
      try {
        const ff = new FontFace(cssName, `url("${url}")`);
        await ff.load();
        document.fonts.add(ff);
        return { familyName: cssName, error: null };
      } catch (err) {
        return { familyName: null, error: `Font failed to load (${err?.message || "error"}). No silent fallback substituted.` };
      }
    })();
    state.loadedFonts.set(relPath, p);
    return p;
  };

  const getSurfaceOptions = () => {
    const base = {
      auto: null,
      light: { bg: "#FAF8F4", fg: "#121316", muted: "#5C6069", accent: "#0057FF" },
      dark: { bg: "#111318", fg: "#F3F5F8", muted: "#98A0B3", accent: "#0057FF" },
    };
    Object.values(state.brandsDoc.brands || {}).forEach((b) => {
      base[b.id] = { bg: b.palette.background, fg: b.palette.text, muted: b.palette.muted, accent: b.palette.accent };
    });
    return base;
  };

  const getPreviewSettings = () => {
    const custom = $("custom-preview-text").value.trim();
    const preset = SAMPLE_PRESETS[Number($("sample-preset").value || 0)] || SAMPLE_PRESETS[0];
    const surfaces = getSurfaceOptions();
    const key = $("preview-surface").value || "auto";
    const surface =
      key === "auto"
        ? document.documentElement.dataset.theme === "light"
          ? surfaces.light
          : surfaces.dark
        : surfaces[key] || surfaces.dark;
    return {
      text: custom || preset.text,
      dir: $("dir-select").value,
      fontSize: Number($("size-slider").value),
      lineHeight: Number($("lh-slider").value),
      roleMode: $("preview-role-mode").value,
      surface,
    };
  };

  const refreshBrandDropdowns = () => {
    const brands = Object.values(state.brandsDoc.brands || {});
    if (!state.activeBrandId || !state.brandsDoc.brands[state.activeBrandId]) {
      state.activeBrandId = brands[0]?.id || null;
    }
    const assignSel = $("assign-brand-select");
    assignSel.innerHTML = brands.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join("");
    if (state.activeBrandId) assignSel.value = state.activeBrandId;

    const surfSel = $("preview-surface");
    const cur = surfSel.value || "auto";
    surfSel.innerHTML =
      `<option value="auto">Theme Bg</option><option value="light">Light Paper</option><option value="dark">Deep Dark</option>` +
      brands.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name)}</option>`).join("");
    if ([...surfSel.options].some((o) => o.value === cur)) surfSel.value = cur;
  };

  const refreshShortlists = () => {
    const sel = $("shortlist-filter");
    const cur = sel.value;
    const names = Object.keys(state.studioState.shortlists || {});
    sel.innerHTML = `<option value="all">All fonts</option>` + names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)} (${state.studioState.shortlists[n].length})</option>`).join("");
    if (names.includes(cur)) sel.value = cur;
  };

  const persistState = async () => {
    const res = await fetch("/api/studio-state", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state.studioState),
    });
    if (!res.ok) toast("Failed to save studio state.", true);
  };

  const renderStatsStrip = () => {
    const s = state.inventory.stats || {};
    $("stats-strip").innerHTML = `
      <span>Files: <strong>${s.totalFiles || 0}</strong> (${s.totalSizeMB || 0} MB)</span>
      <span>Faces: <strong>${s.totalFontEntries || 0}</strong></span>
      <span>Families: <strong>${s.totalFamilies || 0}</strong></span>
      <span>Persian-complete: <strong>${s.persianCompleteEntries || 0}</strong></span>
      <span>Variable: <strong>${s.variableFontEntries || 0}</strong></span>
      <span>Exact Dups: <strong>${s.exactDuplicateGroups || 0}</strong></span>
      <span>Metadata: <strong>${s.byLicenseStatus?.["open-notice"] || 0} open-notice</strong> / <strong>${s.byLicenseStatus?.unknown || 0} unknown</strong> / <strong>${s.byLicenseStatus?.restricted || 0} restricted</strong></span>
    `;
    const showOnboarding = !state.studioState.onboardingDismissed && (s.totalFiles || 0) === 0;
    $("onboarding-banner").classList.toggle("hidden", !showOnboarding);
  };

  const renderBadges = (e) => {
    const lic = e.license?.status || "unknown";
    const licCls = lic === "open-notice" ? "badge-ok" : lic === "restricted" ? "badge-danger" : "badge-warn";
    const list = [
      `<span class="badge ${licCls}" title="${escapeHtml(e.license?.reason || "")}">lic:${lic}</span>`,
      `<span class="badge">${escapeHtml(e.format.toUpperCase())}</span>`,
      `<span class="badge">${e.weightClass ?? "?"} ${escapeHtml(e.weightName)}</span>`,
    ];
    if (e.isVariable) list.push(`<span class="badge badge-var">VF</span>`);
    if (e.coverage?.supportsPersian) list.push(`<span class="badge badge-ok" title="Coverage only — shaping NOT auto-verified">FA 6/6</span>`);
    if (e.coverage?.persianDigitsPct === 100) list.push(`<span class="badge">۰-۹</span>`);
    if (e.coverage?.hasZWNJ) list.push(`<span class="badge">ZWNJ</span>`);
    if (e.openType?.hasArabScript) list.push(`<span class="badge">GSUB:arab</span>`);
    if (e.isExactDuplicateFile) list.push(`<span class="badge badge-danger">EXACT-DUP</span>`);
    if (e.parseError) list.push(`<span class="badge badge-danger">ERR</span>`);
    return list.join("");
  };

  const getFiltered = () => {
    const q = $("search-input").value.trim().toLowerCase();
    const w = $("weight-filter").value;
    const lic = $("license-filter").value;
    const sl = $("shortlist-filter").value;
    const favs = new Set(state.studioState.favorites || []);
    const slSet = sl !== "all" ? new Set(state.studioState.shortlists[sl] || []) : null;

    return state.inventory.fonts.filter((f) => {
      if (state.category === "variable-fonts" && !f.isVariable) return false;
      else if (state.category !== "all" && state.category !== "variable-fonts" && f.category !== state.category) return false;
      if (w !== "all" && String(f.weightClass) !== w) return false;
      if (lic !== "all" && f.license?.status !== lic) return false;
      if ($("flt-persian").checked && !f.coverage?.supportsPersian) return false;
      if ($("flt-fa-digits").checked && f.coverage?.persianDigitsPct !== 100) return false;
      if ($("flt-zwnj").checked && !f.coverage?.hasZWNJ) return false;
      if ($("flt-gsub-arab").checked && !f.openType?.hasArabScript) return false;
      if ($("flt-latin").checked && !f.coverage?.supportsLatin) return false;
      if ($("flt-variable").checked && !f.isVariable) return false;
      if ($("flt-previewable").checked && !f.browserPreviewable) return false;
      if ($("flt-exact-dupe").checked && !f.isExactDuplicateFile) return false;
      if ($("flt-favorites").checked && !favs.has(f.id)) return false;
      if (slSet && !slSet.has(f.id)) return false;
      if (q && !`${f.typographicFamily} ${f.family} ${f.fullName} ${f.postScriptName} ${f.filename}`.toLowerCase().includes(q)) return false;
      return true;
    });
  };

  const renderSpecimen = (entry, preview, familyCss) => {
    const ov = state.axisOverrides[entry.id] || {};
    const fvs = entry.isVariable && entry.variableAxes?.length
      ? `font-variation-settings:${entry.variableAxes.map((a) => `"${a.tag}" ${ov[a.tag] ?? a.default}`).join(", ")};`
      : "";
    const style = `font-family:'${familyCss}', 'DO_NOT_FALLBACK'; ${fvs}`;
    if (preview.roleMode === "specimen") {
      return `
        <div dir="${preview.dir}" style="${style} font-size:${Math.min(preview.fontSize, 42)}px; line-height:${preview.lineHeight};">${escapeHtml(preview.text)}</div>
        <div dir="${preview.dir}" style="${style} font-size:15px; line-height:1.6;">می‌توانیم گرافیک حرفه‌ای بسازیم — هر داستان از یک کشمکش آغاز می‌شود.</div>
        <div dir="${preview.dir}" style="${style} font-size:12px; color:${preview.surface.muted};">زیرنویس نمونه · Strategy / Identity / Growth</div>
        <div dir="ltr" style="${style} font-size:15px; color:${preview.surface.accent};">۰۱۲۳۴۵۶۷۸۹ · 0123456789 · +۲۵٪ · #0057FF</div>
      `;
    }
    return `<div dir="${preview.dir}" style="${style} font-size:${preview.fontSize}px; line-height:${preview.lineHeight};">${escapeHtml(preview.text)}</div>`;
  };

  const attachPreview = (el, entry, preview) => {
    if (!entry.browserPreviewable) {
      el.innerHTML = `<div class="font-preview-error">Format ${escapeHtml(entry.format.toUpperCase())} cannot be previewed directly in browser.</div>`;
      return;
    }
    el.innerHTML = `<span class="font-sub">Loading local font…</span>`;
    loadLocalFont(entry.relativePath).then((res) => {
      if (!el.isConnected) return;
      el.innerHTML = res.error ? `<div class="font-preview-error">${escapeHtml(res.error)}</div>` : renderSpecimen(entry, preview, res.familyName);
    });
  };

  const renderCatalog = () => {
    const grid = $("font-grid");
    grid.className = `font-grid view-${state.viewMode}`;
    grid.innerHTML = "";
    $("pagination").innerHTML = "";

    if (state.inventory.fonts.length === 0) {
      $("catalog-meta").textContent = "Library empty — 0 fonts indexed.";
      grid.innerHTML = `
        <div class="empty-state">
          <h3>Your local font library is empty</h3>
          <p>CodeNomad Font Studio never bundles proprietary or unverified fonts. Import licensed <code>.ttf</code>, <code>.otf</code>, <code>.woff</code>, or <code>.woff2</code> files to analyze Persian/Arabic glyph coverage, variable axes, and duplicates.</p>
          <button class="btn btn-primary" id="empty-import-btn">Import Local Fonts →</button>
        </div>
      `;
      $("empty-import-btn").onclick = () => switchTab("import");
      return;
    }

    const filtered = getFiltered();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);
    const preview = getPreviewSettings();
    const grouped = $("group-by-family").checked;
    $("catalog-meta").textContent = `Showing ${slice.length ? start + 1 : 0}–${Math.min(start + PAGE_SIZE, filtered.length)} of ${filtered.length} faces (${state.loadedFonts.size} cached).`;

    if (!slice.length) {
      grid.innerHTML = `<div class="kpi-card">No fonts match your filters.</div>`;
      return;
    }

    let lastFam = null;
    slice.forEach((entry) => {
      if (grouped && entry.typographicFamily !== lastFam) {
        lastFam = entry.typographicFamily;
        const h = document.createElement("div");
        h.className = "family-group-header";
        h.innerHTML = `<span>${escapeHtml(lastFam)}</span><span class="badge">${filtered.filter((x) => x.typographicFamily === lastFam).length}</span>`;
        grid.appendChild(h);
      }
      const isFav = (state.studioState.favorites || []).includes(entry.id);
      const inCmp = state.compareIds.includes(entry.id);
      const card = document.createElement("article");
      card.className = "font-card";
      card.innerHTML = `
        <div class="font-card-head">
          <div>
            <div class="font-title">${escapeHtml(entry.typographicFamily)} — ${escapeHtml(entry.typographicSubfamily)}</div>
            <div class="font-sub">${escapeHtml(entry.filename)} · ${formatBytes(entry.sizeBytes)}</div>
          </div>
          <button class="btn btn-small fav-btn ${isFav ? "active" : ""}">${isFav ? "★" : "☆"}</button>
        </div>
        <div class="card-badges">${renderBadges(entry)}</div>
        <div class="font-preview-box" style="background:${preview.surface.bg}; color:${preview.surface.fg};"></div>
      `;
      const pbox = card.querySelector(".font-preview-box");
      attachPreview(pbox, entry, preview);

      if (entry.isVariable && entry.variableAxes?.length) {
        const axRow = document.createElement("div");
        axRow.className = "var-axis-row";
        entry.variableAxes.forEach((a) => {
          const v = state.axisOverrides[entry.id]?.[a.tag] ?? a.default;
          const lbl = document.createElement("label");
          lbl.innerHTML = `<span>${escapeHtml(a.tag)}</span><input type="range" min="${a.min}" max="${a.max}" step="${a.max - a.min > 20 ? 1 : 0.1}" value="${v}" /><span>${v}</span>`;
          const inp = lbl.querySelector("input");
          const out = lbl.querySelectorAll("span")[1];
          inp.oninput = () => {
            state.axisOverrides[entry.id] = state.axisOverrides[entry.id] || {};
            state.axisOverrides[entry.id][a.tag] = Number(inp.value);
            out.textContent = inp.value;
            loadLocalFont(entry.relativePath).then((r) => { if (!r.error) pbox.innerHTML = renderSpecimen(entry, getPreviewSettings(), r.familyName); });
          };
          axRow.appendChild(lbl);
        });
        card.appendChild(axRow);
      }

      const actions = document.createElement("div");
      actions.className = "font-card-actions";
      const slNames = Object.keys(state.studioState.shortlists || {});
      actions.innerHTML = `
        <div class="inline-row">
          <button class="btn btn-small cmp-btn ${inCmp ? "active" : ""}">${inCmp ? "In Compare" : "+ Compare"}</button>
          <select class="sl-add" style="width:auto; padding:3px 6px;"><option value="">+ Shortlist…</option>${slNames.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("")}</select>
        </div>
        <button class="btn btn-small assign-btn">Assign →</button>
      `;
      card.querySelector(".fav-btn").onclick = async () => {
        const s = new Set(state.studioState.favorites || []);
        if (s.has(entry.id)) s.delete(entry.id);
        else s.add(entry.id);
        state.studioState.favorites = [...s];
        await persistState();
        renderCatalog();
      };
      actions.querySelector(".cmp-btn").onclick = () => {
        if (state.compareIds.includes(entry.id)) state.compareIds = state.compareIds.filter((x) => x !== entry.id);
        else if (state.compareIds.length >= MAX_COMPARE) return toast(`Max ${MAX_COMPARE} fonts in Compare.`, true);
        else state.compareIds.push(entry.id);
        $("compare-count").textContent = String(state.compareIds.length);
        renderCatalog();
      };
      actions.querySelector(".sl-add").onchange = async (ev) => {
        const name = ev.target.value;
        if (!name) return;
        const arr = state.studioState.shortlists[name] || [];
        if (!arr.includes(entry.id)) arr.push(entry.id);
        state.studioState.shortlists[name] = arr;
        await persistState();
        refreshShortlists();
        toast(`Added to "${name}".`);
        ev.target.value = "";
      };
      actions.querySelector(".assign-btn").onclick = async () => {
        const bid = $("assign-brand-select").value;
        const role = $("assign-role-select").value;
        const brand = state.brandsDoc.brands[bid];
        if (!brand) return;
        brand.roles[role] = { ...brand.roles[role], family: entry.typographicFamily, relativePath: entry.relativePath, weight: entry.weightClass || 400, style: entry.isItalic ? "italic" : "normal" };
        await fetch(`/api/brands/${encodeURIComponent(bid)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(brand) });
        toast(`Assigned ${entry.typographicFamily} → ${brand.name}.${role}`);
      };
      card.appendChild(actions);
      grid.appendChild(card);
    });

    if (totalPages > 1) {
      const pg = $("pagination");
      const prev = Object.assign(document.createElement("button"), { className: "btn btn-small", textContent: "← Prev", disabled: state.page <= 1 });
      prev.onclick = () => { state.page--; renderCatalog(); };
      const next = Object.assign(document.createElement("button"), { className: "btn btn-small", textContent: "Next →", disabled: state.page >= totalPages });
      next.onclick = () => { state.page++; renderCatalog(); };
      pg.append(prev, Object.assign(document.createElement("span"), { className: "font-sub", textContent: `Page ${state.page} / ${totalPages}` }), next);
    }
  };

  const renderCompare = () => {
    const grid = $("compare-grid");
    grid.innerHTML = "";
    if (!state.compareIds.length) {
      grid.innerHTML = `<div class="kpi-card">Select up to 4 fonts in Catalog using <strong>+ Compare</strong>.</div>`;
      return;
    }
    const preview = getPreviewSettings();
    state.compareIds.forEach((id) => {
      const e = getFontById(id);
      if (!e) return;
      const c = document.createElement("article");
      c.className = "compare-card";
      c.innerHTML = `
        <div class="font-card-head"><div><div class="font-title">${escapeHtml(e.typographicFamily)} — ${escapeHtml(e.typographicSubfamily)}</div><div class="font-sub">${escapeHtml(e.filename)}</div></div><button class="btn btn-small rm">✕</button></div>
        <div class="card-badges">${renderBadges(e)}</div>
        <div class="font-preview-box" style="background:${preview.surface.bg}; color:${preview.surface.fg};"></div>
        <div class="card-badges" style="font-size:11px;font-family:var(--mono);color:var(--muted);">GSUB:${e.openType.hasGSUB ? "Yes" : "No"} · GPOS:${e.openType.hasGPOS ? "Yes" : "No"} · FAR:${e.openType.hasFarsiLang ? "Yes" : "No"} · Missing FA:${e.coverage.persianSpecificMissing.join(" ") || "None"}</div>
      `;
      attachPreview(c.querySelector(".font-preview-box"), e, { ...preview, roleMode: "specimen" });
      c.querySelector(".rm").onclick = () => {
        state.compareIds = state.compareIds.filter((x) => x !== id);
        $("compare-count").textContent = String(state.compareIds.length);
        renderCompare();
      };
      grid.appendChild(c);
    });
  };

  const renderBrandFrames = async (brand) => {
    const box = $("brand-frames");
    if (!box) return;
    const loaded = {};
    for (const r of ["headline", "body", "subtitle", "numerical"]) {
      const rp = brand.roles[r]?.relativePath || "";
      loaded[r] = rp ? (await loadLocalFont(rp)).familyName : null;
    }
    const ff = (r) => (loaded[r] ? `'${loaded[r]}', sans-serif` : "var(--ui-font)");
    const w = (r) => brand.roles[r]?.weight || 600;
    const p = brand.palette;
    const s = brand.previewSample;

    box.innerHTML = `
      <div class="frame-9-16" style="background:${p.background}; color:${p.text};">
        <div class="grid-frame" style="--frame-color:${p.accent};"></div>
        <div style="font-size:10px;font-weight:700;letter-spacing:0.1em;color:${p.accent};position:relative;z-index:2;font-family:${ff("subtitle")};">${escapeHtml(brand.name.toUpperCase())} / 9:16</div>
        <div dir="rtl" style="position:relative;z-index:2;">
          <div style="font-family:${ff("headline")};font-weight:${w("headline")};font-size:22px;line-height:1.3;margin-bottom:8px;">${escapeHtml(s.headline)}</div>
          <div style="font-family:${ff("body")};font-weight:${w("body")};font-size:12px;line-height:1.6;">${escapeHtml(s.body)}</div>
        </div>
        <div style="position:relative;z-index:2;border-top:1px solid ${p.accent};padding-top:8px;">
          <div dir="ltr" style="font-family:${ff("numerical")};font-weight:${w("numerical")};font-size:13px;color:${p.accent};">${escapeHtml(s.numerical)}</div>
          <div dir="auto" style="font-family:${ff("subtitle")};font-size:10px;color:${p.muted};">${escapeHtml(s.subtitle)}</div>
        </div>
      </div>
      <div class="frame-16-9" style="background:${p.background}; color:${p.text};">
        <div class="grid-frame" style="--frame-color:${p.accent};"></div>
        <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;letter-spacing:0.1em;color:${p.accent};position:relative;z-index:2;font-family:${ff("subtitle")};">
          <span>${escapeHtml(brand.name.toUpperCase())} / ${escapeHtml(brand.system.toUpperCase())}</span><span>16:9</span>
        </div>
        <div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:16px;align-items:center;position:relative;z-index:2;">
          <div dir="rtl">
            <div style="font-family:${ff("headline")};font-weight:${w("headline")};font-size:26px;line-height:1.28;margin-bottom:6px;">${escapeHtml(s.headline)}</div>
            <div style="font-family:${ff("body")};font-weight:${w("body")};font-size:12px;line-height:1.6;">${escapeHtml(s.body)}</div>
          </div>
          <div style="border:2px solid ${p.accent};padding:12px;background:${p.surface};">
            <div dir="ltr" style="font-family:${ff("numerical")};font-weight:${w("numerical")};font-size:16px;color:${p.accent};">${escapeHtml(s.numerical)}</div>
            <div dir="auto" style="font-family:${ff("subtitle")};font-size:10px;color:${p.muted};margin-top:6px;">${escapeHtml(s.subtitle)}</div>
          </div>
        </div>
        <div style="font-size:10px;color:${p.muted};font-family:var(--mono);position:relative;z-index:2;">
          ${Object.entries(loaded).map(([k, v]) => `${k}:${v ? "local" : "system-preview"}`).join(" · ")}
        </div>
      </div>
    `;
  };

  const renderBrandLab = async () => {
    const brands = Object.values(state.brandsDoc.brands || {});
    if (!brands.length) {
      $("brand-tabs").innerHTML = "";
      $("brand-lab-body").innerHTML = `<div class="kpi-card">No brands yet. Click <strong>+ New Brand</strong> to create one.</div>`;
      return;
    }
    if (!state.activeBrandId || !state.brandsDoc.brands[state.activeBrandId]) state.activeBrandId = brands[0].id;
    $("brand-tabs").innerHTML = brands
      .map((b) => `<button class="brand-tab ${b.id === state.activeBrandId ? "active" : ""}" data-bid="${escapeHtml(b.id)}">${escapeHtml(b.name)}</button>`)
      .join("");
    document.querySelectorAll(".brand-tab").forEach((btn) => (btn.onclick = () => { state.activeBrandId = btn.dataset.bid; renderBrandLab(); }));

    const brand = state.brandsDoc.brands[state.activeBrandId];
    const previewable = state.inventory.fonts.filter((f) => f.browserPreviewable);
    const palChips = Object.entries(brand.palette)
      .map(([k, v]) => `<label class="palette-chip"><input type="color" data-pal="${k}" value="${escapeHtml(v)}" /><span>${k}</span></label>`)
      .join("");

    const roleRows = ["primary", "secondary", "headline", "body", "subtitle", "numerical"]
      .map((rk) => {
        const r = brand.roles[rk] || {};
        const match = getFontByPath(r.relativePath);
        const warns = [];
        if (r.relativePath && !match) warns.push(`Missing file: ${r.relativePath}`);
        else if (match && match.license?.status !== "open-notice") warns.push(`Metadata license: ${match.license?.status}`);
        return `
          <div class="role-row">
            <strong>${rk}</strong>
            <select class="r-font" data-role="${rk}">
              <option value="">— Unassigned —</option>
              ${previewable.map((f) => `<option value="${escapeHtml(f.relativePath)}" ${f.relativePath === r.relativePath ? "selected" : ""}>${escapeHtml(f.typographicFamily)} — ${escapeHtml(f.typographicSubfamily)}</option>`).join("")}
            </select>
            <input class="r-weight" data-role="${rk}" type="number" min="100" max="900" step="100" value="${r.weight || 400}" />
            <select class="r-num" data-role="${rk}"><option value="fa" ${r.numerals === "fa" ? "selected" : ""}>FA</option><option value="en" ${r.numerals === "en" ? "selected" : ""}>EN</option></select>
            <span class="badge ${r.relativePath && match ? "badge-ok" : "badge-warn"}">${r.relativePath && match ? "OK" : "—"}</span>
            ${warns.length ? `<div class="role-warn">⚠ ${escapeHtml(warns.join(" · "))}</div>` : ""}
          </div>
        `;
      })
      .join("");

    $("brand-lab-body").innerHTML = `
      <div class="role-card">
        <div class="brand-meta-grid">
          <label><span class="group-label">Brand Name</span><input id="b-name" type="text" value="${escapeHtml(brand.name)}" /></label>
          <label><span class="group-label">Design System</span><input id="b-system" type="text" value="${escapeHtml(brand.system)}" /></label>
        </div>
        <div class="palette-editor">${palChips}</div>
        <div>${roleRows}</div>
      </div>
      <div class="preview-stage-card">
        <strong>Live Video Typography Preview (9:16 &amp; 16:9)</strong>
        <div id="brand-frames" class="video-previews"></div>
      </div>
    `;

    $("b-name").oninput = (e) => { brand.name = e.target.value; renderBrandFrames(brand); };
    $("b-system").oninput = (e) => { brand.system = e.target.value; renderBrandFrames(brand); };
    document.querySelectorAll("[data-pal]").forEach((inp) => (inp.oninput = (e) => { brand.palette[e.target.dataset.pal] = e.target.value; renderBrandFrames(brand); }));
    document.querySelectorAll(".r-font").forEach((sel) => (sel.onchange = () => {
      const f = getFontByPath(sel.value);
      brand.roles[sel.dataset.role] = { ...brand.roles[sel.dataset.role], relativePath: sel.value, family: f ? f.typographicFamily : "", weight: f?.weightClass || 400 };
      renderBrandLab();
    }));
    document.querySelectorAll(".r-weight").forEach((inp) => (inp.onchange = () => { brand.roles[inp.dataset.role].weight = Number(inp.value) || 400; renderBrandFrames(brand); }));
    document.querySelectorAll(".r-num").forEach((sel) => (sel.onchange = () => { brand.roles[sel.dataset.role].numerals = sel.value; }));
    await renderBrandFrames(brand);
  };

  const renderReports = () => {
    const s = state.inventory.stats || {};
    const cats = state.classification?.categories || {};
    const dupes = state.duplicates?.exactDuplicates || [];
    $("reports-container").innerHTML = `
      <div class="report-grid">
        <div class="kpi-card"><div class="kpi-val">${s.totalFiles || 0}</div><div class="kpi-lbl">Font Files (${s.totalSizeMB || 0} MB)</div></div>
        <div class="kpi-card"><div class="kpi-val">${s.totalFontEntries || 0}</div><div class="kpi-lbl">Total Faces</div></div>
        <div class="kpi-card"><div class="kpi-val">${s.totalFamilies || 0}</div><div class="kpi-lbl">Families</div></div>
        <div class="kpi-card"><div class="kpi-val">${s.persianCompleteEntries || 0}</div><div class="kpi-lbl">Persian-Complete</div></div>
        <div class="kpi-card"><div class="kpi-val">${s.exactDuplicateGroups || 0}</div><div class="kpi-lbl">Exact SHA-256 Dups</div></div>
        <div class="kpi-card"><div class="kpi-val">${s.parseErrors || 0}</div><div class="kpi-lbl">Parse Errors</div></div>
      </div>
      <div class="role-card">
        <h3 style="margin-top:0;">Categories</h3>
        <table class="report-table"><thead><tr><th>Category</th><th>Faces</th><th>Families</th></tr></thead><tbody>
        ${Object.entries(cats).map(([k, v]) => `<tr><td><code>${escapeHtml(k)}</code></td><td>${v.entryCount}</td><td>${v.familyCount}</td></tr>`).join("") || '<tr><td colspan="3">No data yet.</td></tr>'}
        </tbody></table>
      </div>
      <div class="role-card">
        <h3 style="margin-top:0;">Exact SHA-256 Duplicates</h3>
        <table class="report-table"><thead><tr><th>Hash</th><th>Count</th><th>Files</th></tr></thead><tbody>
        ${dupes.map((g) => `<tr><td><code>${g.sha256.slice(0, 12)}…</code></td><td>${g.count}</td><td>${escapeHtml(g.primary.filename)}, ${escapeHtml(g.copies.map((c) => c.filename).join(", "))}</td></tr>`).join("") || '<tr><td colspan="3">No exact duplicates detected.</td></tr>'}
        </tbody></table>
      </div>
    `;
  };

  const reloadAllData = async () => {
    const [inv, dup, cls, brands, st] = await Promise.all([
      fetch("/api/inventory").then((r) => r.json()),
      fetch("/api/duplicates").then((r) => r.json()),
      fetch("/api/classification").then((r) => r.json()),
      fetch("/api/brands").then((r) => r.json()),
      fetch("/api/studio-state").then((r) => r.json()),
    ]);
    state.inventory = inv;
    state.duplicates = dup;
    state.classification = cls;
    state.brandsDoc = brands;
    state.studioState = st;
    refreshBrandDropdowns();
    refreshShortlists();
    renderStatsStrip();
  };

  const init = async () => {
    await reloadAllData();

    document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => switchTab(b.dataset.tab)));
    $("onboarding-import-btn").onclick = () => switchTab("import");
    $("onboarding-dismiss-btn").onclick = async () => {
      state.studioState.onboardingDismissed = true;
      await persistState();
      renderStatsStrip();
    };
    $("theme-toggle").onclick = () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      $("theme-toggle").textContent = next === "dark" ? "Light UI" : "Dark UI";
      renderCatalog();
    };
    $("export-btn").onclick = (e) => { e.stopPropagation(); $("export-menu").classList.toggle("hidden"); };
    document.addEventListener("click", () => $("export-menu").classList.add("hidden"));
    $("restore-trigger-btn").onclick = () => $("restore-file-input").click();
    $("restore-file-input").onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const res = await fetch("/api/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: await file.text() });
      const data = await res.json();
      if (!res.ok) return toast(data.error || "Restore failed", true);
      await reloadAllData();
      renderCatalog();
      if (state.activeTab === "brands") renderBrandLab();
      toast("Backup restored.");
      e.target.value = "";
    };

    const pills = $("category-pills");
    pills.innerHTML = Object.entries(CATEGORY_LABELS).map(([k, l]) => `<button class="pill ${k === state.category ? "active" : ""}" data-cat="${k}">${l}</button>`).join("");
    pills.querySelectorAll(".pill").forEach((p) => (p.onclick = () => {
      state.category = p.dataset.cat;
      state.page = 1;
      pills.querySelectorAll(".pill").forEach((x) => x.classList.toggle("active", x === p));
      renderCatalog();
    }));

    const ps = $("sample-preset");
    ps.innerHTML = SAMPLE_PRESETS.map((p, i) => `<option value="${i}">${escapeHtml(p.label)}</option>`).join("");
    ps.onchange = () => { $("dir-select").value = SAMPLE_PRESETS[Number(ps.value)].dir; renderCatalog(); };

    ["search-input", "custom-preview-text"].forEach((id) => $(id).addEventListener("input", () => { state.page = 1; renderCatalog(); }));
    ["weight-filter", "license-filter", "shortlist-filter", "flt-persian", "flt-fa-digits", "flt-zwnj", "flt-gsub-arab", "flt-latin", "flt-variable", "flt-previewable", "flt-exact-dupe", "flt-favorites", "group-by-family", "dir-select", "preview-surface", "preview-role-mode"].forEach((id) => $(id).addEventListener("change", () => { state.page = 1; renderCatalog(); }));
    $("size-slider").oninput = () => { $("size-val").textContent = `${$("size-slider").value}px`; renderCatalog(); };
    $("lh-slider").oninput = () => { $("lh-val").textContent = $("lh-slider").value; renderCatalog(); };
    $("view-grid-btn").onclick = () => { state.viewMode = "grid"; $("view-grid-btn").classList.add("active"); $("view-list-btn").classList.remove("active"); renderCatalog(); };
    $("view-list-btn").onclick = () => { state.viewMode = "list"; $("view-list-btn").classList.add("active"); $("view-grid-btn").classList.remove("active"); renderCatalog(); };

    $("create-shortlist-btn").onclick = async () => {
      const name = $("new-shortlist-name").value.trim();
      if (!name) return;
      state.studioState.shortlists[name] = state.studioState.shortlists[name] || [];
      $("new-shortlist-name").value = "";
      await persistState();
      refreshShortlists();
      toast(`Created "${name}".`);
    };

    $("reset-filters-btn").onclick = () => {
      $("search-input").value = "";
      $("weight-filter").value = "all";
      $("license-filter").value = "all";
      $("shortlist-filter").value = "all";
      ["flt-persian", "flt-fa-digits", "flt-zwnj", "flt-gsub-arab", "flt-latin", "flt-variable", "flt-exact-dupe", "flt-favorites", "group-by-family"].forEach((id) => ($(id).checked = false));
      $("flt-previewable").checked = true;
      state.category = "all";
      state.page = 1;
      pills.querySelectorAll(".pill").forEach((x) => x.classList.toggle("active", x.dataset.cat === "all"));
      renderCatalog();
    };

    $("compare-clear-btn").onclick = () => { state.compareIds = []; $("compare-count").textContent = "0"; renderCompare(); };

    // Brand CRUD
    $("brand-new-btn").onclick = async () => {
      const name = prompt("New brand name:");
      if (!name) return;
      const res = await fetch("/api/brands", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, system: "Custom System" }) });
      const data = await res.json();
      if (!res.ok) return toast(data.error, true);
      state.brandsDoc = data.brands;
      state.activeBrandId = data.brand.id;
      refreshBrandDropdowns();
      renderBrandLab();
      toast(`Created "${data.brand.name}".`);
    };
    $("brand-dup-btn").onclick = async () => {
      if (!state.activeBrandId) return;
      const res = await fetch(`/api/brands/${encodeURIComponent(state.activeBrandId)}/duplicate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) return toast(data.error, true);
      state.brandsDoc = data.brands;
      state.activeBrandId = data.brand.id;
      refreshBrandDropdowns();
      renderBrandLab();
      toast(`Duplicated to "${data.brand.name}".`);
    };
    $("brand-delete-btn").onclick = async () => {
      if (!state.activeBrandId || !confirm(`Delete brand "${state.activeBrandId}"?`)) return;
      const res = await fetch(`/api/brands/${encodeURIComponent(state.activeBrandId)}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) return toast(data.error, true);
      state.brandsDoc = data.brands;
      state.activeBrandId = null;
      refreshBrandDropdowns();
      renderBrandLab();
      toast("Brand deleted.");
    };
    $("brand-save-btn").onclick = async () => {
      if (!state.activeBrandId) return;
      const brand = state.brandsDoc.brands[state.activeBrandId];
      const res = await fetch(`/api/brands/${encodeURIComponent(state.activeBrandId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(brand) });
      const data = await res.json();
      if (!res.ok) return toast(data.error, true);
      state.brandsDoc = data.brands;
      refreshBrandDropdowns();
      toast(`Saved "${brand.name}".`);
    };
    $("brand-import-btn").onclick = () => $("brand-import-input").click();
    $("brand-import-input").onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      const res = await fetch("/api/brands/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: await f.text() });
      const data = await res.json();
      if (!res.ok) return toast(data.error, true);
      state.brandsDoc = data.brands;
      refreshBrandDropdowns();
      renderBrandLab();
      toast(`Imported ${data.imported.length} brand(s).`);
      e.target.value = "";
    };

    // Font Import & Scan
    $("import-file-input").onchange = async (e) => {
      const log = $("import-log");
      log.textContent = "";
      for (const file of e.target.files || []) {
        const res = await fetch(`/api/fonts/import?filename=${encodeURIComponent(file.name)}`, {
          method: "POST",
          body: await file.arrayBuffer(),
        });
        const data = await res.json();
        log.textContent += res.ok ? `OK  ${data.filename} (${formatBytes(data.sizeBytes)})\n` : `ERR ${file.name}: ${data.error}\n`;
      }
      e.target.value = "";
    };

    $("scan-btn").onclick = async () => {
      const log = $("scan-log");
      log.textContent = "Scanning local fonts with FontTools…";
      const res = await fetch("/api/inventory/scan", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        log.textContent = `ERR: ${data.error}`;
        return toast(data.error, true);
      }
      log.textContent = data.output || "Scan complete.";
      await reloadAllData();
      renderCatalog();
      toast("Font scan complete.");
    };

    renderCatalog();
  };

  init();
})();
