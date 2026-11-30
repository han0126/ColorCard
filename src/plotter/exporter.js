/**
 * PlotExporter:
 * - Multi-format image downloads: SVG, PNG (300 DPI), JPG, WebP, PDF (pure JS)
 * - Full runnable plotting code generation: Python (Matplotlib), R (ggplot2), MATLAB, LaTeX (PGFPlots), HEX/JSON
 */
(() => {
  'use strict';

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function prepareSvgMarkup(svgEl) {
    const clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
    const vb = (clone.getAttribute('viewBox') || '0 0 760 480').split(/\s+/).map(Number);
    const w = vb[2] || 760;
    const h = vb[3] || 480;
    if (!clone.getAttribute('width')) clone.setAttribute('width', String(w));
    if (!clone.getAttribute('height')) clone.setAttribute('height', String(h));
    // Inline sans-serif fallback so standalone SVG/Canvas renders fonts consistently
    if (!clone.style.fontFamily || clone.style.fontFamily.includes('var(')) {
      clone.style.fontFamily = 'Arial, "Microsoft YaHei", "PingFang SC", sans-serif';
    }
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(clone);
    return { xml, width: w, height: h };
  }

  function downloadSVG(svgEl, baseName = 'scientific-figure') {
    const { xml } = prepareSvgMarkup(svgEl);
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${baseName}.svg`);
  }

  function svgToCanvas(svgEl, scale = 3, bgColor = '#FFFFFF') {
    return new Promise((resolve, reject) => {
      const { xml, width, height } = prepareSvgMarkup(svgEl);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          const ctx = canvas.getContext('2d');
          if (bgColor) {
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
          ctx.scale(scale, scale);
          ctx.drawImage(img, 0, 0, width, height);
          URL.revokeObjectURL(url);
          resolve({ canvas, width, height });
        } catch (err) {
          URL.revokeObjectURL(url);
          reject(err);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('SVG 渲染为位图失败'));
      };
      img.src = url;
    });
  }

  async function downloadRaster(svgEl, format = 'png', scale = 3, bgColor = '#FFFFFF', baseName = 'scientific-figure') {
    const mimeMap = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp'
    };
    const ext = format === 'jpeg' ? 'jpg' : format;
    const mime = mimeMap[format] || 'image/png';
    const effectiveBg = format === 'png' && bgColor === 'transparent' ? null : bgColor || '#FFFFFF';
    const { canvas } = await svgToCanvas(svgEl, scale, effectiveBg);

    await new Promise((resolve, reject) => {
      canvas.toBlob(
        blob => {
          if (!blob) {
            reject(new Error(`导出 ${ext.toUpperCase()} 失败`));
            return;
          }
          triggerBlobDownload(blob, `${baseName}.${ext}`);
          resolve();
        },
        mime,
        0.96
      );
    });
  }

  // Minimal pure-JS PDF 1.4 builder wrapping a 300-DPI JPEG stream
  async function downloadPDF(svgEl, bgColor = '#FFFFFF', baseName = 'scientific-figure') {
    const { canvas, width, height } = await svgToCanvas(svgEl, 3, bgColor || '#FFFFFF');
    const dataUrl = canvas.toDataURL('image/jpeg', 0.96);
    const base64 = dataUrl.split(',')[1];
    const binStr = atob(base64);
    const imgBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      imgBytes[i] = binStr.charCodeAt(i);
    }

    // Page size in PDF points (72 pt/in) matching visual proportions
    const ptW = Math.round(width * 0.75);
    const ptH = Math.round(height * 0.75);
    const enc = new TextEncoder();

    const chunks = [];
    const offsets = [0];
    let byteLen = 0;

    function pushBytes(arr) {
      chunks.push(arr);
      byteLen += arr.length;
    }
    function pushText(str) {
      pushBytes(enc.encode(str));
    }

    pushText('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

    // Obj 1: Catalog
    offsets.push(byteLen);
    pushText('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

    // Obj 2: Pages
    offsets.push(byteLen);
    pushText('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

    // Obj 3: Page
    offsets.push(byteLen);
    pushText(
      `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
    );

    // Obj 4: Image XObject (DCTDecode JPEG)
    offsets.push(byteLen);
    pushText(
      `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imgBytes.length} >>\nstream\n`
    );
    pushBytes(imgBytes);
    pushText('\nendstream\nendobj\n');

    // Obj 5: Content stream placing image full-bleed
    const content = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`;
    offsets.push(byteLen);
    pushText(`5 0 obj\n<< /Length ${content.length} >>\nstream\n${content}endstream\nendobj\n`);

    // XRef table
    const xrefOffset = byteLen;
    pushText(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (let i = 1; i < offsets.length; i++) {
      pushText(String(offsets[i]).padStart(10, '0') + ' 00000 n \n');
    }
    pushText(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

    const pdfBlob = new Blob(chunks, { type: 'application/pdf' });
    triggerBlobDownload(pdfBlob, `${baseName}.pdf`);
  }

  // ==================== Code Generation Helpers ====================
  function pyStr(s) {
    return `'${String(s || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }
  function rStr(s) {
    return `"${String(s || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
  }
  function matStr(s) {
    return `'${String(s || '').replace(/'/g, "''")}'`;
  }
  function fmtNumList(arr) {
    return arr.map(v => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(4)) : 0)).join(', ');
  }

  function primaryFontName(fontFamily) {
    if (!fontFamily) return 'Arial';
    const first = String(fontFamily).split(',')[0].trim().replace(/['"]/g, '');
    if (first === 'ui-monospace') return 'Consolas';
    return first || 'Arial';
  }

  function generatePythonCode(ctx) {
    const { chartType, dataModel, colors, paletteName, style } = ctx;
    const hexList = colors.map(c => pyStr(c)).join(', ');
    const fontName = primaryFontName(style.fontFamily);
    const isSerif = String(style.fontFamily || '').includes('serif') && !String(style.fontFamily || '').includes('sans-serif');
    const lines = [
      `# Generated by ColorCard (${paletteName})`,
      `import numpy as np`,
      `import matplotlib.pyplot as plt`,
      `from matplotlib.ticker import MaxNLocator`,
      ``
    ];

    if (style.darkBg) {
      lines.push(`plt.style.use('dark_background')`);
    }
    if (isSerif) {
      lines.push(`plt.rcParams['font.family'] = 'serif'`);
      lines.push(`plt.rcParams['font.serif'] = [${pyStr(fontName)}, 'SimSun', 'DejaVu Serif']`);
    } else {
      lines.push(`plt.rcParams['font.sans-serif'] = [${pyStr(fontName)}, 'SimHei', 'DejaVu Sans']`);
    }
    lines.push(`plt.rcParams['mathtext.fontset'] = 'stix'`);
    lines.push(`plt.rcParams['axes.unicode_minus'] = False`);
    lines.push(`colors = [${hexList}]`);
    const figW = ((style.canvasWidth || 760) / 100).toFixed(2);
    const figH = ((style.canvasHeight || 475) / 100).toFixed(2);
    lines.push(`fig, ax = plt.subplots(figsize=(${figW}, ${figH}), dpi=150)`);
    lines.push(``);

    const hasDualY = Boolean(dataModel.dualYAxis) && ['bar', 'line', 'scatter'].includes(chartType);
    if (hasDualY) {
      lines.push(`ax2 = ax.twinx()`);
    }

    if (chartType === 'bar') {
      const cats = dataModel.categories.map(pyStr).join(', ');
      lines.push(`categories = [${cats}]`);
      lines.push(`x = np.arange(len(categories))`);
      const n = Math.max(1, dataModel.series.length);
      lines.push(`width = ${Number((0.76 / n).toFixed(3))}`);
      dataModel.series.forEach((s, i) => {
        const targetAx = hasDualY && s.yAxis === 'right' ? 'ax2' : 'ax';
        const offset = ((i - (n - 1) / 2)).toFixed(3);
        lines.push(`y_${i} = [${fmtNumList(s.values)}]`);
        const hasErr = s.errors && s.errors.some(v => v > 0);
        if (hasErr) {
          lines.push(`err_${i} = [${fmtNumList(s.errors)}]`);
        }
        const errArg = hasErr ? `, yerr=err_${i}, capsize=3` : '';
        lines.push(
          `bars_${i} = ${targetAx}.bar(x + (${offset}) * width, y_${i}, width, label=${pyStr(s.name)}, color=colors[${i} % len(colors)]${errArg})`
        );
        if (style.showDataLabels) {
          lines.push(`${targetAx}.bar_label(bars_${i}, fmt='%.${style.decimals}f', fontsize=${style.labelFontSize}, padding=2)`);
        }
      });
      lines.push(`ax.set_xticks(x)`);
      if (style.xTickLabels && style.xTickLabels.trim()) {
        const customTicks = style.xTickLabels.split(',').map(t => pyStr(t.trim())).join(', ');
        lines.push(`ax.set_xticklabels([${customTicks}], rotation=${style.xTickAngle})`);
      } else {
        lines.push(`ax.set_xticklabels(categories, rotation=${style.xTickAngle})`);
      }
    } else if (chartType === 'line') {
      const markers = ['o', 's', '^', 'D', 'v', 'P', '*'];
      if (dataModel.perSeriesX && dataModel.xIsNumeric) {
        dataModel.series.forEach((s, i) => {
          const targetAx = hasDualY && s.yAxis === 'right' ? 'ax2' : 'ax';
          lines.push(`x_${i} = [${fmtNumList(s.xValues || dataModel.xValues)}]`);
          lines.push(`y_${i} = [${fmtNumList(s.values)}]`);
          lines.push(
            `${targetAx}.plot(x_${i}, y_${i}, marker='${markers[i % markers.length]}', linewidth=2.0, markersize=5.5, label=${pyStr(s.name)}, color=colors[${i} % len(colors)])`
          );
          if (style.showDataLabels) {
            lines.push(
              `for xi, yi in zip(x_${i}, y_${i}): ${targetAx}.annotate(f'{yi:.${style.decimals}f}', (xi, yi), textcoords='offset points', xytext=(0, 6), ha='center', fontsize=${style.labelFontSize})`
            );
          }
        });
      } else {
        if (dataModel.xIsNumeric) {
          lines.push(`x = [${fmtNumList(dataModel.xValues)}]`);
        } else {
          lines.push(`x_labels = [${dataModel.categories.map(pyStr).join(', ')}]`);
          lines.push(`x = np.arange(len(x_labels))`);
        }
        dataModel.series.forEach((s, i) => {
          const targetAx = hasDualY && s.yAxis === 'right' ? 'ax2' : 'ax';
          lines.push(`y_${i} = [${fmtNumList(s.values)}]`);
          lines.push(
            `${targetAx}.plot(x, y_${i}, marker='${markers[i % markers.length]}', linewidth=2.0, markersize=5.5, label=${pyStr(s.name)}, color=colors[${i} % len(colors)])`
          );
          if (style.showDataLabels) {
            lines.push(
              `for xi, yi in zip(x, y_${i}): ${targetAx}.annotate(f'{yi:.${style.decimals}f}', (xi, yi), textcoords='offset points', xytext=(0, 6), ha='center', fontsize=${style.labelFontSize})`
            );
          }
        });
        if (!dataModel.xIsNumeric) {
          lines.push(`ax.set_xticks(x)`);
          lines.push(`ax.set_xticklabels(x_labels, rotation=${style.xTickAngle})`);
        }
      }
    } else if (chartType === 'scatter') {
      dataModel.series.forEach((s, i) => {
        const targetAx = hasDualY && s.yAxis === 'right' ? 'ax2' : 'ax';
        lines.push(`x_${i} = [${fmtNumList(s.points.map(p => p.x))}]`);
        lines.push(`y_${i} = [${fmtNumList(s.points.map(p => p.y))}]`);
        lines.push(
          `${targetAx}.scatter(x_${i}, y_${i}, s=48, alpha=0.85, edgecolors='white', linewidths=0.6, label=${pyStr(s.name)}, color=colors[${i} % len(colors)])`
        );
        if (style.showDataLabels) {
          lines.push(
            `for xi, yi in zip(x_${i}, y_${i}): ${targetAx}.annotate(f'({xi:.${style.decimals}f},{yi:.${style.decimals}f})', (xi, yi), textcoords='offset points', xytext=(4, 4), fontsize=${style.labelFontSize})`
          );
        }
      });
    } else if (chartType === 'heatmap') {
      lines.push(`from matplotlib.colors import LinearSegmentedColormap`);
      lines.push(`cmap = LinearSegmentedColormap.from_list('custom_sci', colors, N=256)`);
      lines.push(`row_labels = [${dataModel.rowLabels.map(pyStr).join(', ')}]`);
      lines.push(`col_labels = [${dataModel.colLabels.map(pyStr).join(', ')}]`);
      const matRows = dataModel.matrix.map(r => `[${fmtNumList(r)}]`).join(',\n    ');
      lines.push(`data = np.array([\n    ${matRows}\n])`);
      const vminArg = style.yMin !== '' ? `, vmin=${style.yMin}` : '';
      const vmaxArg = style.yMax !== '' ? `, vmax=${style.yMax}` : '';
      lines.push(`im = ax.imshow(data, cmap=cmap, aspect='auto'${vminArg}${vmaxArg})`);
      lines.push(`cbar = fig.colorbar(im, ax=ax, fraction=0.046, pad=0.04)`);
      lines.push(`ax.set_xticks(np.arange(len(col_labels)), labels=col_labels, rotation=${style.xTickAngle})`);
      lines.push(`ax.set_yticks(np.arange(len(row_labels)), labels=row_labels)`);
      if (style.showDataLabels) {
        lines.push(`for i in range(data.shape[0]):`);
        lines.push(`    for j in range(data.shape[1]):`);
        lines.push(`        ax.text(j, i, f'{data[i, j]:.${style.decimals}f}', ha='center', va='center', fontsize=${style.labelFontSize})`);
      }
    } else if (chartType === 'box') {
      lines.push(`labels = [${dataModel.series.map(s => pyStr(s.name)).join(', ')}]`);
      const arrs = dataModel.series.map(s => `[${fmtNumList(s.values)}]`).join(',\n    ');
      lines.push(`data = [\n    ${arrs}\n]`);
      lines.push(`bp = ax.boxplot(data, tick_labels=labels, patch_artist=True, widths=0.52)`);
      lines.push(`for i, patch in enumerate(bp['boxes']):`);
      lines.push(`    patch.set_facecolor(colors[i % len(colors)])`);
      lines.push(`    patch.set_alpha(0.75)`);
      if (style.showDataLabels) {
        lines.push(`for i, vals in enumerate(data, start=1):`);
        lines.push(`    med = np.median(vals)`);
        lines.push(`    ax.text(i, med, f'{med:.${style.decimals}f}', ha='center', va='bottom', fontsize=${style.labelFontSize})`);
      }
    }

    lines.push(``);
    if (style.title) lines.push(`ax.set_title(${pyStr(style.title)}, fontsize=${style.titleFontSize}, fontweight='bold', pad=10)`);
    if (style.xLabel) lines.push(`ax.set_xlabel(${pyStr(style.xLabel)}, fontsize=${style.axisFontSize})`);
    if (style.yLabel) lines.push(`ax.set_ylabel(${pyStr(style.yLabel)}, fontsize=${style.axisFontSize})`);
    if (hasDualY && style.y2Label) lines.push(`ax2.set_ylabel(${pyStr(style.y2Label)}, fontsize=${style.axisFontSize})`);

    if (chartType !== 'heatmap') {
      if (dataModel.xIsNumeric && (style.xMin !== '' || style.xMax !== '')) {
        lines.push(`ax.set_xlim(${style.xMin !== '' ? style.xMin : 'None'}, ${style.xMax !== '' ? style.xMax : 'None'})`);
      }
      if (style.yMin !== '' || style.yMax !== '') {
        lines.push(`ax.set_ylim(${style.yMin !== '' ? style.yMin : 'None'}, ${style.yMax !== '' ? style.yMax : 'None'})`);
      }
      if (hasDualY && (style.y2Min !== '' || style.y2Max !== '')) {
        lines.push(`ax2.set_ylim(${style.y2Min !== '' ? style.y2Min : 'None'}, ${style.y2Max !== '' ? style.y2Max : 'None'})`);
      }
      if (style.yTickCount) {
        lines.push(`ax.yaxis.set_major_locator(MaxNLocator(nbins=${style.yTickCount}))`);
      }
      if (hasDualY && style.y2TickCount) {
        lines.push(`ax2.yaxis.set_major_locator(MaxNLocator(nbins=${style.y2TickCount}))`);
      }
      if (dataModel.xIsNumeric && style.xTickCount) {
        lines.push(`ax.xaxis.set_major_locator(MaxNLocator(nbins=${style.xTickCount}))`);
      }
    }

    lines.push(`ax.tick_params(direction=${pyStr(style.tickDirection)}, labelsize=${style.tickFontSize})`);
    if (hasDualY) {
      lines.push(`ax2.tick_params(direction=${pyStr(style.tickDirection)}, labelsize=${style.tickFontSize})`);
    }
    if (style.frameStyle === 'l-frame' && chartType !== 'heatmap') {
      lines.push(`ax.spines['top'].set_visible(False)`);
      if (!hasDualY) {
        lines.push(`ax.spines['right'].set_visible(False)`);
      } else {
        lines.push(`ax2.spines['top'].set_visible(False)`);
      }
    }
    if (style.showGrid && chartType !== 'heatmap') {
      lines.push(`ax.grid(axis='y', linestyle='--', alpha=0.35)`);
    }
    if (style.legendPos !== 'none' && chartType !== 'heatmap' && chartType !== 'box') {
      const locMap = { top: "loc='upper center', bbox_to_anchor=(0.5, 1.15), ncol=4", right: "loc='center left', bbox_to_anchor=(1.12, 0.5)", inside: "loc='best'" };
      if (hasDualY) {
        lines.push(`h1, l1 = ax.get_legend_handles_labels()`);
        lines.push(`h2, l2 = ax2.get_legend_handles_labels()`);
        lines.push(`ax.legend(h1 + h2, l1 + l2, frameon=False, ${locMap[style.legendPos] || "loc='best'"})`);
      } else {
        lines.push(`ax.legend(frameon=False, ${locMap[style.legendPos] || "loc='best'"})`);
      }
    }
    lines.push(`plt.tight_layout()`);
    lines.push(`plt.savefig('scientific_plot.png', dpi=300, bbox_inches='tight')`);
    lines.push(`plt.show()`);
    return lines.join('\n');
  }

  function generateRCode(ctx) {
    const { chartType, dataModel, colors, paletteName, style } = ctx;
    const palVec = colors.map(rStr).join(', ');
    const lines = [
      `# Generated by ColorCard (${paletteName})`,
      `library(ggplot2)`,
      `pal <- c(${palVec})`,
      ``
    ];

    if (chartType === 'bar' || chartType === 'line') {
      const xVals = [];
      const grpVals = [];
      const yVals = [];
      dataModel.series.forEach(s => {
        const seriesX = s.xValues || dataModel.xValues;
        s.values.forEach((v, idx) => {
          const xv = dataModel.xIsNumeric ? seriesX[idx] : dataModel.categories[idx];
          xVals.push(typeof xv === 'number' ? xv : rStr(xv));
          grpVals.push(rStr(s.name));
          yVals.push(Number(v.toFixed(4)));
        });
      });
      lines.push(`df <- data.frame(`);
      lines.push(`  x = c(${xVals.join(', ')}),`);
      lines.push(`  group = factor(c(${grpVals.join(', ')})),`);
      lines.push(`  y = c(${yVals.join(', ')})`);
      lines.push(`)`);
      if (chartType === 'bar') {
        lines.push(`p <- ggplot(df, aes(x = factor(x), y = y, fill = group)) +`);
        lines.push(`  geom_col(position = position_dodge(width = 0.78), width = 0.72) +`);
        lines.push(`  scale_fill_manual(values = pal) +`);
        if (style.showDataLabels) {
          lines.push(`  geom_text(aes(label = sprintf("%.${style.decimals}f", y)), position = position_dodge(0.78), vjust = -0.4, size = 3) +`);
        }
      } else {
        lines.push(`p <- ggplot(df, aes(x = x, y = y, color = group, group = group)) +`);
        lines.push(`  geom_line(linewidth = 0.9) + geom_point(size = 2.5) +`);
        lines.push(`  scale_color_manual(values = pal) +`);
        if (style.showDataLabels) {
          lines.push(`  geom_text(aes(label = sprintf("%.${style.decimals}f", y)), vjust = -0.8, size = 3, show.legend = FALSE) +`);
        }
      }
    } else if (chartType === 'scatter') {
      const xVals = [];
      const yVals = [];
      const grpVals = [];
      dataModel.series.forEach(s => {
        s.points.forEach(pt => {
          xVals.push(Number(pt.x.toFixed(4)));
          yVals.push(Number(pt.y.toFixed(4)));
          grpVals.push(rStr(s.name));
        });
      });
      lines.push(`df <- data.frame(x = c(${xVals.join(', ')}), y = c(${yVals.join(', ')}), group = factor(c(${grpVals.join(', ')})))`);
      lines.push(`p <- ggplot(df, aes(x = x, y = y, color = group)) +`);
      lines.push(`  geom_point(size = 2.8, alpha = 0.85) +`);
      lines.push(`  scale_color_manual(values = pal) +`);
    } else if (chartType === 'heatmap') {
      const rArr = [];
      const cArr = [];
      const vArr = [];
      dataModel.matrix.forEach((row, ri) => {
        row.forEach((val, ci) => {
          rArr.push(rStr(dataModel.rowLabels[ri]));
          cArr.push(rStr(dataModel.colLabels[ci]));
          vArr.push(Number(val.toFixed(4)));
        });
      });
      lines.push(`df <- data.frame(row = factor(c(${rArr.join(', ')})), col = factor(c(${cArr.join(', ')})), val = c(${vArr.join(', ')}))`);
      lines.push(`p <- ggplot(df, aes(x = col, y = row, fill = val)) +`);
      lines.push(`  geom_tile() + scale_fill_gradientn(colors = pal) +`);
      if (style.showDataLabels) {
        lines.push(`  geom_text(aes(label = sprintf("%.${style.decimals}f", val)), size = 3) +`);
      }
    } else {
      const grpVals = [];
      const yVals = [];
      dataModel.series.forEach(s => {
        s.values.forEach(v => {
          grpVals.push(rStr(s.name));
          yVals.push(Number(v.toFixed(4)));
        });
      });
      lines.push(`df <- data.frame(group = factor(c(${grpVals.join(', ')})), y = c(${yVals.join(', ')}))`);
      lines.push(`p <- ggplot(df, aes(x = group, y = y, fill = group)) +`);
      lines.push(`  geom_boxplot(alpha = 0.78) + scale_fill_manual(values = pal) +`);
    }

    lines.push(`  labs(title = ${rStr(style.title)}, x = ${rStr(style.xLabel)}, y = ${rStr(style.yLabel)}) +`);
    if (style.yMin !== '' || style.yMax !== '') {
      const ymin = style.yMin !== '' ? style.yMin : 'NA';
      const ymax = style.yMax !== '' ? style.yMax : 'NA';
      lines.push(`  coord_cartesian(ylim = c(${ymin}, ${ymax})) +`);
    }
    const fontName = primaryFontName(style.fontFamily);
    lines.push(`  ${style.frameStyle === 'box' ? 'theme_bw' : 'theme_classic'}(base_size = ${style.axisFontSize}, base_family = ${rStr(fontName)}) +`);
    lines.push(`  theme(legend.position = ${rStr(style.legendPos === 'none' ? 'none' : style.legendPos === 'top' ? 'top' : 'right')})`);
    lines.push(`print(p)`);
    const rW = ((style.canvasWidth || 760) / 100).toFixed(2);
    const rH = ((style.canvasHeight || 475) / 100).toFixed(2);
    lines.push(`ggsave("scientific_plot.png", p, width = ${rW}, height = ${rH}, dpi = 300)`);
    return lines.join('\n');
  }

  function generateMatlabCode(ctx) {
    const { chartType, dataModel, colors, paletteName, style } = ctx;
    const rgbRows = colors
      .map(c => {
        const r = parseInt(c.slice(1, 3), 16) / 255;
        const g = parseInt(c.slice(3, 5), 16) / 255;
        const b = parseInt(c.slice(5, 7), 16) / 255;
        return `  ${r.toFixed(4)} ${g.toFixed(4)} ${b.toFixed(4)}`;
      })
      .join(';\n');

    const mW = style.canvasWidth || 760;
    const mH = style.canvasHeight || 475;
    const lines = [
      `% Generated by ColorCard (${paletteName})`,
      `C = [\n${rgbRows}\n];`,
      `figure('Color', '${style.darkBg ? '#0F172A' : '#FFFFFF'}', 'Position', [100 100 ${mW} ${mH}]);`,
      ``
    ];

    const hasDualY = Boolean(dataModel.dualYAxis) && ['bar', 'line', 'scatter'].includes(chartType);
    if (chartType === 'bar') {
      lines.push(`cats = categorical({${dataModel.categories.map(matStr).join(', ')}});`);
      lines.push(`colororder(C);`);
      if (hasDualY) {
        lines.push(`yyaxis left; hold on;`);
        dataModel.series.filter(s => s.yAxis !== 'right').forEach(s => {
          lines.push(`bar(cats, [${fmtNumList(s.values)}], 'DisplayName', ${matStr(s.name)});`);
        });
        lines.push(`yyaxis right; hold on;`);
        dataModel.series.filter(s => s.yAxis === 'right').forEach(s => {
          lines.push(`bar(cats, [${fmtNumList(s.values)}], 0.45, 'DisplayName', ${matStr(s.name)});`);
        });
      } else {
        const mat = dataModel.categories
          .map((_, idx) => '  ' + dataModel.series.map(s => Number((s.values[idx] || 0).toFixed(4))).join(' '))
          .join(';\n');
        lines.push(`Y = [\n${mat}\n];`);
        lines.push(`b = bar(cats, Y);`);
      }
      lines.push(`legend('show');`);
    } else if (chartType === 'line') {
      lines.push(`colororder(C);`);
      const emitMatLine = s => {
        const seriesX = s.xValues || dataModel.xValues;
        if (dataModel.perSeriesX && dataModel.xIsNumeric) {
          return `plot([${fmtNumList(seriesX)}], [${fmtNumList(s.values)}], '-o', 'LineWidth', 1.8, 'DisplayName', ${matStr(s.name)});`;
        }
        return `plot(x, [${fmtNumList(s.values)}], '-o', 'LineWidth', 1.8, 'DisplayName', ${matStr(s.name)});`;
      };
      if (!(dataModel.perSeriesX && dataModel.xIsNumeric)) {
        lines.push(dataModel.xIsNumeric ? `x = [${fmtNumList(dataModel.xValues)}];` : `x = 1:${dataModel.categories.length};`);
      }
      if (hasDualY) {
        lines.push(`yyaxis left; hold on;`);
        dataModel.series.filter(s => s.yAxis !== 'right').forEach(s => lines.push(emitMatLine(s)));
        lines.push(`yyaxis right; hold on;`);
        dataModel.series.filter(s => s.yAxis === 'right').forEach(s => lines.push(emitMatLine(s)));
      } else {
        lines.push(`hold on;`);
        dataModel.series.forEach(s => lines.push(emitMatLine(s)));
      }
      if (!dataModel.xIsNumeric) {
        lines.push(`xticks(x); xticklabels({${dataModel.categories.map(matStr).join(', ')}});`);
      }
      lines.push(`legend('show');`);
    } else if (chartType === 'scatter') {
      lines.push(`colororder(C);`);
      if (hasDualY) {
        lines.push(`yyaxis left; hold on;`);
        dataModel.series.filter(s => s.yAxis !== 'right').forEach(s => {
          lines.push(`scatter([${fmtNumList(s.points.map(p => p.x))}], [${fmtNumList(s.points.map(p => p.y))}], 42, 'filled', 'DisplayName', ${matStr(s.name)});`);
        });
        lines.push(`yyaxis right; hold on;`);
        dataModel.series.filter(s => s.yAxis === 'right').forEach(s => {
          lines.push(`scatter([${fmtNumList(s.points.map(p => p.x))}], [${fmtNumList(s.points.map(p => p.y))}], 42, 'filled', 'DisplayName', ${matStr(s.name)});`);
        });
      } else {
        lines.push(`hold on;`);
        dataModel.series.forEach(s => {
          lines.push(
            `scatter([${fmtNumList(s.points.map(p => p.x))}], [${fmtNumList(s.points.map(p => p.y))}], 42, 'filled', 'DisplayName', ${matStr(s.name)});`
          );
        });
      }
      lines.push(`legend('show');`);
    } else if (chartType === 'heatmap') {
      const mat = dataModel.matrix.map(r => '  ' + fmtNumList(r)).join(';\n');
      lines.push(`M = [\n${mat}\n];`);
      lines.push(`h = heatmap({${dataModel.colLabels.map(matStr).join(', ')}}, {${dataModel.rowLabels.map(matStr).join(', ')}}, M);`);
      lines.push(`h.Colormap = interp1(linspace(0, 1, size(C, 1)), C, linspace(0, 1, 256));`);
    } else {
      lines.push(`colororder(C);`);
      const maxLen = Math.max(...dataModel.series.map(s => s.values.length));
      const cols = [];
      for (let r = 0; r < maxLen; r++) {
        cols.push('  ' + dataModel.series.map(s => (s.values[r] !== undefined ? Number(s.values[r].toFixed(4)) : 'NaN')).join(' '));
      }
      lines.push(`M = [\n${cols.join(';\n')}\n];`);
      lines.push(`boxplot(M, 'Labels', {${dataModel.series.map(s => matStr(s.name)).join(', ')}});`);
    }

    const fontName = primaryFontName(style.fontFamily);
    if (chartType !== 'heatmap') {
      if (style.title) lines.push(`title(${matStr(style.title)}, 'FontSize', ${style.titleFontSize}, 'Interpreter', 'tex');`);
      if (style.xLabel) lines.push(`xlabel(${matStr(style.xLabel)}, 'FontSize', ${style.axisFontSize}, 'Interpreter', 'tex');`);
      if (hasDualY) {
        lines.push(`yyaxis left;`);
        if (style.yLabel) lines.push(`ylabel(${matStr(style.yLabel)}, 'FontSize', ${style.axisFontSize}, 'Interpreter', 'tex');`);
        if (style.yMin !== '' || style.yMax !== '') {
          lines.push(`ylim([${style.yMin !== '' ? style.yMin : '-inf'} ${style.yMax !== '' ? style.yMax : 'inf'}]);`);
        }
        lines.push(`yyaxis right;`);
        if (style.y2Label) lines.push(`ylabel(${matStr(style.y2Label)}, 'FontSize', ${style.axisFontSize}, 'Interpreter', 'tex');`);
        if (style.y2Min !== '' || style.y2Max !== '') {
          lines.push(`ylim([${style.y2Min !== '' ? style.y2Min : '-inf'} ${style.y2Max !== '' ? style.y2Max : 'inf'}]);`);
        }
      } else {
        if (style.yLabel) lines.push(`ylabel(${matStr(style.yLabel)}, 'FontSize', ${style.axisFontSize}, 'Interpreter', 'tex');`);
        if (style.yMin !== '' || style.yMax !== '') {
          lines.push(`ylim([${style.yMin !== '' ? style.yMin : '-inf'} ${style.yMax !== '' ? style.yMax : 'inf'}]);`);
        }
      }
      if (dataModel.xIsNumeric && (style.xMin !== '' || style.xMax !== '')) {
        lines.push(`xlim([${style.xMin !== '' ? style.xMin : '-inf'} ${style.xMax !== '' ? style.xMax : 'inf'}]);`);
      }
      lines.push(`set(gca, 'FontName', ${matStr(fontName)}, 'FontSize', ${style.tickFontSize}, 'TickDir', '${style.tickDirection}', 'Box', '${style.frameStyle === 'box' ? 'on' : 'off'}');`);
      if (style.showGrid) lines.push(`grid on;`);
    } else if (style.title) {
      lines.push(`h.Title = ${matStr(style.title)}; h.FontName = ${matStr(fontName)};`);
    }
    lines.push(`exportgraphics(gcf, 'scientific_plot.png', 'Resolution', 300);`);
    return lines.join('\n');
  }

  function generateLatexCode(ctx) {
    const { chartType, dataModel, colors, paletteName, style } = ctx;
    const defs = colors.map((c, i) => `\\definecolor{pal${i + 1}}{HTML}{${c.slice(1)}}`).join('\n');
    const texW = ((style.canvasWidth || 760) / 60).toFixed(1);
    const texH = ((style.canvasHeight || 475) / 60).toFixed(1);
    const lines = [
      `% Generated by ColorCard (${paletteName}) — requires \\usepackage{pgfplots}`,
      defs,
      `\\begin{tikzpicture}`,
      `\\begin{axis}[`,
      `  width=${texW}cm, height=${texH}cm,`,
      `  title={${style.title || ''}},`,
      `  xlabel={${style.xLabel || ''}},`,
      `  ylabel={${style.yLabel || ''}},`,
      style.yMin !== '' ? `  ymin=${style.yMin},` : null,
      style.yMax !== '' ? `  ymax=${style.yMax},` : null,
      style.showGrid ? `  ymajorgrids=true, grid style=dashed,` : null,
      style.showDataLabels && (chartType === 'bar' || chartType === 'line') ? `  nodes near coords,` : null,
      `  legend pos=north east`,
      `]`,
    ].filter(Boolean);

    if (chartType === 'bar' || chartType === 'line') {
      dataModel.series.forEach((s, i) => {
        const seriesX = s.xValues || dataModel.xValues;
        const coords = s.values
          .map((v, idx) => `(${dataModel.xIsNumeric ? seriesX[idx] : idx + 1}, ${Number(v.toFixed(3))})`)
          .join(' ');
        const styleOpt = chartType === 'bar' ? `ybar, fill=pal${(i % colors.length) + 1}` : `color=pal${(i % colors.length) + 1}, mark=*, thick`;
        lines.push(`\\addplot[${styleOpt}] coordinates { ${coords} };`);
        lines.push(`\\addlegendentry{${s.name}}`);
      });
    } else if (chartType === 'scatter') {
      dataModel.series.forEach((s, i) => {
        const coords = s.points.map(p => `(${Number(p.x.toFixed(3))}, ${Number(p.y.toFixed(3))})`).join(' ');
        lines.push(`\\addplot[only marks, color=pal${(i % colors.length) + 1}, mark=*] coordinates { ${coords} };`);
        lines.push(`\\addlegendentry{${s.name}}`);
      });
    } else {
      lines.push(`% Heatmap / Boxplot 建议使用 Python Matplotlib 或 R ggplot2 代码导出`);
    }

    lines.push(`\\end{axis}`);
    lines.push(`\\end{tikzpicture}`);
    return lines.join('\n');
  }

  function generateHexSummary(ctx) {
    const { colors, paletteName, chartType, style } = ctx;
    return JSON.stringify(
      {
        palette: paletteName,
        chartType,
        colors,
        style: {
          title: style.title,
          xLabel: style.xLabel,
          yLabel: style.yLabel,
          aspectRatio: `${style.aspectW || 16}:${style.aspectH || 10}`,
          canvasSize: [style.canvasWidth || 760, style.canvasHeight || 475],
          xRange: [style.xMin || 'auto', style.xMax || 'auto'],
          yRange: [style.yMin || 'auto', style.yMax || 'auto'],
          dualYAxis: Boolean(ctx.dataModel && ctx.dataModel.dualYAxis),
          y2Label: style.y2Label,
          y2Range: [style.y2Min || 'auto', style.y2Max || 'auto'],
          showDataLabels: style.showDataLabels,
          tickDirection: style.tickDirection
        }
      },
      null,
      2
    );
  }

  function generatePlotCode(format, ctx) {
    if (format === 'python') return generatePythonCode(ctx);
    if (format === 'r') return generateRCode(ctx);
    if (format === 'matlab') return generateMatlabCode(ctx);
    if (format === 'latex') return generateLatexCode(ctx);
    return generateHexSummary(ctx);
  }

  window.PlotExporter = {
    downloadSVG,
    downloadRaster,
    downloadPDF,
    generatePlotCode,
    triggerBlobDownload
  };
})();
