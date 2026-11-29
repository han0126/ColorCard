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
    xCol: 0,
    yCols: [1],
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
      xMin: '',
      xMax: '',
      yMin: '',
      yMax: '',
      xTickCount: 6,
      yTickCount: 5,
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
      fileName: 'scientific-figure'
    }
  };

  const els = {};

  function cacheDom() {
    const ids = [
      'plotFileInput', 'plotDropZone', 'plotFileMeta', 'plotSheetRow', 'plotSheetSelect',
      'plotPreviewTableWrap', 'plotChartType', 'plotXColSelect', 'plotYColsBox',
      'plotGroupColSelect', 'plotErrColSelect', 'plotPaletteSelect', 'plotAutoPaletteBtn',
      'plotReversePaletteBtn', 'plotPaletteStrip', 'plotTitleInput', 'plotXLabelInput',
      'plotYLabelInput', 'plotXMinInput', 'plotXMaxInput', 'plotYMinInput', 'plotYMaxInput',
      'plotXTicksInput', 'plotYTicksInput', 'plotXTickLabelsInput', 'plotXTickAngleSelect',
      'plotTickDirSelect', 'plotFrameStyleSelect', 'plotGridCheck', 'plotDataLabelsCheck',
      'plotDecimalsSelect', 'plotLegendPosSelect', 'plotDarkBgCheck', 'plotTitleSizeInput',
      'plotAxisSizeInput', 'plotTickSizeInput', 'plotFontFamilySelect', 'plotLatexCheck',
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
  function buildDataModel() {
    const sheet = getCurrentSheet();
    if (!sheet || !sheet.rows.length) {
      return { empty: true, series: [], categories: [], rowLabels: [], colLabels: [], matrix: [] };
    }

    const xIdx = pState.xCol;
    const yCols = pState.yCols.filter(c => c >= 0 && c < sheet.headers.length);
    const validYCols = yCols.length ? yCols : [Math.min(1, sheet.headers.length - 1)];

    if (pState.chartType === 'heatmap') {
      const rowLabels = sheet.rows.map((r, i) => (r[xIdx] !== '' && r[xIdx] !== undefined ? String(r[xIdx]) : `R${i + 1}`));
      const colCols = validYCols.filter(c => c !== xIdx);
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
      const yIdx = validYCols[0];
      const grpIdx = pState.groupCol;
      if (grpIdx >= 0 && grpIdx < sheet.headers.length) {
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

      const series = validYCols.map(yc => {
        const points = [];
        sheet.rows.forEach((r, idx) => {
          const xv = typeof r[xIdx] === 'number' ? r[xIdx] : Number.isFinite(Number(r[xIdx])) ? Number(r[xIdx]) : idx + 1;
          const yv = Number(r[yc]);
          if (Number.isFinite(xv) && Number.isFinite(yv)) {
            points.push({ x: xv, y: yv });
          }
        });
        return { name: sheet.headers[yc], points };
      });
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

    // Bar or Line (supports wide multi-Y columns OR long format X + Y + Group)
    const grpIdx = pState.groupCol;
    const errIdx = pState.errCol;
    if (grpIdx >= 0 && grpIdx < sheet.headers.length && validYCols.length === 1) {
      const yIdx = validYCols[0];
      const categories = [];
      const catSet = new Set();
      const groupMap = new Map();
      sheet.rows.forEach(r => {
        const cat = String(r[xIdx] ?? '');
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

      const xNumeric = pState.chartType === 'line' && categories.every(c => c !== '' && Number.isFinite(Number(c)));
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

    // Wide format
    const rawXs = sheet.rows.map((r, i) => (r[xIdx] !== '' && r[xIdx] !== undefined ? r[xIdx] : `Item ${i + 1}`));
    const xIsNumeric = pState.chartType === 'line' && isColumnNumeric(sheet, xIdx);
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
      if (els.plotCodeOutput) els.plotCodeOutput.textContent = '// 载入数据后将在此生成对应科研绘图代码';
      return;
    }

    const st = pState.style;
    const dark = st.darkBg;
    const bg = dark ? '#0F172A' : '#FFFFFF';
    const fg = dark ? '#F1F5F9' : '#0F172A';
    const muted = dark ? '#94A3B8' : '#475569';
    const gridCol = dark ? 'rgba(148,163,184,0.2)' : '#E2E8F0';

    const W = 760;
    const H = 480;
    const hasTopLegend = st.legendPos === 'top' && pState.chartType !== 'heatmap' && pState.chartType !== 'box';
    const hasRightLegend = st.legendPos === 'right' && pState.chartType !== 'heatmap' && pState.chartType !== 'box';
    const rotExtraBottom = st.xTickAngle > 0 ? 22 : 0;

    const pad = {
      l: 76,
      r: pState.chartType === 'heatmap' ? 92 : hasRightLegend ? 136 : 30,
      t: (st.title ? 44 : 20) + (hasTopLegend ? 26 : 0),
      b: 58 + rotExtraBottom
    };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    let svgBody = `<rect x="0" y="0" width="${W}" height="${H}" fill="${bg}"/>`;

    // Title
    if (st.title) {
      svgBody += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="28" text-anchor="middle" font-size="${st.titleFontSize}" font-weight="700" fill="${fg}">${renderRichText(st.title, st)}</text>`;
    }

    if (pState.chartType === 'heatmap') {
      svgBody += renderHeatmapBody(dataModel, colors, pad, pw, ph, fg, muted, st);
    } else if (pState.chartType === 'scatter') {
      svgBody += renderScatterBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st);
    } else if (pState.chartType === 'box') {
      svgBody += renderBoxBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st);
    } else if (pState.chartType === 'line') {
      svgBody += renderLineBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st);
    } else {
      svgBody += renderBarBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st);
    }

    // Axis Labels
    if (st.xLabel) {
      svgBody += `<text x="${(pad.l + pw / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle" font-size="${st.axisFontSize}" font-weight="600" fill="${fg}">${renderRichText(st.xLabel, st)}</text>`;
    }
    if (st.yLabel) {
      svgBody += `<text x="20" y="${(pad.t + ph / 2).toFixed(1)}" text-anchor="middle" font-size="${st.axisFontSize}" font-weight="600" fill="${fg}" transform="rotate(-90 20 ${(pad.t + ph / 2).toFixed(1)})">${renderRichText(st.yLabel, st)}</text>`;
    }

    // Legend
    if (st.legendPos !== 'none' && pState.chartType !== 'heatmap' && pState.chartType !== 'box') {
      svgBody += renderPlotLegend(dataModel.series, colors, pad, pw, ph, W, fg, bg, st);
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
        style: st
      });
      els.plotCodeOutput.textContent = code;
    }
  }

  function resolveYScale(rawMin, rawMax, st, includeZero = false) {
    let lo = rawMin;
    let hi = rawMax;
    if (includeZero) {
      if (lo > 0) lo = 0;
      if (hi < 0) hi = 0;
    }
    const manualMin = st.yMin !== '' && Number.isFinite(Number(st.yMin)) ? Number(st.yMin) : null;
    const manualMax = st.yMax !== '' && Number.isFinite(Number(st.yMax)) ? Number(st.yMax) : null;
    const tickInfo = niceTicks(manualMin !== null ? manualMin : lo, manualMax !== null ? manualMax : hi, st.yTickCount);
    const finalMin = manualMin !== null ? manualMin : tickInfo.min;
    const finalMax = manualMax !== null ? manualMax : tickInfo.max;
    const ticks = tickInfo.ticks.filter(t => t >= finalMin - 1e-9 && t <= finalMax + 1e-9);
    if (ticks.length < 2) {
      return niceTicks(finalMin, finalMax, st.yTickCount);
    }
    return { min: finalMin, max: finalMax, ticks };
  }

  function resolveXScale(rawMin, rawMax, st) {
    const manualMin = st.xMin !== '' && Number.isFinite(Number(st.xMin)) ? Number(st.xMin) : null;
    const manualMax = st.xMax !== '' && Number.isFinite(Number(st.xMax)) ? Number(st.xMax) : null;
    const tickInfo = niceTicks(manualMin !== null ? manualMin : rawMin, manualMax !== null ? manualMax : rawMax, st.xTickCount);
    const finalMin = manualMin !== null ? manualMin : tickInfo.min;
    const finalMax = manualMax !== null ? manualMax : tickInfo.max;
    const ticks = tickInfo.ticks.filter(t => t >= finalMin - 1e-9 && t <= finalMax + 1e-9);
    return { min: finalMin, max: finalMax, ticks: ticks.length >= 2 ? ticks : tickInfo.ticks };
  }

  function drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st) {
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

    // Axis spines
    if (st.frameStyle === 'box') {
      s += `<rect x="${pad.l}" y="${pad.t}" width="${pw}" height="${ph}" fill="none" stroke="${fg}" stroke-width="1.4"/>`;
    } else {
      s += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.4"/>`;
      s += `<line x1="${pad.l}" y1="${pad.t + ph}" x2="${pad.l + pw}" y2="${pad.t + ph}" stroke="${fg}" stroke-width="1.4"/>`;
    }
    return s;
  }

  function drawCategoricalXLabels(categories, centers, pad, ph, fg, muted, st) {
    let s = '';
    const custom = st.xTickLabels && st.xTickLabels.trim() ? st.xTickLabels.split(',').map(t => t.trim()) : null;
    const tickLen = st.tickDirection === 'in' ? -5 : 5;
    categories.forEach((cat, idx) => {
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

  function renderBarBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, st) {
    const allVals = [];
    dataModel.series.forEach(s =>
      s.values.forEach((v, i) => {
        const e = s.errors ? s.errors[i] || 0 : 0;
        allVals.push(v + e, v - e);
      })
    );
    const yScale = resolveYScale(Math.min(...allVals), Math.max(...allVals), st, true);
    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st);

    const nGroups = dataModel.categories.length;
    const nSeries = dataModel.series.length;
    const groupW = pw / Math.max(1, nGroups);
    const gap = Math.min(4, Math.max(1.5, groupW * 0.03));
    const usableW = groupW * 0.76;
    const barW = Math.max(6, (usableW - gap * (nSeries - 1)) / Math.max(1, nSeries));
    const zeroY = pad.t + ph - ((0 - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
    const clampedZeroY = Math.max(pad.t, Math.min(pad.t + ph, zeroY));

    const centers = [];
    for (let gi = 0; gi < nGroups; gi++) {
      const gx = pad.l + gi * groupW + (groupW - (barW * nSeries + gap * (nSeries - 1))) / 2;
      centers.push(pad.l + gi * groupW + groupW / 2);

      for (let si = 0; si < nSeries; si++) {
        const val = dataModel.series[si].values[gi] ?? 0;
        const err = dataModel.series[si].errors ? dataModel.series[si].errors[gi] || 0 : 0;
        const valY = pad.t + ph - ((val - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
        const bx = gx + si * (barW + gap);
        const by = Math.min(valY, clampedZeroY);
        const bh = Math.max(1, Math.abs(valY - clampedZeroY));
        const col = colors[si % colors.length];

        svg += `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="2" fill="${col}"/>`;

        if (err > 0) {
          const topY = pad.t + ph - ((val + err - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
          const botY = pad.t + ph - ((val - err - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
          const cx = bx + barW / 2;
          svg += `<line x1="${cx.toFixed(1)}" y1="${topY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
          svg += `<line x1="${(cx - 3.5).toFixed(1)}" y1="${topY.toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${topY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
          svg += `<line x1="${(cx - 3.5).toFixed(1)}" y1="${botY.toFixed(1)}" x2="${(cx + 3.5).toFixed(1)}" y2="${botY.toFixed(1)}" stroke="${fg}" stroke-width="1.2"/>`;
        }

        if (st.showDataLabels) {
          const ly = val >= 0 ? by - 5 : by + bh + st.labelFontSize + 2;
          svg += `<text x="${(bx + barW / 2).toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${fg}">${val.toFixed(st.decimals)}</text>`;
        }
      }
    }

    svg += drawCategoricalXLabels(dataModel.categories, centers, pad, ph, fg, muted, st);
    return svg;
  }

  function renderLineBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st) {
    const allVals = dataModel.series.flatMap(s => s.values);
    const yScale = resolveYScale(Math.min(...allVals), Math.max(...allVals), st, false);
    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st);

    let xScale = null;
    if (dataModel.xIsNumeric) {
      xScale = resolveXScale(Math.min(...dataModel.xValues), Math.max(...dataModel.xValues), st);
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

    dataModel.series.forEach((s, si) => {
      const col = colors[si % colors.length];
      const pts = s.values.map((yv, i) => {
        const px = dataModel.xIsNumeric
          ? pad.l + ((dataModel.xValues[i] - xScale.min) / (xScale.max - xScale.min || 1)) * pw
          : s.values.length === 1
          ? pad.l + pw / 2
          : pad.l + (i / (s.values.length - 1)) * pw;
        const py = pad.t + ph - ((yv - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
        return [px, py, yv];
      });

      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;

      pts.forEach(([px, py, yv]) => {
        if (si % 3 === 0) {
          svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.2" fill="${col}" stroke="${bg}" stroke-width="1.4"/>`;
        } else if (si % 3 === 1) {
          svg += `<rect x="${(px - 3.8).toFixed(1)}" y="${(py - 3.8).toFixed(1)}" width="7.6" height="7.6" fill="${col}" stroke="${bg}" stroke-width="1.2"/>`;
        } else {
          svg += `<polygon points="${px.toFixed(1)},${(py - 4.8).toFixed(1)} ${(px - 4.4).toFixed(1)},${(py + 3.8).toFixed(1)} ${(px + 4.4).toFixed(1)},${(py + 3.8).toFixed(1)}" fill="${col}" stroke="${bg}" stroke-width="1.2"/>`;
        }
        if (st.showDataLabels) {
          svg += `<text x="${px.toFixed(1)}" y="${(py - 8).toFixed(1)}" text-anchor="middle" font-size="${st.labelFontSize}" font-weight="600" fill="${fg}">${yv.toFixed(st.decimals)}</text>`;
        }
      });
    });

    return svg;
  }

  function renderScatterBody(dataModel, colors, pad, pw, ph, fg, muted, gridCol, bg, st) {
    const allPts = dataModel.series.flatMap(s => s.points);
    const xScale = resolveXScale(Math.min(...allPts.map(p => p.x)), Math.max(...allPts.map(p => p.x)), st);
    const yScale = resolveYScale(Math.min(...allPts.map(p => p.y)), Math.max(...allPts.map(p => p.y)), st, false);

    let svg = drawAxesAndYGrid(yScale, pad, pw, ph, fg, muted, gridCol, st);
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

    dataModel.series.forEach((s, si) => {
      const col = colors[si % colors.length];
      s.points.forEach(pt => {
        const px = pad.l + ((pt.x - xScale.min) / (xScale.max - xScale.min || 1)) * pw;
        const py = pad.t + ph - ((pt.y - yScale.min) / (yScale.max - yScale.min || 1)) * ph;
        svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5" fill="${col}" fill-opacity="0.86" stroke="${bg}" stroke-width="1.1"/>`;
        if (st.showDataLabels) {
          svg += `<text x="${(px + 6).toFixed(1)}" y="${(py - 4).toFixed(1)}" font-size="${st.labelFontSize}" fill="${fg}">(${pt.x.toFixed(st.decimals)},${pt.y.toFixed(st.decimals)})</text>`;
        }
      });
    });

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
        if (st.showDataLabels) {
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

  function renderPlotLegend(series, colors, pad, pw, ph, W, fg, bg, st) {
    let svg = '';
    if (st.legendPos === 'right') {
      const lx = pad.l + pw + 18;
      let ly = pad.t + 8;
      series.forEach((s, i) => {
        const col = colors[i % colors.length];
        svg += `<rect x="${lx}" y="${ly}" width="12" height="12" rx="2" fill="${col}"/>`;
        svg += `<text x="${lx + 18}" y="${ly + 10}" font-size="11" fill="${fg}">${renderRichText(s.name.slice(0, 24), st)}</text>`;
        ly += 22;
      });
    } else if (st.legendPos === 'inside') {
      const boxW = 128;
      const boxH = series.length * 20 + 12;
      const lx = pad.l + pw - boxW - 10;
      const ly = pad.t + 10;
      svg += `<rect x="${lx}" y="${ly}" width="${boxW}" height="${boxH}" rx="6" fill="${bg}" fill-opacity="0.88" stroke="${fg}" stroke-opacity="0.16"/>`;
      series.forEach((s, i) => {
        const col = colors[i % colors.length];
        const ry = ly + 10 + i * 20;
        svg += `<rect x="${lx + 10}" y="${ry}" width="11" height="11" rx="2" fill="${col}"/>`;
        svg += `<text x="${lx + 26}" y="${ry + 9.5}" font-size="10.5" fill="${fg}">${renderRichText(s.name.slice(0, 22), st)}</text>`;
      });
    } else {
      // top
      const itemW = 112;
      const maxPerRow = Math.max(1, Math.floor(pw / itemW));
      const slice = series.slice(0, maxPerRow);
      const totalW = slice.length * itemW;
      const startX = pad.l + (pw - totalW) / 2;
      const y = st.title ? 44 : 14;
      slice.forEach((s, i) => {
        const x = startX + i * itemW;
        const col = colors[i % colors.length];
        svg += `<rect x="${x.toFixed(1)}" y="${y}" width="12" height="12" rx="2" fill="${col}"/>`;
        svg += `<text x="${(x + 17).toFixed(1)}" y="${y + 10}" font-size="11" fill="${fg}">${renderRichText(s.name.slice(0, 20), st)}</text>`;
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
      pState.xCol = 0;
      const numericCols = [];
      for (let i = 0; i < sheet.headers.length; i++) {
        if (i !== 0 && isColumnNumeric(sheet, i)) numericCols.push(i);
      }
      pState.yCols = numericCols.length ? numericCols.slice(0, 6) : [Math.min(1, sheet.headers.length - 1)];
      pState.groupCol = -1;
      pState.errCol = -1;

      pState.style.xLabel = sheet.headers[pState.xCol] || 'X Axis';
      pState.style.yLabel = pState.yCols.length === 1 ? sheet.headers[pState.yCols[0]] : 'Value';
      els.plotXLabelInput.value = pState.style.xLabel;
      els.plotYLabelInput.value = pState.style.yLabel;
    }

    // X column options
    const colOpts = sheet.headers
      .map((h, i) => `<option value="${i}">${escapeXml(h)} ${isColumnNumeric(sheet, i) ? '(数值)' : '(文本)'}</option>`)
      .join('');
    els.plotXColSelect.innerHTML = colOpts;
    els.plotXColSelect.value = String(pState.xCol);

    // Group & Error column options
    const optNone = `<option value="-1">无（使用多 Y 列作系列）</option>`;
    els.plotGroupColSelect.innerHTML = optNone + colOpts;
    els.plotGroupColSelect.value = String(pState.groupCol);

    els.plotErrColSelect.innerHTML = `<option value="-1">无误差棒</option>` + colOpts;
    els.plotErrColSelect.value = String(pState.errCol);

    // Multi-Y checkboxes
    els.plotYColsBox.innerHTML = sheet.headers
      .map((h, i) => {
        const checked = pState.yCols.includes(i) ? 'checked' : '';
        return `<label class="ycol-chip"><input type="checkbox" value="${i}" ${checked}/><span>${escapeXml(h)}</span></label>`;
      })
      .join('');

    renderDataPreviewTable(sheet);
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

    pState.xCol = sample.preset.xCol;
    pState.yCols = [...sample.preset.yCols];
    pState.groupCol = -1;
    pState.errCol = -1;
    pState.style.title = sample.preset.title;
    pState.style.xLabel = sample.preset.xLabel;
    pState.style.yLabel = sample.preset.yLabel;
    pState.style.xMin = '';
    pState.style.xMax = '';
    pState.style.yMin = '';
    pState.style.yMax = '';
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
    els.plotXMinInput.value = st.xMin;
    els.plotXMaxInput.value = st.xMax;
    els.plotYMinInput.value = st.yMin;
    els.plotYMaxInput.value = st.yMax;
    els.plotXTicksInput.value = String(st.xTickCount);
    els.plotYTicksInput.value = String(st.yTickCount);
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

    els.plotXColSelect.addEventListener('change', e => {
      pState.xCol = parseInt(e.target.value, 10) || 0;
      const sheet = getCurrentSheet();
      if (sheet) {
        pState.style.xLabel = sheet.headers[pState.xCol] || 'X Axis';
        els.plotXLabelInput.value = pState.style.xLabel;
      }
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
      if (sheet && checked.length === 1) {
        pState.style.yLabel = sheet.headers[checked[0]] || 'Y Axis';
        els.plotYLabelInput.value = pState.style.yLabel;
      }
      renderPlot();
    });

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
    bindInput(els.plotXMinInput, 'xMin');
    bindInput(els.plotXMaxInput, 'xMax');
    bindInput(els.plotYMinInput, 'yMin');
    bindInput(els.plotYMaxInput, 'yMax');
    bindInput(els.plotXTicksInput, 'xTickCount', v => parseInt(v, 10) || 5);
    bindInput(els.plotYTicksInput, 'yTickCount', v => parseInt(v, 10) || 5);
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
