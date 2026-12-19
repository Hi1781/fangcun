/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 55 · 格式转换中心（全部本机完成） ============ */
const CV = { file: null, ext: '', busy: false };
const CV_DOC = ['docx', 'doc', 'txt', 'md', 'markdown', 'html', 'htm', 'rtf', 'tex', 'log'];
const CV_SHEET = ['xlsx', 'xls', 'ods', 'csv', 'tsv'];
const CV_IMG = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'heic', 'heif', 'avif'];
const CV_AV = ['mp4', 'webm', 'mov', 'mkv', 'avi', 'flv', 'wmv', 'm4v', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'];

function cvKind(ext) {
  if (CV_DOC.includes(ext)) return 'doc';
  if (CV_SHEET.includes(ext) || ext === 'json') return ext === 'json' ? 'json' : 'sheet';
  if (CV_IMG.includes(ext)) return 'image';
  if (ext === 'pdf') return 'pdf';
  if (CV_AV.includes(ext)) return 'av';
  return '';
}
function cvTargets(kind, ext) {
  if (kind === 'doc') {
    if (ext === 'docx' || ext === 'doc') return [['pdf', 'PDF 文档'], ['html', '网页 HTML'], ['md', 'Markdown'], ['txt', '纯文本 TXT']];
    if (ext === 'md' || ext === 'markdown') return [['pdf', 'PDF 文档'], ['docx', 'Word DOCX'], ['html', '网页 HTML'], ['txt', '纯文本 TXT']];
    if (ext === 'html' || ext === 'htm') return [['pdf', 'PDF 文档'], ['docx', 'Word DOCX'], ['md', 'Markdown'], ['txt', '纯文本 TXT']];
    return [['pdf', 'PDF 文档'], ['docx', 'Word DOCX'], ['html', '网页 HTML'], ['md', 'Markdown']];
  }
  if (kind === 'sheet') return [['xlsx', 'Excel XLSX'], ['csv', 'CSV 表格'], ['json', 'JSON 数据']];
  if (kind === 'json') return [['xlsx', 'Excel XLSX'], ['csv', 'CSV 表格']];
  if (kind === 'image') return [['png', 'PNG 图片'], ['jpeg', 'JPG 图片'], ['webp', 'WebP 图片'], ['pdf', 'PDF 文档']];
  if (kind === 'pdf') return [['txt', '提取文字 TXT'], ['pngzip', '逐页 PNG（ZIP）']];
  if (kind === 'av') return [['media', '在视频工具中处理']];
  return [];
}
defMod('convert', {
  title: '格式转换',
  init() {
    const root = $('#mod-convert');
    root.innerHTML = `<div class="cv-wrap">
      <header class="cv-head"><h1>格式转换</h1><p>文档、表格、图片、PDF 之间自由转换。解码与排版全部在本机浏览器完成，文件不会上传到任何服务器。</p></header>
      <div class="cv-grid">
        <div class="cv-card">
          <div class="cv-drop" id="cvDrop" role="button" tabindex="0"><svg class="ic"><use href="#i-export"/></svg><b>选择文件，或拖到这里</b><span>支持 DOCX / TXT / MD / HTML · XLSX / CSV / JSON · PNG / JPG / WebP / HEIC · PDF</span></div>
          <div class="cv-file" id="cvFile"><span>尚未选择文件</span></div>
          <div class="cv-step">选择目标格式</div>
          <div class="cv-targets" id="cvTargets"></div>
          <div class="cv-log" id="cvLog"></div>
        </div>
        <aside class="cv-card cv-side">
          <h3>支持矩阵</h3>
          <div class="cv-list">
            <div><span>Word / Markdown / TXT / HTML</span><code>PDF · DOCX · HTML · MD · TXT</code></div>
            <div><span>Excel / CSV / JSON</span><code>XLSX · CSV · JSON</code></div>
            <div><span>图片（含 HEIC）</span><code>PNG · JPG · WebP · PDF</code></div>
            <div><span>PDF</span><code>TXT · 逐页 PNG</code></div>
            <div><span>音频 / 视频</span><code>转码 · 裁剪 · GIF · MP3</code></div>
          </div>
          <p style="margin:12px 0 0;font-size:11.5px;color:var(--ink-3);line-height:1.7">复杂排版（页眉页脚、批注）在转成 PDF 时以近似版式呈现；纯文字内容完整保留。</p>
        </aside>
      </div>
    </div>`;
    const drop = $('#cvDrop', root), fileBox = $('#cvFile', root), tg = $('#cvTargets', root), log = $('#cvLog', root);
    const inp = document.createElement('input'); inp.type = 'file'; inp.hidden = true; document.body.appendChild(inp);
    inp.accept = [...CV_DOC, ...CV_SHEET, 'json', ...CV_IMG, 'pdf', ...CV_AV].map(e => '.' + e).join(',');
    inp.onchange = () => { if (inp.files[0]) cvPick(inp.files[0]); inp.value = ''; };
    drop.onclick = () => inp.click();
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.borderColor = 'var(--accent)'; }));
    ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.style.borderColor = ''; }));
    drop.addEventListener('drop', e => { const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) cvPick(f); });
    function cvPick(f) {
      CV.file = f; CV.ext = extOf(f.name);
      fileBox.innerHTML = `<span class="fico" style="width:28px;height:28px;border-radius:7px;display:grid;place-items:center;background:var(--paper-2);border:1px solid var(--line);color:var(--accent);flex:none">${ic('file-text')}</span><b>${esc(f.name)}</b><span style="flex:none;color:var(--ink-3)">${fmtBytes(f.size)}</span>`;
      log.textContent = '';
      const kind = cvKind(CV.ext); const ts = cvTargets(kind, CV.ext);
      tg.innerHTML = ts.length ? ts.map(([e, l]) => `<button class="cv-t" data-to="${e}"${((e === CV.ext) || (CV.ext === 'jpg' && e === 'jpeg')) ? ' disabled' : ''}>${l}</button>`).join('')
        : `<span style="font-size:12.5px;color:var(--ink-3)">暂不支持该格式的转换（.${esc(CV.ext)}）。可尝试在对应工具中打开它。</span>`;
      $$('.cv-t', tg).forEach(b => b.onclick = () => cvRun(b.dataset.to, b));
    }
    async function cvRun(to, btn) {
      if (CV.busy || !CV.file) return; if (to === 'media') { switchMod('video'); MODS.video.open && MODS.video.open(CV.file); return; }
      CV.busy = true; $$('.cv-t', tg).forEach(b => b.disabled = true); const t0 = performance.now();
      const say = m => { log.textContent = m; };
      try {
        say('正在处理 ' + CV.file.name + ' → ' + to.toUpperCase() + ' …');
        await new Promise(r => setTimeout(r, 30));
        const kind = cvKind(CV.ext); let outName = newName(CV.file.name, to === 'pngzip' ? 'zip' : to);
        if (kind === 'doc') await cvDoc(CV.file, CV.ext, to);
        else if (kind === 'sheet' || kind === 'json') await cvSheet(CV.file, CV.ext, to);
        else if (kind === 'image') await cvImage(CV.file, CV.ext, to);
        else if (kind === 'pdf') await cvPdf(CV.file, to);
        else throw new Error('不支持的来源格式');
        log.textContent = '✓ 已生成 ' + outName + '（用时 ' + ((performance.now() - t0) / 1000).toFixed(1) + ' 秒）';
        toast('转换完成：' + outName, 'ok', 2200);
      } catch (e) { console.error(e); log.textContent = '✗ 转换失败：' + (e && e.message || e); toast('转换失败：' + (e && e.message || e), 'err', 3200); }
      CV.busy = false; $$('.cv-t', tg).forEach(b => { if (!((b.dataset.to === CV.ext) || (CV.ext === 'jpg' && b.dataset.to === 'jpeg'))) b.disabled = false; });
    }
  },
  onShow() { setStatus('格式转换 · 全部在本机完成', ''); }
});

