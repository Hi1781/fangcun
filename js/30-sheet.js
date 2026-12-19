/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 30 · 表格（SheetJS / ExcelJS / HyperFormula / Chart.js） ============ */
const XL = { rows: 80, cols: 26, raw: [], hf: null, styles: {}, merges: [], sel: { r: 0, c: 0, r2: 0, c2: 0 }, editing: false, tds: [], name: '未命名表格.xlsx', chart: null, chartType: 'bar', dirty: false, colW: {}, freeze: false, freezeC: false, _undo: [], _redo: [], _drag: false, _fill: null, _resize: null };
const colName = c => { let s = ''; c = c + 1; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
const colNum = s => { let n = 0; s = String(s).toUpperCase(); for (const ch of s) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const cellAddr = (r, c) => colName(c) + (r + 1);
const S = (r, c) => { const k = r + ',' + c; return XL.styles[k] || (XL.styles[k] = {}); };
const selRect = () => ({ r1: Math.min(XL.sel.r, XL.sel.r2), r2: Math.max(XL.sel.r, XL.sel.r2), c1: Math.min(XL.sel.c, XL.sel.c2), c2: Math.max(XL.sel.c, XL.sel.c2) });
const xlColW = c => XL.colW[c] || 92;

/* ---------- 撤销 / 重做 ---------- */
function xlSnap() { return { rows: XL.rows, cols: XL.cols, raw: XL.raw.map(r => r.slice()), styles: JSON.parse(JSON.stringify(XL.styles)), merges: XL.merges.map(m => ({ ...m })), colW: { ...XL.colW } }; }
function xlPushUndo() { XL._undo.push(xlSnap()); if (XL._undo.length > 40) XL._undo.shift(); XL._redo = []; }
function xlRestore(s) {
  XL.rows = s.rows; XL.cols = s.cols; XL.raw = s.raw.map(r => r.slice()); XL.styles = JSON.parse(JSON.stringify(s.styles)); XL.merges = s.merges.map(m => ({ ...m })); XL.colW = { ...s.colW };
  XL.sel.r = clamp(XL.sel.r, 0, XL.rows - 1); XL.sel.r2 = clamp(XL.sel.r2, 0, XL.rows - 1); XL.sel.c = clamp(XL.sel.c, 0, XL.cols - 1); XL.sel.c2 = clamp(XL.sel.c2, 0, XL.cols - 1);
  xlRebuildHF(); xlBuildGrid(); xlRefresh();
}
act('xl.undo', () => { if (!XL._undo.length) return; XL._redo.push(xlSnap()); xlRestore(XL._undo.pop()); });
act('xl.redo', () => { if (!XL._redo.length) return; XL._undo.push(xlSnap()); xlRestore(XL._redo.pop()); });

function xlInit() {
  XL.rows = 80; XL.cols = 26; XL.colW = {}; XL.freeze = false; XL.freezeC = false; XL._undo = []; XL._redo = []; XL.merges = [];
  XL.raw = Array.from({ length: XL.rows }, () => Array(XL.cols).fill(''));
  xlBuildShell(); xlBuildGrid(); xlRebuildHF(); xlRefresh(); xlSelUI();
  xlSetName('未命名表格.xlsx');
}
function xlBuildShell() {
  $('#mod-sheet').innerHTML = `
    <div class="docbar"><span class="doctitle" id="xlTitle">未命名表格.xlsx</span></div>
    <div class="sheet-top"><div class="namebox" id="xlName">A1</div><div class="fx-ico">ƒx</div><input id="xlFormula" spellcheck="false" autocomplete="off" aria-label="公式栏" placeholder="输入内容或 =SUM(...)"></div>
    <div class="sheet-main">
      <div class="xl-wrap" id="xlWrap" tabindex="0" aria-label="电子表格网格"><table id="xlGrid"></table><div id="xlFill" hidden></div><input id="xlEditor" hidden></div>
      <aside class="sheet-side" id="xlSide" hidden>
        <div class="side-head"><span id="xlChartTitle">图表</span><button class="dlg-x" data-act="xl.closeChart" title="关闭">${ic('close')}</button></div>
        <div class="side-body"><canvas id="xlChartCanvas"></canvas><div class="row"><button class="btn sm" data-act="xl.chartPng">${ic('download')}下载 PNG</button></div><div class="side-note">首列为分类标签，其余数值列为系列。</div></div>
      </aside>
    </div>`;
  const f = $('#xlFormula');
  f.addEventListener('keydown', e => { if (e.key === 'Enter') { xlSetCell(XL.sel.r, XL.sel.c, f.value); xlMove(1, 0); $('#xlWrap').focus(); } if (e.key === 'Escape') { f.value = xlRawAt(XL.sel.r, XL.sel.c); f.blur(); } });
  f.addEventListener('focus', () => { if (!XL.editing) f.value = xlRawAt(XL.sel.r, XL.sel.c); });
  const wrap = $('#xlWrap');
  wrap.addEventListener('keydown', xlKeydown);
  wrap.addEventListener('copy', xlOnCopy); wrap.addEventListener('cut', xlOnCut); wrap.addEventListener('paste', xlOnPaste);
  const g = $('#xlGrid');
  g.addEventListener('mousedown', e => {
    const th = e.target.closest('thead th');
    if (th) {
      if (th.classList.contains('corner')) { XL.sel = { r: 0, c: 0, r2: XL.rows - 1, c2: XL.cols - 1 }; xlSelUI(); wrap.focus(); return; }
      if (th.dataset.col !== undefined) {
        const c = +th.dataset.col; const rect = th.getBoundingClientRect();
        if (e.clientX > rect.right - 5) { e.preventDefault(); xlPushUndo(); XL._resize = { c, startX: e.clientX, startW: xlColW(c) }; return; }
        if (XL.editing) xlCommitEdit(); XL._drag = true; XL.sel = { r: 0, c, r2: XL.rows - 1, c2: c }; xlSelUI(); wrap.focus(); return;
      }
      if (th.dataset.row !== undefined) { const r = +th.dataset.row; XL._drag = true; XL.sel = { r, c: 0, r2: r, c2: XL.cols - 1 }; xlSelUI(); wrap.focus(); return; }
    }
    const td = e.target.closest('td'); if (!td) return;
    if (e.shiftKey && !XL.editing) { XL._drag = true; XL.sel.r2 = +td.dataset.r; XL.sel.c2 = +td.dataset.c; xlSelUI(); wrap.focus(); return; }
    if (XL.editing) { xlCommitEdit(); }
    XL._drag = true; XL.sel = { r: +td.dataset.r, c: +td.dataset.c, r2: +td.dataset.r, c2: +td.dataset.c }; xlSelUI(); wrap.focus();
  });
  g.addEventListener('dblclick', e => { const td = e.target.closest('td'); if (td) { XL.sel = { r: +td.dataset.r, c: +td.dataset.c, r2: +td.dataset.r, c2: +td.dataset.c }; xlSelUI(); xlStartEdit(xlRawAt(XL.sel.r, XL.sel.c)); } });
  const fillEl = $('#xlFill');
  fillEl.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); const b = selRect(); XL._fill = { base: { ...b } }; });
  document.addEventListener('mousemove', e => {
    if (XL._resize) { const w = clamp(Math.round(XL._resize.startW + (e.clientX - XL._resize.startX)), 36, 460); XL.colW[XL._resize.c] = w; xlApplyColW(); return; }
    if (XL._fill) {
      const td = e.target.closest && e.target.closest('#xlGrid td');
      if (td) { const b = XL._fill.base; XL.sel = { r: b.r1, c: b.c1, r2: Math.max(b.r2, +td.dataset.r), c2: Math.max(b.c2, +td.dataset.c) }; xlSelUI(); }
      return;
    }
    if (XL._drag && XL.editing === false) { const td = e.target.closest && e.target.closest('#xlGrid td'); if (td) { XL.sel.r2 = +td.dataset.r; XL.sel.c2 = +td.dataset.c; xlSelUI(); } }
    const th = e.target.closest && e.target.closest('#xlGrid thead th[data-col]');
    if (th && !XL._drag) { const r = th.getBoundingClientRect(); th.style.cursor = e.clientX > r.right - 5 ? 'col-resize' : ''; }
  });
  document.addEventListener('mouseup', () => {
    if (XL._resize) { XL._resize = null; }
    if (XL._fill) { const b = XL._fill.base; XL._fill = null; xlApplyFill(b, selRect()); }
    XL._drag = false;
  });
}
function xlSetName(n) { XL.name = n; const t = $('#xlTitle'); if (t) t.textContent = n; MODS.sheet.tabTitle = '表格 · ' + baseName(n); renderTabs(); }
function xlTableW() { let w = 44 + XL.cols + 1; for (let c = 0; c < XL.cols; c++) w += xlColW(c); return w; }
function xlApplyColW() {
  const cols = $$('#xlGrid colgroup col[data-c]');
  cols.forEach(col => { col.style.width = xlColW(+col.dataset.c) + 'px'; });
  $$('#xlGrid thead th[data-col]').forEach(th => { th.style.width = xlColW(+th.dataset.col) + 'px'; });
  const g = $('#xlGrid'); if (g) g.style.width = xlTableW() + 'px';
  xlPlaceFill();
}
function xlBuildGrid() {
  const g = $('#xlGrid'); let h = '';
  if (XL.cols) { h += '<colgroup><col style="width:44px">'; for (let c = 0; c < XL.cols; c++) h += `<col data-c="${c}" style="width:${xlColW(c)}px">`; h += '</colgroup>'; }
  h += '<thead><tr><th class="rh corner"></th>';
  for (let c = 0; c < XL.cols; c++) h += `<th data-col="${c}" style="width:${xlColW(c)}px">${colName(c)}</th>`;
  h += '</tr></thead><tbody>';
  for (let r = 0; r < XL.rows; r++) { h += `<tr><th class="rh" data-row="${r}">${r + 1}</th>`; for (let c = 0; c < XL.cols; c++) h += `<td data-r="${r}" data-c="${c}"><div class="cv"></div></td>`; h += '</tr>'; }
  g.innerHTML = h + '</tbody>';
  g.style.width = xlTableW() + 'px';
  g.classList.toggle('freeze', !!XL.freeze); g.classList.toggle('freeze-c', !!XL.freezeC);
  XL.tds = []; $$('#xlGrid tbody tr').forEach((tr, r) => { XL.tds[r] = $$('td', tr); });
}
function xlRebuildHF() {
  try { if (XL.hf) XL.hf.destroy(); } catch (e) { }
  const arr = XL.raw.map(row => row.map(v => {
    if (v === '' || v == null) return null;
    if (typeof v === 'string' && v.startsWith('=')) return v;
    if (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
    return v;
  }));
  XL.hf = HyperFormula.buildFromArray(arr, { licenseKey: 'gpl-v3', functionArgSeparator: ',', precisionRounding: 12 });
}
function xlRawAt(r, c) { const v = XL.raw[r] && XL.raw[r][c]; return v == null ? '' : String(v); }
function xlVal(r, c) { try { return XL.hf.getCellValue({ sheet: 0, row: r, col: c }); } catch (e) { return ''; } }
function xlIsNum(r, c) { const v = xlVal(r, c); return typeof v === 'number' && isFinite(v); }
function xlFmt(v, fmt) {
  if (v == null || v === '') return '';
  if (typeof v === 'object') return '#错误!';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') {
    if (!isFinite(v)) return '#DIV/0!';
    if (fmt === 'percent') return (v * 100).toFixed(1) + '%';
    if (fmt === 'currency') return '¥' + v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (fmt === 'num2') return v.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (fmt === 'int') return Math.round(v).toLocaleString('zh-CN');
    if (fmt === 'thousands') return v.toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    if (fmt === 'date') { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v * 86400000)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; }
    return String(parseFloat(v.toFixed(10)));
  }
  return String(v);
}
function xlCellDisplay(r, c, st) {
  const raw = xlRawAt(r, c); if (raw === '') return '';
  if (raw.startsWith('=')) return xlFmt(xlVal(r, c), st.fmt);
  if (st.fmt) return xlFmt(xlIsNum(r, c) ? xlVal(r, c) : raw, st.fmt);
  return raw;
}
function xlRefresh() {
  for (let r = 0; r < XL.rows; r++) for (let c = 0; c < XL.cols; c++) {
    const td = XL.tds[r][c]; const raw = xlRawAt(r, c); const st = XL.styles[r + ',' + c] || {};
    const shown = xlCellDisplay(r, c, st);
    const cv = td.firstChild;
    if (cv.textContent !== shown) cv.textContent = shown;
    td.title = raw.startsWith('=') ? raw + ' → ' + shown : (shown.length > 24 ? shown : '');
    let cls = '';
    if (st.b) cls += ' b'; if (st.i) cls += ' i'; if (st.u) cls += ' u'; if (st.w) cls += ' wr';
    if (st.al === 'center') cls += ' ctr'; else if (st.al === 'right') cls += ' rgt'; else if (!st.al && raw !== '' && !raw.startsWith('=') && /^-?\d+(\.\d+)?$/.test(raw)) cls += ' num'; else if (!st.al && raw.startsWith('=') && xlIsNum(r, c)) cls += ' num';
    if (td.className.replace(' sel', '').replace(' active', '') !== cls.trim()) td.className = cls.trim();
    td.style.color = st.color || ''; td.style.height = st.w ? 'auto' : '';
    if (typeof st.bar === 'number') td.style.background = `linear-gradient(to right, #b9dfc9 ${Math.round(st.bar * 100)}%, ${st.bg || '#ffffff'} ${Math.round(st.bar * 100)}%)`;
    else td.style.background = st.bg || '';
    td.colSpan = 1; td.rowSpan = 1; td.classList.remove('merge-hidden');
  }
  XL.merges.forEach(m => { const a = XL.tds[m.r][m.c]; a.colSpan = m.cs; a.rowSpan = m.rs; for (let r = m.r; r < m.r + m.rs; r++) for (let c = m.c; c < m.c + m.cs; c++) if (!(r === m.r && c === m.c)) XL.tds[r][c].classList.add('merge-hidden'); });
  xlSelUI();
}
function xlUpdateFormulaBar() { const f = $('#xlFormula'); if (document.activeElement !== f) f.value = xlRawAt(XL.sel.r, XL.sel.c); $('#xlName').textContent = (XL.sel.r === XL.sel.r2 && XL.sel.c === XL.sel.c2) ? cellAddr(XL.sel.r, XL.sel.c) : cellAddr(XL.sel.r, XL.sel.c) + ':' + cellAddr(XL.sel.r2, XL.sel.c2); }
function xlPlaceFill() {
  const el = $('#xlFill'); if (!el) return;
  const td = XL.tds[XL.sel.r2] && XL.tds[XL.sel.r2][XL.sel.c2]; const wrap = $('#xlWrap');
  if (!td || td.classList.contains('merge-hidden')) { el.hidden = true; return; }
  const wr = wrap.getBoundingClientRect(), r = td.getBoundingClientRect();
  el.hidden = false;
  el.style.left = (r.right - wr.left + wrap.scrollLeft - 3) + 'px';
  el.style.top = (r.bottom - wr.top + wrap.scrollTop - 3) + 'px';
}
function xlSelUI() {
  const { r1, r2, c1, c2 } = selRect();
  $$('#xlGrid td.sel').forEach(td => td.classList.remove('sel'));
  $$('#xlGrid td.active').forEach(td => td.classList.remove('active'));
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) XL.tds[r][c].classList.add('sel');
  XL.tds[XL.sel.r][XL.sel.c].classList.add('active');
  $$('#xlGrid thead th[data-col]').forEach(th => th.classList.toggle('c-hl', th.dataset.col >= c1 && th.dataset.col <= c2));
  $$('#xlGrid th.rh[data-row]').forEach(th => th.classList.toggle('r-hl', th.dataset.row >= r1 && th.dataset.row <= r2));
  xlUpdateFormulaBar(); xlPlaceFill();
  const cellTxt = (XL.sel.r === XL.sel.r2 && XL.sel.c === XL.sel.c2) ? (xlRawAt(XL.sel.r, XL.sel.c) || '空') : `${(r2 - r1 + 1) * (c2 - c1 + 1)} 个单元格`;
  setStatus('', '选区 ' + (r1 === r2 && c1 === c2 ? cellAddr(r1, c1) : cellAddr(r1, c1) + ':' + cellAddr(r2, c2)));
}
function xlSetCell(r, c, val, noUndo = false) {
  if (r < 0 || c < 0 || r >= XL.rows || c >= XL.cols) return;
  if (!noUndo) xlPushUndo();
  XL.raw[r][c] = String(val);
  try { XL.hf.setCellContents({ sheet: 0, row: r, col: c }, [[val === '' ? null : (/^-?\d+(\.\d+)?$/.test(String(val).trim()) ? Number(val) : val)]]); } catch (e) { xlRebuildHF(); }
  XL.dirty = true; xlRefresh();
}
function xlMove(dr, dc, shift = false) {
  if (shift) { XL.sel.r2 = clamp(XL.sel.r2 + dr, 0, XL.rows - 1); XL.sel.c2 = clamp(XL.sel.c2 + dc, 0, XL.cols - 1); }
  else if (XL.sel.r !== XL.sel.r2 || XL.sel.c !== XL.sel.c2) { XL.sel = { ...XL.sel, r2: XL.sel.r, c2: XL.sel.c }; }
  else { XL.sel.r = clamp(XL.sel.r + dr, 0, XL.rows - 1); XL.sel.c = clamp(XL.sel.c + dc, 0, XL.cols - 1); XL.sel.r2 = XL.sel.r; XL.sel.c2 = XL.sel.c; }
  xlSelUI(); const td = XL.tds[XL.sel.r][XL.sel.c]; td.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function xlJump(dr, dc, shift) {
  let r = XL.sel.r, c = XL.sel.c; const startR = r, startC = c;
  const has = (rr, cc) => rr >= 0 && cc >= 0 && rr < XL.rows && cc < XL.cols && xlRawAt(rr, cc) !== '';
  if (has(r + dr, c + dc)) { while (has(r + dr, c + dc)) { r += dr; c += dc; } if (has(r + dr + dr, c + dc + dc) || has(r, c)) { /* stop on last filled */ } }
  else { let rr = r + dr, cc = c + dc; let found = false; while (rr >= 0 && cc >= 0 && rr < XL.rows && cc < XL.cols) { if (has(rr, cc)) { r = rr; c = cc; found = true; break; } rr += dr; cc += dc; } if (!found) { r = dr > 0 ? XL.rows - 1 : dr < 0 ? 0 : r; c = dc > 0 ? XL.cols - 1 : dc < 0 ? 0 : c; } }
  if (shift) { XL.sel.r2 = r; XL.sel.c2 = c; } else { XL.sel = { r, c, r2: r, c2: c }; }
  xlSelUI(); XL.tds[r][c].scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function xlStartEdit(initial, typed) {
  if (initial === undefined) initial = xlRawAt(XL.sel.r, XL.sel.c);
  XL.editing = true; const r = XL.sel.r, c = XL.sel.c, td = XL.tds[r][c], ed = $('#xlEditor'), wrap = $('#xlWrap');
  const wr = wrap.getBoundingClientRect(), tr = td.getBoundingClientRect();
  ed.hidden = false; ed.value = initial;
  ed.style.left = (tr.left - wr.left + wrap.scrollLeft) + 'px'; ed.style.top = (tr.top - wr.top + wrap.scrollTop) + 'px';
  ed.style.width = Math.max(tr.width, 92) + 'px'; ed.style.height = '24px';
  ed.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); xlCommitEdit(); xlMove(e.shiftKey ? -1 : 1, 0); $('#xlWrap').focus(); }
    else if (e.key === 'Tab') { e.preventDefault(); xlCommitEdit(); xlMove(0, e.shiftKey ? -1 : 1); $('#xlWrap').focus(); }
    else if (e.key === 'Escape') { e.preventDefault(); XL.editing = false; ed.hidden = true; $('#xlWrap').focus(); }
    e.stopPropagation();
  };
  ed.onblur = () => { if (XL.editing) { xlCommitEdit(); } };
  ed.focus(); if (typed || /^=/.test(initial)) ed.setSelectionRange(initial.length, initial.length); else ed.select();
}
function xlCommitEdit() { const ed = $('#xlEditor'); if (!XL.editing) return; XL.editing = false; const v = ed.value; ed.hidden = true; ed.onblur = null; const r = XL.sel.r, c = XL.sel.c; if (xlRawAt(r, c) !== v) xlSetCell(r, c, v); xlUpdateFormulaBar(); }
function xlKeydown(e) {
  if (XL.editing) return;
  const k = e.key, mod = e.ctrlKey || e.metaKey;
  if (mod) {
    const kl = k.toLowerCase();
    if (kl === 'b') { e.preventDefault(); ACT['xl.bold'].fn(); return; }
    if (kl === 'i') { e.preventDefault(); ACT['xl.italic'].fn(); return; }
    if (kl === 'u') { e.preventDefault(); ACT['xl.underline'].fn(); return; }
    if (kl === 'z') { e.preventDefault(); if (e.shiftKey) ACT['xl.redo'].fn(); else ACT['xl.undo'].fn(); return; }
    if (kl === 'y') { e.preventDefault(); ACT['xl.redo'].fn(); return; }
    if (kl === 'a') { e.preventDefault(); XL.sel = { r: 0, c: 0, r2: XL.rows - 1, c2: XL.cols - 1 }; xlSelUI(); return; }
    if (kl === 'f') { e.preventDefault(); ACT['xl.find'].fn(); return; }
    if (kl === 's') { e.preventDefault(); ACT['xl.exportXlsx'].fn(); return; }
    if (k === 'Home') { e.preventDefault(); XL.sel = { r: 0, c: 0, r2: 0, c2: 0 }; xlSelUI(); XL.tds[0][0].scrollIntoView(); return; }
    if (k === 'End') { e.preventDefault(); const r = XL.rows - 1, c = XL.cols - 1; XL.sel = { r, c, r2: r, c2: c }; xlSelUI(); XL.tds[r][c].scrollIntoView(); return; }
    return;
  }
  const arrow = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
  if (arrow) { e.preventDefault(); if (e.altKey) xlJump(arrow[0], arrow[1], e.shiftKey); else xlMove(arrow[0], arrow[1], e.shiftKey); return; }
  if (k === 'PageDown') { e.preventDefault(); xlMove(20, 0, e.shiftKey); return; }
  if (k === 'PageUp') { e.preventDefault(); xlMove(-20, 0, e.shiftKey); return; }
  if (k === 'Home') { e.preventDefault(); if (e.shiftKey) { XL.sel.c2 = 0; xlSelUI(); } else { XL.sel = { r: XL.sel.r, c: 0, r2: XL.sel.r, c2: 0 }; xlSelUI(); } return; }
  if (k === 'End') { e.preventDefault(); const c = XL.cols - 1; if (e.shiftKey) { XL.sel.c2 = c; xlSelUI(); } else { XL.sel = { r: XL.sel.r, c, r2: XL.sel.r, c2: c }; xlSelUI(); } return; }
  if (k === 'Enter') { e.preventDefault(); xlMove(e.shiftKey ? -1 : 1, 0); return; }
  if (k === 'Tab') { e.preventDefault(); xlMove(0, e.shiftKey ? -1 : 1); return; }
  if (k === 'F2') { e.preventDefault(); xlStartEdit(); return; }
  if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault(); const { r1, r2, c1, c2 } = selRect(); xlPushUndo();
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { XL.raw[r][c] = ''; try { XL.hf.setCellContents({ sheet: 0, row: r, col: c }, [[null]]); } catch (err) { } }
    xlRefresh(); return;
  }
  if (k.length === 1 && !e.altKey) { e.preventDefault(); xlStartEdit(k, true); }
}
function xlOnCopy(e) { if (XL.editing) return; e.preventDefault(); const { r1, r2, c1, c2 } = selRect(); const lines = []; for (let r = r1; r <= r2; r++) { const row = []; for (let c = c1; c <= c2; c++) row.push(xlCellDisplay(r, c, XL.styles[r + ',' + c] || {})); lines.push(row.join('\t')); } e.clipboardData.setData('text/plain', lines.join('\n')); toast(`已复制 ${r2 - r1 + 1}×${c2 - c1 + 1} 单元格`, 'ok', 1200); }
function xlOnCut(e) { if (XL.editing) return; xlOnCopy(e); const { r1, r2, c1, c2 } = selRect(); xlPushUndo(); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) XL.raw[r][c] = ''; xlRebuildHF(); xlRefresh(); }
function xlOnPaste(e) {
  if (XL.editing) return; e.preventDefault();
  const txt = (e.clipboardData || window.clipboardData).getData('text/plain'); if (!txt) return;
  const rows = txt.replace(/\r/g, '').split('\n'); if (rows.length && rows[rows.length - 1] === '') rows.pop();
  xlPushUndo();
  rows.forEach((line, i) => { line.split('\t').forEach((v, j) => { const r = XL.sel.r + i, c = XL.sel.c + j; if (r < XL.rows && c < XL.cols) XL.raw[r][c] = v; }); });
  xlRebuildHF(); xlRefresh(); toast(`已粘贴 ${rows.length} 行`, 'ok', 1200);
}
/* ---------- 拖拽填充 ---------- */
function xlShiftFormula(f, dr, dc) {
  return f.replace(/(\$?)([A-Z]{1,2})(\$?)(\d+)/g, (m, ad, col, ar, row) => {
    if (ad && ar) return m;
    let c = colNum(col) + (ad ? 0 : dc), r = (+row - 1) + (ar ? 0 : dr);
    if (c < 0 || r < 0) return m;
    return (ad || '') + colName(c) + (ar || '') + (r + 1);
  });
}
function xlApplyFill(base, tgt) {
  if (tgt.r1 === base.r1 && tgt.r2 === base.r2 && tgt.c1 === base.c1 && tgt.c2 === base.c2) return;
  xlPushUndo();
  const bh = base.r2 - base.r1 + 1, bw = base.c2 - base.c1 + 1;
  const single = bh === 1 && bw === 1; const sv = single ? xlRawAt(base.r1, base.c1) : ''; const sn = single && /^-?\d+(\.\d+)?$/.test(sv.trim()) ? Number(sv) : null;
  let series = null;
  if (!single && bw === 1) {
    const vals = []; let ok = true;
    for (let r = base.r1; r <= base.r2; r++) { const v = xlRawAt(r, base.c1).trim(); if (!/^-?\d+(\.\d+)?$/.test(v)) { ok = false; break; } vals.push(Number(v)); }
    if (ok && vals.length >= 2) { const step = (vals[vals.length - 1] - vals[0]) / (vals.length - 1); if (step !== 0) series = { step, last: vals[vals.length - 1] }; }
  }
  for (let r = tgt.r1; r <= tgt.r2; r++) for (let c = tgt.c1; c <= tgt.c2; c++) {
    if (r >= base.r1 && r <= base.r2 && c >= base.c1 && c <= base.c2) continue;
    if (sn !== null && c === base.c1) { XL.raw[r][c] = String(sn + (r - base.r1)); }
    else if (series && c === base.c1 && r > base.r2) { XL.raw[r][c] = String(Math.round((series.last + series.step * (r - base.r2)) * 1e10) / 1e10); }
    else {
      const sr = base.r1 + (((r - base.r1) % bh) + bh) % bh, sc = base.c1 + (((c - base.c1) % bw) + bw) % bw;
      let v = xlRawAt(sr, sc); if (v.startsWith('=')) v = xlShiftFormula(v, r - sr, c - sc);
      XL.raw[r][c] = v;
      const sst = XL.styles[sr + ',' + sc]; if (sst) XL.styles[r + ',' + c] = { ...sst }; else delete XL.styles[r + ',' + c];
    }
  }
  xlRebuildHF(); xlRefresh();
}

