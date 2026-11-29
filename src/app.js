(() => {
  'use strict';

  const CATEGORY_LABELS = {
    qualitative: '定性分类',
    sequential: '连续渐变',
    diverging: '发散对比',
    diagram: '论文框图'
  };

  // ==================== State ====================
  const state = {
    category: 'all',
    search: '',
    globalCount: 0, // 0 means original
    colorblindOnly: false,
    activeId: 'npg',
    inspectorCount: null, // null means follow globalCount or palette length
    reversed: false,
    vision: 'normal', // normal | deuteranopia | protanopia | tritanopia | grayscale
    darkBg: false,
    chartType: 'bar', // bar | line | scatter | heatmap | diagram
    exportFormat: 'hex', // hex | python | r | matlab | latex | css
    favorites: new Set(['npg', 'okabe-ito', 'viridis', 'rdbu']),
    palettes: [...(window.SCI_PALETTES || [])],
    studioColors: [],
    dbReady: false,
    autoSaveOnClose: true,
    dirtySinceExport: false,
    cachedBackupJson: '',
    boundFileHandle: null
  };

  // ==================== DOM Refs ====================
  const els = {
    searchInput: document.getElementById('searchInput'),
    paletteGrid: document.getElementById('paletteGrid'),
    emptyState: document.getElementById('emptyState'),
    resultSummary: document.getElementById('resultSummary'),
    favCount: document.getElementById('favCount'),
    colorCountSelect: document.getElementById('colorCountSelect'),
    colorblindOnlyCheckbox: document.getElementById('colorblindOnlyCheckbox'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    // Storage & JSON Backup Bar
    dbStatusDot: document.getElementById('dbStatusDot'),
    dbStatusText: document.getElementById('dbStatusText'),
    boundFileBadge: document.getElementById('boundFileBadge'),
    autoSaveCloseCheckbox: document.getElementById('autoSaveCloseCheckbox'),
    bindFileBtn: document.getElementById('bindFileBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    // Mode Switching
    libraryTopActions: document.getElementById('libraryTopActions'),
    libraryFilterBar: document.getElementById('libraryFilterBar'),
    libraryWorkspace: document.getElementById('libraryWorkspace'),
    plotterWorkspace: document.getElementById('plotterWorkspace'),
    useInPlotterBtn: document.getElementById('useInPlotterBtn'),
    // Inspector
    inspectorTitle: document.getElementById('inspectorTitle'),
    inspectorSubtitle: document.getElementById('inspectorSubtitle'),
    inspectorBadges: document.getElementById('inspectorBadges'),
    inspectorFavBtn: document.getElementById('inspectorFavBtn'),
    inspectorEditBtn: document.getElementById('inspectorEditBtn'),
    inspectorDeleteBtn: document.getElementById('inspectorDeleteBtn'),
    inspectorSwatches: document.getElementById('inspectorSwatches'),
    inspectorCountRange: document.getElementById('inspectorCountRange'),
    inspectorCountVal: document.getElementById('inspectorCountVal'),
    resetCountBtn: document.getElementById('resetCountBtn'),
    reversePaletteBtn: document.getElementById('reversePaletteBtn'),
    visionModeGroup: document.getElementById('visionModeGroup'),
    toggleBgBtn: document.getElementById('toggleBgBtn'),
    previewBox: document.getElementById('previewBox'),
    chartTabs: document.getElementById('chartTabs'),
    chartCanvas: document.getElementById('chartCanvas'),
    exportTabs: document.getElementById('exportTabs'),
    exportCode: document.getElementById('exportCode'),
    copyCodeBtn: document.getElementById('copyCodeBtn'),
    // Quick Match Modal
    openQuickMatchBtn: document.getElementById('openQuickMatchBtn'),
    quickMatchModal: document.getElementById('quickMatchModal'),
    qmTypeChoices: document.getElementById('qmTypeChoices'),
    qmCountInput: document.getElementById('qmCountInput'),
    qmColorblindCheck: document.getElementById('qmColorblindCheck'),
    qmResultPreview: document.getElementById('qmResultPreview'),
    qmApplyBtn: document.getElementById('qmApplyBtn'),
    // Studio Modal
    openStudioBtn: document.getElementById('openStudioBtn'),
    studioModal: document.getElementById('studioModal'),
    gradStart: document.getElementById('gradStart'),
    gradUseMid: document.getElementById('gradUseMid'),
    gradMid: document.getElementById('gradMid'),
    gradEnd: document.getElementById('gradEnd'),
    gradSteps: document.getElementById('gradSteps'),
    generateGradBtn: document.getElementById('generateGradBtn'),
    harmonyBase: document.getElementById('harmonyBase'),
    harmonyMode: document.getElementById('harmonyMode'),
    generateHarmonyBtn: document.getElementById('generateHarmonyBtn'),
    studioColorList: document.getElementById('studioColorList'),
    studioAddColorBtn: document.getElementById('studioAddColorBtn'),
    studioNameInput: document.getElementById('studioNameInput'),
    studioCategorySelect: document.getElementById('studioCategorySelect'),
    studioSaveBtn: document.getElementById('studioSaveBtn'),
    toast: document.getElementById('toast')
  };

  // ==================== Storage & Backup Helpers ====================
  function refreshBackupSnapshot(markDirty = false) {
    if (markDirty) {
      state.dirtySinceExport = true;
    }
    const payload = window.ColorCardDB
      ? window.ColorCardDB.buildBackupObject(state.palettes, state.favorites)
      : {
          app: 'ColorCard',
          schemaVersion: 1,
          exportedAt: new Date().toISOString(),
          favorites: Array.from(state.favorites),
          customPalettes: state.palettes.filter(p => p.isCustom),
          palettes: state.palettes
        };
    state.cachedBackupJson = JSON.stringify(payload, null, 2);
    updateStorageStatusUI();
  }

  function formatBackupFilename() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `colorcard-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`;
  }

  function updateStorageStatusUI() {
    if (!els.dbStatusDot) return;
    els.dbStatusDot.classList.toggle('ready', state.dbReady);

    const customCount = state.palettes.filter(p => p.isCustom).length;
    const baseText = state.dbReady
      ? `IndexedDB 已就绪（${state.palettes.length} 套方案，含 ${customCount} 套自定义）`
      : 'IndexedDB 不可用（仅内存运行）';

    els.dbStatusText.textContent = state.dirtySinceExport
      ? `${baseText} · 有未导出的变更`
      : baseText;

    if (state.boundFileHandle) {
      els.boundFileBadge.textContent = `已绑定: ${state.boundFileHandle.name}`;
      els.boundFileBadge.classList.remove('hidden');
    } else {
      els.boundFileBadge.classList.add('hidden');
    }

    if (window.ColorCardDB && window.ColorCardDB.supportsFileSystemAccess()) {
      els.bindFileBtn.classList.remove('hidden');
    }
  }

  async function syncBoundFile(requestPermission = false) {
    if (!state.boundFileHandle || !window.ColorCardDB) return false;
    try {
      const ok = await window.ColorCardDB.writeToFileHandle(
        state.boundFileHandle,
        state.cachedBackupJson,
        requestPermission
      );
      if (ok) {
        state.dirtySinceExport = false;
        updateStorageStatusUI();
      }
      return ok;
    } catch {
      return false;
    }
  }

  function getAllPalettes() {
    return state.palettes;
  }

  function getPaletteById(id) {
    return state.palettes.find(p => p.id === id) || state.palettes[0];
  }

  // ==================== Color Math & CVD Simulation ====================
  function normalizeHex(hex) {
    let h = String(hex || '').trim().toUpperCase();
    if (!h.startsWith('#')) h = '#' + h;
    if (/^#[0-9A-F]{3}$/.test(h)) {
      h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
    }
    return /^#[0-9A-F]{6}$/.test(h) ? h : '#000000';
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex);
    return [
      parseInt(h.slice(1, 3), 16),
      parseInt(h.slice(3, 5), 16),
      parseInt(h.slice(5, 7), 16)
    ];
  }

  function rgbToHex(r, g, b) {
    const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
    return (
      '#' +
      [clamp(r), clamp(g), clamp(b)]
        .map(v => v.toString(16).padStart(2, '0').toUpperCase())
        .join('')
    );
  }

  function srgbToLinear(c) {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(x) {
    const clamped = Math.max(0, Math.min(1, x));
    const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(v * 255);
  }

  // OKLab perceptual color space conversion (Bjorn Ottosson)
  function linearRgbToOklab(r, g, b) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }

  function oklabToLinearRgb(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  }

  function interpolateHex(hexA, hexB, t) {
    const [r1, g1, b1] = hexToRgb(hexA).map(srgbToLinear);
    const [r2, g2, b2] = hexToRgb(hexB).map(srgbToLinear);
    const [L1, a1, ob1] = linearRgbToOklab(r1, g1, b1);
    const [L2, a2, ob2] = linearRgbToOklab(r2, g2, b2);
    const [r, g, b] = oklabToLinearRgb(
      L1 + (L2 - L1) * t,
      a1 + (a2 - a1) * t,
      ob1 + (ob2 - ob1) * t
    );
    return rgbToHex(linearToSrgb(r), linearToSrgb(g), linearToSrgb(b));
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(8, Math.min(95, s)) / 100;
    l = Math.max(16, Math.min(88, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }

  function sampleColors(palette, targetCount, reversed = false) {
    const base = reversed ? [...palette.colors].reverse() : [...palette.colors];
    if (!targetCount || targetCount <= 0) return base;
    if (targetCount === base.length) return base;

    // For sequential or diverging palettes, resample smoothly along the ramp
    if (palette.category === 'sequential' || palette.category === 'diverging') {
      if (targetCount === 1) return [base[Math.floor(base.length / 2)]];
      const out = [];
      for (let i = 0; i < targetCount; i++) {
        const pos = (i / (targetCount - 1)) * (base.length - 1);
        const lo = Math.floor(pos);
        const hi = Math.min(base.length - 1, Math.ceil(pos));
        const frac = pos - lo;
        out.push(lo === hi ? base[lo] : interpolateHex(base[lo], base[hi], frac));
      }
      return out;
    }

    // For qualitative / diagram palettes: slice first N, or cycle if N > base.length
    if (targetCount <= base.length) {
      return base.slice(0, targetCount);
    }
    const out = [...base];
    while (out.length < targetCount) {
      const idx = out.length % base.length;
      out.push(interpolateHex(base[idx], '#FFFFFF', 0.25));
    }
    return out;
  }

  // Linear-RGB Color Vision Deficiency & Grayscale Simulation (Machado 2009 / Rec.709)
  const CVD_MATRICES = {
    deuteranopia: [
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881]
    ],
    protanopia: [
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998]
    ],
    tritanopia: [
      [1.255528, -0.076749, -0.178779],
      [-0.078411, 0.930809, 0.147602],
      [0.004733, 0.691367, 0.3039]
    ]
  };

  function simulateVision(hex, mode) {
    if (!mode || mode === 'normal') return normalizeHex(hex);
    const [r, g, b] = hexToRgb(hex);
    const lr = srgbToLinear(r);
    const lg = srgbToLinear(g);
    const lb = srgbToLinear(b);

    if (mode === 'grayscale') {
      const y = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
      const gray = linearToSrgb(y);
      return rgbToHex(gray, gray, gray);
    }

    const m = CVD_MATRICES[mode];
    if (!m) return normalizeHex(hex);
    const nr = linearToSrgb(m[0][0] * lr + m[0][1] * lg + m[0][2] * lb);
    const ng = linearToSrgb(m[1][0] * lr + m[1][1] * lg + m[1][2] * lb);
    const nb = linearToSrgb(m[2][0] * lr + m[2][1] * lg + m[2][2] * lb);
    return rgbToHex(nr, ng, nb);
  }

  function getContrastText(hex) {
    const [r, g, b] = hexToRgb(hex).map(srgbToLinear);
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return lum > 0.38 ? '#0F172A' : '#FFFFFF';
  }

  // ==================== Clipboard & Toast ====================
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('show');
    }, 1800);
  }

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`已复制 ${label}`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(`已复制 ${label}`);
    }
  }

  // ==================== Filtering & Catalog Rendering ====================
  function getFilteredPalettes() {
    const q = state.search.trim().toLowerCase();
    return getAllPalettes().filter(p => {
      if (state.category === 'favorites') {
        if (!state.favorites.has(p.id)) return false;
      } else if (state.category !== 'all') {
        if (p.category !== state.category) return false;
      }

      if (state.colorblindOnly && !p.colorblindSafe) return false;

      if (q) {
        const hay = [
          p.name,
          p.subtitle,
          p.source,
          p.description,
          CATEGORY_LABELS[p.category] || '',
          ...(p.tags || []),
          ...(p.recommendedCharts || []),
          ...p.colors
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderCatalog() {
    const list = getFilteredPalettes();
    els.favCount.textContent = String(state.favorites.size);
    els.resultSummary.textContent = `显示 ${list.length} 个科研配色方案` + (state.globalCount > 0 ? `（已统一提取为 ${state.globalCount} 色）` : '');

    if (list.length === 0) {
      els.paletteGrid.innerHTML = '';
      els.emptyState.classList.remove('hidden');
      return;
    }

    els.emptyState.classList.add('hidden');
    els.paletteGrid.innerHTML = list
      .map(p => {
        const colors = sampleColors(p, state.globalCount);
        const isActive = p.id === state.activeId;
        const isFav = state.favorites.has(p.id);
        const isGrad = p.category === 'sequential' || p.category === 'diverging';

        const swatchesHtml = colors
          .map(
            c => `
            <div class="swatch-item" style="background:${c}" data-copy-hex="${c}" title="点击复制 ${c}">
              <span class="swatch-hex-label">${c}</span>
            </div>`
          )
          .join('');

        const gradBarHtml = isGrad
          ? `<div class="gradient-bar-mini" style="background: linear-gradient(90deg, ${colors.join(', ')})"></div>`
          : '';

        const chartTagsHtml = (p.recommendedCharts || [])
          .slice(0, 3)
          .map(t => `<span class="chart-tag">${escapeHtml(t)}</span>`)
          .join('');

        return `
          <article class="palette-card ${isActive ? 'active' : ''}" data-palette-id="${escapeHtml(p.id)}">
            <div class="card-top">
              <div>
                <div class="card-title-row">
                  <h3 class="card-title">${escapeHtml(p.name)}</h3>
                  <span class="badge badge-cat">${CATEGORY_LABELS[p.category] || p.category}</span>
                  ${p.colorblindSafe ? '<span class="badge badge-cb" title="色觉障碍友好">色盲友好</span>' : ''}
                  ${p.isCustom ? '<span class="badge badge-custom">自定义</span>' : ''}
                </div>
                <p class="card-subtitle">${escapeHtml(p.subtitle || p.source)}</p>
              </div>
              <div class="card-actions-top">
                <button class="card-star ${isFav ? 'active' : ''}" data-fav-id="${escapeHtml(p.id)}" type="button" title="收藏">${isFav ? '★' : '☆'}</button>
              </div>
            </div>

            <div class="swatch-strip">${swatchesHtml}</div>
            ${gradBarHtml}

            <p class="card-desc">${escapeHtml(p.description || '')}</p>

            <div class="card-footer">
              <div class="chart-tags">${chartTagsHtml}</div>
              <div class="card-quick-copy">
                <button class="btn-xs" data-quick-hex="${escapeHtml(p.id)}" type="button">复制 HEX</button>
                <button class="btn-xs" data-quick-py="${escapeHtml(p.id)}" type="button">Python</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ==================== Inspector & Export Rendering ====================
  function getActiveInspectorColors(palette) {
    const targetCount = state.inspectorCount || state.globalCount || palette.colors.length;
    return sampleColors(palette, targetCount, state.reversed);
  }

  function renderInspector() {
    const palette = getPaletteById(state.activeId);
    if (!palette) return;

    const rawColors = getActiveInspectorColors(palette);
    const displayColors = rawColors.map(c => simulateVision(c, state.vision));
    const isFav = state.favorites.has(palette.id);

    els.inspectorTitle.textContent = palette.name;
    els.inspectorSubtitle.textContent = `${palette.source} · ${palette.description}`;

    els.inspectorBadges.innerHTML = `
      <span class="badge badge-cat">${CATEGORY_LABELS[palette.category] || palette.category}</span>
      ${palette.colorblindSafe ? '<span class="badge badge-cb">✓ 色盲友好</span>' : '<span class="badge badge-cat">常规配色</span>'}
      <span class="badge badge-cat">${rawColors.length} 色</span>
    `;

    els.inspectorFavBtn.textContent = isFav ? '★' : '☆';
    els.inspectorFavBtn.classList.toggle('favorited', isFav);
    els.inspectorDeleteBtn.classList.toggle('hidden', !palette.isCustom);

    els.inspectorCountRange.value = String(rawColors.length);
    els.inspectorCountVal.textContent = String(rawColors.length);

    els.inspectorSwatches.innerHTML = rawColors
      .map((origHex, idx) => {
        const shownHex = displayColors[idx];
        return `
          <div class="insp-swatch" data-copy-hex="${origHex}" title="点击复制原色 ${origHex}">
            <div class="insp-swatch-color" style="background:${shownHex}"></div>
            <span class="insp-swatch-code">${origHex}</span>
          </div>
        `;
      })
      .join('');

    els.previewBox.classList.toggle('dark-bg', state.darkBg);
    els.toggleBgBtn.textContent = state.darkBg ? '🌙 深底' : '☀ 白底';

    renderChart(palette, displayColors);
    renderExportCode(palette, rawColors);
  }

  // ==================== SVG Scientific Chart Renderer ====================
  function renderChart(palette, colors) {
    const dark = state.darkBg;
    const fg = dark ? '#E2E8F0' : '#1E293B';
    const muted = dark ? '#94A3B8' : '#64748B';
    const grid = dark ? 'rgba(148,163,184,0.18)' : '#E2E8F0';
    const bg = dark ? '#0F172A' : '#FFFFFF';
    const W = 420;
    const H = 240;

    let inner = '';
    if (state.chartType === 'bar') {
      inner = buildBarChartSvg(colors, W, H, fg, muted, grid);
    } else if (state.chartType === 'line') {
      inner = buildLineChartSvg(colors, W, H, fg, muted, grid, bg);
    } else if (state.chartType === 'scatter') {
      inner = buildScatterChartSvg(colors, W, H, fg, muted, grid);
    } else if (state.chartType === 'heatmap') {
      inner = buildHeatmapSvg(colors, W, H, fg, muted);
    } else {
      inner = buildDiagramSvg(colors, W, H, fg, muted, bg);
    }

    els.chartCanvas.innerHTML = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="font-family:var(--sans)">${inner}</svg>`;
  }

  function buildBarChartSvg(colors, W, H, fg, muted, grid) {
    const nSeries = Math.min(colors.length, 8);
    const pad = { l: 42, r: 16, t: nSeries > 6 ? 38 : 26, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const groups = ['Control', 'Model A', 'Model B'];
    const baseData = [
      [0.42, 0.58, 0.51, 0.67, 0.48, 0.62, 0.55, 0.71],
      [0.64, 0.79, 0.72, 0.85, 0.69, 0.76, 0.73, 0.88],
      [0.78, 0.91, 0.84, 0.94, 0.82, 0.89, 0.86, 0.96]
    ];

    let svg = '';
    // Grid & Y ticks
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = pad.t + ph * (1 - t);
      svg += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="${grid}" stroke-dasharray="${t === 0 ? '' : '3,3'}"/>`;
      svg += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="${muted}">${(t * 100).toFixed(0)}</text>`;
    });

    // Y axis & X axis
    svg += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.2"/>`;
    svg += `<line x1="${pad.l}" y1="${pad.t + ph}" x2="${W - pad.r}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.2"/>`;

    const groupW = pw / groups.length;
    const barGap = 2;
    const usableW = groupW * 0.76;
    const barW = Math.max(5, (usableW - barGap * (nSeries - 1)) / nSeries);

    groups.forEach((gLabel, gi) => {
      const gx = pad.l + gi * groupW + (groupW - (barW * nSeries + barGap * (nSeries - 1))) / 2;
      for (let si = 0; si < nSeries; si++) {
        const val = baseData[gi][si % 8];
        const bh = val * ph;
        const bx = gx + si * (barW + barGap);
        const by = pad.t + ph - bh;
        const color = colors[si];
        svg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${color}"/>`;
        // Error bar
        const err = 6 + (si % 3) * 2;
        const cx = bx + barW / 2;
        svg += `<line x1="${cx.toFixed(1)}" y1="${(by - err).toFixed(1)}" x2="${cx.toFixed(1)}" y2="${(by + err * 0.6).toFixed(1)}" stroke="${fg}" stroke-width="1" opacity="0.8"/>`;
        svg += `<line x1="${(cx - 2.2).toFixed(1)}" y1="${(by - err).toFixed(1)}" x2="${(cx + 2.2).toFixed(1)}" y2="${(by - err).toFixed(1)}" stroke="${fg}" stroke-width="1" opacity="0.8"/>`;
      }
      svg += `<text x="${(pad.l + gi * groupW + groupW / 2).toFixed(1)}" y="${pad.t + ph + 16}" text-anchor="middle" font-size="10.5" fill="${fg}">${gLabel}</text>`;
    });

    // Legend
    svg += buildInlineLegend(colors.slice(0, nSeries), W, fg);
    return svg;
  }

  function buildLineChartSvg(colors, W, H, fg, muted, grid, bg) {
    const nSeries = Math.min(colors.length, 7);
    const pad = { l: 42, r: 16, t: nSeries > 6 ? 38 : 26, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const xTicks = ['0h', '4h', '8h', '12h', '24h', '48h'];

    let svg = '';
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = pad.t + ph * (1 - t);
      svg += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="${grid}" stroke-dasharray="${t === 0 ? '' : '3,3'}"/>`;
      svg += `<text x="${pad.l - 6}" y="${y + 3}" text-anchor="end" font-size="9.5" fill="${muted}">${t.toFixed(2)}</text>`;
    });

    svg += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.2"/>`;
    svg += `<line x1="${pad.l}" y1="${pad.t + ph}" x2="${W - pad.r}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.2"/>`;

    xTicks.forEach((lbl, i) => {
      const x = pad.l + (i / (xTicks.length - 1)) * pw;
      svg += `<text x="${x.toFixed(1)}" y="${pad.t + ph + 16}" text-anchor="middle" font-size="10" fill="${muted}">${lbl}</text>`;
    });

    for (let s = 0; s < nSeries; s++) {
      const color = colors[s];
      const pts = xTicks.map((_, i) => {
        const t = i / (xTicks.length - 1);
        const yNorm = Math.min(
          0.95,
          Math.max(0.08, 0.16 + s * 0.08 + Math.sin(t * Math.PI * 0.9 + s * 0.45) * 0.36 + t * 0.18)
        );
        return [pad.l + t * pw, pad.t + (1 - yNorm) * ph];
      });
      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      svg += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`;
      pts.forEach(([px, py]) => {
        if (s % 3 === 0) {
          svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.4" fill="${color}" stroke="${bg}" stroke-width="1.2"/>`;
        } else if (s % 3 === 1) {
          svg += `<rect x="${(px - 3).toFixed(1)}" y="${(py - 3).toFixed(1)}" width="6" height="6" fill="${color}" stroke="${bg}" stroke-width="1.1"/>`;
        } else {
          svg += `<polygon points="${px.toFixed(1)},${(py - 3.8).toFixed(1)} ${(px - 3.4).toFixed(1)},${(py + 3).toFixed(1)} ${(px + 3.4).toFixed(1)},${(py + 3).toFixed(1)}" fill="${color}" stroke="${bg}" stroke-width="1"/>`;
        }
      });
    }

    svg += buildInlineLegend(colors.slice(0, nSeries), W, fg);
    return svg;
  }

  function buildScatterChartSvg(colors, W, H, fg, muted, grid) {
    const nClusters = Math.min(colors.length, 8);
    const pad = { l: 42, r: 16, t: nClusters > 6 ? 38 : 26, b: 36 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    let svg = '';
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = pad.t + ph * (1 - t);
      svg += `<line x1="${pad.l}" y1="${y}" x2="${W - pad.r}" y2="${y}" stroke="${grid}" stroke-dasharray="${t === 0 ? '' : '3,3'}"/>`;
      const x = pad.l + pw * t;
      if (t > 0 && t < 1) {
        svg += `<line x1="${x}" y1="${pad.t}" x2="${x}" y2="${pad.t + ph}" stroke="${grid}" stroke-dasharray="3,3"/>`;
      }
    });

    svg += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="${fg}" stroke-width="1.1"/>`;
    svg += `<text x="${pad.l + pw / 2}" y="${H - 8}" text-anchor="middle" font-size="10" fill="${muted}">UMAP-1 / PC1</text>`;
    svg += `<text x="14" y="${pad.t + ph / 2}" text-anchor="middle" font-size="10" fill="${muted}" transform="rotate(-90 14 ${pad.t + ph / 2})">UMAP-2 / PC2</text>`;

    // Deterministic cluster centers & jittered points
    for (let c = 0; c < nClusters; c++) {
      const angle = (c / nClusters) * Math.PI * 2 + 0.35;
      const radius = 0.28 + (c % 2) * 0.08;
      const cx = 0.5 + Math.cos(angle) * radius;
      const cy = 0.5 + Math.sin(angle) * radius;
      const color = colors[c];
      for (let k = 0; k < 14; k++) {
        const a2 = ((c * 17 + k * 43) % 360) * (Math.PI / 180);
        const r2 = (((c * 11 + k * 29) % 100) / 100) * 0.11;
        const px = pad.l + Math.max(0.04, Math.min(0.96, cx + Math.cos(a2) * r2)) * pw;
        const py = pad.t + Math.max(0.05, Math.min(0.95, cy + Math.sin(a2) * r2)) * ph;
        svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.3" fill="${color}" fill-opacity="0.86"/>`;
      }
    }

    svg += buildInlineLegend(colors.slice(0, nClusters), W, fg);
    return svg;
  }

  function buildHeatmapSvg(colors, W, H, fg, muted) {
    const pad = { l: 48, r: 66, t: 18, b: 32 };
    const size = Math.min(W - pad.l - pad.r, H - pad.t - pad.b);
    const ox = pad.l + (W - pad.l - pad.r - size) / 2;
    const oy = pad.t;
    const n = 8;
    const cell = size / n;
    const labels = ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7', 'G8'];

    const sampleRamp = t => {
      const pos = Math.max(0, Math.min(1, t)) * (colors.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(colors.length - 1, Math.ceil(pos));
      return lo === hi ? colors[lo] : interpolateHex(colors[lo], colors[hi], pos - lo);
    };

    let svg = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        // Symmetric-like structured correlation matrix pattern
        const dist = Math.abs(r - c) / (n - 1);
        const wave = 0.16 * Math.sin(r * 0.9 + c * 0.7);
        const v = Math.max(0, Math.min(1, 1 - dist * 0.9 + wave));
        const fill = sampleRamp(v);
        svg += `<rect x="${(ox + c * cell).toFixed(1)}" y="${(oy + r * cell).toFixed(1)}" width="${(cell - 0.8).toFixed(1)}" height="${(cell - 0.8).toFixed(1)}" rx="1.5" fill="${fill}"/>`;
      }
      svg += `<text x="${ox - 6}" y="${(oy + r * cell + cell / 2 + 3.5).toFixed(1)}" text-anchor="end" font-size="9.5" fill="${fg}">${labels[r]}</text>`;
      svg += `<text x="${(ox + r * cell + cell / 2).toFixed(1)}" y="${oy + size + 14}" text-anchor="middle" font-size="9.5" fill="${fg}">${labels[r]}</text>`;
    }

    // Colorbar
    const cbX = ox + size + 16;
    const cbW = 12;
    const gradId = 'hmGrad_' + Math.random().toString(36).slice(2, 8);
    const stops = colors
      .map((col, idx) => `<stop offset="${(idx / Math.max(1, colors.length - 1)) * 100}%" stop-color="${col}"/>`)
      .join('');
    svg += `<defs><linearGradient id="${gradId}" x1="0" y1="1" x2="0" y2="0">${stops}</linearGradient></defs>`;
    svg += `<rect x="${cbX}" y="${oy}" width="${cbW}" height="${size}" rx="2" fill="url(#${gradId})" stroke="${muted}" stroke-width="0.6"/>`;
    svg += `<text x="${cbX + cbW + 5}" y="${oy + 8}" font-size="9" fill="${muted}">High</text>`;
    svg += `<text x="${cbX + cbW + 5}" y="${oy + size / 2 + 3}" font-size="9" fill="${muted}">Mid</text>`;
    svg += `<text x="${cbX + cbW + 5}" y="${oy + size}" font-size="9" fill="${muted}">Low</text>`;

    return svg;
  }

  function buildDiagramSvg(colors, W, H, fg, muted) {
    const c0 = colors[0] || '#4DBBD5';
    const c1 = colors[1 % colors.length];
    const c2 = colors[2 % colors.length];
    const c3 = colors[3 % colors.length];
    const c4 = colors[4 % colors.length];

    const nodes = [
      { x: 24, y: 42, w: 96, h: 48, title: 'Input Data', sub: 'Raw Matrix', color: c0 },
      { x: 162, y: 24, w: 102, h: 46, title: 'Encoder', sub: 'Feature Map', color: c1 },
      { x: 162, y: 94, w: 102, h: 46, title: 'Attention', sub: 'Cross-Fusion', color: c2 },
      { x: 302, y: 58, w: 94, h: 52, title: 'Predictor', sub: 'Output Score', color: c3 },
      { x: 140, y: 170, w: 146, h: 44, title: 'Loss & Regularizer', sub: 'End-to-End Optimize', color: c4 }
    ];

    let svg = `
      <defs>
        <marker id="arrowHead" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
          <polygon points="0 0, 7 3.5, 0 7" fill="${muted}" />
        </marker>
      </defs>
    `;

    // Connectors
    const paths = [
      'M120,66 L160,47',
      'M120,66 L160,117',
      'M264,47 L300,76',
      'M264,117 L300,92',
      'M213,140 L213,168',
      'M349,110 L349,192 L288,192'
    ];
    paths.forEach(d => {
      svg += `<path d="${d}" fill="none" stroke="${muted}" stroke-width="1.5" marker-end="url(#arrowHead)"/>`;
    });

    nodes.forEach(n => {
      const txtCol = getContrastText(n.color);
      svg += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${n.color}" stroke="${fg}" stroke-opacity="0.22" stroke-width="1.2"/>`;
      svg += `<text x="${n.x + n.w / 2}" y="${n.y + 21}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${txtCol}">${n.title}</text>`;
      svg += `<text x="${n.x + n.w / 2}" y="${n.y + 35}" text-anchor="middle" font-size="9.5" fill="${txtCol}" opacity="0.86">${n.sub}</text>`;
    });

    return svg;
  }

  function buildInlineLegend(colors, W, fg) {
    const maxPerRow = 6;
    const itemW = 54;
    const rows = [];
    for (let i = 0; i < colors.length; i += maxPerRow) {
      rows.push(colors.slice(i, i + maxPerRow));
    }

    return rows
      .map((rowColors, rowIdx) => {
        const totalW = rowColors.length * itemW;
        const startX = Math.max(16, (W - totalW) / 2);
        const y = 4 + rowIdx * 15;
        return rowColors
          .map((c, colIdx) => {
            const globalIdx = rowIdx * maxPerRow + colIdx;
            const x = startX + colIdx * itemW;
            return `
              <rect x="${x.toFixed(1)}" y="${y}" width="10" height="10" rx="2" fill="${c}"/>
              <text x="${(x + 14).toFixed(1)}" y="${y + 8.5}" font-size="9.5" fill="${fg}">Grp ${globalIdx + 1}</text>
            `;
          })
          .join('');
      })
      .join('');
  }

  // ==================== Export Code Generators ====================
  function renderExportCode(palette, colors) {
    const fmt = state.exportFormat;
    let code = '';

    if (fmt === 'hex') {
      const hexList = colors.map(c => `'${c}'`).join(', ');
      const rgb255 = colors.map(c => `(${hexToRgb(c).join(', ')})`).join(', ');
      code = `# ${palette.name} (${colors.length} colors)\nHEX = [${hexList}]\nRGB = [${rgb255}]`;
    } else if (fmt === 'python') {
      const hexList = colors.map(c => `'${c}'`).join(', ');
      if (palette.category === 'sequential' || palette.category === 'diverging') {
        code = `import matplotlib.pyplot as plt\nfrom matplotlib.colors import LinearSegmentedColormap\n\ncolors = [${hexList}]\ncmap = LinearSegmentedColormap.from_list('${palette.id}', colors, N=256)\n# 示例: plt.imshow(data, cmap=cmap)`;
      } else {
        code = `import matplotlib.pyplot as plt\nfrom cycler import cycler\n\ncolors = [${hexList}]\nplt.rcParams['axes.prop_cycle'] = cycler(color=colors)\n# 或单独传入: ax.bar(x, y, color=colors[0])`;
      }
    } else if (fmt === 'r') {
      const rVec = colors.map(c => `"${c}"`).join(', ');
      if (palette.category === 'sequential' || palette.category === 'diverging') {
        code = `library(ggplot2)\n\npal <- c(${rVec})\n# 连续变量热图/填充:\nscale_fill_gradientn(colors = pal)`;
      } else {
        code = `library(ggplot2)\n\npal <- c(${rVec})\n# 分类变量线条/填充:\nscale_color_manual(values = pal)\nscale_fill_manual(values = pal)`;
      }
    } else if (fmt === 'matlab') {
      const rows = colors
        .map(c => '  ' + hexToRgb(c).map(v => (v / 255).toFixed(4)).join('  '))
        .join(';\n');
      if (palette.category === 'sequential' || palette.category === 'diverging') {
        code = `% ${palette.name} Colormap (Normalized RGB)\nC = [\n${rows}\n];\ncolormap(interp1(linspace(0, 1, size(C, 1)), C, linspace(0, 1, 256)));`;
      } else {
        code = `% ${palette.name} ColorOrder (Normalized RGB)\nC = [\n${rows}\n];\ncolororder(C);`;
      }
    } else if (fmt === 'latex') {
      code =
        `% TikZ / PGFPlots 颜色定义\n` +
        colors.map((c, i) => `\\definecolor{pal${i + 1}}{HTML}{${c.slice(1)}}`).join('\n');
    } else if (fmt === 'css') {
      code = `:root {\n${colors.map((c, i) => `  --color-${i + 1}: ${c};`).join('\n')}\n}`;
    }

    els.exportCode.textContent = code;
  }

  // ==================== Quick Match Modal Logic ====================
  let qmType = 'qualitative';

  function findBestQuickMatch() {
    const count = Math.max(2, Math.min(12, parseInt(els.qmCountInput.value, 10) || 5));
    const cbOnly = els.qmColorblindCheck.checked;
    const all = getAllPalettes();

    let candidates = all.filter(p => p.category === qmType);
    if (cbOnly) {
      const cbCandidates = candidates.filter(p => p.colorblindSafe);
      if (cbCandidates.length > 0) candidates = cbCandidates;
    }

    // Prefer palettes that naturally have >= count colors
    candidates.sort((a, b) => {
      const aFit = a.colors.length >= count ? 1 : 0;
      const bFit = b.colors.length >= count ? 1 : 0;
      if (aFit !== bFit) return bFit - aFit;
      return Math.abs(a.colors.length - count) - Math.abs(b.colors.length - count);
    });

    return { palette: candidates[0] || all[0], count, cbOnly };
  }

  function renderQuickMatchPreview() {
    const { palette, count } = findBestQuickMatch();
    const colors = sampleColors(palette, count);
    const swatches = colors
      .map(c => `<div class="swatch-item" style="background:${c}"><span class="swatch-hex-label">${c}</span></div>`)
      .join('');

    els.qmResultPreview.innerHTML = `
      <div class="qm-result-title">为你匹配的最优科研方案（${count} 色）：</div>
      <div class="qm-result-name">
        <span>${escapeHtml(palette.name)}</span>
        ${palette.colorblindSafe ? '<span class="badge badge-cb">色盲友好</span>' : ''}
      </div>
      <div class="swatch-strip">${swatches}</div>
    `;
  }

  // ==================== Studio Modal Logic ====================
  function openStudio(seedColors, name, category) {
    state.studioColors = (seedColors && seedColors.length ? seedColors : ['#264653', '#2A9D8F', '#E9C46A', '#F4A261', '#E76F51']).map(normalizeHex);
    els.studioNameInput.value = name || '我的自定义科研配色';
    els.studioCategorySelect.value = category || 'qualitative';
    renderStudioColors();
    els.studioModal.classList.remove('hidden');
  }

  function renderStudioColors() {
    els.studioColorList.innerHTML = state.studioColors
      .map(
        (hex, idx) => `
        <div class="studio-color-item" data-idx="${idx}">
          <input type="color" value="${hex}" data-studio-picker="${idx}" />
          <input type="text" value="${hex}" maxlength="7" data-studio-hex="${idx}" />
          ${state.studioColors.length > 2 ? `<button class="studio-remove-btn" data-studio-del="${idx}" type="button" title="删除">&times;</button>` : ''}
        </div>
      `
      )
      .join('');
  }

  function generateStudioGradient() {
    const start = els.gradStart.value;
    const end = els.gradEnd.value;
    const useMid = els.gradUseMid.checked;
    const mid = els.gradMid.value;
    const steps = Math.max(3, Math.min(12, parseInt(els.gradSteps.value, 10) || 7));

    const out = [];
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      if (!useMid) {
        out.push(interpolateHex(start, end, t));
      } else if (t <= 0.5) {
        out.push(interpolateHex(start, mid, t * 2));
      } else {
        out.push(interpolateHex(mid, end, (t - 0.5) * 2));
      }
    }
    state.studioColors = out;
    els.studioCategorySelect.value = useMid ? 'diverging' : 'sequential';
    renderStudioColors();
  }

  function generateStudioHarmony() {
    const baseHex = normalizeHex(els.harmonyBase.value);
    const mode = els.harmonyMode.value;
    const [h, s, l] = rgbToHsl(...hexToRgb(baseHex));

    if (mode === 'analogous') {
      state.studioColors = [
        hslToHex(h - 40, s, l + 6),
        hslToHex(h - 20, s, l + 2),
        baseHex,
        hslToHex(h + 22, s, l - 4),
        hslToHex(h + 44, s, l - 8)
      ];
      els.studioCategorySelect.value = 'qualitative';
    } else if (mode === 'complementary') {
      state.studioColors = [
        baseHex,
        hslToHex(h + 180, s, l),
        hslToHex(h + 24, s * 0.85, Math.min(72, l + 12)),
        hslToHex(h + 204, s * 0.85, Math.max(30, l - 8)),
        hslToHex(h, s * 0.3, 62)
      ];
      els.studioCategorySelect.value = 'qualitative';
    } else if (mode === 'triadic') {
      state.studioColors = [
        baseHex,
        hslToHex(h + 120, s, l),
        hslToHex(h + 240, s, l),
        hslToHex(h + 40, s * 0.8, Math.min(74, l + 12)),
        hslToHex(h + 160, s * 0.8, Math.max(32, l - 6)),
        hslToHex(h + 280, s * 0.75, Math.min(72, l + 8))
      ];
      els.studioCategorySelect.value = 'qualitative';
    } else {
      // monochromatic via OKLab lightness ramp
      state.studioColors = [
        interpolateHex('#FFFFFF', baseHex, 0.25),
        interpolateHex('#FFFFFF', baseHex, 0.55),
        baseHex,
        interpolateHex(baseHex, '#0F172A', 0.32),
        interpolateHex(baseHex, '#0F172A', 0.62)
      ];
      els.studioCategorySelect.value = 'sequential';
    }
    renderStudioColors();
  }

  // ==================== Helpers ====================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  async function toggleFavorite(id) {
    if (state.favorites.has(id)) {
      state.favorites.delete(id);
      showToast('已取消收藏');
    } else {
      state.favorites.add(id);
      showToast('已加入收藏');
    }
    const favArr = Array.from(state.favorites);
    if (state.dbReady && window.ColorCardDB) {
      await window.ColorCardDB.setMeta('favorites', favArr).catch(() => {});
    }
    refreshBackupSnapshot(true);
    await syncBoundFile(false);
    renderCatalog();
    renderInspector();
  }

  async function deleteCustomPalette(id) {
    const p = getPaletteById(id);
    if (!p || !p.isCustom) return;
    state.palettes = state.palettes.filter(item => item.id !== id);
    state.favorites.delete(id);
    if (state.activeId === id) {
      state.activeId = state.palettes[0]?.id || 'npg';
      state.inspectorCount = null;
    }
    if (state.dbReady && window.ColorCardDB) {
      await window.ColorCardDB.deletePalette(id).catch(() => {});
      await window.ColorCardDB.setMeta('favorites', Array.from(state.favorites)).catch(() => {});
    }
    refreshBackupSnapshot(true);
    await syncBoundFile(false);
    renderCatalog();
    renderInspector();
    showToast(`已删除自定义方案「${p.name}」`);
  }

  function handleAutoExportOnClose() {
    if (!state.autoSaveOnClose || !state.dirtySinceExport || !state.cachedBackupJson) {
      return;
    }
    // If bound to a local file handle, try async write as well
    if (state.boundFileHandle) {
      syncBoundFile(false);
      return;
    }
    if (window.ColorCardDB) {
      window.ColorCardDB.downloadJsonDataUriSync(state.cachedBackupJson, formatBackupFilename());
      state.dirtySinceExport = false;
      updateStorageStatusUI();
    }
  }

  // ==================== Event Bindings ====================
  function bindEvents() {
    // Search
    els.searchInput.addEventListener('input', e => {
      state.search = e.target.value;
      renderCatalog();
    });

    // Category tabs
    document.querySelectorAll('.filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.category = btn.dataset.category;
        renderCatalog();
      });
    });

    // Global color count
    els.colorCountSelect.addEventListener('change', e => {
      state.globalCount = parseInt(e.target.value, 10) || 0;
      state.inspectorCount = state.globalCount || null;
      renderCatalog();
      renderInspector();
    });

    // Colorblind filter
    els.colorblindOnlyCheckbox.addEventListener('change', e => {
      state.colorblindOnly = e.target.checked;
      renderCatalog();
    });

    // Reset filters
    els.resetFiltersBtn.addEventListener('click', () => {
      state.category = 'all';
      state.search = '';
      state.globalCount = 0;
      state.colorblindOnly = false;
      els.searchInput.value = '';
      els.colorCountSelect.value = '0';
      els.colorblindOnlyCheckbox.checked = false;
      document.querySelectorAll('.filter-pill').forEach(b => {
        b.classList.toggle('active', b.dataset.category === 'all');
      });
      renderCatalog();
    });

    // Grid interactions (delegated)
    els.paletteGrid.addEventListener('click', e => {
      const hexTarget = e.target.closest('[data-copy-hex]');
      if (hexTarget) {
        e.stopPropagation();
        copyText(hexTarget.dataset.copyHex, hexTarget.dataset.copyHex);
        return;
      }

      const favTarget = e.target.closest('[data-fav-id]');
      if (favTarget) {
        e.stopPropagation();
        toggleFavorite(favTarget.dataset.favId);
        return;
      }

      const quickHex = e.target.closest('[data-quick-hex]');
      if (quickHex) {
        e.stopPropagation();
        const p = getPaletteById(quickHex.dataset.quickHex);
        const cols = sampleColors(p, state.globalCount);
        copyText(cols.join(', '), `${p.name} HEX 列表`);
        return;
      }

      const quickPy = e.target.closest('[data-quick-py]');
      if (quickPy) {
        e.stopPropagation();
        const p = getPaletteById(quickPy.dataset.quickPy);
        const cols = sampleColors(p, state.globalCount);
        const py = `[${cols.map(c => `'${c}'`).join(', ')}]`;
        copyText(py, `${p.name} Python 列表`);
        return;
      }

      const card = e.target.closest('[data-palette-id]');
      if (card) {
        state.activeId = card.dataset.paletteId;
        state.inspectorCount = state.globalCount || null;
        state.reversed = false;
        const p = getPaletteById(state.activeId);
        // Auto switch preview chart to heatmap for sequential/diverging if currently on bar
        if ((p.category === 'sequential' || p.category === 'diverging') && state.chartType === 'bar') {
          state.chartType = 'heatmap';
          syncChartTabUI();
        } else if (p.category === 'diagram') {
          state.chartType = 'diagram';
          syncChartTabUI();
        }
        renderCatalog();
        renderInspector();
      }
    });

    // Inspector swatch copy
    els.inspectorSwatches.addEventListener('click', e => {
      const target = e.target.closest('[data-copy-hex]');
      if (target) copyText(target.dataset.copyHex, target.dataset.copyHex);
    });

    // Inspector count slider
    els.inspectorCountRange.addEventListener('input', e => {
      state.inspectorCount = parseInt(e.target.value, 10);
      renderInspector();
    });

    els.resetCountBtn.addEventListener('click', () => {
      state.inspectorCount = null;
      state.reversed = false;
      renderInspector();
    });

    els.reversePaletteBtn.addEventListener('click', () => {
      state.reversed = !state.reversed;
      renderInspector();
    });

    els.inspectorFavBtn.addEventListener('click', () => {
      toggleFavorite(state.activeId);
    });

    els.inspectorEditBtn.addEventListener('click', () => {
      const p = getPaletteById(state.activeId);
      openStudio(getActiveInspectorColors(p), `${p.name} (微调版)`, p.category);
    });

    els.inspectorDeleteBtn.addEventListener('click', () => {
      deleteCustomPalette(state.activeId);
    });

    // Storage & JSON backup controls
    els.autoSaveCloseCheckbox.addEventListener('change', async e => {
      state.autoSaveOnClose = e.target.checked;
      if (state.dbReady && window.ColorCardDB) {
        await window.ColorCardDB.setMeta('autoSaveOnClose', state.autoSaveOnClose).catch(() => {});
      }
      showToast(state.autoSaveOnClose ? '已开启关闭页面自动保存 JSON' : '已关闭自动导出 JSON');
    });

    els.bindFileBtn.addEventListener('click', async () => {
      if (!window.ColorCardDB) return;
      try {
        refreshBackupSnapshot(false);
        const handle = await window.ColorCardDB.pickAndBindBackupFile(state.cachedBackupJson);
        state.boundFileHandle = handle;
        state.dirtySinceExport = false;
        updateStorageStatusUI();
        showToast(`已绑定本地文件 ${handle.name}，后续更改将自动覆写`);
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          showToast(err.message || '绑定本地文件失败');
        }
      }
    });

    els.exportJsonBtn.addEventListener('click', async () => {
      refreshBackupSnapshot(false);
      if (state.boundFileHandle) {
        const written = await syncBoundFile(true);
        if (written) {
          showToast(`已写入绑定文件 ${state.boundFileHandle.name}`);
          return;
        }
      }
      if (window.ColorCardDB) {
        window.ColorCardDB.downloadJsonSync(state.cachedBackupJson, formatBackupFilename());
        state.dirtySinceExport = false;
        updateStorageStatusUI();
        showToast('已导出 JSON 备份文件');
      }
    });

    els.importJsonInput.addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file || !window.ColorCardDB) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const res = await window.ColorCardDB.importBackupObject(data, window.SCI_PALETTES || []);
        state.palettes = res.palettes;
        if (res.favorites) {
          state.favorites = new Set(res.favorites);
        }
        refreshBackupSnapshot(false);
        state.dirtySinceExport = false;
        updateStorageStatusUI();
        renderCatalog();
        renderInspector();
        showToast(`导入成功：恢复 ${res.importedCustomCount} 套自定义方案`);
      } catch (err) {
        showToast('导入失败：' + (err.message || 'JSON 格式错误'));
      }
    });

    // Auto-save JSON when closing/leaving page
    window.addEventListener('pagehide', handleAutoExportOnClose);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && state.boundFileHandle && state.dirtySinceExport) {
        syncBoundFile(false);
      }
    });

    // Vision simulation
    els.visionModeGroup.addEventListener('click', e => {
      const btn = e.target.closest('.vision-btn');
      if (!btn) return;
      state.vision = btn.dataset.vision;
      document.querySelectorAll('.vision-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderInspector();
    });

    // Background toggle
    els.toggleBgBtn.addEventListener('click', () => {
      state.darkBg = !state.darkBg;
      renderInspector();
    });

    // Chart tabs
    els.chartTabs.addEventListener('click', e => {
      const btn = e.target.closest('.chart-tab');
      if (!btn) return;
      state.chartType = btn.dataset.chart;
      syncChartTabUI();
      renderInspector();
    });

    // Export format tabs
    els.exportTabs.addEventListener('click', e => {
      const btn = e.target.closest('.export-tab');
      if (!btn) return;
      state.exportFormat = btn.dataset.format;
      document.querySelectorAll('.export-tab').forEach(b => b.classList.toggle('active', b === btn));
      const p = getPaletteById(state.activeId);
      renderExportCode(p, getActiveInspectorColors(p));
    });

    els.copyCodeBtn.addEventListener('click', () => {
      copyText(els.exportCode.textContent, '导出代码');
    });

    // Modals close
    document.querySelectorAll('[data-close]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).classList.add('hidden');
      });
    });

    [els.quickMatchModal, els.studioModal].forEach(modal => {
      modal.addEventListener('click', e => {
        if (e.target === modal) modal.classList.add('hidden');
      });
    });

    // Quick Match events
    els.openQuickMatchBtn.addEventListener('click', () => {
      renderQuickMatchPreview();
      els.quickMatchModal.classList.remove('hidden');
    });

    els.qmTypeChoices.addEventListener('click', e => {
      const btn = e.target.closest('.choice-btn');
      if (!btn) return;
      qmType = btn.dataset.val;
      document.querySelectorAll('#qmTypeChoices .choice-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderQuickMatchPreview();
    });

    els.qmCountInput.addEventListener('input', renderQuickMatchPreview);
    els.qmColorblindCheck.addEventListener('change', renderQuickMatchPreview);

    els.qmApplyBtn.addEventListener('click', () => {
      const { palette, count, cbOnly } = findBestQuickMatch();
      state.category = qmType;
      state.globalCount = count;
      state.colorblindOnly = cbOnly;
      state.activeId = palette.id;
      state.inspectorCount = count;
      state.reversed = false;

      if (qmType === 'sequential' || qmType === 'diverging') state.chartType = 'heatmap';
      else if (qmType === 'diagram') state.chartType = 'diagram';
      else state.chartType = 'bar';

      // Sync UI controls
      document.querySelectorAll('.filter-pill').forEach(b => b.classList.toggle('active', b.dataset.category === qmType));
      els.colorblindOnlyCheckbox.checked = cbOnly;
      if ([0, 3, 4, 5, 6, 7, 8, 10].includes(count)) {
        els.colorCountSelect.value = String(count);
      } else {
        els.colorCountSelect.value = '0';
      }
      syncChartTabUI();
      els.quickMatchModal.classList.add('hidden');
      renderCatalog();
      renderInspector();
      showToast(`已推荐并应用: ${palette.name} (${count} 色)`);
    });

    // Studio events
    els.openStudioBtn.addEventListener('click', () => openStudio());
    els.generateGradBtn.addEventListener('click', generateStudioGradient);
    els.generateHarmonyBtn.addEventListener('click', generateStudioHarmony);

    els.studioAddColorBtn.addEventListener('click', () => {
      if (state.studioColors.length >= 12) {
        showToast('最多支持 12 个颜色');
        return;
      }
      state.studioColors.push('#3B82F6');
      renderStudioColors();
    });

    els.studioColorList.addEventListener('input', e => {
      if (e.target.dataset.studioPicker !== undefined) {
        const idx = parseInt(e.target.dataset.studioPicker, 10);
        const val = normalizeHex(e.target.value);
        state.studioColors[idx] = val;
        const textInput = els.studioColorList.querySelector(`[data-studio-hex="${idx}"]`);
        if (textInput) textInput.value = val;
      } else if (e.target.dataset.studioHex !== undefined) {
        const idx = parseInt(e.target.dataset.studioHex, 10);
        const raw = e.target.value.trim();
        if (/^#?[0-9a-fA-F]{6}$/.test(raw)) {
          const val = normalizeHex(raw);
          state.studioColors[idx] = val;
          const picker = els.studioColorList.querySelector(`[data-studio-picker="${idx}"]`);
          if (picker) picker.value = val;
        }
      }
    });

    els.studioColorList.addEventListener('click', e => {
      const del = e.target.closest('[data-studio-del]');
      if (del && state.studioColors.length > 2) {
        const idx = parseInt(del.dataset.studioDel, 10);
        state.studioColors.splice(idx, 1);
        renderStudioColors();
      }
    });

    els.studioSaveBtn.addEventListener('click', async () => {
      const name = els.studioNameInput.value.trim() || '自定义科研配色';
      const category = els.studioCategorySelect.value;
      const newPalette = {
        id: 'custom-' + Date.now(),
        name,
        subtitle: '用户自定义方案',
        category,
        source: 'Custom Studio',
        colorblindSafe: false,
        recommendedCharts: category === 'sequential' || category === 'diverging' ? ['热图', '矩阵图'] : ['柱状图', '折线图', '示意图'],
        tags: ['自定义', CATEGORY_LABELS[category]],
        description: `包含 ${state.studioColors.length} 个自定义颜色，可直接用于论文绘图与导出。`,
        colors: [...state.studioColors],
        isCustom: true,
        createdAt: Date.now()
      };
      state.palettes.unshift(newPalette);
      state.favorites.add(newPalette.id);
      if (state.dbReady && window.ColorCardDB) {
        await window.ColorCardDB.putPalette(newPalette).catch(() => {});
        await window.ColorCardDB.setMeta('favorites', Array.from(state.favorites)).catch(() => {});
      }
      refreshBackupSnapshot(true);
      await syncBoundFile(false);
      state.activeId = newPalette.id;
      state.inspectorCount = newPalette.colors.length;
      state.reversed = false;
      els.studioModal.classList.add('hidden');
      renderCatalog();
      renderInspector();
      if (window.DataPlotter) window.DataPlotter.refreshPaletteOptions();
      showToast(`已保存「${name}」到 IndexedDB`);
    });

    // Mode tabs switching
    document.querySelectorAll('.mode-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        switchWorkspaceMode(btn.dataset.mode);
      });
    });

    if (els.useInPlotterBtn) {
      els.useInPlotterBtn.addEventListener('click', () => {
        switchWorkspaceMode('plotter');
        if (window.DataPlotter) {
          window.DataPlotter.setPaletteFromLibrary(state.activeId);
        }
      });
    }
  }

  function switchWorkspaceMode(mode) {
    const isPlotter = mode === 'plotter';
    document.querySelectorAll('.mode-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === mode);
    });
    if (els.libraryTopActions) els.libraryTopActions.classList.toggle('hidden', isPlotter);
    if (els.libraryFilterBar) els.libraryFilterBar.classList.toggle('hidden', isPlotter);
    if (els.libraryWorkspace) els.libraryWorkspace.classList.toggle('hidden', isPlotter);
    if (els.plotterWorkspace) els.plotterWorkspace.classList.toggle('hidden', !isPlotter);
  }

  function syncChartTabUI() {
    document.querySelectorAll('.chart-tab').forEach(b => {
      b.classList.toggle('active', b.dataset.chart === state.chartType);
    });
  }

  // ==================== Init ====================
  async function init() {
    bindEvents();
    if (window.ColorCardDB) {
      try {
        const res = await window.ColorCardDB.initData(window.SCI_PALETTES || []);
        state.palettes = res.palettes;
        state.favorites = new Set(res.favorites);
        state.autoSaveOnClose = res.autoSaveOnClose;
        state.boundFileHandle = res.fileHandle || null;
        state.dbReady = true;
        els.autoSaveCloseCheckbox.checked = state.autoSaveOnClose;
      } catch {
        state.dbReady = false;
      }
    }
    refreshBackupSnapshot(false);
    renderCatalog();
    renderInspector();
    if (window.DataPlotter) {
      window.DataPlotter.init({
        getPalettes: getAllPalettes,
        sampleColors,
        interpolateHex,
        getContrastText,
        showToast,
        copyText
      });
    }
  }

  init();
})();