/* ---------- 文档类 ---------- */
async function cvDocHtml(file, ext) {
  if (ext === 'docx' || ext === 'doc') {
    const buf = await readAsArrayBuffer(file);
    const r = await mammoth.convertToHtml({ arrayBuffer: buf });
    return DOMPurify.sanitize(r.value || '');
  }
  const text = await readAsText(file);
  if (ext === 'md' || ext === 'markdown') return DOMPurify.sanitize(marked.parse(text));
  if (ext === 'html' || ext === 'htm') return DOMPurify.sanitize(text.replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, '') || text);
  return `<div style="white-space:pre-wrap;font-family:inherit;line-height:1.9">${esc(text)}</div>`;
}
function cvHtmlText(html) { const d = document.createElement('div'); d.innerHTML = DOMPurify.sanitize(html); return (d.innerText || d.textContent || '').replace(/\n{3,}/g, '\n\n').trim(); }
async function cvHtmlToPdf(html, fileName) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100000px;top:0;width:794px;padding:48px 52px;background:#fff;color:#111;font-family:"FZ Serif","Songti SC",SimSun,serif;font-size:15px;line-height:1.85;z-index:-1';
  host.innerHTML = `<style>.cv-pdoc h1{font-size:26px;margin:16px 0 12px;line-height:1.35}.cv-pdoc h2{font-size:21px;margin:16px 0 10px}.cv-pdoc h3{font-size:18px;margin:14px 0 8px}.cv-pdoc p{margin:0 0 10px}.cv-pdoc ul,.cv-pdoc ol{margin:0 0 10px;padding-left:24px}.cv-pdoc table{border-collapse:collapse;width:100%;margin:10px 0}.cv-pdoc td,.cv-pdoc th{border:1px solid #999;padding:5px 8px}.cv-pdoc img{max-width:100%}.cv-pdoc blockquote{border-left:3px solid #bbb;margin:8px 0;padding:2px 12px;color:#555}.cv-pdoc pre{background:#f4f4f4;padding:10px;white-space:pre-wrap;font-family:monospace;font-size:12.5px}.cv-pdoc code{font-family:monospace;font-size:12.5px}</style><div class="cv-pdoc">${html}</div>`;
  document.body.appendChild(host);
  try {
    await document.fonts && document.fonts.ready;
    const canvas = await html2canvas(host, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
    const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
    const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
    const margin = 28, ratio = (pw - margin * 2) / canvas.width, contentW = pw - margin * 2, pageH = Math.floor((ph - margin * 2) / ratio);
    let y = 0, first = true;
    while (y < canvas.height) {
      const h = Math.min(pageH, canvas.height - y);
      const slice = document.createElement('canvas'); slice.width = canvas.width; slice.height = h;
      const cx = slice.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, slice.width, slice.height); cx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (!first) pdf.addPage();
      pdf.addImage(slice.toDataURL('image/jpeg', 0.93), 'JPEG', margin, margin, contentW, h * ratio); first = false; y += pageH;
    }
    saveBlob(pdf.output('blob'), fileName);
  } finally { host.remove(); }
}
async function cvHtmlToDocx(html, fileName) {
  const D = window.docx; if (!D) throw new Error('DOCX 导出组件未就绪');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, BorderStyle } = D;
  const d = document.createElement('div'); d.innerHTML = DOMPurify.sanitize(html);
  const ps = [];
  const inline = (node, inh) => {
    const out = [];
    if (node.nodeType === 3) { const t = node.nodeValue; if (t) out.push(new TextRun({ text: t, bold: inh.bold, italics: inh.italic, underline: inh.underline ? {} : undefined, size: inh.size || 24 })); return out; }
    if (node.nodeType !== 1) return out;
    const tag = node.nodeName.toLowerCase(); if (['style', 'script'].includes(tag)) return out;
    if (tag === 'br') { out.push(new TextRun({ break: 1 })); return out; }
    const st = { bold: inh.bold || tag === 'b' || tag === 'strong', italic: inh.italic || tag === 'i' || tag === 'em', underline: inh.underline || tag === 'u', size: tag === 'h1' ? 40 : tag === 'h2' ? 32 : tag === 'h3' ? 28 : inh.size };
    node.childNodes.forEach(c => out.push(...inline(c, st))); return out;
  };
  const walk = (el) => {
    Array.from(el.childNodes).forEach(n => {
      if (n.nodeType === 3) { if (n.nodeValue.trim()) ps.push(new Paragraph({ children: [new TextRun({ text: n.nodeValue, size: 24 })], spacing: { after: 120, line: 360 } })); return; }
      if (n.nodeType !== 1) return;
      const tag = n.nodeName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) ps.push(new Paragraph({ children: inline(n, {}), heading: HeadingLevel['HEADING_' + Math.min(3, +tag[1])], spacing: { before: 240, after: 120 } }));
      else if (tag === 'p') { const r = inline(n, {}); ps.push(new Paragraph({ children: r.length ? r : [new TextRun({ text: '' })], spacing: { after: 140, line: 360 }, alignment: /center/i.test(n.style.textAlign) ? AlignmentType.CENTER : undefined })); }
      else if (tag === 'li') { const r = inline(n, {}); ps.push(new Paragraph({ children: r.length ? r : [new TextRun({ text: '' })], bullet: { level: 0 }, spacing: { after: 80, line: 340 } })); }
      else if (tag === 'blockquote') { const r = inline(n, { italic: true }); ps.push(new Paragraph({ children: r, indent: { left: 420 }, spacing: { after: 120, line: 340 }, border: { left: { style: BorderStyle.SINGLE, size: 12, color: 'BBBBBB', space: 8 } } })); }
      else if (tag === 'pre') { (n.textContent || '').split('\n').forEach(l => ps.push(new Paragraph({ children: [new TextRun({ text: l || ' ', font: 'Consolas', size: 20 })], spacing: { after: 0, line: 300 } }))); }
      else if (tag === 'table') { n.querySelectorAll('tr').forEach(tr => { const cells = Array.from(tr.children).map(td => td.innerText.trim()).join('    │    '); if (cells.trim()) ps.push(new Paragraph({ children: [new TextRun({ text: cells, size: 22 })], spacing: { after: 80, line: 320 } })); }); }
      else if (tag === 'ul' || tag === 'ol' || tag === 'div' || tag === 'section' || tag === 'article') walk(n);
      else if (tag === 'hr') ps.push(new Paragraph({ children: [new TextRun({ text: '────────────────────────' })], alignment: AlignmentType.CENTER }));
      else { const r = inline(n, {}); if (r.length) ps.push(new Paragraph({ children: r, spacing: { after: 120, line: 360 } })); }
    });
  };
  walk(d); if (!ps.length) ps.push(new Paragraph({ children: [new TextRun({ text: '' })] }));
  const doc = new Document({ styles: { default: { document: { run: { font: '宋体', size: 24 }, paragraph: { spacing: { line: 360 } } } } }, sections: [{ properties: {}, children: ps }] });
  saveBlob(await Packer.toBlob(doc), fileName);
}
async function cvDoc(file, ext, to) {
  const html = await cvDocHtml(file, ext);
  const out = newName(file.name, to);
  if (to === 'html') {
    saveBlob(new Blob([`<!doctype html><html><head><meta charset="utf-8"><title>${esc(baseName(file.name))}</title><style>body{max-width:820px;margin:40px auto;padding:0 20px;font-family:Georgia,'Songti SC',serif;line-height:1.85;color:#1c1b18}img{max-width:100%}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px 10px}pre{background:#f5f2ea;padding:12px;overflow:auto;border-radius:6px}</style></head><body>${html}</body></html>`], { type: 'text/html' }), out);
  } else if (to === 'txt') {
    saveBlob(new Blob([cvHtmlText(html) + '\n'], { type: 'text/plain' }), out);
  } else if (to === 'md') {
    const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }); td.keep(['table']);
    saveBlob(new Blob([td.turndown(html)], { type: 'text/markdown' }), out);
  } else if (to === 'docx') { await cvHtmlToDocx(html, out); }
  else if (to === 'pdf') { await cvHtmlToPdf(html, out); }
  else throw new Error('不支持的目标格式：' + to);
}