/* ---------- 样式 / 结构 ---------- */
function xlEachSel(fn) { const { r1, r2, c1, c2 } = selRect(); for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) fn(r, c); }
function xlToggleStyle(k) { xlPushUndo(); const cur = S(XL.sel.r, XL.sel.c)[k]; xlEachSel((r, c) => { const s = S(r, c); if (cur) delete s[k]; else s[k] = 1; }); xlRefresh(); }
act('xl.bold', () => xlToggleStyle('b'), () => !!S(XL.sel.r, XL.sel.c).b);
act('xl.italic', () => xlToggleStyle('i'), () => !!S(XL.sel.r, XL.sel.c).i);
act('xl.underline', () => xlToggleStyle('u'), () => !!S(XL.sel.r, XL.sel.c).u);
['left', 'center', 'right'].forEach(a => act('xl.alignOn_' + a, () => false, () => (S(XL.sel.r, XL.sel.c).al || 'left') === a));
act('xl.align', (btn) => { const a = btn.dataset.arg ?? (btn.querySelector('span') ? ({ '左对齐': 'left', '居中': 'center', '右对齐': 'right' }[btn.querySelector('span').textContent]) : null); xlPushUndo(); xlEachSel((r, c) => { const s = S(r, c); if (a) s.al = a; else delete s.al; }); xlRefresh(); });
act('xl.color', btn => openPalette(btn, col => { xlPushUndo(); xlEachSel((r, c) => { if (col) S(r, c).color = col; else delete S(r, c).color; }); xlRefresh(); }));
act('xl.bg', btn => openPalette(btn, col => { xlPushUndo(); xlEachSel((r, c) => { const s = S(r, c); if (col) s.bg = col; else delete s.bg; s.bar = undefined; }); xlRefresh(); }, { clear: true }));
act('xl.fmtReset', () => { xlPushUndo(); xlEachSel((r, c) => { delete S(r, c).fmt; }); xlRefresh(); });
act('xl.fmt', sel => { const f = sel.value; xlPushUndo(); xlEachSel((r, c) => { if (f === 'general') delete S(r, c).fmt; else S(r, c).fmt = f; }); xlRefresh(); });
act('xl.merge', () => {
  const { r1, r2, c1, c2 } = selRect(); if (r1 === r2 && c1 === c2) { toast('请先框选多个单元格', 'info'); return; }
  xlPushUndo(); XL.merges = XL.merges.filter(m => m.r + m.rs <= r1 || m.r > r2 || m.c + m.cs <= c1 || m.c > c2);
  XL.merges.push({ r: r1, c: c1, rs: r2 - r1 + 1, cs: c2 - c1 + 1 }); xlRefresh();
});
act('xl.unmerge', () => { xlPushUndo(); const { r1, r2, c1, c2 } = selRect(); XL.merges = XL.merges.filter(m => !(m.r >= r1 && m.r + m.rs - 1 <= r2 && m.c >= c1 && m.c + m.cs - 1 <= c2)); xlRefresh(); });
function xlRemapStyles(fn) { const n = {}; Object.keys(XL.styles).forEach(k => { const [r, c] = k.split(',').map(Number); const nk = fn(r, c); if (nk) n[nk[0] + ',' + nk[1]] = XL.styles[k]; }); XL.styles = n; }
function xlInsertRow(at, n = 1, noUndo = false) {
  if (XL.rows + n > 500) { toast('最多 500 行', 'err'); return; }
  if (!noUndo) xlPushUndo();
  XL.raw.splice(at, 0, ...Array.from({ length: n }, () => Array(XL.cols).fill('')));
  while (XL.raw.length < XL.rows + n) XL.raw.push(Array(XL.cols).fill('')); XL.rows += n; XL.raw.length = XL.rows;
  xlRemapStyles((r, c) => [r >= at ? r + n : r, c]); XL.merges = XL.merges.map(m => m.r >= at ? { ...m, r: m.r + n } : m).filter(m => m.r + m.rs <= XL.rows);
  xlRebuildHF(); xlBuildGrid(); xlRefresh();
}
function xlDeleteRow(at) {
  if (XL.rows <= 1) return;
  xlPushUndo();
  XL.raw.splice(at, 1); XL.raw.push(Array(XL.cols).fill('')); XL.rows -= 1;
  xlRemapStyles((r, c) => r === at ? null : [r > at ? r - 1 : r, c]); XL.merges = XL.merges.filter(m => !(at >= m.r && at < m.r + m.rs)).map(m => m.r > at ? { ...m, r: m.r - 1 } : m);
  xlRebuildHF(); xlBuildGrid(); xlRefresh();
}
function xlInsertCol(at, n = 1) {
  if (XL.cols + n > 60) { toast('最多 60 列', 'err'); return; } xlPushUndo();
  XL.cols += n;
  XL.raw.forEach(row => { row.splice(at, 0, ...Array(n).fill('')); });
  xlRemapStyles((r, c) => [r, c >= at ? c + n : c]); XL.merges = XL.merges.map(m => m.c >= at ? { ...m, c: m.c + n } : m);
  xlRebuildHF(); xlBuildGrid(); xlRefresh();
}
function xlDeleteCol(at) {
  if (XL.cols <= 1) return; xlPushUndo(); XL.cols -= 1; XL.raw.forEach(row => { row.splice(at, 1); if (row.length < XL.cols) row.push(''); });
  xlRemapStyles((r, c) => c === at ? null : [r, c > at ? c - 1 : c]); XL.merges = XL.merges.filter(m => !(at >= m.c && at < m.c + m.cs)).map(m => m.c > at ? { ...m, c: m.c - 1 } : m);
  xlRebuildHF(); xlBuildGrid(); xlRefresh();
}
act('xl.insRowBelow', () => xlInsertRow(XL.sel.r + 1));
act('xl.insRowAbove', () => xlInsertRow(XL.sel.r));
act('xl.delRow', () => xlDeleteRow(XL.sel.r));
act('xl.insColRight', () => xlInsertCol(XL.sel.c + 1));
act('xl.insColLeft', () => xlInsertCol(XL.sel.c));
act('xl.delCol', () => xlDeleteCol(XL.sel.c));
act('xl.moreRows', () => xlInsertRow(XL.rows, 20));
act('xl.clear', () => { xlPushUndo(); xlEachSel((r, c) => { XL.raw[r][c] = ''; delete XL.styles[r + ',' + c]; }); xlRebuildHF(); xlRefresh(); });
act('xl.freeze', () => { XL.freeze = !XL.freeze; $('#xlGrid').classList.toggle('freeze', XL.freeze); }, () => XL.freeze);
act('xl.freezeCol', () => { XL.freezeC = !XL.freezeC; $('#xlGrid').classList.toggle('freeze-c', XL.freezeC); }, () => XL.freezeC);
act('xl.wrap', () => { xlToggleStyle('w'); }, () => !!S(XL.sel.r, XL.sel.c).w);
act('xl.autoSum', () => {
  const { r1, r2, c1, c2 } = selRect();
  const put = (r, c, f) => { if (r >= XL.rows || c >= XL.cols) { toast('求和位置超出表格范围', 'info'); return false; } xlSetCell(r, c, f, true); return true; };
  let targets = [];
  if (r1 === r2 && c1 === c2) {
    let r = r1 - 1; while (r >= 0 && xlRawAt(r, c1).trim() !== '') r--;
    const start = r + 1; if (start > r1 - 1) { toast('当前单元格上方没有连续数据可求和', 'info'); return; }
    targets.push([r1, c1, '=SUM(' + cellAddr(start, c1) + ':' + cellAddr(r1 - 1, c1) + ')']);
  } else if (c1 === c2) {
    targets.push([r2 + 1, c1, '=SUM(' + cellAddr(r1, c1) + ':' + cellAddr(r2, c1) + ')']);
  } else if (r1 === r2) {
    targets.push([r1, c2 + 1, '=SUM(' + cellAddr(r1, c1) + ':' + cellAddr(r1, c2) + ')']);
  } else {
    for (let c = c1; c <= c2; c++) targets.push([r2 + 1, c, '=SUM(' + cellAddr(r1, c) + ':' + cellAddr(r2, c) + ')']);
  }
  xlPushUndo(); let n = 0; targets.forEach(t => { if (put(t[0], t[1], t[2])) n++; });
  if (n) { XL.dirty = true; toast('已写入 ' + n + ' 个求和公式', 'ok', 1400); }
});
function xlSort(asc) {
  const col = XL.sel.c; let a = Math.min(XL.sel.r, XL.sel.r2), b = Math.max(XL.sel.r, XL.sel.r2);
  const single = a === b; if (single) { a = 0; b = XL.rows - 1; }
  const idx = []; for (let r = a; r <= b; r++) idx.push(r);
  const key = r => { const raw = xlRawAt(r, col); const v = xlVal(r, col); const isn = typeof v === 'number'; return { empty: raw === '', n: isn ? v : NaN, s: String(xlFmt(v, (XL.styles[r + ',' + col] || {}).fmt) || raw).toLowerCase() }; };
  idx.sort((x, y) => { const A = key(x), B = key(y); if (A.empty !== B.empty) return A.empty ? 1 : -1; if (!isNaN(A.n) && !isNaN(B.n)) return asc ? A.n - B.n : B.n - A.n; return asc ? A.s.localeCompare(B.s, 'zh') : B.s.localeCompare(B.s, 'zh'); });
  xlPushUndo();
  const rawCopy = XL.raw.map(r => r.slice()); const stCopy = JSON.parse(JSON.stringify(XL.styles));
  idx.forEach((oldR, i) => { const newR = a + i; XL.raw[newR] = rawCopy[oldR]; for (let c = 0; c < XL.cols; c++) { const sk = oldR + ',' + c; if (stCopy[sk]) XL.styles[newR + ',' + c] = stCopy[sk]; else delete XL.styles[newR + ',' + c]; } });
  xlRebuildHF(); xlRefresh();
}
act('xl.sortAsc', () => xlSort(true)); act('xl.sortDesc', () => xlSort(false));

