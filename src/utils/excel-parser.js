/**
 * Zero-dependency client-side Excel (.xlsx / .xlsm / XML-2003) & CSV/TSV parser
 * Uses browser native DecompressionStream('deflate-raw') + DOMParser.
 */
(() => {
  'use strict';

  function readUint16(dv, off) {
    return dv.getUint16(off, true);
  }
  function readUint32(dv, off) {
    return dv.getUint32(off, true);
  }

  async function inflateRaw(uint8) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('当前浏览器不支持原生解压 .xlsx，请升级浏览器或上传 .csv 文件');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([uint8]).stream().pipeThrough(ds);
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  function normalizeZipPath(p) {
    const parts = String(p || '')
      .replace(/\\/g, '/')
      .replace(/^\/+/, '')
      .split('/');
    const stack = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') stack.pop();
      else stack.push(part);
    }
    return stack.join('/');
  }

  async function unzipEntries(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const dv = new DataView(arrayBuffer);

    // Find End of Central Directory (PK\x05\x06)
    let eocdOffset = -1;
    const minOff = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOff; i--) {
      if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) {
      throw new Error('无法识别的压缩结构（若为旧版 .xls 二进制格式，请用 Excel 另存为 .xlsx 或 .csv）');
    }

    const totalEntries = readUint16(dv, eocdOffset + 10);
    const cdOffset = readUint32(dv, eocdOffset + 16);
    const decoder = new TextDecoder('utf-8');
    const entries = new Map();
    const entriesLower = new Map();

    let ptr = cdOffset;
    for (let i = 0; i < totalEntries; i++) {
      if (ptr + 46 > bytes.length || readUint32(dv, ptr) !== 0x02014b50) break;
      const method = readUint16(dv, ptr + 10);
      const compSize = readUint32(dv, ptr + 20);
      const uncompSize = readUint32(dv, ptr + 24);
      const nameLen = readUint16(dv, ptr + 28);
      const extraLen = readUint16(dv, ptr + 30);
      const commentLen = readUint16(dv, ptr + 32);
      const localHeaderOffset = readUint32(dv, ptr + 42);

      const rawName = decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      const normName = normalizeZipPath(rawName);
      ptr += 46 + nameLen + extraLen + commentLen;

      if (localHeaderOffset + 30 > bytes.length || readUint32(dv, localHeaderOffset) !== 0x04034b50) continue;
      const lNameLen = readUint16(dv, localHeaderOffset + 26);
      const lExtraLen = readUint16(dv, localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const compData = bytes.subarray(dataStart, dataStart + compSize);

      const rec = { name: normName, method, compData, uncompSize };
      entries.set(normName, rec);
      entriesLower.set(normName.toLowerCase(), rec);
    }

    return {
      listPaths() {
        return Array.from(entries.keys());
      },
      async getText(path) {
        const norm = normalizeZipPath(path);
        const entry = entries.get(norm) || entriesLower.get(norm.toLowerCase());
        if (!entry) return null;
        let raw;
        if (entry.method === 0) {
          raw = entry.compData;
        } else if (entry.method === 8) {
          raw = await inflateRaw(entry.compData);
        } else {
          throw new Error(`不支持的 ZIP 压缩方式: ${entry.method}`);
        }
        return decoder.decode(raw);
      }
    };
  }

  function parseXml(xmlText) {
    const clean = String(xmlText || '').replace(/^\uFEFF/, '').trim();
    const parser = new DOMParser();
    return parser.parseFromString(clean, 'application/xml');
  }

  // Namespace-agnostic tag query: matches <tag>, <x:tag>, <ss:tag>, etc.
  function getTags(root, localName) {
    if (!root) return [];
    if (typeof root.getElementsByTagNameNS === 'function') {
      const nsList = root.getElementsByTagNameNS('*', localName);
      if (nsList && nsList.length > 0) return nsList;
    }
    return root.getElementsByTagName(localName);
  }

  function getAttr(el, name) {
    if (!el) return '';
    const direct = el.getAttribute(name);
    if (direct !== null && direct !== undefined) return direct;
    const colonIdx = name.indexOf(':');
    const local = colonIdx >= 0 ? name.slice(colonIdx + 1) : name;
    if (el.attributes) {
      for (let i = 0; i < el.attributes.length; i++) {
        const a = el.attributes[i];
        if (a.localName === local || a.name === name || a.name.endsWith(':' + local)) {
          return a.value;
        }
      }
    }
    return '';
  }

  function colLettersToIndex(ref) {
    const match = /^([A-Z]+)/i.exec(ref || '');
    if (!match) return 0;
    const letters = match[1].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  function normalizeCellValue(raw) {
    if (raw === null || raw === undefined) return '';
    const str = String(raw).trim();
    if (str === '') return '';
    if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(str)) {
      const num = Number(str);
      if (Number.isFinite(num)) return num;
    }
    return str;
  }

  function parseSharedStrings(xmlText) {
    if (!xmlText) return [];
    const doc = parseXml(xmlText);
    const siList = getTags(doc, 'si');
    const strings = [];
    for (let i = 0; i < siList.length; i++) {
      const tNodes = getTags(siList[i], 't');
      let text = '';
      for (let j = 0; j < tNodes.length; j++) {
        text += tNodes[j].textContent || '';
      }
      strings.push(text);
    }
    return strings;
  }

  function parseSheetXml(xmlText, sharedStrings) {
    const doc = parseXml(xmlText);
    const rowNodes = getTags(doc, 'row');
    const matrix = [];
    let maxCol = 0;

    for (let r = 0; r < rowNodes.length; r++) {
      const rowNode = rowNodes[r];
      const rowIdxAttr = rowNode.getAttribute('r');
      const targetRowIdx = rowIdxAttr ? Math.max(0, parseInt(rowIdxAttr, 10) - 1) : r;
      while (matrix.length <= targetRowIdx) matrix.push([]);

      const cells = getTags(rowNode, 'c');
      for (let c = 0; c < cells.length; c++) {
        const cell = cells[c];
        const ref = cell.getAttribute('r');
        const colIdx = ref ? colLettersToIndex(ref) : c;
        if (colIdx + 1 > maxCol) maxCol = colIdx + 1;

        const type = cell.getAttribute('t') || 'n';
        let val = '';
        if (type === 'inlineStr') {
          const isNode = getTags(cell, 'is')[0];
          if (isNode) {
            const tNodes = getTags(isNode, 't');
            if (tNodes.length > 0) {
              for (let k = 0; k < tNodes.length; k++) val += tNodes[k].textContent || '';
            } else {
              val = isNode.textContent || '';
            }
          }
        } else {
          const vNode = getTags(cell, 'v')[0];
          const rawV = vNode ? vNode.textContent || '' : '';
          if (type === 's') {
            val = sharedStrings[parseInt(rawV, 10)] ?? '';
          } else if (type === 'b') {
            val = rawV === '1' ? 'TRUE' : 'FALSE';
          } else if (type === 'str' || type === 'e') {
            val = rawV;
          } else {
            val = rawV === '' ? '' : Number(rawV);
            if (typeof val === 'number' && !Number.isFinite(val)) val = rawV;
          }
        }
        matrix[targetRowIdx][colIdx] = val;
      }
    }

    const nonEmpty = matrix.filter(row => row.some(v => v !== undefined && v !== ''));
    if (nonEmpty.length === 0) {
      return { headers: [], rows: [] };
    }

    const rawHeaders = nonEmpty[0];
    const effectiveMaxCol = Math.max(maxCol, rawHeaders.length);
    const headers = [];
    for (let c = 0; c < effectiveMaxCol; c++) {
      const h = rawHeaders[c];
      headers.push(h !== undefined && String(h).trim() !== '' ? String(h).trim() : `列 ${c + 1}`);
    }

    const rows = nonEmpty.slice(1).map(row => {
      const out = [];
      for (let c = 0; c < effectiveMaxCol; c++) {
        const cellVal = row[c];
        out.push(cellVal === undefined ? '' : typeof cellVal === 'number' ? cellVal : normalizeCellValue(cellVal));
      }
      return out;
    });

    return { headers, rows };
  }

  async function parseXlsxBuffer(arrayBuffer) {
    const zip = await unzipEntries(arrayBuffer);
    const wbXml = await zip.getText('xl/workbook.xml');

    const sharedXml = await zip.getText('xl/sharedStrings.xml');
    const sharedStrings = parseSharedStrings(sharedXml);

    const relsXml = await zip.getText('xl/_rels/workbook.xml.rels');
    const relMap = new Map();
    if (relsXml) {
      const relDoc = parseXml(relsXml);
      const rels = getTags(relDoc, 'Relationship');
      for (let i = 0; i < rels.length; i++) {
        const id = rels[i].getAttribute('Id');
        let target = rels[i].getAttribute('Target') || '';
        target = normalizeZipPath(target.startsWith('/') ? target : 'xl/' + target);
        relMap.set(id, target);
      }
    }

    const sheets = [];
    if (wbXml) {
      const wbDoc = parseXml(wbXml);
      const sheetNodes = getTags(wbDoc, 'sheet');
      for (let i = 0; i < sheetNodes.length; i++) {
        const sn = sheetNodes[i];
        const name = sn.getAttribute('name') || `Sheet${i + 1}`;
        const rid = getAttr(sn, 'r:id') || getAttr(sn, 'id');
        const path = (rid && relMap.get(rid)) || `xl/worksheets/sheet${i + 1}.xml`;
        const sheetXml = await zip.getText(path);
        if (!sheetXml) continue;
        const parsed = parseSheetXml(sheetXml, sharedStrings);
        if (parsed.headers.length > 0) {
          sheets.push({ name, headers: parsed.headers, rows: parsed.rows });
        }
      }
    }

    // Fallback: scan xl/worksheets/*.xml directly if workbook/rels mapping yielded nothing
    if (sheets.length === 0) {
      const sheetPaths = zip
        .listPaths()
        .filter(p => /^xl\/worksheets\/[^/]+\.xml$/i.test(p))
        .sort();
      for (let i = 0; i < sheetPaths.length; i++) {
        const sheetXml = await zip.getText(sheetPaths[i]);
        if (!sheetXml) continue;
        const parsed = parseSheetXml(sheetXml, sharedStrings);
        if (parsed.headers.length > 0) {
          sheets.push({ name: `Sheet${i + 1}`, headers: parsed.headers, rows: parsed.rows });
        }
      }
    }

    if (sheets.length === 0) {
      throw new Error('Excel 工作簿中没有读取到有效数据表');
    }
    return sheets;
  }

  function parseSpreadsheetMl2003(xmlText) {
    const doc = parseXml(xmlText);
    const wsNodes = getTags(doc, 'Worksheet');
    const sheets = [];
    for (let i = 0; i < wsNodes.length; i++) {
      const ws = wsNodes[i];
      const name = getAttr(ws, 'ss:Name') || ws.getAttribute('Name') || `Sheet${i + 1}`;
      const rowNodes = getTags(ws, 'Row');
      const matrix = [];
      let maxCol = 0;
      for (let r = 0; r < rowNodes.length; r++) {
        const cells = getTags(rowNodes[r], 'Cell');
        const rowArr = [];
        let colPtr = 0;
        for (let c = 0; c < cells.length; c++) {
          const idxAttr = getAttr(cells[c], 'ss:Index');
          if (idxAttr) colPtr = Math.max(0, parseInt(idxAttr, 10) - 1);
          const dataNode = getTags(cells[c], 'Data')[0];
          const val = dataNode ? normalizeCellValue(dataNode.textContent) : '';
          rowArr[colPtr] = val;
          colPtr++;
          if (colPtr > maxCol) maxCol = colPtr;
        }
        if (rowArr.some(v => v !== undefined && v !== '')) matrix.push(rowArr);
      }
      if (matrix.length > 0) {
        const headers = [];
        for (let c = 0; c < maxCol; c++) {
          const h = matrix[0][c];
          headers.push(h !== undefined && String(h).trim() !== '' ? String(h).trim() : `列 ${c + 1}`);
        }
        const rows = matrix.slice(1).map(r => {
          const out = [];
          for (let c = 0; c < maxCol; c++) out.push(r[c] === undefined ? '' : r[c]);
          return out;
        });
        sheets.push({ name, headers, rows });
      }
    }
    return sheets;
  }

  function parseDelimitedText(text, delimiter) {
    const clean = text.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
    if (field !== '' || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    const nonEmpty = rows.filter(r => r.some(v => String(v).trim() !== ''));
    if (nonEmpty.length === 0) {
      throw new Error('表格文件内容为空');
    }

    const maxCol = Math.max(...nonEmpty.map(r => r.length));
    const headers = [];
    for (let c = 0; c < maxCol; c++) {
      const h = nonEmpty[0][c];
      headers.push(h !== undefined && String(h).trim() !== '' ? String(h).trim() : `列 ${c + 1}`);
    }

    const dataRows = nonEmpty.slice(1).map(r => {
      const out = [];
      for (let c = 0; c < maxCol; c++) {
        out.push(normalizeCellValue(r[c]));
      }
      return out;
    });

    return [{ name: 'Sheet1', headers, rows: dataRows }];
  }

  async function parseFile(file) {
    const name = file.name || 'data';
    const lower = name.toLowerCase();
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);

    // Check OLE2 binary .xls magic header (D0 CF 11 E0)
    if (bytes.length >= 4 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) {
      throw new Error('检测到旧版二进制 .xls 文件，请在 Excel/WPS 中「另存为 .xlsx 或 .csv」后重新上传');
    }

    if (lower.endsWith('.xlsx') || lower.endsWith('.xlsm') || (bytes[0] === 0x50 && bytes[1] === 0x4b)) {
      const sheets = await parseXlsxBuffer(buf);
      return { fileName: name, sheets };
    }

    let text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    if (text.includes('\uFFFD')) {
      try {
        text = new TextDecoder('gbk').decode(bytes);
      } catch {
        // keep utf-8 text
      }
    }

    // Check SpreadsheetML 2003 XML
    if (text.includes('<Workbook') && text.includes('<Worksheet')) {
      const sheets = parseSpreadsheetMl2003(text);
      if (sheets.length > 0) return { fileName: name, sheets };
    }

    const delimiter = lower.endsWith('.tsv') || (!text.includes(',') && text.includes('\t')) ? '\t' : ',';
    const sheets = parseDelimitedText(text, delimiter);
    return { fileName: name, sheets };
  }

  window.ExcelParser = {
    parseFile,
    parseXlsxBuffer,
    parseDelimitedText
  };
})();