/* ---------- 表格 / JSON ---------- */
function cvSheetToJson(ws) {
  const arr = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
  if (!arr.length) return [];
  const head = arr[0].map((h, i) => String(h || '').trim() || ('列' + (i + 1)));
  return arr.slice(1).filter(r => r.some(c => c !== '' && c != null)).map(r => { const o = {}; head.forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; });
}
async function cvSheet(file, ext, to) {
  let wb;
  if (ext === 'json') {
    const data = JSON.parse(await readAsText(file));
    const ws = Array.isArray(data) && data.length && Array.isArray(data[0]) ? XLSX.utils.aoa_to_sheet(data) : XLSX.utils.json_to_sheet(Array.isArray(data) ? data : [data]);
    wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  } else if (ext === 'csv' || ext === 'tsv') {
    const txt = (await readAsText(file)).replace(/^\ufeff/, '');
    wb = XLSX.read(txt, { type: 'string', FS: ext === 'tsv' ? '\t' : undefined });
  } else {
    wb = XLSX.read(new Uint8Array(await readAsArrayBuffer(file)), { type: 'array', cellDates: true });
  }
  const ws = wb.Sheets[wb.SheetNames[0]]; const out = newName(file.name, to);
  if (to === 'json') saveBlob(new Blob([JSON.stringify(cvSheetToJson(ws), null, 2)], { type: 'application/json' }), out);
  else if (to === 'csv') { const csv = '\ufeff' + XLSX.utils.sheet_to_csv(ws); saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), out); }
  else if (to === 'xlsx') { const data = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }); saveBlob(new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), out); }
  else throw new Error('不支持的目标格式：' + to);
}

