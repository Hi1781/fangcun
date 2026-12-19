/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 50 · PDF（PDF.js 渲染 / pdf-lib 编辑） ============ */
const PDFM = { bytes: null, name: '', doc: null, total: 0, scale: 1.15, cur: 1, rendering: false, _worker: null };
function pdfWorkerSrc() { if (!PDFM._worker) PDFM._worker = URL.createObjectURL(new Blob([Assets.text('pdf-worker')], { type: 'text/javascript' })); return PDFM._worker; }
function pdfInitShell() {
  $('#mod-pdf').innerHTML = `
    <div class="docbar"><span class="doctitle" id="pdfTitle">未打开 PDF</span></div>
    <div class="pdf-wrap"><div class="pdf-thumbs" id="pdfThumbs"></div><div class="pdf-view" id="pdfView"><div class="pdf-empty"><div class="empty-art">${ic('file')}</div><b>未打开 PDF</b><span>在「页面」选项卡中打开文件，或直接拖入窗口</span><button class="btn primary" data-act="pdf.open">${ic('folder')}打开 PDF</button></div></div></div>`;
  const view = $('#pdfView');
  view.addEventListener('scroll', debounce(() => {
    const pages = $$('.pdf-page', view); if (!pages.length) return;
    const mid = view.scrollTop + view.clientHeight / 2; let cur = 1;
    pages.forEach((p, i) => { if (p.offsetTop <= mid) cur = i + 1; });
    if (cur !== PDFM.cur) { PDFM.cur = cur; pdfMarkThumb(); pdfUpdateStat(); }
  }, 80));
}
async function pdfLoad(bytes, name) {
  try {
    PDFM.bytes = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (name) { PDFM.name = name; $('#pdfTitle').textContent = name; MODS.pdf.tabTitle = 'PDF · ' + baseName(name); renderTabs(); }
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc();
    const doc = await pdfjsLib.getDocument({ data: PDFM.bytes.slice(0), useSystemFonts: true, isEvalSupported: false }).promise;
    if (PDFM.doc) { try { PDFM.doc.destroy(); } catch (e) { } }
    PDFM.doc = doc; PDFM.total = doc.numPages; PDFM.cur = 1;
    const first = await doc.getPage(1); const vp = first.getViewport({ scale: 1 });
    const view = $('#pdfView');
    PDFM.scale = clamp((view.clientWidth - 60) / vp.width, 0.4, 2.2);
    await pdfRenderAll(); pdfUpdateStat();
  } catch (e) { console.error(e); toast('PDF 打开失败：' + (e.message || e), 'err'); }
}
async function pdfRenderAll() {
  const doc = PDFM.doc; if (!doc) return;
  const view = $('#pdfView'), thumbs = $('#pdfThumbs');
  view.innerHTML = ''; thumbs.innerHTML = '';
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= doc.numPages; i++) {
    const wrap = document.createElement('div'); wrap.className = 'pdf-page'; wrap.dataset.page = i;
    const cv = document.createElement('canvas'); wrap.appendChild(cv);
    const lab = document.createElement('span'); lab.className = 'pno'; lab.textContent = `第 ${i} / ${doc.numPages} 页`; wrap.appendChild(lab);
    wrap.addEventListener('click', () => { PDFM.cur = i; pdfMarkThumb(); pdfUpdateStat(); });
    frag.appendChild(wrap);
  }
  view.appendChild(frag);
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i); const vp = page.getViewport({ scale: PDFM.scale });
    const wrap = $(`.pdf-page[data-page="${i}"]`, view); const cv = wrap.querySelector('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wrap.style.width = vp.width + 'px'; wrap.style.height = vp.height + 'px';
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    // 缩略图
    const tvp = page.getViewport({ scale: 138 / vp.width });
    const tb = document.createElement('button'); tb.className = 'pdf-thumb'; tb.dataset.page = i; tb.title = `第 ${i} 页`;
    const tc = document.createElement('canvas'); tc.width = Math.floor(tvp.width); tc.height = Math.floor(tvp.height); tb.appendChild(tc);
    const no = document.createElement('span'); no.className = 'no'; no.textContent = i; tb.appendChild(no);
    tb.onclick = () => { const target = $(`.pdf-page[data-page="${i}"]`, view); if (target) view.scrollTo({ top: target.offsetTop - 16, behavior: 'smooth' }); };
    thumbs.appendChild(tb);
    await page.render({ canvasContext: tc.getContext('2d'), viewport: tvp }).promise;
  }
  pdfMarkThumb();
}
function pdfMarkThumb() { $$('.pdf-thumb').forEach(t => t.classList.toggle('on', +t.dataset.page === PDFM.cur)); }
function pdfUpdateStat() { setStatus(PDFM.doc ? `第 ${PDFM.cur} / ${PDFM.total} 页 · ${Math.round(PDFM.scale * 100)}%` : '未打开 PDF', PDFM.name && PDFM.bytes ? fmtBytes(PDFM.bytes.length) : ''); }
async function pdfSaveBytes(bytes, name) { await pdfLoad(bytes, name || PDFM.name); }
async function pdfWithDoc(fn) { const doc = await PDFLib.PDFDocument.load(PDFM.bytes.slice(0), { ignoreEncryption: true }); await fn(doc); const out = await doc.save(); return out; }
act('pdf.open', async () => { const fs = await pickFiles('.pdf', false); if (fs[0]) pdfOpen(fs[0]); });
act('pdf.save', () => { if (!PDFM.doc || !PDFM.bytes) { toast('请先打开 PDF', 'info'); return; } saveBlob(new Blob([PDFM.bytes], { type: 'application/pdf' }), PDFM.name || '文档.pdf'); toast('已导出 PDF', 'ok', 1400); });
async function pdfOpen(file) { const buf = await readAsArrayBuffer(file); await pdfLoad(new Uint8Array(buf), file.name); }
act('pdf.zoomIn', () => { if (!PDFM.doc) return; PDFM.scale = clamp(PDFM.scale * 1.15, 0.3, 4); pdfRenderAll(); pdfUpdateStat(); });
act('pdf.zoomOut', () => { if (!PDFM.doc) return; PDFM.scale = clamp(PDFM.scale / 1.15, 0.3, 4); pdfRenderAll(); pdfUpdateStat(); });
act('pdf.fit', async () => { if (!PDFM.doc) return; const page = await PDFM.doc.getPage(PDFM.cur); const vp = page.getViewport({ scale: 1 }); PDFM.scale = clamp(($('#pdfView').clientWidth - 60) / vp.width, 0.3, 4); pdfRenderAll(); pdfUpdateStat(); });
act('pdf.rotate', async (btn) => {
  if (!PDFM.doc) return; const d = btn.dataset.arg === 'r' ? 90 : -90;
  try { const out = await pdfWithDoc(doc => doc.getPages().forEach(p => p.setRotation(PDFLib.degrees(((p.getRotation().angle + d) % 360 + 360) % 360)))); await pdfSaveBytes(out); toast('已旋转全部页面', 'ok'); } catch (e) { toast('操作失败：' + e.message, 'err'); }
});
act('pdf.delPage', async () => {
  if (!PDFM.doc || PDFM.total <= 1) { toast('至少保留 1 页', 'info'); return; }
  const ok = await uiConfirm({ title: '删除页面', message: `确定删除第 ${PDFM.cur} 页？`, okText: '删除', danger: true }); if (!ok) return;
  try { const out = await pdfWithDoc(doc => doc.removePage(PDFM.cur - 1)); await pdfSaveBytes(out); toast('已删除第 ' + PDFM.cur + ' 页', 'ok'); } catch (e) { toast('操作失败：' + e.message, 'err'); }
});
act('pdf.extract', async () => {
  if (!PDFM.doc) { toast('请先打开 PDF', 'info'); return; }
  const v = await uiPrompt({ title: '提取页面为新 PDF', label: '页码范围（如 1-3,5）', value: String(PDFM.cur) }); if (!v) return;
  const idx = []; v.split(',').forEach(part => { const m = /^\s*(\d+)\s*-\s*(\d+)\s*$/.exec(part); if (m) { for (let i = +m[1]; i <= +m[2]; i++) idx.push(i); } else if (/^\d+$/.test(part.trim())) idx.push(+part.trim()); });
  const pages = [...new Set(idx)].filter(n => n >= 1 && n <= PDFM.total); if (!pages.length) { toast('页码范围无效', 'err'); return; }
  try {
    const src = await PDFLib.PDFDocument.load(PDFM.bytes.slice(0), { ignoreEncryption: true }); const nd = await PDFLib.PDFDocument.create(); const cp = await nd.copyPages(src, pages.map(n => n - 1)); cp.forEach(p => nd.addPage(p)); saveBlob(new Blob([await nd.save()], { type: 'application/pdf' }), `${baseName(PDFM.name)}-${pages[0]}-${pages[pages.length - 1]}.pdf`);
  } catch (e) { console.error(e); toast('提取失败：' + e.message, 'err'); }
});
act('pdf.split', async () => {
  if (!PDFM.doc) return; try {
    const src = await PDFLib.PDFDocument.load(PDFM.bytes.slice(0), { ignoreEncryption: true }); const zip = new JSZip(); const base = baseName(PDFM.name);
    for (let i = 0; i < src.getPageCount(); i++) { const nd = await PDFLib.PDFDocument.create(); const [p] = await nd.copyPages(src, [i]); nd.addPage(p); zip.file(`${base}-第${i + 1}页.pdf`, await nd.save()); }
    saveBlob(await zip.generateAsync({ type: 'blob' }), `${base}-拆分.zip`);
  } catch (e) { toast('拆分失败：' + e.message, 'err'); }
});
act('pdf.merge', async () => {
  const fs = await pickFiles('.pdf', true); if (!fs.length) return; try {
    const base = PDFM.doc ? await PDFLib.PDFDocument.load(PDFM.bytes.slice(0), { ignoreEncryption: true }) : await PDFLib.PDFDocument.create();
    for (const f of fs) { const d = await PDFLib.PDFDocument.load(new Uint8Array(await readAsArrayBuffer(f)), { ignoreEncryption: true }); const cp = await base.copyPages(d, d.getPageIndices()); cp.forEach(p => base.addPage(p)); }
    const out = await base.save(); await pdfSaveBytes(out, PDFM.name || (fs.length === 1 ? fs[0].name : '合并文档.pdf')); toast(`已合并 ${fs.length} 个文件，共 ${PDFM.total} 页`, 'ok');
  } catch (e) { toast('合并失败：' + e.message, 'err'); }
});
act('pdf.watermark', async () => {
  if (!PDFM.doc) return; const v = await uiPrompt({ title: '添加水印', label: '水印文字', value: '内部资料 · 请勿外传' }); if (!v) return;
  try {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 300; const x = c.getContext('2d'); x.font = 'bold 96px "Microsoft YaHei","PingFang SC",sans-serif'; x.fillStyle = 'rgba(120,120,120,1)'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(v, 600, 150);
    const png = await fetch(c.toDataURL('image/png')).then(r => r.arrayBuffer());
    const out = await pdfWithDoc(async doc => { const img = await doc.embedPng(png); doc.getPages().forEach(p => { const { width, height } = p.getSize(); const w = Math.min(width * 0.7, 420), h = w * 0.25; p.drawImage(img, { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h, opacity: 0.22, rotate: PDFLib.degrees(28) }); }); });
    await pdfSaveBytes(out); toast('水印已添加到全部页面', 'ok');
  } catch (e) { console.error(e); toast('水印失败：' + e.message, 'err'); }
});
act('pdf.pageNum', async () => {
  if (!PDFM.doc) return; try {
    const out = await pdfWithDoc(async doc => { const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica); const n = doc.getPageCount(); doc.getPages().forEach((p, i) => { const { width } = p.getSize(); const t = `${i + 1} / ${n}`; const w = font.widthOfTextAtSize(t, 10); p.drawText(t, { x: (width - w) / 2, y: 18, size: 10, font, color: PDFLib.rgb(0.35, 0.35, 0.35) }); }); });
    await pdfSaveBytes(out); toast('已添加页码', 'ok');
  } catch (e) { toast('添加页码失败：' + e.message, 'err'); }
});
act('pdf.img2pdf', async () => {
  const fs = await pickFiles('image/*', true); if (!fs.length) return; try {
    const doc = await PDFLib.PDFDocument.create();
    for (const f of fs) { let url = await readAsDataURL(f); if (/heic|heif/i.test(f.type + f.name)) { const b = await heic2any({ blob: f, toType: 'image/jpeg', quality: .92 }); url = await readAsDataURL(b); }
      const im = await loadImage(url); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
      const jpg = await fetch(c.toDataURL('image/jpeg', 0.92)).then(r => r.arrayBuffer()); const img = await doc.embedJpg(jpg);
      const w = Math.min(595.28, im.naturalWidth), h = w * im.naturalHeight / im.naturalWidth; const page = doc.addPage([w, Math.min(h, 1400)]); page.drawImage(img, { x: 0, y: Math.max(0, page.getHeight() - h), width: w, height: h }); }
    const out = await doc.save(); await pdfSaveBytes(out, '图片转PDF.pdf'); toast(`已生成 ${fs.length} 页 PDF`, 'ok');
  } catch (e) { console.error(e); toast('转换失败：' + e.message, 'err'); }
});
act('pdf.exportPngs', async () => {
  if (!PDFM.doc) return; try {
    toast('正在导出页面图片…'); const zip = new JSZip(); const base = baseName(PDFM.name);
    for (let i = 1; i <= PDFM.total; i++) { const page = await PDFM.doc.getPage(i); const vp = page.getViewport({ scale: 1.6 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const b = await new Promise(r => c.toBlob(r, 'image/png')); zip.file(`${base}-${String(i).padStart(3, '0')}.png`, b); }
    saveBlob(await zip.generateAsync({ type: 'blob' }), `${base}-图片.zip`);
  } catch (e) { toast('导出失败：' + e.message, 'err'); }
});
act('pdf.text', async () => {
  if (!PDFM.doc) return; try {
    toast('正在提取文字…', 'info', 1200); let all = '';
    for (let i = 1; i <= PDFM.total; i++) { const page = await PDFM.doc.getPage(i); const tc = await page.getTextContent(); let last = null, line = '', out = ''; tc.items.forEach(it => { if (last && Math.abs(last.transform[5] - it.transform[5]) > 2) { out += line + '\n'; line = ''; } line += it.str; last = it; }); all += `—— 第 ${i} 页 ——\n` + out + line + '\n\n'; }
    uiModal({ title: '提取文字 · ' + PDFM.name, width: 720, body: `<textarea class="inp" style="height:420px;font-size:12.5px" readonly>${esc(all)}</textarea>`, buttons: [{ text: '复制', onClick: () => { navigator.clipboard.writeText(all).then(() => toast('已复制', 'ok')).catch(() => toast('复制失败', 'err')); } }, { text: '下载 TXT', cls: 'primary', onClick: () => saveBlob(new Blob([all], { type: 'text/plain' }), newName(PDFM.name, 'txt')) }] });
  } catch (e) { toast('提取失败：' + e.message, 'err'); }
});
act('pdf.insertBlank', async () => {
  if (!PDFM.doc) return; try {
    const out = await pdfWithDoc(async doc => {
      const ref = doc.getPage(PDFM.cur - 1); const { width, height } = ref.getSize(); doc.insertPage(PDFM.cur, [width, height]);
    }); await pdfSaveBytes(out); toast('已在第 ' + PDFM.cur + ' 页后插入空白页', 'ok');
  } catch (e) { toast('操作失败：' + e.message, 'err'); }
});
act('pdf.movePage', async (btn) => {
  if (!PDFM.doc) return; const d = btn.dataset.arg === 'up' ? -1 : 1; const from = PDFM.cur - 1, to = from + d; if (to < 0 || to >= PDFM.total) { toast(to < 0 ? '已经是第一页' : '已经是最后一页', 'info', 1400); return; }
  try {
    const src = await PDFLib.PDFDocument.load(PDFM.bytes.slice(0), { ignoreEncryption: true }); const nd = await PDFLib.PDFDocument.create(); const order = src.getPageIndices(); const [p] = order.splice(from, 1); order.splice(to, 0, p); const cp = await nd.copyPages(src, order); cp.forEach(x => nd.addPage(x)); const out = await nd.save();
    PDFM.cur = to + 1; await pdfSaveBytes(out); toast('已移动页面', 'ok', 1400);
  } catch (e) { toast('操作失败：' + e.message, 'err'); }
});
act('pdf.pagePng', async () => {
  if (!PDFM.doc) return; try {
    const page = await PDFM.doc.getPage(PDFM.cur); const vp = page.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; c.toBlob(b => saveBlob(b, `${baseName(PDFM.name)}-第${PDFM.cur}页.png`), 'image/png');
  } catch (e) { toast('导出失败：' + e.message, 'err'); }
});
act('pdf.ocr', async () => {
  if (!PDFM.doc) { toast('请先打开 PDF', 'info'); return; }
  try {
    setStatus('准备 OCR…', '');
    const page = await PDFM.doc.getPage(PDFM.cur); const vp = page.getViewport({ scale: 2 });
    const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); await page.render({ canvasContext: cx, viewport: vp }).promise;
    const worker = await imGetOcrWorker('chi_sim+eng', p => setStatus('OCR 识别中 ' + Math.round(p * 100) + '%', ''));
    setStatus('OCR 识别中…', '');
    const res = await worker.recognize(c.toDataURL('image/png')); const text = (res.data.text || '').trim(); setStatus('就绪', '');
    uiModal({ title: `第 ${PDFM.cur} 页 · OCR 文字`, width: 660, body: `<textarea class="inp" id="pdfOcrOut" style="height:320px">${esc(text || '（未识别到文字）')}</textarea>`, buttons: [{ text: '复制', onClick: () => { navigator.clipboard.writeText(text).then(() => toast('已复制', 'ok')).catch(() => toast('复制失败', 'err')); } }, { text: '下载 TXT', onClick: () => saveBlob(new Blob([text], { type: 'text/plain' }), newName(PDFM.name, 'txt')) }, { text: '在文字文档中打开', cls: 'primary', onClick: (cl) => { cl(); const html = text.split(/\n/).map(l => `<p>${esc(l)}</p>`).join('') || '<p></p>'; switchMod('word'); wordBlank(); W.name = baseName(PDFM.name) + '-OCR.docx'; $('#wordTitle').textContent = W.name; wordMount(html); MODS.word.tabTitle = '文字 · ' + baseName(W.name); renderTabs(); wordUpdateStat(); } }] });
  } catch (e) { console.error(e); setStatus('就绪', ''); toast('OCR 失败：' + (e.message || e), 'err'); }
});
defMod('pdf', {
  title: 'PDF', tabTitle: 'PDF 工具', init() { pdfInitShell(); }, open(file) { return pdfOpen(file); }, new() { pdfInitShell(); PDFM.doc = null; PDFM.bytes = null; },
  onShow() { pdfUpdateStat(); },
  ribbon: {
    '页面': [
      { label: '文件', items: [{ t: '打开 PDF', i: 'folder', a: 'pdf.open' }, { t: '保存 PDF', i: 'save', a: 'pdf.save', title: '把当前已修改的文档下载到本地' }, { t: '追加合并', i: 'merge', a: 'pdf.merge', title: '把多个 PDF 合并进来（未打开文件时直接合并它们）' }] },
      { label: '页面操作', items: [{ t: '旋转 ↺', i: 'rotate-l', a: 'pdf.rotate', html: `<button class="rib-btn" data-act="pdf.rotate" data-arg="l">${ic('rotate-l')}<span>左转 90°</span></button>` }, { html: `<button class="rib-btn" data-act="pdf.rotate" data-arg="r">${ic('rotate-r')}<span>右转 90°</span></button>` }, { t: '删除当前页', i: 'trash', a: 'pdf.delPage' }, { t: '提取页面', i: 'export', a: 'pdf.extract' }, { t: '拆分为单页', i: 'layers', a: 'pdf.split', html: `<button class="rib-btn" data-act="pdf.split">${ic('layers')}<span>拆分成单页</span></button>` }] },
      { label: '视图', items: [{ t: '缩小', i: 'zoom-out', a: 'pdf.zoomOut' }, { t: '放大', i: 'zoom-in', a: 'pdf.zoomIn' }, { t: '适应宽度', i: 'fit', a: 'pdf.fit' }] }
    ],
    '工具': [
      { label: '标注与增强', items: [{ t: '文字水印', i: 'text', a: 'pdf.watermark' }, { t: '添加页码', i: 'file-text', a: 'pdf.pageNum' }] },
      { label: '页面', items: [{ t: '插入空白页', i: 'plus', a: 'pdf.insertBlank' }, { html: `<button class="rib-btn" data-act="pdf.movePage" data-arg="up" title="当前页上移">${ic('sort-asc')}<span>上移</span></button>` }, { html: `<button class="rib-btn" data-act="pdf.movePage" data-arg="down" title="当前页下移">${ic('sort-desc')}<span>下移</span></button>` }] },
      { label: '转换', items: [{ t: '图片转 PDF', i: 'image', a: 'pdf.img2pdf' }, { t: '当前页 PNG', i: 'image', a: 'pdf.pagePng' }, { t: '全部导出 PNG', i: 'download', a: 'pdf.exportPngs' }, { t: '提取文字', i: 'search', a: 'pdf.text' }, { t: '扫描件 OCR', i: 'scan', a: 'pdf.ocr' }] }
    ]
  }
});