/* ---------- 条件格式 ---------- */
act('xl.heat', () => {
  const { r1, r2, c1, c2 } = selRect(); const vals = [];
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const v = xlVal(r, c); if (typeof v === 'number' && isFinite(v)) vals.push(v); }
  if (vals.length < 2) { toast('选区里没有足够的数值', 'info'); return; }
  const mn = Math.min(...vals), mx = Math.max(...vals); xlPushUndo();
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const v = xlVal(r, c); if (typeof v !== 'number' || !isFinite(v)) continue; const t = mx === mn ? .5 : (v - mn) / (mx - mn); const s = S(r, c); s.bar = undefined; s.bg = t < .5 ? mixHex('#e88b7a', '#ffe8a3', t * 2) : mixHex('#ffe8a3', '#7fc79a', (t - .5) * 2); }
  xlRefresh();
});
act('xl.bars', () => {
  const { r1, r2, c1, c2 } = selRect(); const vals = [];
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const v = xlVal(r, c); if (typeof v === 'number' && isFinite(v)) vals.push(v); }
  if (!vals.length) { toast('选区里没有数值', 'info'); return; }
  const mx = Math.max(...vals.map(Math.abs)) || 1; xlPushUndo();
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const v = xlVal(r, c); if (typeof v !== 'number' || !isFinite(v)) continue; const s = S(r, c); delete s.bg; s.bar = Math.abs(v) / mx; }
  xlRefresh();
});
act('xl.cfClear', () => { xlPushUndo(); xlEachSel((r, c) => { const s = S(r, c); delete s.bar; delete s.bg; }); xlRefresh(); });