/* ---------- 图片 ---------- */
async function cvLoadAnyImage(file, ext) {
  if (ext === 'heic' || ext === 'heif') {
    const blob = await heic2any({ blob: file, toType: 'image/png' });
    const b = Array.isArray(blob) ? blob[0] : blob; return loadImage(URL.createObjectURL(b));
  }
  if (ext === 'svg') { const t = await readAsText(file); return loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t)); }
  return loadImage(await readAsDataURL(file));
}
function cvCanvasBlob(canvas, mime, q) { return new Promise(res => canvas.toBlob(res, mime, q)); }
async function cvImage(file, ext, to) {
  const img = await cvLoadAnyImage(file, ext); const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
  if (to === 'pdf') {
    const { jsPDF } = window.jspdf; const scale = Math.min(1, 595 / w); const pw = w * scale, ph = h * scale;
    const pdf = new jsPDF({ unit: 'pt', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait' });
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, ph);
    saveBlob(pdf.output('blob'), newName(file.name, 'pdf')); return;
  }
  const mime = to === 'png' ? 'image/png' : to === 'webp' ? 'image/webp' : 'image/jpeg';
  const blob = await cvCanvasBlob(c, mime, 0.92); if (!blob) throw new Error('当前浏览器不支持导出 ' + to.toUpperCase());
  saveBlob(blob, newName(file.name, to));
}

/* ---------- PDF ---------- */
async function cvPdf(file, to) {
  if (!window.pdfjsLib) throw new Error('PDF.js 未就绪');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc();
  const buf = await readAsArrayBuffer(file);
  const doc = await pdfjsLib.getDocument({ data: buf.slice(0), useSystemFonts: true, isEvalSupported: false }).promise;
  if (to === 'txt') {
    let out = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i); const tc = await page.getTextContent();
      let line = '', lastY = null, txt = '';
      tc.items.forEach(it => { const y = it.transform ? it.transform[5] : 0; if (lastY !== null && Math.abs(y - lastY) > 3) { txt += line.trimEnd() + '\n'; line = ''; } line += it.str + (it.hasEOL ? '\n' : ' '); lastY = y; });
      out += txt + line.trimEnd() + '\n\n'; page.cleanup();
    }
    saveBlob(new Blob([out.trim() + '\n'], { type: 'text/plain' }), newName(file.name, 'txt'));
    if (!out.trim()) toast('该 PDF 没有可提取的文字层（可能是扫描件），可在 PDF 模块使用 OCR', 'info', 3200);
  } else if (to === 'pngzip') {
    if (!window.JSZip) throw new Error('ZIP 组件未就绪');
    const zip = new JSZip();
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i); const vp = page.getViewport({ scale: 2 });
      const c = document.createElement('canvas'); c.width = Math.floor(vp.width); c.height = Math.floor(vp.height);
      const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvasContext: cx, viewport: vp }).promise;
      const blob = await cvCanvasBlob(c, 'image/png'); zip.file(`第${String(i).padStart(2, '0')}页.png`, blob); page.cleanup();
    }
    saveBlob(await zip.generateAsync({ type: 'blob' }), newName(file.name, 'zip'));
  } else throw new Error('不支持的目标格式：' + to);
}