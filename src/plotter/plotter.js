/**
 * DataPlotter:
 * - Excel (.xlsx/.xlsm/.csv/.tsv) upload & multi-sheet parsing
 * - Column mapping (X, multi-Y, optional Group/Error)
 * - Automatic scientific palette selection from ColorCard library
 * - Live SVG publication chart rendering with full manual control over
 *   title, axis labels, tick counts, custom tick labels, axis min/max ranges, data labels, and frame style
 * - Synchronized code export & multi-format image download (SVG, PNG, JPG, WebP, PDF)
 */
(() => {
  'use strict';

  const SAMPLE_DATASETS = {
    bar: {
      fileName: '示例_多模型性能对比.xlsx',
      sheets: [
        {
          name: 'Model_Benchmark',
          headers: ['Dataset', 'Baseline', 'Ours-Base', 'Ours-Full', 'SOTA-Ref'],
          rows: [
            ['Cora', 78.4, 83.2, 86.9, 84.1],
            ['CiteSeer', 68.1, 72.5, 76.4, 73.2],
            ['PubMed', 76.9, 80.1, 83.7, 81.0],
            ['OGB-Arxiv', 69.5, 72.8, 75.6, 73.4]
          ]
        }
      ],
      preset: {
        chartType: 'bar',
        xCol: 0,
        yCols: [1, 2, 3, 4],
        title: 'Accuracy Comparison Across Benchmarks',
        xLabel: 'Benchmark Dataset',
        yLabel: 'Classification Accuracy (%)'
      }
    },
    line: {
      fileName: '示例_药物浓度时间响应.xlsx',
      sheets: [
        {
          name: 'Time_Course',
          headers: ['Time (h)', 'Control', 'Dose 10mg', 'Dose 25mg', 'Dose 50mg'],
          rows: [
            [0, 1.0, 1.0, 1.0, 1.0],
            [4, 1.12, 1.35, 1.62, 1.88],
            [8, 1.18, 1.68, 2.24, 2.75],
            [12, 1.24, 1.92, 2.68, 3.31],
            [24, 1.21, 1.84, 2.51, 3.12],
            [48, 1.15, 1.52, 2.05, 2.48]
          ]
        }
      ],
      preset: {
        chartType: 'line',
        xCol: 0,
        yCols: [1, 2, 3, 4],
        title: 'Relative Expression Over Time',
        xLabel: 'Treatment Time (h)',
        yLabel: 'Normalized Fold Change'
      }
    },
    heatmap: {
      fileName: '示例_基因相关性矩阵.xlsx',
      sheets: [
        {
          name: 'Correlation_Matrix',
          headers: ['Gene', 'TP53', 'BRCA1', 'EGFR', 'MYC', 'KRAS', 'AKT1'],
          rows: [
            ['TP53', 1.0, 0.72, -0.34, -0.58, 0.21, -0.18],
            ['BRCA1', 0.72, 1.0, -0.25, -0.41, 0.14, -0.12],
            ['EGFR', -0.34, -0.25, 1.0, 0.64, 0.52, 0.69],
            ['MYC', -0.58, -0.41, 0.64, 1.0, 0.45, 0.51],
            ['KRAS', 0.21, 0.14, 0.52, 0.45, 1.0, 0.61],
            ['AKT1', -0.18, -0.12, 0.69, 0.51, 0.61, 1.0]
          ]
        }
      ],
      preset: {
        chartType: 'heatmap',
        xCol: 0,
        yCols: [1, 2, 3, 4, 5, 6],
        title: 'Gene Co-expression Correlation Matrix',
        xLabel: 'Target Gene',
        yLabel: 'Reference Gene'
      }
    }
  };

  let deps = null; // injected from app.js

  const pState = {
    workbook: null,
    sheetIdx: 0,
    chartType: 'bar', // bar | line | scatter | heatmap | box
    xCols: [0],
    yCols: [1],
    multiXMode: 'auto', // auto | paired | concat
    dualYAxis: false,
    rightAxisSeries: new Set(),
    groupCol: -1, // -1 = none
    errCol: -1, // -1 = none
    paletteId: 'npg',
    reversedPalette: false,
    autoPaletteOnSwitch: true,
    codeFormat: 'python', // python | r | matlab | latex | hex
    style: {
      title: 'Scientific Data Visualization',
      xLabel: 'X Axis',
      yLabel: 'Y Axis',
      y2Label: 'Right Y Axis',
      xMin: '',
      xMax: '',
      yMin: '',
      yMax: '',
      y2Min: '',
      y2Max: '',
      xTickCount: 6,
      yTickCount: 5,
      y2TickCount: 5,
      xTickLabels: '',
      xTickAngle: 0,
      decimals: 2,
      showDataLabels: false,
      enableLatex: true,
      fontFamily: "Arial, Helvetica, 'Microsoft YaHei', sans-serif",
      labelFontSize: 10,
      titleFontSize: 15,
      axisFontSize: 12,
      tickFontSize: 10.5,
      tickDirection: 'in', // in | out
      frameStyle: 'l-frame', // l-frame | box
      showGrid: true,
      legendPos: 'top', // top | right | inside | none
      darkBg: false,
      aspectPreset: '16:10',
      aspectW: 16,
      aspectH: 10,
      fileName: 'scientific-figure'
    }
  };

  const ASPECT_PRESETS = {
    '16:10': [16, 10],
    '3:2': [3, 2],
    '4:3': [4, 3],
    '16:9': [16, 9],
    '1:1': [1, 1],
    '4:5': [4, 5],
    '3:4': [3, 4],
    '2:1': [2, 1]
  };

  const els = {};

  function cacheDom() {
    const ids = [
      'plotFileInput', 'plotDropZone', 'plotFileMeta', 'plotSheetRow', 'plotSheetSelect',
      'plotPreviewTableWrap', 'plotChartType', 'plotXColsBox', 'plotYColsBox',
      'plotMultiXModeWrap', 'plotMultiXModeSelect', 'plotXResetBtn', 'plotXAllBtn',
      'plotYResetBtn', 'plotYAllBtn', 'plotDualYCheck', 'plotYAxisAssignWrap', 'plotYAxisAssignBox',
      'plotDualYConfigWrap', 'plotY2LabelInput', 'plotY2TicksInput', 'plotY2MinInput', 'plotY2MaxInput',
      'plotResetRangesBtn',
      'plotGroupColSelect', 'plotErrColSelect', 'plotPaletteSelect', 'plotAutoPaletteBtn',
      'plotReversePaletteBtn', 'plotPaletteStrip', 'plotTitleInput', 'plotXLabelInput',
      'plotYLabelInput', 'plotXMinInput', 'plotXMaxInput', 'plotYMinInput', 'plotYMaxInput',
      'plotXTicksInput', 'plotYTicksInput', 'plotXTickLabelsInput', 'plotXTickAngleSelect',
      'plotTickDirSelect', 'plotFrameStyleSelect', 'plotGridCheck', 'plotDataLabelsCheck',
      'plotDecimalsSelect', 'plotLegendPosSelect', 'plotDarkBgCheck', 'plotTitleSizeInput',
      'plotAxisSizeInput', 'plotTickSizeInput', 'plotFontFamilySelect', 'plotLatexCheck',
      'plotAspectSelect', 'plotAspectWInput', 'plotAspectHInput', 'plotSizeInfoBadge',
      'plotLabelSizeInput', 'plotCanvasWrap', 'plotExportNameInput', 'plotCodeTabs',
      'plotCodeOutput', 'plotCopyCodeBtn', 'plotDownloadCodeBtn', 'plotPaletteInfoBadge'
    ];
    ids.forEach(id => {
      els[id] = document.getElementById(id);
    });
  }

  // ==================== Helpers ====================
  function getCurrentSheet() {
    if (!pState.workbook || !pState.workbook.sheets.length) return null;
    return pState.workbook.sheets[pState.sheetIdx] || pState.workbook.sheets[0];
  }

  function isColumnNumeric(sheet, colIdx) {
    if (!sheet || colIdx < 0) return false;
    let numCount = 0;
    let total = 0;
    for (const r of sheet.rows) {
      const v = r[colIdx];
      if (v === '' || v === null || v === undefined) continue;
      total++;
      if (typeof v === 'number' && Number.isFinite(v)) numCount++;
    }
    return total > 0 && numCount / total >= 0.6;
  }

  function niceTicks(minVal, maxVal, desiredCount = 5) {
    let lo = Number(minVal);
    let hi = Number(maxVal);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
      lo = 0;
      hi = 1;
    }
    if (lo === hi) {
      lo = lo === 0 ? -1 : lo * 0.9;
      hi = hi === 0 ? 1 : hi * 1.1;
    }
    if (lo > hi) [lo, hi] = [hi, lo];
    const count = Math.max(2, Math.min(15, parseInt(desiredCount, 10) || 5));
    const range = niceNum(hi - lo, false);
    const step = niceNum(range / (count - 1), true);
    const niceMin = Math.floor(lo / step) * step;
    const niceMax = Math.ceil(hi / step) * step;
    const ticks = [];
    for (let x = niceMin; x <= niceMax + step * 0.5; x += step) {
      ticks.push(Number(x.toPrecision(10)));
    }
    return { min: niceMin, max: niceMax, step, ticks };
  }

  function niceNum(range, round) {
    const exp = Math.floor(Math.log10(range));
    const frac = range / Math.pow(10, exp);
    let niceFrac;
    if (round) {
      if (frac < 1.5) niceFrac = 1;
      else if (frac < 3) niceFrac = 2;
      else if (frac < 7) niceFrac = 5;
      else niceFrac = 10;
    } else {
      if (frac <= 1) niceFrac = 1;
      else if (frac <= 2) niceFrac = 2;
      else if (frac <= 5) niceFrac = 5;
      else niceFrac = 10;
    }
    return niceFrac * Math.pow(10, exp);
  }

  function fmtTick(val, decimals) {
    if (!Number.isFinite(val)) return '';
    if (Math.abs(val) >= 10000 || (Math.abs(val) > 0 && Math.abs(val) < 0.001)) {
      return val.toExponential(1);
    }
    if (Number.isInteger(val)) return String(val);
    return Number(val.toFixed(Math.min(4, decimals + 1))).toString();
  }

  function escapeXml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderRichText(str, st) {
    if (window.SvgLatex) {
      return window.SvgLatex.renderInline(str, st ? st.enableLatex : true);
    }
    return escapeXml(str);
  }

  // ==================== Smart Scientific Palette Matching ====================
  function autoSelectScientificPalette(dataModel, showToastMsg = true) {
    const palettes = deps.getPalettes();
    if (!palettes.length) return;

    let targetCategory = 'qualitative';
    let requiredCount = Math.max(2, dataModel.series ? dataModel.series.length : 5);

    if (pState.chartType === 'heatmap') {
      let hasNeg = false;
      let hasPos = false;
      for (const row of dataModel.matrix || []) {
        for (const v of row) {
          if (v < 0) hasNeg = true;
          if (v > 0) hasPos = true;
        }
      }
      targetCategory = hasNeg && hasPos ? 'diverging' : 'sequential';
      requiredCount = 9;
    }

    const preferredIds =
      targetCategory === 'diverging'
        ? ['rdbu', 'coolwarm', 'vik', 'brbg']
        : targetCategory === 'sequential'
        ? ['viridis', 'ylgnbu', 'mako', 'plasma', 'ps-tropical-forest']
        : requiredCount <= 5
        ? ['npg', 'okabe-ito', 'ibm-colorblind', 'aaas', 'nejm']
        : ['npg', 'okabe-ito', 'tol-muted', 'tableau-10', 'aaas'];

    let picked = null;
    for (const id of preferredIds) {
      const found = palettes.find(p => p.id === id && p.category === targetCategory);
      if (found) {
        picked = found;
        break;
      }
    }
    if (!picked) {
      picked = palettes.find(p => p.category === targetCategory) || palettes[0];
    }

    pState.paletteId = picked.id;
    pState.reversedPalette = false;
    if (els.plotPaletteSelect) els.plotPaletteSelect.value = picked.id;
    if (showToastMsg) {
      deps.showToast(`已智能匹配科研配色：${picked.name}`);
    }
  }

  // ==================== Build Normalized Data Model ====================
  function resolveMultiXMode(xCols) {
    if (xCols.length <= 1) return 'single';
    if (pState.multiXMode && pState.multiXMode !== 'auto') return pState.multiXMode;
    return pState.chartType === 'line' || pState.chartType === 'scatter' ? 'paired' : 'concat';
  }

  function joinRowXLabels(row, xCols, fallbackIdx) {
    const parts = xCols.map(c => (row[c] !== '' && row[c] !== undefined ? String(row[c]) : '')).filter(Boolean);
    if (parts.length === 0) return `Item ${fallbackIdx + 1}`;
    const sep = xCols.length === 2 && typeof row[xCols[0]] === 'number' && typeof row[xCols[1]] === 'number' ? ' ~ ' : ' / ';
    return parts.join(sep);
  }

  function buildDataModel() {
    const sheet = getCurrentSheet();
    if (!sheet || !sheet.rows.length) {
      return { empty: true, series: [], categories: [], rowLabels: [], colLabels: [], matrix: [] };
    }

    const xColsRaw = pState.xCols.filter(c => c >= 0 && c < sheet.headers.length);
    const validXCols = xColsRaw.length ? xColsRaw : [0];
    const yCols = pState.yCols.filter(c => c >= 0 && c < sheet.headers.length);
    const validYCols = yCols.length ? yCols : [Math.min(1, sheet.headers.length - 1)];
    const xMode = resolveMultiXMode(validXCols);
    const finalModel = buildDataModelCore(sheet, validXCols, validYCols, xMode);

    if (!finalModel.empty && Array.isArray(finalModel.series)) {
      const canDual = ['bar', 'line', 'scatter'].includes(pState.chartType) && finalModel.series.length >= 2;
      const dualOn = canDual && pState.dualYAxis;
      finalModel.series.forEach(s => {
        s.yAxis = dualOn && pState.rightAxisSeries.has(s.name) ? 'right' : 'left';
      });
      finalModel.dualYAxis = dualOn && finalModel.series.some(s => s.yAxis === 'right');

      // Support categorical X range slicing (1-based row index) when xIsNumeric is false
      if (
        !finalModel.xIsNumeric &&
        Array.isArray(finalModel.categories) &&
        pState.chartType !== 'heatmap' &&
        pState.chartType !== 'box'
      ) {
        const st = pState.style;
        const n = finalModel.categories.length;
        const startIdx = st.xMin !== '' && Number.isFinite(Number(st.xMin)) ? Math.max(0, Math.floor(Number(st.xMin)) - 1) : 0;
        const endIdx = st.xMax !== '' && Number.isFinite(Number(st.xMax)) ? Math.min(n, Math.ceil(Number(st.xMax))) : n;
        if (startIdx > 0 || endIdx < n) {
          const lo = Math.min(startIdx, Math.max(0, endIdx - 1));
          const hi = Math.max(lo + 1, endIdx);
          finalModel.categories = finalModel.categories.slice(lo, hi);
          if (Array.isArray(finalModel.xValues)) finalModel.xValues = finalModel.xValues.slice(lo, hi);
          finalModel.series.forEach(s => {
            if (Array.isArray(s.values)) s.values = s.values.slice(lo, hi);
            if (Array.isArray(s.errors) && s.errors.length) s.errors = s.errors.slice(lo, hi);
            if (Array.isArray(s.xValues)) s.xValues = s.xValues.slice(lo, hi);
          });
        }
      }
    }

    return finalModel;
  }

  function buildDataModelCore(sheet, validXCols, validYCols, xMode) {
    const xIdx = validXCols[0];

    if (pState.chartType === 'heatmap') {
      const rowLabels = sheet.rows.map((r, i) =>
        validXCols.length > 1
          ? joinRowXLabels(r, validXCols, i)
          : r[xIdx] !== '' && r[xIdx] !== undefined
          ? String(r[xIdx])
          : `R${i + 1}`
      );
      const colCols = validYCols.filter(c => !validXCols.includes(c));
      const effectiveCols = colCols.length ? colCols : validYCols;
      const colLabels = effectiveCols.map(c => sheet.headers[c]);
      const matrix = sheet.rows.map(r =>
        effectiveCols.map(c => {
          const v = Number(r[c]);
          return Number.isFinite(v) ? v : 0;
        })
      );
      return { empty: false, rowLabels, colLabels, matrix, series: [{ name: 'Value', values: matrix.flat() }] };
    }

    if (pState.chartType === 'scatter') {
      const grpIdx = pState.groupCol;
      if (grpIdx >= 0 && grpIdx < sheet.headers.length && validXCols.length === 1 && validYCols.length === 1) {
        const yIdx = validYCols[0];
        const groups = new Map();
        sheet.rows.forEach(r => {
          const xv = Number(r[xIdx]);
          const yv = Number(r[yIdx]);
          if (!Number.isFinite(xv) || !Number.isFinite(yv)) return;
          const gName = String(r[grpIdx] || 'Default');
          if (!groups.has(gName)) groups.set(gName, []);
          groups.get(gName).push({ x: xv, y: yv });
        });
        const series = Array.from(groups.entries()).map(([name, points]) => ({ name, points }));
        return { empty: series.length === 0, xIsNumeric: true, series };
      }

      const pairCount = xMode === 'paired' ? Math.max(validXCols.length, validYCols.length) : validYCols.length;
      const series = [];
      for (let i = 0; i < pairCount; i++) {
        const xc = xMode === 'paired' ? validXCols[i % validXCols.length] : xIdx;
        const yc = validYCols[i % validYCols.length];
        const points = [];
        sheet.rows.forEach((r, idx) => {
          const xv = typeof r[xc] === 'number' ? r[xc] : Number.isFinite(Number(r[xc])) ? Number(r[xc]) : idx + 1;
          const yv = Number(r[yc]);
          if (Number.isFinite(xv) && Number.isFinite(yv)) {
            points.push({ x: xv, y: yv });
          }
        });
        const label =
          validXCols.length === 1
            ? sheet.headers[yc]
            : validYCols.length === 1
            ? sheet.headers[xc]
            : `${sheet.headers[xc]} → ${sheet.headers[yc]}`;
        series.push({ name: label, points });
      }
      return { empty: series.every(s => s.points.length === 0), xIsNumeric: true, series };
    }

    if (pState.chartType === 'box') {
      const grpIdx = pState.groupCol;
      if (grpIdx >= 0 && validYCols.length === 1) {
        const yIdx = validYCols[0];
        const map = new Map();
        sheet.rows.forEach(r => {
          const v = Number(r[yIdx]);
          if (!Number.isFinite(v)) return;
          const g = String(r[grpIdx] || 'Group');
          if (!map.has(g)) map.set(g, []);
          map.get(g).push(v);
        });
        const series = Array.from(map.entries()).map(([name, values]) => ({ name, values }));
        return { empty: series.length === 0, categories: series.map(s => s.name), series };
      }
      const series = validYCols.map(yc => ({
        name: sheet.headers[yc],
        values: sheet.rows.map(r => Number(r[yc])).filter(v => Number.isFinite(v))
      }));
      return { empty: series.every(s => s.values.length === 0), categories: series.map(s => s.name), series };
    }

    // Bar or Line: Paired Multi-X Mode (each series gets its own X_i & Y_i)
    if (xMode === 'paired') {
      const pairCount = Math.max(validXCols.length, validYCols.length);
      const xIsNumeric = pState.chartType === 'line' && validXCols.every(xc => isColumnNumeric(sheet, xc));
      const categories = sheet.rows.map((r, i) => joinRowXLabels(r, validXCols, i));
      const series = [];
      for (let i = 0; i < pairCount; i++) {
        const xc = validXCols[i % validXCols.length];
        const yc = validYCols[i % validYCols.length];
        const label =
          validYCols.length === 1
            ? `${sheet.headers[xc]} → ${sheet.headers[yc]}`
            : `${sheet.headers[xc]} → ${sheet.headers[yc]}`;
        const xVals = xIsNumeric
          ? sheet.rows.map((r, idx) => (typeof r[xc] === 'number' ? r[xc] : Number(r[xc]) || idx + 1))
          : sheet.rows.map((_, idx) => idx + 1);
        const yVals = sheet.rows.map(r => {
          const v = Number(r[yc]);
          return Number.isFinite(v) ? v : 0;
        });
        series.push({ name: label, xValues: xVals, values: yVals, errors: [] });
      }
      return {
        empty: series.length === 0 || sheet.rows.length === 0,
        xIsNumeric,
        perSeriesX: true,
        xValues: series[0] ? series[0].xValues : [],
        categories,
        series
      };
    }

    // Long format (Single/Concat X + Single Y + Group)
    const grpIdx = pState.groupCol;
    const errIdx = pState.errCol;
    if (grpIdx >= 0 && grpIdx < sheet.headers.length && validYCols.length === 1) {
      const yIdx = validYCols[0];
      const categories = [];
      const catSet = new Set();
      const groupMap = new Map();
      sheet.rows.forEach((r, i) => {
        const cat = validXCols.length > 1 ? joinRowXLabels(r, validXCols, i) : String(r[xIdx] ?? '');
        if (!catSet.has(cat)) {
          catSet.add(cat);
          categories.push(cat);
        }
        const gName = String(r[grpIdx] || 'Series');
        if (!groupMap.has(gName)) groupMap.set(gName, new Map());
        const yv = Number(r[yIdx]);
        const ev = errIdx >= 0 ? Number(r[errIdx]) : 0;
        groupMap.get(gName).set(cat, {
          y: Number.isFinite(yv) ? yv : 0,
          e: Number.isFinite(ev) ? ev : 0
        });
      });

      const xNumeric =
        pState.chartType === 'line' &&
        validXCols.length === 1 &&
        categories.every(c => c !== '' && Number.isFinite(Number(c)));
      const series = Array.from(groupMap.entries()).map(([name, catMap]) => ({
        name,
        values: categories.map(c => (catMap.get(c) ? catMap.get(c).y : 0)),
        errors: categories.map(c => (catMap.get(c) ? catMap.get(c).e : 0))
      }));
      return {
        empty: categories.length === 0 || series.length === 0,
        xIsNumeric: xNumeric,
        xValues: xNumeric ? categories.map(Number) : categories.map((_, i) => i + 1),
        categories,
        series
      };
    }

    // Wide format (1 X or concatenated Multi-X vs multiple Y columns)
    const rawXs = sheet.rows.map((r, i) =>
      validXCols.length > 1
        ? joinRowXLabels(r, validXCols, i)
        : r[xIdx] !== '' && r[xIdx] !== undefined
        ? r[xIdx]
        : `Item ${i + 1}`
    );
    const xIsNumeric = pState.chartType === 'line' && validXCols.length === 1 && isColumnNumeric(sheet, xIdx);
    const categories = rawXs.map(v => String(v));
    const xValues = xIsNumeric ? rawXs.map(v => (typeof v === 'number' ? v : Number(v) || 0)) : rawXs.map((_, i) => i + 1);

    const series = validYCols.map(yc => ({
      name: sheet.headers[yc],
      values: sheet.rows.map(r => {
        const v = Number(r[yc]);
        return Number.isFinite(v) ? v : 0;
      }),
      errors:
        errIdx >= 0 && validYCols.length === 1
          ? sheet.rows.map(r => {
              const ev = Number(r[errIdx]);
              return Number.isFinite(ev) ? Math.abs(ev) : 0;
            })
          : []
    }));

    return {
      empty: categories.length === 0 || series.length === 0,
      xIsNumeric,
      xValues,
      categories,
      series
    };
  }

  function getActivePlotColors(dataModel) {
    const palettes = deps.getPalettes();
    const palette = palettes.find(p => p.id === pState.paletteId) || palettes[0];
    if (!palette) return { palette: { id: 'default', name: 'Default' }, colors: ['#E64B35', '#4DBBD5', '#00A087'] };

    const count =
      pState.chartType === 'heatmap'
        ? Math.max(palette.colors.length, 9)
        : Math.max(2, dataModel.series ? dataModel.series.length : 4);
    const colors = deps.sampleColors(palette, count, pState.reversedPalette);
    return { palette, colors };
  }

  // ==================== Publication SVG Renderer ====================
  function renderPlot() {
    if (!els.plotCanvasWrap) return;
    const dataModel = buildDataModel();
    const { palette, colors } = getActivePlotColors(dataModel);
    renderYAxisAssignBox(dataModel);

    // Update palette preview strip
    if (els.plotPaletteStrip) {
      els.plotPaletteStrip.innerHTML = colors
        .map(c => `<span class="plot-swatch-dot" style="background:${c}" title="${c}"></span>`)
        .join('');
    }
    if (els.plotPaletteInfoBadge) {
      els.plotPaletteInfoBadge.textContent = `${palette.name} (${colors.length} 色)`;
    }

    if (dataModel.empty) {
      els.plotCanvasWrap.innerHTML = `<div class="plot-empty-msg">请上传 Excel / CSV 文件或点击上方「示例数据」开始科研绘图</div>`;
      if (els.plotSizeInfoBadge) els.plotSizeInfoBadge.textContent = '';
      if (els.plotCodeOutput) els.plotCodeOutput.textContent = '// 载入数据后将在此生成对应科研绘图代码';
      return;
    }

    const st = pState.style;
    const dark = st.darkBg;
    const bg = dark ? '#0F172A' : '#FFFFFF';
    const fg = dark ? '#F1F5F9' : '#0F172A';
    const muted = dark ? '#94A3B8' : '#475569';
    const gridCol = dark ? 'rgba(148,163,184,0.2)' : '#E2E8F0';

    const hasDualY = Boolean(dataModel.dualYAxis);
    const hasTopLegend = st.legendPos === 'top' && pState.chartType !== 'heatmap' && pState.chartType !== 'box';
    const hasRightLegend = st.legendPos === 'right' && pState.chartType !== 'heatmap' && pState.chartType !== 'box';
    const rotExtraBottom = st.xTickAngle > 0 ? 22 : 0;

    const pad = {
      l: 76,
      r:
        pState.chartType === 'heatmap'
          ? 92
          : hasDualY && hasRightLegend
          ? 196
          : hasDualY
          ? 80
          : hasRightLegend
          ? 136
          : 30,
      t: (st.title ? 44 : 20) + (hasTopLegend ? 28 : 0),
      b: 58 + rotExtraBottom
    };

    const rw = Math.max(0.1, Number(st.aspectW) || 16);
    const rh = Math.max(0.1, Number(st.aspectH) || 10);
    const ratio = Math.max(0.2, Math.min(5, rw / rh));
    const baseArea = 760 * 475;
    let W = Math.round(Math.sqrt(baseArea * ratio));
    let H = Math.round(W / ratio);
    const scaleUp = Math.max(1, (pad.l + pad.r + 180) / W, (pad.t + pad.b + 150) / H);
    if (scaleUp > 1) {
      W = Math.round(W * scaleUp);
      H = Math.round(H * scaleUp);
    }

    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;
    const clipId = 'plotClip_' + Math.random().toString(36).slice(2, 7);

    if (els.plotSizeInfoBadge) {
      els.plotSizeInfoBadge.textContent = `${W} × ${H} (${Number(rw.toFixed(2))}:${Number(rh.toFixed(2))})`;
    }
    els.plotCanvasWrap.style.setProperty('--plot-aspect', (W / H).toFixed(4));

    let svgBody = `<defs><clipPath id="${clipId}"><rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}"/></clipPath></defs>`;
    svgBody += `<rect x="0" y="0" width="${W}" height="${H}" fill="${bg}"/>`;

    // Title
    if (st.title) {
      svgBody += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="28" text-anchor="middle" font-size="${st.titleFontSize}" font-weight="700" fill="${fg}">${renderRichText(st.title, st)}</text>`;
    }

    if (pState.chartType === 'heatmap') {
      svgBody += renderHeatmapBody(dataModel, colors, pad, pw, ph, fg, muted, st);
    } else if (pState.chartType === 'scatter') {
      svgBody += renderScatterBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st, clipId);
    } else if (pState.chartType === 'box') {
      svgBody += renderBoxBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st, clipId);
    } else if (pState.chartType === 'line') {
      svgBody += renderLineBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st, clipId);
    } else {
      svgBody += renderBarBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st, clipId);
    }

    // Axis Labels
    if (st.xLabel) {
      svgBody += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="${st.axisFontSize}" font-weight="600" fill="${fg}">${renderRichText(st.xLabel, st)}</text>`;
    }
    if (st.yLabel) {
      svgBody += `<text x="20" y="${(pad.t + ph / 2).toFixed(1)}" text-anchor="middle" font-size="${st.axisFontSize}" font-weight="600" fill="${fg}" transform="rotate(-90 20 ${(pad.t + ph / 2).toFixed(1)})">${renderRichText(st.yLabel, st)}</text>`;
    }
    if (hasDualY && st.y2Label) {
      const y2x = pad.l + pw + 60;
      svgBody += `<text x="${y2x}" y="${(pad.t + ph / 2).toFixed(1)}" text-anchor="middle" font-size="${st.axisFontSize}" font-weight="600" fill="${fg}" transform="rotate(-90 ${y2x} ${(pad.t + ph / 2).toFixed(1)})">${renderRichText(st.y2Label, st)}</text>`;
    }

    // Legend
    if (st.legendPos !== 'none' && pState.chartType !== 'heatmap' && pState.chartType !== 'box') {
      svgBody += renderPlotLegend(dataModel.series, colors, pad, pw, ph, W, fg, bg, st, hasDualY);
    }

    const fontCss = escapeXml(st.fontFamily || "Arial, Helvetica, 'Microsoft YaHei', sans-serif");
    els.plotCanvasWrap.innerHTML = `<svg id="mainPlotSvg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="font-family:${fontCss}">${svgBody}</svg>`;

    // Update synchronized export code
    if (els.plotCodeOutput && window.PlotExporter) {
      const code = window.PlotExporter.generatePlotCode(pState.codeFormat, {
        chartType: pState.chartType,
        dataModel,
        colors,
        paletteName: palette.name,
        style: { ...st, canvasWidth: W, canvasHeight: H }
      });
      els.plotCodeOutput.textContent = code;
    }
  }

  function resolveBoundScale(rawMin, rawMax, manualMinStr, manualMaxStr, desiredCount, includeZero = false) {
    let lo = rawMin;
    let hi = rawMax;
    if (includeZero) {
      if (lo > 0) lo = 0;
      if (hi < 0) hi = 0;
    }
    const manualMin = manualMinStr !== '' && Number.isFinite(Number(manualMinStr)) ? Number(manualMinStr) : null;
    const manualMax = manualMaxStr !== '' && Number.isFinite(Number(manualMaxStr)) ? Number(manualMaxStr) : null;
    let loEff = manualMin !== null ? manualMin : lo;
    let hiEff = manualMax !== null ? manualMax : hi;
    if (loEff > hiEff) [loEff, hiEff] = [hiEff, loEff];
    if (loEff === hiEff) {
      loEff = loEff === 0 ? -1 : loEff * 0.9;
      hiEff = hiEff === 0 ? 1 : hiEff * 1.1;
    }

    const tickInfo = niceTicks(loEff, hiEff, desiredCount);
    const finalMin = manualMin !== null ? manualMin : tickInfo.min;
    const finalMax = manualMax !== null ? manualMax : tickInfo.max;
    let ticks = tickInfo.ticks.filter(t => t >= finalMin - 1e-9 && t <= finalMax + 1e-9);
    if (ticks.length < 2) {
      const cnt = Math.max(2, Math.min(12, parseInt(desiredCount, 10) || 5));
      ticks = [];
      for (let i = 0; i < cnt; i++) {
        ticks.push(Number((finalMin + ((finalMax - finalMin) * i) / (cnt - 1)).toPrecision(10)));
      }
    }
    return { min: finalMin, max: finalMax, ticks };
  }

  function resolveYScale(rawMin, rawMax, st, includeZero = false) {
    return resolveBoundScale(rawMin, rawMax, st.yMin, st.yMax, st.yTickCount, includeZero);
  }

  function resolveY2Scale(rawMin, rawMax, st, includeZero = false) {
    return resolveBoundScale(rawMin, rawMax, st.y2Min, st.y2Max, st.y2TickCount, includeZero);
  }

  function resolveXScale(rawMin, rawMax, st) {
    return resolveBoundScale(rawMin, rawMax, st.xMin, st.xMax, st.xTickCount, false);
  }

  function drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st, yScaleRight = null) {
    let s = '';
    const tickLen = 5;
    const yTickOffset = st.tickDirection === 'in' ? tickLen : -tickLen;

    yScale.ticks.forEach(tv => {
      const frac = (tv - yScale.min) / (yScale.max - yScale.min || 1);
      const y = pad.t + ph - frac * ph;
      if (st.showGrid) {
        s += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${pad.l + pw}" y2="${y.toFixed(1)}" stroke="${gridCol}" stroke-dasharray="4,3"/>`;
      }
      s += `<line x1="${pad.l}" y1="${y.toFixed(1)}" x2="${(pad.l + yTickOffset).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
      s += `<text x="${pad.l - 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="${st.tickFontSize}" fill="${muted}">${fmtTick(tv, st.decimals)}</text>`;
    });

    if (yScaleRight) {
      const rx = pad.l + pw;
      const rTickOffset = st.tickDirection === 'in' ? -tickLen : tickLen;
      yScaleRight.ticks.forEach(tv => {
        const frac = (tv - yScaleRight.min) / (yScaleRight.max - yScaleRight.min || 1);
        const y = pad.t + ph - frac * ph;
        s += `<line x1="${rx}" y1="${y.toFixed(1)}" x2="${(rx + rTickOffset).toFixed(1)}" y2="${y.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
        s += `<text x="${rx + 9}" y="${(y + 3.5).toFixed(1)}" text-anchor="start" font-size="${st.tickFontSize}" fill="${muted}">${fmtTick(tv, st.decimals)}</text>`;
      });
    }

    // Axis spines
    if (st.frameStyle === 'box') {
      s += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="${fg}" stroke-width="1.4"/>`;
    } else {
      s += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.4"/>`;
      s += `<line x1="${pad.l}" y1="${pad.t + ph}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.4"/>`;
      if (yScaleRight) {
        s += `<line x1="${pad.l + pw}" y1="${pad.t}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.4"/>`;
      }
    }
    return s;
  }

  function drawCategoricalXLabels(categories, centers, pad, ph, fg, muted, st) {
    let s = '';
    const custom = st.xTickLabels && st.xTickLabels.trim() ? st.xTickLabels.split(',').map(t => t.trim()) : null;
    const tickLen = st.tickDirection === 'in' ? -5 : 5;
    const maxLabels = Math.max(10, Math.min(20, parseInt(st.xTickCount, 10) || 12));
    const step = categories.length > 14 ? Math.ceil(categories.length / maxLabels) : 1;
    categories.forEach((cat, idx) => {
      if (idx % step !== 0 && idx !== categories.length - 1) return;
      const cx = centers[idx];
      const lbl = custom && custom[idx] !== undefined ? custom[idx] : cat;
      s += `<line x1="${cx.toFixed(1)}" y1="${pad.t + ph}" x2="${cx.toFixed(1)}" y2="${pad.t + ph + tickLen}" stroke="${fg}" stroke-width="1.2"/>`;
      if (st.xTickAngle > 0) {
        s += `<text x="${cx.toFixed(1)}" y="${pad.t + ph + 14}" text-anchor="end" font-size="${st.tickFontSize}" fill="${muted}" transform="rotate(-${st.xTickAngle} ${cx.toFixed(1)} ${pad.t + ph + 14})">${renderRichText(lbl, st)}</text>`;
      } else {
        s += `<text x="${cx.toFixed(1)}" y="${pad.t + ph + 17}" text-anchor="middle" font-size="${st.tickFontSize}" fill="${muted}">${renderRichText(lbl, st)}</text>`;
      }
    });
    return s;
  }

  function collectAxisBounds(seriesList, includeErrors = false) {
    const vals = [];
    seriesList.forEach(s => {
      if (s.points) {
        s.points.forEach(p => vals.push(p.y));
      } else if (s.values) {
        s.values.forEach((v, i) => {
          const e = includeErrors && s.errors ? s.errors[i] || 0 : 0;
          vals.push(v + e, v - e);
        });
      }
    });
    if (!vals.length) return [0, 1];
    return [Math.min(...vals), Math.max(...vals)];
  }

  function renderBarBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st, clipId) {
    const leftSeries = dataModel.series.filter(s => s.yAxis !== 'right');
    const rightSeries = dataModel.series.filter(s => s.yAxis === 'right');
    const [lMin, lMax] = collectAxisBounds(leftSeries.length ? leftSeries : rightSeries, true);
    const yScale = resolveYScale(lMin, lMax, st, true);

    let yScaleRight = null;
    if (dataModel.dualYAxis && rightSeries.length) {
      const [rMin, rMax] = collectAxisBounds(rightSeries, true);
      yScaleRight = resolveY2Scale(rMin, rMax, st, true);
    }

    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st, yScaleRight);

    const nGroups = dataModel.categories.length;
    const nSeries = dataModel.series.length;
    const groupW = pw / Math.max(1, nGroups);
    const gap = nGroups > 40 ? 0.5 : Math.min(4, Math.max(1.5, groupW * 0.03));
    const usableW = groupW * (nGroups > 40 ? 0.88 : 0.76);
    const barW = Math.max(0.8, (usableW - gap * (nSeries - 1)) / Math.max(1, nSeries));

    const centers = [];
    let barsSvg = '';
    for (let gi = 0; gi < nGroups; gi++) {
      const gx = pad.l + gi * groupW + (groupW - (barW * nSeries + gap * (nSeries - 1))) / 2;
      centers.push(pad.l + gi * groupW + groupW / 2);

      for (let si = 0; si < nSeries; si++) {
        const ser = dataModel.series[si];
        const ys = ser.yAxis === 'right' && yScaleRight ? yScaleRight : yScale;
        const zeroY = pad.t + ph - ((0 - ys.min) / (ys.max - ys.min || 1)) * ph;
        const clampedZeroY = Math.max(pad.t, Math.min(pad.t + ph, zeroY));

        const val = ser.values[gi] ?? 0;
        const err = ser.errors ? ser.errors[gi] || 0 : 0;
        const valY = pad.t + ph - ((val - ys.min) / (ys.max - ys.min || 1)) * ph;
        const bx = gx + si * (barW + gap);
        const by = Math.min(valY, clampedZeroY);
        const bh = Math.max(1, Math.abs(valY - clampedZeroY));
        const col = colors[si % colors.length];

        barsSvg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${col}"/>`;

        if (err > 0) {
          const topY = pad.t + ph - ((val + err - ys.min) / (ys.max - ys.min || 1)) * ph;
          const botY = pad.t + ph - ((val - err - ys.min) / (ys.max - ys.min || 1)) * ph;
          const cx = bx + barW / 2;
          barsSvg += `<line x1="${cx.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
          barsSvg += `<line x1="${(cx - 3.5).toFixed(1)}" y1="${topY.toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${topY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
          barsSvg += `<line x1="${(cx - 3.5).toFixed(1)}" y1="${botY.toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
        }

        if (st.showDataLabels && nGroups * nSeries <= 45) {
          const ly = val >= 0 ? Math.max(pad.t + 10, by - 5) : Math.min(pad.t + ph - 3, by + bh + st.labelFontSize + 2);
          barsSvg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${fg}">${val.toFixed(st.decimals)}</text>`;
        }
      }
    }

    svg += `<g clip-path="url(#${clipId})">${barsSvg}</g>`;
    svg += drawCategoricalXLabels(dataModel.categories, centers, pad, ph, fg, muted, st);
    return svg;
  }

  function renderLineBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st, clipId) {
    const leftSeries = dataModel.series.filter(s => s.yAxis !== 'right');
    const rightSeries = dataModel.series.filter(s => s.yAxis === 'right');
    const [lMin, lMax] = collectAxisBounds(leftSeries.length ? leftSeries : rightSeries, false);
    const yScale = resolveYScale(lMin, lMax, st, false);

    let yScaleRight = null;
    if (dataModel.dualYAxis && rightSeries.length) {
      const [rMin, rMax] = collectAxisBounds(rightSeries, false);
      yScaleRight = resolveY2Scale(rMin, rMax, st, false);
    }

    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st, yScaleRight);

    let xScale = null;
    if (dataModel.xIsNumeric) {
      const allX = dataModel.series.flatMap(s => s.xValues || dataModel.xValues);
      xScale = resolveXScale(Math.min(...allX), Math.max(...allX), st);
      const tickLen = st.tickDirection === 'in' ? -5 : 5;
      xScale.ticks.forEach(tx => {
        const fx = (tx - xScale.min) / (xScale.max - xScale.min || 1);
        const x = pad.l + fx * pw;
        if (st.showGrid) {
          svg += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${pad.t + ph}" stroke="${gridCol}" stroke-dasharray="4,3"/>`;
        }
        svg += `<line x1="${x.toFixed(1)}" y1="${pad.t + ph}" x2="${x.toFixed(1)}" y2="${pad.t + ph + tickLen}" stroke="${fg}" stroke-width="1.2"/>`;
        svg += `<text x="${x.toFixed(1)}" y="${pad.t + ph + 17}" text-anchor="middle" font-size="${st.tickFontSize}" fill="${muted}">${fmtTick(tx, st.decimals)}</text>`;
      });
    } else {
      const nPts = dataModel.categories.length;
      const centers = dataModel.categories.map((_, i) => (nPts === 1 ? pad.l + pw / 2 : pad.l + (i / (nPts - 1)) * pw));
      svg += drawCategoricalXLabels(dataModel.categories, centers, pad, ph, fg, muted, st);
    }

    let linesSvg = '';
    dataModel.series.forEach((s, si) => {
      const col = colors[si % colors.length];
      const ys = s.yAxis === 'right' && yScaleRight ? yScaleRight : yScale;
      const seriesX = s.xValues || dataModel.xValues;
      const pts = s.values.map((yv, i) => {
        const px = dataModel.xIsNumeric
          ? pad.l + ((seriesX[i] - xScale.min) / (xScale.max - xScale.min || 1)) * pw
          : s.values.length === 1
          ? pad.l + pw / 2
          : pad.l + (i / (s.values.length - 1)) * pw;
        const py = pad.t + ph - ((yv - ys.min) / (ys.max - ys.min || 1)) * ph;
        return [px, py, yv];
      });

      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      linesSvg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${pts.length > 60 ? 1.8 : 2.4}" stroke-linecap="round" stroke-linejoin="round"/>`;

      const showMarkers = pts.length <= 80;
      const showPointLabels = st.showDataLabels && pts.length <= 50;
      pts.forEach(([px, py, yv]) => {
        if (showMarkers) {
          if (si % 3 === 0) {
            linesSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.2" fill="${col}" stroke="${bg}" stroke-width="1.4"/>`;
          } else if (si % 3 === 1) {
            linesSvg += `<rect x="${(px - 3.8).toFixed(1)}" y="${(py - 3.8).toFixed(1)}" width="7.6" height="7.6" fill="${col}" stroke="${bg}" stroke-width="1.2"/>`;
          } else {
            linesSvg += `<polygon points="${px.toFixed(1)},${(py - 4.8).toFixed(1)} ${(px - 4.4).toFixed(1)},${(py + 3.8).toFixed(1)} ${(px + 4.4).toFixed(1)},${(py + 3.8).toFixed(1)}" fill="${col}" stroke="${bg}" stroke-width="1.2"/>`;
          }
        }
        if (showPointLabels) {
          linesSvg += `<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${fg}">${yv.toFixed(st.decimals)}</text>`;
        }
      });
    });

    svg += `<g clip-path="url(#${clipId})">${linesSvg}</g>`;
    return svg;
  }

  function renderScatterBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st, clipId) {
    const allPts = dataModel.series.flatMap(s => s.points);
    const xScale = resolveXScale(Math.min(...allPts.map(p => p.x)), Math.max(...allPts.map(p => p.x)), st);

    const leftSeries = dataModel.series.filter(s => s.yAxis !== 'right');
    const rightSeries = dataModel.series.filter(s => s.yAxis === 'right');
    const [lMin, lMax] = collectAxisBounds(leftSeries.length ? leftSeries : rightSeries, false);
    const yScale = resolveYScale(lMin, lMax, st, false);

    let yScaleRight = null;
    if (dataModel.dualYAxis && rightSeries.length) {
      const [rMin, rMax] = collectAxisBounds(rightSeries, false);
      yScaleRight = resolveY2Scale(rMin, rMax, st, false);
    }

    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st, yScaleRight);
    const tickLen = st.tickDirection === 'in' ? -5 : 5;
    xScale.ticks.forEach(tx => {
      const fx = (tx - xScale.min) / (xScale.max - xScale.min || 1);
      const x = pad.l + fx * pw;
      if (st.showGrid) {
        svg += `<line x1="${x.toFixed(1)}" y1="${pad.t}" x2="${x.toFixed(1)}" y2="${pad.t + ph}" stroke="${gridCol}" stroke-dasharray="4,3"/>`;
      }
      svg += `<line x1="${x.toFixed(1)}" y1="${pad.t + ph}" x2="${x.toFixed(1)}" y2="${pad.t + ph + tickLen}" stroke="${fg}" stroke-width="1.2"/>`;
      svg += `<text x="${x.toFixed(1)}" y="${pad.t + ph + 17}" text-anchor="middle" font-size="${st.tickFontSize}" fill="${muted}">${fmtTick(tx, st.decimals)}</text>`;
    });

    let ptsSvg = '';
    dataModel.series.forEach((s, si) => {
      const col = colors[si % colors.length];
      const ys = s.yAxis === 'right' && yScaleRight ? yScaleRight : yScale;
      s.points.forEach(pt => {
        const px = pad.l + ((pt.x - xScale.min) / (xScale.max - xScale.min || 1)) * pw;
        const py = pad.t + ph - ((pt.y - ys.min) / (ys.max - ys.min || 1)) * ph;
        ptsSvg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="${col}" fill-opacity="0.86" stroke="${bg}" stroke-width="1.1"/>`;
        if (st.showDataLabels && allPts.length <= 60) {
          ptsSvg += `<text x="${(px + 6).toFixed(1)}" y="${(py - 4).toFixed(1)}" font-size="${st.labelFontSize}" fill="${fg}">(${pt.x.toFixed(st.decimals)},${pt.y.toFixed(st.decimals)})</text>`;
        }
      });
    });

    svg += `<g clip-path="url(#${clipId})">${ptsSvg}</g>`;
    return svg;
  }

  function renderHeatmapBody(dataModel, colors, pad, pw, ph, fg, muted, st) {
    const flat = dataModel.matrix.flat();
    const minV = st.yMin !== '' && Number.isFinite(Number(st.yMin)) ? Number(st.yMin) : Math.min(...flat);
    const maxV = st.yMax !== '' && Number.isFinite(Number(st.yMax)) ? Number(st.yMax) : Math.max(...flat);
    const span = maxV - minV || 1;

    const nRows = dataModel.rowLabels.length;
    const nCols = dataModel.colLabels.length;
    const cellW = pw / Math.max(1, nCols);
    const cellH = ph / Math.max(1, nRows);

    const sampleRamp = t => {
      const clamped = Math.max(0, Math.min(1, t));
      const pos = clamped * (colors.length - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(colors.length - 1, Math.ceil(pos));
      return lo === hi ? colors[lo] : deps.interpolateHex(colors[lo], colors[hi], pos - lo);
    };

    let svg = '';
    for (let r = 0; r < nRows; r++) {
      for (let c = 0; c < nCols; c++) {
        const val = dataModel.matrix[r][c];
        const fill = sampleRamp((val - minV) / span);
        const rx = pad.l + c * cellW;
        const ry = pad.t + r * cellH;
        svg += `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${(cellW - 1).toFixed(1)}" height="${(cellH - 1).toFixed(1)}" rx="2" fill="${fill}"/>`;
        if (st.showDataLabels && nRows * nCols <= 144) {
          const txtCol = deps.getContrastText(fill);
          svg += `<text x="${(rx + cellW / 2).toFixed(1)}" y="${(ry + cellH / 2 + st.labelFontSize * 0.35).toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${txtCol}">${val.toFixed(st.decimals)}</text>`;
        }
      }
      svg += `<text x="${pad.l - 8}" y="${(pad.t + r * cellH + cellH / 2 + 3.5).toFixed(1)}" text-anchor="end" font-size="${st.tickFontSize}" fill="${fg}">${renderRichText(dataModel.rowLabels[r], st)}</text>`;
    }

    const centers = dataModel.colLabels.map((_, c) => pad.l + c * cellW + cellW / 2);
    svg += drawCategoricalXLabels(dataModel.colLabels, centers, pad, ph, fg, muted, st);
    svg += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="${fg}" stroke-width="1.2"/>`;

    // Colorbar
    const cbX = pad.l + pw + 18;
    const cbW = 16;
    const gradId = 'plotHmGrad_' + Math.random().toString(36).slice(2, 7);
    const stops = colors.map((col, idx) => `<stop offset="${(idx / Math.max(1, colors.length - 1)) * 100}%" stop-color="${col}"/>`).join('');
    svg += `<defs><linearGradient id="${gradId}" x1="0" y1="1" x2="0" y2="0">${stops}</linearGradient></defs>`;
    svg += `<rect x="${cbX}" y="${pad.t}" width="${cbW}" height="${ph}" rx="2" fill="url(#${gradId})" stroke="${fg}" stroke-width="0.8"/>`;

    const cbTicks = [0, 0.25, 0.5, 0.75, 1];
    cbTicks.forEach(t => {
      const ty = pad.t + ph * (1 - t);
      const val = minV + t * span;
      svg += `<line x1="${cbX + cbW}" y1="${ty.toFixed(1)}" x2="${cbX + cbW + 4}" y2="${ty.toFixed(1)}" stroke="${fg}" stroke-width="1"/>`;
      svg += `<text x="${cbX + cbW + 7}" y="${(ty + 3.5).toFixed(1)}" font-size="${Math.max(9, st.tickFontSize - 0.5)}" fill="${muted}">${fmtTick(val, st.decimals)}</text>`;
    });

    return svg;
  }

  function renderBoxBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st) {
    const allVals = dataModel.series.flatMap(s => s.values);
    const yScale = resolveYScale(Math.min(...allVals), Math.max(...allVals), st, false);
    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st);

    const n = dataModel.series.length;
    const slotW = pw / Math.max(1, n);
    const boxW = Math.min(54, slotW * 0.52);
    const yMap = v => pad.t + ph - ((v - yScale.min) / (yScale.max - yScale.min || 1)) * ph;

    const quantile = (sorted, q) => {
      const pos = (sorted.length - 1) * q;
      const base = Math.floor(pos);
      const rest = pos - base;
      return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
    };

    const centers = [];
    dataModel.series.forEach((s, i) => {
      const sorted = [...s.values].sort((a, b) => a - b);
      if (!sorted.length) return;
      const q1 = quantile(sorted, 0.25);
      const med = quantile(sorted, 0.5);
      const q3 = quantile(sorted, 0.75);
      const iqr = q3 - q1;
      const loW = sorted.find(v => v >= q1 - 1.5 * iqr) ?? sorted[0];
      const hiW = [...sorted].reverse().find(v => v <= q3 + 1.5 * iqr) ?? sorted[sorted.length - 1];

      const cx = pad.l + i * slotW + slotW / 2;
      centers.push(cx);
      const col = colors[i % colors.length];

      const yHi = yMap(hiW);
      const yLo = yMap(loW);
      const yQ3 = yMap(q3);
      const yQ1 = yMap(q1);
      const yMed = yMap(med);

      svg += `<line x1="${cx.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yQ3.toFixed(1)}" stroke="${fg}" stroke-width="1.3"/>`;
      svg += `<line x1="${cx.toFixed(1)}" y1="${yQ1.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${fg}" stroke-width="1.3"/>`;
      svg += `<line x1="${(cx - boxW * 0.28).toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${(cx + boxW * 0.28).toFixed(1)}" y2="${yHi.toFixed(1)}" stroke="${fg}" stroke-width="1.3"/>`;
      svg += `<line x1="${(cx - boxW * 0.28).toFixed(1)}" y1="${yLo.toFixed(1)}" x2="${(cx + boxW * 0.28).toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${fg}" stroke-width="1.3"/>`;

      svg += `<rect x="${(cx - boxW / 2).toFixed(1)}" y="${yQ3.toFixed(1)}" width="${boxW.toFixed(1)}" height="${Math.max(2, yQ1 - yQ3).toFixed(1)}" rx="3" fill="${col}" fill-opacity="0.78" stroke="${fg}" stroke-width="1.3"/>`;
      svg += `<line x1="${(cx - boxW / 2).toFixed(1)}" y1="${yMed.toFixed(1)}" x2="${(cx + boxW / 2).toFixed(1)}" y2="${yMed.toFixed(1)}" stroke="${fg}" stroke-width="2.2"/>`;

      if (st.showDataLabels) {
        svg += `<text x="${cx.toFixed(1)}" y="${(yHi - 6).toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${fg}">${med.toFixed(st.decimals)}</text>`;
      }
    });

    svg += drawCategoricalXLabels(dataModel.series.map(s => s.name), centers, pad, ph, fg, muted, st);
    return svg;
  }

  function estimateTextWidth(str, fontSize = 11) {
    let w = 0;
    for (const ch of String(str || '')) {
      w += /[\u4e00-\u9fa5\u3000-\u303f\uff00-\uffef]/.test(ch) ? fontSize : fontSize * 0.58;
    }
    return w;
  }

  function renderPlotLegend(series, colors, pad, pw, ph, W, fg, bg, st, hasDualY = false) {
    let svg = '';
    const getSeriesLabel = (s, maxLen) => {
      const base = s.name.slice(0, maxLen);
      return hasDualY ? `${base} [${s.yAxis === 'right' ? '右' : '左'}]` : base;
    };

    if (st.legendPos === 'right') {
      const lx = pad.l + pw + (hasDualY ? 76 : 18);
      let ly = pad.t + 8;
      series.forEach((s, i) => {
        const col = colors[i % colors.length];
        svg += `<rect x="${lx}" y="${ly}" width="12" height="12" rx="2" fill="${col}"/>`;
        svg += `<text x="${lx + 18}" y="${ly + 10}" font-size="11" fill="${fg}">${renderRichText(getSeriesLabel(s, 18), st)}</text>`;
        ly += 22;
      });
    } else if (st.legendPos === 'inside') {
      const labels = series.map(s => getSeriesLabel(s, 20));
      const boxW = Math.max(128, Math.min(240, Math.max(...labels.map(l => estimateTextWidth(l, 10.5))) + 38));
      const boxH = series.length * 20 + 12;
      const lx = pad.l + pw - boxW - 10;
      const ly = pad.t + 10;
      svg += `<rect x="${lx}" y="${ly}" width="${boxW.toFixed(1)}" height="${boxH}" rx="6" fill="${bg}" fill-opacity="0.88" stroke="${fg}" stroke-opacity="0.16"/>`;
      series.forEach((s, i) => {
        const col = colors[i % colors.length];
        const ry = ly + 10 + i * 20;
        svg += `<rect x="${(lx + 10).toFixed(1)}" y="${ry}" width="11" height="11" rx="2" fill="${col}"/>`;
        svg += `<text x="${(lx + 26).toFixed(1)}" y="${ry + 9.5}" font-size="10.5" fill="${fg}">${renderRichText(labels[i], st)}</text>`;
      });
    } else {
      // top: measure each label dynamically and pack cleanly into centered rows
      const items = series.map((s, i) => {
        const label = getSeriesLabel(s, 20);
        return {
          label,
          color: colors[i % colors.length],
          width: Math.max(76, estimateTextWidth(label, 11) + 32)
        };
      });
      const rows = [];
      let curRow = [];
      let curW = 0;
      for (const item of items) {
        if (curRow.length > 0 && curW + item.width > pw) {
          rows.push({ items: curRow, width: curW });
          curRow = [];
          curW = 0;
        }
        curRow.push(item);
        curW += item.width;
      }
      if (curRow.length > 0) rows.push({ items: curRow, width: curW });

      const baseY = st.title ? 40 : 12;
      rows.slice(0, 2).forEach((row, rIdx) => {
        let x = pad.l + Math.max(0, (pw - row.width) / 2);
        const y = baseY + rIdx * 17;
        row.items.forEach(item => {
          svg += `<rect x="${x.toFixed(1)}" y="${y}" width="12" height="12" rx="2" fill="${item.color}"/>`;
          svg += `<text x="${(x + 17).toFixed(1)}" y="${y + 10}" font-size="11" fill="${fg}">${renderRichText(item.label, st)}</text>`;
          x += item.width;
        });
      });
    }
    return svg;
  }

  // ==================== UI Population & Sync ====================
  function populatePaletteOptions() {
    if (!els.plotPaletteSelect) return;
    const palettes = deps.getPalettes();
    const groups = {
      qualitative: [],
      sequential: [],
      diverging: [],
      diagram: []
    };
    palettes.forEach(p => {
      (groups[p.category] || groups.qualitative).push(p);
    });
    const labels = {
      qualitative: '定性分类 (柱图/折线/散点/箱线)',
      sequential: '连续渐变 (单调热图)',
      diverging: '发散对比 (正负矩阵)',
      diagram: '低饱和柔和色卡'
    };
    els.plotPaletteSelect.innerHTML = Object.entries(groups)
      .filter(([, arr]) => arr.length > 0)
      .map(
        ([cat, arr]) =>
          `<optgroup label="${labels[cat]}">${arr
            .map(p => `<option value="${escapeXml(p.id)}">${escapeXml(p.name)}${p.colorblindSafe ? ' [色盲友好]' : ''}</option>`)
            .join('')}</optgroup>`
      )
      .join('');
    els.plotPaletteSelect.value = pState.paletteId;
  }

  function populateSheetAndColumns(autoMap = true) {
    const wb = pState.workbook;
    if (!wb) return;
    els.plotFileMeta.textContent = `${wb.fileName}（${wb.sheets.length} 个工作表）`;

    if (wb.sheets.length > 1) {
      els.plotSheetRow.classList.remove('hidden');
      els.plotSheetSelect.innerHTML = wb.sheets
        .map((s, idx) => `<option value="${idx}">${escapeXml(s.name)} (${s.rows.length}行)</option>`)
        .join('');
      els.plotSheetSelect.value = String(pState.sheetIdx);
    } else {
      els.plotSheetRow.classList.add('hidden');
    }

    const sheet = getCurrentSheet();
    if (!sheet) return;

    if (autoMap) {
      pState.xCols = [0];
      const numericCols = [];
      for (let i = 0; i < sheet.headers.length; i++) {
        if (i !== 0 && isColumnNumeric(sheet, i)) numericCols.push(i);
      }
      pState.yCols = numericCols.length ? numericCols.slice(0, 6) : [Math.min(1, sheet.headers.length - 1)];
      pState.groupCol = -1;
      pState.errCol = -1;

      pState.style.xLabel = sheet.headers[pState.xCols[0]] || 'X Axis';
      pState.style.yLabel = pState.yCols.length === 1 ? sheet.headers[pState.yCols[0]] : 'Value';
      els.plotXLabelInput.value = pState.style.xLabel;
      els.plotYLabelInput.value = pState.style.yLabel;
    }

    // Column options for Group & Error selects
    const colOpts = sheet.headers
      .map((h, i) => `<option value="${i}">${escapeXml(h)} ${isColumnNumeric(sheet, i) ? '(数值)' : '(文本)'}</option>`)
      .join('');

    // Group & Error column options
    const optNone = `<option value="-1">无（使用多 Y 列作系列）</option>`;
    els.plotGroupColSelect.innerHTML = optNone + colOpts;
    els.plotGroupColSelect.value = String(pState.groupCol);

    els.plotErrColSelect.innerHTML = `<option value="-1">无误差棒</option>` + colOpts;
    els.plotErrColSelect.value = String(pState.errCol);

    // Multi-X checkboxes
    if (els.plotXColsBox) {
      els.plotXColsBox.innerHTML = sheet.headers
        .map((h, i) => {
          const checked = pState.xCols.includes(i) ? 'checked' : '';
          return `<label class="ycol-chip"><input type="checkbox" value="${i}" ${checked}/><span>${escapeXml(h)}</span></label>`;
        })
        .join('');
    }
    syncMultiXModeVisibility();

    // Multi-Y checkboxes
    els.plotYColsBox.innerHTML = sheet.headers
      .map((h, i) => {
        const checked = pState.yCols.includes(i) ? 'checked' : '';
        return `<label class="ycol-chip"><input type="checkbox" value="${i}" ${checked}/><span>${escapeXml(h)}</span></label>`;
      })
      .join('');

    renderDataPreviewTable(sheet);
  }

  function renderYAxisAssignBox(dataModel) {
    if (!els.plotYAxisAssignWrap || !els.plotYAxisAssignBox) return;
    const canDual = ['bar', 'line', 'scatter'].includes(pState.chartType) && dataModel.series && dataModel.series.length >= 2;
    if (els.plotDualYCheck) {
      els.plotDualYCheck.checked = pState.dualYAxis;
      els.plotDualYCheck.disabled = !canDual;
    }
    if (els.plotDualYConfigWrap) {
      els.plotDualYConfigWrap.classList.toggle('hidden', !(canDual && pState.dualYAxis));
    }
    els.plotYAxisAssignWrap.classList.toggle('hidden', !(canDual && pState.dualYAxis));
    if (!(canDual && pState.dualYAxis)) return;

    els.plotYAxisAssignBox.innerHTML = dataModel.series
      .map(s => {
        const isRight = s.yAxis === 'right';
        return `<button class="axis-assign-btn ${isRight ? 'is-right' : ''}" data-assign-series="${escapeXml(s.name)}" type="button"><span>${escapeXml(s.name)}</span><span class="axis-pill">${isRight ? '右轴' : '左轴'}</span></button>`;
      })
      .join('');
  }

  function syncMultiXModeVisibility() {
    if (!els.plotMultiXModeWrap) return;
    const isMultiX = pState.xCols.length > 1;
    els.plotMultiXModeWrap.classList.toggle('hidden', !isMultiX);
    if (els.plotMultiXModeSelect) els.plotMultiXModeSelect.value = pState.multiXMode;
  }

  function renderDataPreviewTable(sheet) {
    if (!els.plotPreviewTableWrap) return;
    const maxRows = Math.min(6, sheet.rows.length);
    const ths = sheet.headers.map(h => `<th>${escapeXml(h)}</th>`).join('');
    const trs = sheet.rows
      .slice(0, maxRows)
      .map(r => `<tr>${sheet.headers.map((_, i) => `<td>${escapeXml(r[i] ?? '')}</td>`).join('')}</tr>`)
      .join('');
    els.plotPreviewTableWrap.innerHTML = `
      <div class="preview-table-caption">数据预览（共 ${sheet.rows.length} 行 × ${sheet.headers.length} 列，展示前 ${maxRows} 行）</div>
      <div class="preview-table-scroll">
        <table class="data-preview-table">
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </div>
    `;
  }

  function loadSampleDataset(key) {
    const sample = SAMPLE_DATASETS[key];
    if (!sample) return;
    pState.workbook = { fileName: sample.fileName, sheets: sample.sheets };
    pState.sheetIdx = 0;
    pState.chartType = sample.preset.chartType;
    els.plotChartType.value = pState.chartType;
    populateSheetAndColumns(false);

    pState.xCols = [sample.preset.xCol];
    pState.yCols = [...sample.preset.yCols];
    pState.multiXMode = 'auto';
    pState.groupCol = -1;
    pState.errCol = -1;
    pState.style.title = sample.preset.title;
    pState.style.xLabel = sample.preset.xLabel;
    pState.style.yLabel = sample.preset.yLabel;
    pState.style.y2Label = 'Right Y Axis';
    pState.style.xMin = '';
    pState.style.xMax = '';
    pState.style.yMin = '';
    pState.style.yMax = '';
    pState.style.y2Min = '';
    pState.style.y2Max = '';
    pState.dualYAxis = false;
    pState.rightAxisSeries.clear();
    pState.style.showDataLabels = sample.preset.chartType === 'heatmap';

    syncControlsFromState();
    populateSheetAndColumns(false);
    if (pState.autoPaletteOnSwitch) {
      autoSelectScientificPalette(buildDataModel(), false);
    }
    renderPlot();
    deps.showToast(`已载入示例数据：${sample.fileName}`);
  }

  function syncControlsFromState() {
    const st = pState.style;
    els.plotTitleInput.value = st.title;
    els.plotXLabelInput.value = st.xLabel;
    els.plotYLabelInput.value = st.yLabel;
    if (els.plotY2LabelInput) els.plotY2LabelInput.value = st.y2Label;
    els.plotXMinInput.value = st.xMin;
    els.plotXMaxInput.value = st.xMax;
    els.plotYMinInput.value = st.yMin;
    els.plotYMaxInput.value = st.yMax;
    if (els.plotY2MinInput) els.plotY2MinInput.value = st.y2Min;
    if (els.plotY2MaxInput) els.plotY2MaxInput.value = st.y2Max;
    els.plotXTicksInput.value = String(st.xTickCount);
    els.plotYTicksInput.value = String(st.yTickCount);
    if (els.plotY2TicksInput) els.plotY2TicksInput.value = String(st.y2TickCount);
    els.plotXTickLabelsInput.value = st.xTickLabels;
    els.plotXTickAngleSelect.value = String(st.xTickAngle);
    els.plotTickDirSelect.value = st.tickDirection;
    els.plotFrameStyleSelect.value = st.frameStyle;
    els.plotGridCheck.checked = st.showGrid;
    els.plotDataLabelsCheck.checked = st.showDataLabels;
    els.plotDecimalsSelect.value = String(st.decimals);
    els.plotLegendPosSelect.value = st.legendPos;
    els.plotDarkBgCheck.checked = st.darkBg;
    els.plotTitleSizeInput.value = String(st.titleFontSize);
    if (els.plotAxisSizeInput) els.plotAxisSizeInput.value = String(st.axisFontSize);
    if (els.plotTickSizeInput) els.plotTickSizeInput.value = String(st.tickFontSize);
    if (els.plotFontFamilySelect) els.plotFontFamilySelect.value = st.fontFamily;
    if (els.plotAspectSelect) els.plotAspectSelect.value = st.aspectPreset || '16:10';
    if (els.plotAspectWInput) els.plotAspectWInput.value = String(st.aspectW ?? 16);
    if (els.plotAspectHInput) els.plotAspectHInput.value = String(st.aspectH ?? 10);
    if (els.plotLatexCheck) els.plotLatexCheck.checked = st.enableLatex;
    els.plotLabelSizeInput.value = String(st.labelFontSize);
    els.plotExportNameInput.value = st.fileName;
  }

  async function handleFileUpload(file) {
    if (!file || !window.ExcelParser) return;
    try {
      const parsed = await window.ExcelParser.parseFile(file);
      pState.workbook = parsed;
      pState.sheetIdx = 0;
      populateSheetAndColumns(true);
      pState.style.title = parsed.fileName.replace(/\.[^.]+$/, '');
      els.plotTitleInput.value = pState.style.title;
      if (pState.autoPaletteOnSwitch) {
        autoSelectScientificPalette(buildDataModel(), true);
      }
      renderPlot();
      deps.showToast(`成功读取 ${parsed.fileName}（${parsed.sheets[0].rows.length} 行）`);
    } catch (err) {
      deps.showToast(err.message || '读取 Excel 文件失败');
    }
  }

  function bindEvents() {
    // Upload & Drag/Drop
    els.plotFileInput.addEventListener('change', e => {
      const f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (f) handleFileUpload(f);
    });

    els.plotDropZone.addEventListener('dragover', e => {
      e.preventDefault();
      els.plotDropZone.classList.add('drag-over');
    });
    els.plotDropZone.addEventListener('dragleave', () => {
      els.plotDropZone.classList.remove('drag-over');
    });
    els.plotDropZone.addEventListener('drop', e => {
      e.preventDefault();
      els.plotDropZone.classList.remove('drag-over');
      const f = e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFileUpload(f);
    });

    // Sample buttons
    document.querySelectorAll('[data-sample-key]').forEach(btn => {
      btn.addEventListener('click', () => loadSampleDataset(btn.dataset.sampleKey));
    });

    // Sheet change
    els.plotSheetSelect.addEventListener('change', e => {
      pState.sheetIdx = parseInt(e.target.value, 10) || 0;
      populateSheetAndColumns(true);
      renderPlot();
    });

    // Chart type & column mapping
    els.plotChartType.addEventListener('change', e => {
      pState.chartType = e.target.value;
      if (pState.autoPaletteOnSwitch) {
        autoSelectScientificPalette(buildDataModel(), false);
      }
      renderPlot();
    });

    els.plotMultiXModeSelect.addEventListener('change', e => {
      pState.multiXMode = e.target.value;
      renderPlot();
    });

    els.plotXColsBox.addEventListener('change', () => {
      const checked = Array.from(els.plotXColsBox.querySelectorAll('input:checked')).map(cb => parseInt(cb.value, 10));
      if (checked.length === 0) {
        deps.showToast('请至少保留 1 个 X 轴数据列');
        const first = els.plotXColsBox.querySelector('input');
        if (first) first.checked = true;
        return;
      }
      pState.xCols = checked;
      syncMultiXModeVisibility();
      const sheet = getCurrentSheet();
      if (sheet) {
        pState.style.xLabel = checked.map(c => sheet.headers[c]).join(' / ');
        els.plotXLabelInput.value = pState.style.xLabel;
      }
      renderPlot();
    });

    els.plotXResetBtn.addEventListener('click', () => {
      pState.xCols = [0];
      populateSheetAndColumns(false);
      const sheet = getCurrentSheet();
      if (sheet) {
        pState.style.xLabel = sheet.headers[0] || 'X Axis';
        els.plotXLabelInput.value = pState.style.xLabel;
      }
      renderPlot();
    });

    els.plotXAllBtn.addEventListener('click', () => {
      const sheet = getCurrentSheet();
      if (!sheet) return;
      pState.xCols = sheet.headers.map((_, i) => i);
      populateSheetAndColumns(false);
      pState.style.xLabel = sheet.headers.join(' / ');
      els.plotXLabelInput.value = pState.style.xLabel;
      renderPlot();
    });

    els.plotYColsBox.addEventListener('change', () => {
      const checked = Array.from(els.plotYColsBox.querySelectorAll('input:checked')).map(cb => parseInt(cb.value, 10));
      if (checked.length === 0) {
        deps.showToast('请至少保留 1 个 Y 轴数据列');
        const first = els.plotYColsBox.querySelector('input');
        if (first) first.checked = true;
        return;
      }
      pState.yCols = checked;
      const sheet = getCurrentSheet();
      if (sheet) {
        pState.style.yLabel = checked.length === 1 ? sheet.headers[checked[0]] : 'Value';
        els.plotYLabelInput.value = pState.style.yLabel;
      }
      renderPlot();
    });

    els.plotYResetBtn.addEventListener('click', () => {
      const sheet = getCurrentSheet();
      if (!sheet) return;
      const numericCols = [];
      for (let i = 0; i < sheet.headers.length; i++) {
        if (!pState.xCols.includes(i) && isColumnNumeric(sheet, i)) numericCols.push(i);
      }
      pState.yCols = numericCols.length ? numericCols : [Math.min(1, sheet.headers.length - 1)];
      populateSheetAndColumns(false);
      pState.style.yLabel = pState.yCols.length === 1 ? sheet.headers[pState.yCols[0]] : 'Value';
      els.plotYLabelInput.value = pState.style.yLabel;
      renderPlot();
    });

    els.plotYAllBtn.addEventListener('click', () => {
      const sheet = getCurrentSheet();
      if (!sheet) return;
      pState.yCols = sheet.headers.map((_, i) => i);
      populateSheetAndColumns(false);
      pState.style.yLabel = 'Value';
      els.plotYLabelInput.value = pState.style.yLabel;
      renderPlot();
    });

    if (els.plotDualYCheck) {
      els.plotDualYCheck.addEventListener('change', e => {
        pState.dualYAxis = e.target.checked;
        if (pState.dualYAxis) {
          const dm = buildDataModel();
          const hasAnyRight = dm.series.some(s => pState.rightAxisSeries.has(s.name));
          if (!hasAnyRight && dm.series.length >= 2) {
            dm.series.slice(1).forEach(s => pState.rightAxisSeries.add(s.name));
            const rightNames = dm.series.slice(1).map(s => s.name);
            pState.style.yLabel = dm.series[0].name;
            pState.style.y2Label = rightNames.length === 1 ? rightNames[0] : 'Right Y Axis';
            els.plotYLabelInput.value = pState.style.yLabel;
            if (els.plotY2LabelInput) els.plotY2LabelInput.value = pState.style.y2Label;
          }
        }
        renderPlot();
      });
    }

    if (els.plotYAxisAssignBox) {
      els.plotYAxisAssignBox.addEventListener('click', e => {
        const btn = e.target.closest('[data-assign-series]');
        if (!btn) return;
        const name = btn.dataset.assignSeries;
        if (pState.rightAxisSeries.has(name)) {
          pState.rightAxisSeries.delete(name);
        } else {
          pState.rightAxisSeries.add(name);
        }
        const dm = buildDataModel();
        const leftNames = dm.series.filter(s => !pState.rightAxisSeries.has(s.name)).map(s => s.name);
        const rightNames = dm.series.filter(s => pState.rightAxisSeries.has(s.name)).map(s => s.name);
        if (leftNames.length === 1) {
          pState.style.yLabel = leftNames[0];
          els.plotYLabelInput.value = leftNames[0];
        }
        if (rightNames.length === 1) {
          pState.style.y2Label = rightNames[0];
          if (els.plotY2LabelInput) els.plotY2LabelInput.value = rightNames[0];
        }
        renderPlot();
      });
    }

    if (els.plotResetRangesBtn) {
      els.plotResetRangesBtn.addEventListener('click', () => {
        pState.style.xMin = '';
        pState.style.xMax = '';
        pState.style.yMin = '';
        pState.style.yMax = '';
        pState.style.y2Min = '';
        pState.style.y2Max = '';
        syncControlsFromState();
        renderPlot();
        deps.showToast('已恢复坐标轴自动范围');
      });
    }

    els.plotGroupColSelect.addEventListener('change', e => {
      pState.groupCol = parseInt(e.target.value, 10);
      renderPlot();
    });

    els.plotErrColSelect.addEventListener('change', e => {
      pState.errCol = parseInt(e.target.value, 10);
      renderPlot();
    });

    // Palette selection
    els.plotPaletteSelect.addEventListener('change', e => {
      pState.paletteId = e.target.value;
      renderPlot();
    });

    els.plotAutoPaletteBtn.addEventListener('click', () => {
      autoSelectScientificPalette(buildDataModel(), true);
      renderPlot();
    });

    els.plotReversePaletteBtn.addEventListener('click', () => {
      pState.reversedPalette = !pState.reversedPalette;
      renderPlot();
    });

    // Live style controls
    const bindInput = (el, key, parseFn = v => v) => {
      el.addEventListener('input', e => {
        pState.style[key] = parseFn(e.target.value);
        renderPlot();
      });
    };
    const bindChange = (el, key, parseFn = v => v) => {
      el.addEventListener('change', e => {
        pState.style[key] = parseFn(e.target.type === 'checkbox' ? e.target.checked : e.target.value);
        renderPlot();
      });
    };

    bindInput(els.plotTitleInput, 'title');
    bindInput(els.plotXLabelInput, 'xLabel');
    bindInput(els.plotYLabelInput, 'yLabel');
    if (els.plotY2LabelInput) bindInput(els.plotY2LabelInput, 'y2Label');
    bindInput(els.plotXMinInput, 'xMin');
    bindInput(els.plotXMaxInput, 'xMax');
    bindInput(els.plotYMinInput, 'yMin');
    bindInput(els.plotYMaxInput, 'yMax');
    if (els.plotY2MinInput) bindInput(els.plotY2MinInput, 'y2Min');
    if (els.plotY2MaxInput) bindInput(els.plotY2MaxInput, 'y2Max');
    bindInput(els.plotXTicksInput, 'xTickCount', v => parseInt(v, 10) || 5);
    bindInput(els.plotYTicksInput, 'yTickCount', v => parseInt(v, 10) || 5);
    if (els.plotY2TicksInput) bindInput(els.plotY2TicksInput, 'y2TickCount', v => parseInt(v, 10) || 5);
    bindInput(els.plotXTickLabelsInput, 'xTickLabels');
    bindInput(els.plotTitleSizeInput, 'titleFontSize', v => Math.max(10, Math.min(26, parseInt(v, 10) || 15)));
    bindInput(els.plotAxisSizeInput, 'axisFontSize', v => Math.max(8, Math.min(22, parseInt(v, 10) || 12)));
    bindInput(els.plotTickSizeInput, 'tickFontSize', v => Math.max(7, Math.min(18, parseFloat(v) || 10.5)));
    bindInput(els.plotLabelSizeInput, 'labelFontSize', v => Math.max(7, Math.min(18, parseInt(v, 10) || 10)));
    bindInput(els.plotExportNameInput, 'fileName', v => v.trim() || 'scientific-figure');

    bindChange(els.plotFontFamilySelect, 'fontFamily');
    bindChange(els.plotLatexCheck, 'enableLatex');
    bindChange(els.plotXTickAngleSelect, 'xTickAngle', v => parseInt(v, 10) || 0);
    bindChange(els.plotTickDirSelect, 'tickDirection');
    bindChange(els.plotFrameStyleSelect, 'frameStyle');
    bindChange(els.plotGridCheck, 'showGrid');
    bindChange(els.plotDataLabelsCheck, 'showDataLabels');
    bindChange(els.plotDecimalsSelect, 'decimals', v => parseInt(v, 10) || 0);
    bindChange(els.plotLegendPosSelect, 'legendPos');
    bindChange(els.plotDarkBgCheck, 'darkBg');

    // Aspect ratio preset + custom W : H inputs
    if (els.plotAspectSelect) {
      els.plotAspectSelect.addEventListener('change', e => {
        const val = e.target.value;
        pState.style.aspectPreset = val;
        if (ASPECT_PRESETS[val]) {
          const [aw, ah] = ASPECT_PRESETS[val];
          pState.style.aspectW = aw;
          pState.style.aspectH = ah;
          if (els.plotAspectWInput) els.plotAspectWInput.value = String(aw);
          if (els.plotAspectHInput) els.plotAspectHInput.value = String(ah);
          renderPlot();
        } else if (els.plotAspectWInput) {
          els.plotAspectWInput.focus();
        }
      });
    }
    const onCustomAspectInput = () => {
      const aw = parseFloat(els.plotAspectWInput && els.plotAspectWInput.value);
      const ah = parseFloat(els.plotAspectHInput && els.plotAspectHInput.value);
      if (!Number.isFinite(aw) || aw <= 0 || !Number.isFinite(ah) || ah <= 0) return;
      pState.style.aspectW = aw;
      pState.style.aspectH = ah;
      const matched = Object.entries(ASPECT_PRESETS).find(
        ([, [pw, ph]]) => Math.abs(aw / ah - pw / ph) < 1e-4 && aw === pw && ah === ph
      );
      pState.style.aspectPreset = matched ? matched[0] : 'custom';
      if (els.plotAspectSelect) els.plotAspectSelect.value = pState.style.aspectPreset;
      renderPlot();
    };
    if (els.plotAspectWInput) els.plotAspectWInput.addEventListener('input', onCustomAspectInput);
    if (els.plotAspectHInput) els.plotAspectHInput.addEventListener('input', onCustomAspectInput);

    // Quick LaTeX formula insertion into the last focused text input
    let lastFormulaTarget = els.plotYLabelInput;
    [els.plotTitleInput, els.plotXLabelInput, els.plotYLabelInput, els.plotXTickLabelsInput].forEach(inp => {
      if (!inp) return;
      inp.addEventListener('focus', () => {
        lastFormulaTarget = inp;
      });
    });
    document.querySelectorAll('[data-latex-insert]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = lastFormulaTarget || els.plotYLabelInput;
        const snippet = btn.dataset.latexInsert;
        const cur = target.value || '';
        target.value = cur ? `${cur} ${snippet}` : snippet;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.focus();
      });
    });

    // Image multi-format download buttons
    document.querySelectorAll('[data-download-fmt]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const svgEl = document.getElementById('mainPlotSvg');
        if (!svgEl || !window.PlotExporter) {
          deps.showToast('请先载入数据并绘制图像');
          return;
        }
        const fmt = btn.dataset.downloadFmt;
        const baseName = pState.style.fileName || 'scientific-figure';
        const bg = pState.style.darkBg ? '#0F172A' : '#FFFFFF';
        try {
          if (fmt === 'svg') {
            window.PlotExporter.downloadSVG(svgEl, baseName);
          } else if (fmt === 'pdf') {
            await window.PlotExporter.downloadPDF(svgEl, bg, baseName);
          } else {
            await window.PlotExporter.downloadRaster(svgEl, fmt, 3, bg, baseName);
          }
          deps.showToast(`已下载 ${baseName}.${fmt}`);
        } catch (err) {
          deps.showToast(err.message || `导出 ${fmt} 失败`);
        }
      });
    });

    // Code export tabs & copy/download
    els.plotCodeTabs.addEventListener('click', e => {
      const btn = e.target.closest('.export-tab');
      if (!btn) return;
      pState.codeFormat = btn.dataset.plotCodeFmt;
      els.plotCodeTabs.querySelectorAll('.export-tab').forEach(b => b.classList.toggle('active', b === btn));
      renderPlot();
    });

    els.plotCopyCodeBtn.addEventListener('click', () => {
      deps.copyText(els.plotCodeOutput.textContent, '绘图代码');
    });

    els.plotDownloadCodeBtn.addEventListener('click', () => {
      const extMap = { python: 'py', r: 'R', matlab: 'm', latex: 'tex', hex: 'json' };
      const ext = extMap[pState.codeFormat] || 'txt';
      const baseName = pState.style.fileName || 'scientific-figure';
      const blob = new Blob([els.plotCodeOutput.textContent], { type: 'text/plain;charset=utf-8' });
      window.PlotExporter.triggerBlobDownload(blob, `${baseName}.${ext}`);
      deps.showToast(`已导出脚本 ${baseName}.${ext}`);
    });

    // Sidebar 3-tab switching
    const sidebarTabs = document.getElementById('plotterSidebarTabs');
    if (sidebarTabs) {
      sidebarTabs.addEventListener('click', e => {
        const btn = e.target.closest('.sidebar-tab');
        if (!btn) return;
        const target = btn.dataset.stab;
        sidebarTabs.querySelectorAll('.sidebar-tab').forEach(b => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.sidebar-panel').forEach(panel => {
          panel.classList.toggle('hidden', panel.dataset.spanel !== target);
        });
        const sidebarEl = sidebarTabs.closest('.plotter-sidebar');
        if (sidebarEl) sidebarEl.scrollTop = 0;
      });
    }
  }

  function init(injectedDeps) {
    deps = injectedDeps;
    cacheDom();
    if (!els.plotFileInput) return;
    populatePaletteOptions();
    bindEvents();
    loadSampleDataset('bar');
  }

  function setPaletteFromLibrary(paletteId) {
    populatePaletteOptions();
    if (paletteId) {
      pState.paletteId = paletteId;
      if (els.plotPaletteSelect) els.plotPaletteSelect.value = paletteId;
    }
    renderPlot();
  }

  window.DataPlotter = {
    init,
    setPaletteFromLibrary,
    refreshPaletteOptions: populatePaletteOptions
  };
})();