/* ---------- 查找和替换 ---------- */
act('xl.find', () => {
  uiModal({
    title: '查找和替换', width: 400, body: `<div class="field"><label for="xlfQ">查找</label><input class="inp" id="xlfQ" placeholder="要查找的内容"></div><div class="field"><label for="xlfR">替换为</label><input class="inp" id="xlfR" placeholder="留空表示删除"></div>`,
    buttons: [{ text: '关闭', onClick: c => c() }, { text: '查找下一个', onClick: (c, b) => { const q = $('#xlfQ', b).value; if (!q) return; let n = 0; const total = XL.rows * XL.cols; let idx = XL.sel.r * XL.cols + XL.sel.c + 1; for (; n < total; n++) { const k = (idx + n) % total, r = Math.floor(k / XL.cols), c2 = k % XL.cols; if (xlCellDisplay(r, c2, XL.styles[r + ',' + c2] || {}).toLowerCase().includes(q.toLowerCase())) { XL.sel = { r, c: c2, r2: r, c2 }; xlSelUI(); XL.tds[r][c2].scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; } } toast('没有找到「' + q + '」', 'info', 1500); } }, { text: '全部替换', cls: 'primary', onClick: (c, b) => { const q = $('#xlfQ', b).value, rep = $('#xlfR', b).value; if (!q) return; let n = 0; xlPushUndo(); for (let r = 0; r < XL.rows; r++) for (let c2 = 0; c2 < XL.cols; c2++) { const v = xlRawAt(r, c2); if (v.toLowerCase().includes(q.toLowerCase())) { XL.raw[r][c2] = v.replace(new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), rep); n++; } } xlRebuildHF(); xlRefresh(); c(); toast(`已替换 ${n} 处`, 'ok'); } }],
    onOpen: b => setTimeout(() => $('#xlfQ', b).focus(), 30)
  });
});
function mixHex(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }

/* ---------- 图表 ---------- */
const XL_CHART_NAMES = { bar: '柱状图', line: '折线图', pie: '饼图', doughnut: '环形图' };
function xlDrawChart(type) {
  const { r1, r2, c1, c2 } = selRect();
  const labels = [], datasets = [];
  if (c2 === c1 && r2 === r1) { toast('请先框选一块包含表头和数值的区域', 'info'); return; }
  const useRowHeader = (c2 - c1) >= 1;
  for (let r = r1; r <= r2; r++) labels.push(useRowHeader ? String(xlFmt(xlVal(r, c1), (XL.styles[r + ',' + c1] || {}).fmt) || xlRawAt(r, c1)) : String(r + 1));
  const startC = c1 + 1;
  for (let c = startC; c <= c2; c++) {
    const data = []; for (let r = r1; r <= r2; r++) { const v = xlVal(r, c); data.push(typeof v === 'number' ? v : (parseFloat(v) || 0)); }
    datasets.push({ label: String(xlFmt(xlVal(r1, c), '') || xlRawAt(r1, c) || colName(c)), data });
  }
  if (!datasets.length) { const data = []; for (let r = r1; r <= r2; r++) { const v = xlVal(r, c1); data.push(typeof v === 'number' ? v : (parseFloat(v) || 0)); } labels.splice(0, labels.length, ...data.map((_, i) => String(i + 1))); datasets.push({ label: colName(c1), data }); }
  $('#xlSide').hidden = false;
  const colors = ['#217346', '#2b579a', '#c3481f', '#8a5a00', '#0b7285', '#6b7a8a'];
  if (XL.chart) { try { XL.chart.destroy(); } catch (e) { } }
  XL.chartType = type;
  const isCirc = type === 'pie' || type === 'doughnut';
  XL.chart = new Chart($('#xlChartCanvas'), {
    type, data: { labels, datasets: datasets.map((d, i) => ({ ...d, backgroundColor: isCirc ? colors.concat(colors, colors).slice(0, d.data.length).map((c, k) => [colors[0], colors[1], colors[2], colors[3], colors[4], colors[5]][k % 6] + 'd9') : colors[i % colors.length] + 'cc', borderColor: colors[i % colors.length], borderWidth: 2, tension: .3, fill: false })) },
    options: { responsive: true, maintainAspectRatio: true, plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } } }, scales: isCirc ? {} : { x: { ticks: { font: { size: 10 } } }, y: { beginAtZero: true } }, animation: { duration: 300 } }
  });
  $('#xlChartTitle').textContent = `图表 · ${XL_CHART_NAMES[type] || ''}`;
}
act('xl.chartBar', () => xlDrawChart('bar')); act('xl.chartLine', () => xlDrawChart('line')); act('xl.chartPie', () => xlDrawChart('pie')); act('xl.chartDoughnut', () => xlDrawChart('doughnut'));
act('xl.closeChart', () => { $('#xlSide').hidden = true; });
act('xl.chartPng', () => { if (!XL.chart) return; const a = document.createElement('a'); a.href = XL.chart.toBase64Image('image/png', 1); a.download = '图表.png'; a.click(); toast('已导出 PNG', 'ok'); });

/* ---------- 导入 / 导出 ---------- */
async function xlOpen(file) {
  const buf = await readAsArrayBuffer(file);
  const wb = XLSX.read(buf, { type: 'array', cellFormula: true, cellStyles: false });
  const ws = wb.Sheets[wb.SheetNames[0]]; if (!ws || !ws['!ref']) { toast('工作表为空', 'err'); return; }
  const range = XLSX.utils.decode_range(ws['!ref']);
  XL.cols = clamp(range.e.c + 3, 26, 60); XL.rows = clamp(range.e.r + 12, 60, 500);
  XL.raw = Array.from({ length: XL.rows }, () => Array(XL.cols).fill('')); XL.styles = {}; XL.merges = []; XL._undo = []; XL._redo = []; XL.colW = {};
  for (let r = range.s.r; r <= range.e.r; r++) for (let c = range.s.c; c <= range.e.c; c++) {
    const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (!cell) continue;
    XL.raw[r][c] = cell.f ? '=' + cell.f : (cell.v == null ? '' : String(cell.v));
    if (cell.t === 'n' && cell.z && /%/.test(cell.z)) XL.styles[r + ',' + c] = { fmt: 'percent' };
  }
  (ws['!merges'] || []).forEach(m => XL.merges.push({ r: m.s.r, c: m.s.c, rs: m.e.r - m.s.r + 1, cs: m.e.c - m.s.c + 1 }));
  xlRebuildHF(); xlBuildGrid(); xlRefresh(); xlSetName(file.name); XL.sel = { r: 0, c: 0, r2: 0, c2: 0 }; xlSelUI();
}
async function xlExportXlsx() {
  const wb = new ExcelJS.Workbook(); wb.creator = 'WPS 网页版'; wb.created = new Date();
  const ws = wb.addWorksheet('Sheet1', { views: [{ state: 'frozen', ySplit: 1 }] });
  const fmtMap = { percent: '0.0%', currency: '"¥"#,##0.00', num2: '#,##0.00', int: '0', thousands: '#,##0.##', date: 'yyyy-mm-dd' };
  ws.columns = Array.from({ length: XL.cols }, (_, c) => ({ width: Math.max(8, Math.round(xlColW(c) / 7)) }));
  for (let r = 0; r < XL.rows; r++) for (let c = 0; c < XL.cols; c++) {
    const raw = xlRawAt(r, c); if (raw === '') continue;
    const st = XL.styles[r + ',' + c] || {}; const cell = ws.getCell(r + 1, c + 1);
    if (raw.startsWith('=')) { const cv = xlVal(r, c); cell.value = (typeof cv === 'number' && isFinite(cv)) ? { formula: raw.slice(1), result: cv } : { formula: raw.slice(1) }; }
    else if (/^-?\d+(\.\d+)?$/.test(raw.trim())) cell.value = Number(raw); else cell.value = raw;
    const f = {}; if (st.b) f.bold = true; if (st.i) f.italic = true; if (st.u) f.underline = true; if (st.color) f.color = { argb: 'FF' + st.color.replace('#', '').toUpperCase() }; if (Object.keys(f).length) cell.font = f;
    if (st.bg) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + st.bg.replace('#', '').toUpperCase() } };
    if (st.al) cell.alignment = { horizontal: st.al, vertical: 'middle' };
    if (st.fmt && fmtMap[st.fmt]) cell.numFmt = fmtMap[st.fmt];
  }
  const buf = await wb.xlsx.writeBuffer(); saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), newName(XL.name, 'xlsx'));
}
act('xl.new', () => { xlInit(); });
act('xl.open', async () => { const fs = await pickFiles('.xlsx,.xls,.csv,.tsv,.ods', false); if (fs[0]) xlOpen(fs[0]).catch(e => { console.error(e); toast('导入失败：' + e.message, 'err'); }); });
act('xl.exportXlsx', () => xlExportXlsx().catch(e => { console.error(e); toast('导出失败：' + e.message, 'err'); }));
act('xl.exportCsv', () => { const lines = []; for (let r = 0; r < XL.rows; r++) { const row = []; for (let c = 0; c < XL.cols; c++) { const v = xlRawAt(r, c); row.push(/[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v); } lines.push(row.join(',')); } saveBlob(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv' }), newName(XL.name, 'csv')); });
act('xl.exportJson', () => { const out = []; for (let r = 0; r < XL.rows; r++) { if (XL.raw[r].every(v => v === '')) continue; const o = {}; for (let c = 0; c < XL.cols; c++) o[colName(c)] = XL.raw[r][c]; out.push(o); } saveBlob(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), newName(XL.name, 'json')); });
act('xl.print', () => { document.body.dataset.printing = 'sheet'; setTimeout(() => { window.print(); setTimeout(() => { delete document.body.dataset.printing; }, 300); }, 30); });
function xlTplSchedule() {
  const rows = [['阶段', '任务', '负责人', '开始', '结束', '工期（天）', '状态'],
  ['需求', '需求调研与访谈', '×××', '12-22', '12-26', 5, '未开始'],
  ['需求', '需求规格说明书', '×××', '12-29', '01-02', 5, '未开始'],
  ['设计', '信息架构与原型', '×××', '01-05', '01-09', 5, '未开始'],
  ['设计', '视觉稿与规范', '×××', '01-12', '01-16', 5, '未开始'],
  ['开发', '数据层与接口', '×××', '01-19', '01-30', 10, '未开始'],
  ['开发', '前端页面开发', '×××', '01-19', '02-06', 15, '未开始'],
  ['测试', '功能测试与回归', '×××', '02-09', '02-20', 10, '未开始'],
  ['上线', '灰度发布与观察', '×××', '02-23', '02-27', 5, '未开始']];
  rows.forEach((row, r) => row.forEach((v, c) => XL.raw[r][c] = String(v)));
  for (let c = 0; c < 7; c++) XL.styles['0,' + c] = { b: 1, bg: '#e6edf6', al: 'center', color: '#1d3a5c' };
  XL.colW = { 0: 76, 1: 200, 2: 86, 3: 80, 4: 80, 5: 90, 6: 84 };
  xlRebuildHF(); xlBuildGrid(); xlRefresh(); xlSetName('项目排期表.xlsx');
  XL.sel = { r: 0, c: 0, r2: 8, c2: 6 }; xlSelUI(); XL._undo = []; XL._redo = [];
}
function xlTplQuote() {
  const rows = [['序号', '品名', '规格', '单价（元）', '数量', '小计'],
  ['1', '办公桌', '1400×700×750', 980, 6, '=D2*E2'],
  ['2', '人体工学椅', '网面 / 带腰托', 620, 6, '=D3*E3'],
  ['3', '文件柜', '四抽 / 铁皮', 460, 3, '=D4*E4'],
  ['4', '会议桌', '2400×1100', 2400, 1, '=D5*E5'],
  ['5', '白板', '1200×900 磁性', 280, 2, '=D6*E6'],
  ['', '合计', '', '', '', '=SUM(F2:F6)'],
  ['', '含税总价（13%）', '', '', '', '=F7*1.13']];
  rows.forEach((row, r) => row.forEach((v, c) => XL.raw[r][c] = String(v)));
  for (let c = 0; c < 6; c++) XL.styles['0,' + c] = { b: 1, bg: '#f2ece0', al: 'center', color: '#5c4a1d' };
  XL.styles['6,1'] = { b: 1 }; XL.styles['7,1'] = { b: 1 };
  XL.styles['6,5'] = { b: 1, fmt: 'currency' }; XL.styles['7,5'] = { b: 1, fmt: 'currency' };
  for (let r = 1; r <= 5; r++) { XL.styles[r + ',3'] = { fmt: 'currency' }; XL.styles[r + ',5'] = { fmt: 'currency' }; }
  XL.colW = { 0: 64, 1: 150, 2: 160, 3: 110, 4: 72, 5: 120 };
  xlRebuildHF(); xlBuildGrid(); xlRefresh(); xlSetName('报价单.xlsx');
  XL.sel = { r: 0, c: 0, r2: 7, c2: 5 }; xlSelUI(); XL._undo = []; XL._redo = [];
}
function xlTemplate(key) {
  if (key === 'schedule') return xlTplSchedule();
  if (key === 'quote') return xlTplQuote();
  xlInit();
  const data = [['类别', '项目', '预算（元）', '实际（元）', '差额', '执行率'], ['餐饮', '工作日午餐', 1200, 980, '=C2-D2', '=D2/C2'], ['餐饮', '聚餐', 600, 750, '=C3-D3', '=D3/C3'], ['交通', '地铁公交', 300, 268, '=C4-D4', '=D4/C4'], ['交通', '打车', 200, 176, '=C5-D5', '=D5/C5'], ['居住', '房租', 3500, 3500, '=C6-D6', '=D6/C6'], ['居住', '水电燃气', 400, 356, '=C7-D7', '=D7/C7'], ['购物', '日用品', 500, 612, '=C8-D8', '=D8/C8'], ['娱乐', '会员订阅', 150, 148, '=C9-D9', '=D9/C9'], ['合计', '', '=SUM(C2:C9)', '=SUM(D2:D9)', '=SUM(E2:E9)', '=D10/C10']];
  data.forEach((row, r) => row.forEach((v, c) => XL.raw[r][c] = String(v)));
  for (let c = 0; c < 6; c++) { XL.styles['0,' + c] = { b: 1, bg: '#dfeee6', al: 'center', color: '#1d5c3a' }; XL.styles['9,' + c] = { b: 1, bg: '#f5efe0' }; }
  for (let r = 1; r <= 9; r++) { XL.styles[r + ',2'] = { fmt: 'currency' }; XL.styles[r + ',3'] = { fmt: 'currency' }; XL.styles[r + ',4'] = { fmt: 'currency' }; XL.styles[r + ',5'] = { fmt: 'percent' }; }
  XL.colW = { 0: 84, 1: 120, 2: 112, 3: 112, 4: 100, 5: 84 };
  xlRebuildHF(); xlBuildGrid(); xlRefresh(); xlSetName('月度预算表.xlsx');
  XL.sel = { r: 0, c: 0, r2: 9, c2: 5 }; xlSelUI(); XL._undo = []; XL._redo = [];
}
defMod('sheet', {
  title: '表格', tabTitle: '电子表格', init() { xlInit(); }, open(file) { return xlOpen(file); }, new() { xlInit(); }, template(k) { xlTemplate(k); },
  onShow() { xlSelUI(); },
  ribbon: {
    '开始': [
      { label: '文件', items: [{ t: '新建', i: 'file-new', a: 'xl.new' }, { t: '打开', i: 'folder', a: 'xl.open' }, { t: '撤销', i: 'undo', a: 'xl.undo', sm: true }, { t: '重做', i: 'redo', a: 'xl.redo', sm: true }] },
      {
        label: '字体', items: [
          { col: [{ t: '加粗', i: 'bold', a: 'xl.bold', sm: true }, { t: '倾斜', i: 'italic', a: 'xl.italic', sm: true }] },
          { col: [{ t: '下划线', i: 'underline', a: 'xl.underline', sm: true }, { t: '字体颜色', i: 'color', a: 'xl.color', sm: true }] },
          { col: [{ t: '填充色', i: 'highlight', a: 'xl.bg', sm: true }, { t: '清除格式', i: 'eraser', a: 'xl.fmtReset', sm: true }] }
        ]
      },
      { label: '对齐', items: [{ col: [{ t: '左对齐', i: 'align-left', a: 'xl.align', sm: true, arg: 'left' }, { t: '居中', i: 'align-center', a: 'xl.align', sm: true, arg: 'center' }] }, { col: [{ t: '右对齐', i: 'align-right', a: 'xl.align', sm: true, arg: 'right' }, { t: '合并居中', i: 'merge', a: 'xl.merge', sm: true }] }, { col: [{ t: '取消合并', i: 'rect', a: 'xl.unmerge', sm: true }, { t: '清除内容', i: 'close', a: 'xl.clear', sm: true }] }] },
      { label: '数字格式', items: [{ sel: [{ v: 'general', l: '常规' }, { v: 'num2', l: '数值 0.00' }, { v: 'currency', l: '货币 ¥' }, { v: 'percent', l: '百分比' }, { v: 'int', l: '整数' }, { v: 'thousands', l: '千位分隔' }, { v: 'date', l: '日期' }], a: 'xl.fmt', w: 112, title: '数字格式', label: '单元格格式', get: () => (XL.styles[XL.sel.r + ',' + XL.sel.c] || {}).fmt || 'general' }] },
      { label: '编辑', items: [{ t: '查找替换', i: 'search', a: 'xl.find' }, { t: '自动求和 Σ', i: 'fx', a: 'xl.autoSum', title: '对选区上方或选区数据求和' }, { t: '自动换行', i: 'align-justify', a: 'xl.wrap', title: '单元格内容自动换行' }] }
    ],
    '插入': [
      { label: '行和列', items: [{ col: [{ t: '上方插入行', i: 'plus', a: 'xl.insRowAbove', sm: true }, { t: '下方插入行', i: 'plus', a: 'xl.insRowBelow', sm: true }, { t: '删除行', i: 'trash', a: 'xl.delRow', sm: true }] }, { col: [{ t: '左侧插入列', i: 'plus', a: 'xl.insColLeft', sm: true }, { t: '右侧插入列', i: 'plus', a: 'xl.insColRight', sm: true }, { t: '删除列', i: 'trash', a: 'xl.delCol', sm: true }] }] },
      { label: '图表', items: [{ t: '柱状图', i: 'chart', a: 'xl.chartBar' }, { t: '折线图', i: 'chart', a: 'xl.chartLine' }, { t: '饼图', i: 'circle', a: 'xl.chartPie' }, { t: '环形图', i: 'circle', a: 'xl.chartDoughnut' }] }
    ],
    '数据': [
      { label: '排序', items: [{ t: '升序', i: 'sort-asc', a: 'xl.sortAsc' }, { t: '降序', i: 'sort-desc', a: 'xl.sortDesc' }] },
      { label: '条件格式', items: [{ t: '色阶', i: 'chart', a: 'xl.heat' }, { t: '数据条', i: 'chart', a: 'xl.bars' }, { t: '清除高亮', i: 'eraser', a: 'xl.cfClear' }] },
      { label: '视图', items: [{ t: '冻结首行', i: 'layers', a: 'xl.freeze' }, { t: '冻结首列', i: 'layers', a: 'xl.freezeCol' }] }
    ],
    '导出': [
      { label: '导出', items: [{ t: '导出 XLSX', i: 'save', a: 'xl.exportXlsx' }, { t: '导出 CSV', i: 'export', a: 'xl.exportCsv' }, { t: '导出 JSON', i: 'file-text', a: 'xl.exportJson' }, { t: '打印', i: 'print', a: 'xl.print' }] }
    ]
  }
});