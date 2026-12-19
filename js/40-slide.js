/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 40 · 演示（pptx-preview / PptxGenJS / html2canvas+jsPDF） ============ */
const SL = { slides: [], cur: 0, sel: null, W: 1280, H: 720, name: '未命名演示.pptx', scale: 0.6, editing: false, bytes: null, _undo: [], _redo: [], clip: null };
function slSnap(){ return JSON.stringify({ slides: SL.slides, cur: SL.cur }); }
function slPushUndo(){ SL._undo.push(slSnap()); if (SL._undo.length > 50) SL._undo.shift(); SL._redo = []; }
function slApplySnap(t){ const o = JSON.parse(t); SL.slides = o.slides; SL.cur = clamp(o.cur, 0, SL.slides.length - 1); if (!SL.slides[SL.cur].els.some(e => e.id === SL.sel)) SL.sel = null; slRenderAll(); }
act('slide.undo', () => { if (!SL._undo.length) return; SL._redo.push(slSnap()); slApplySnap(SL._undo.pop()); });
act('slide.redo', () => { if (!SL._redo.length) return; SL._undo.push(slSnap()); slApplySnap(SL._redo.pop()); });
const SL_ACCENTS = ['#2b579a', '#c3481f', '#217346', '#0b7285', '#8a5a00', '#334155'];

function slNewDeck() {
  SL.name = '未命名演示.pptx'; SL.slides = []; SL.cur = 0; SL.sel = null;
  slAddSlide('title', false); slAddSlide('content', false); slRenderAll(); slSetName(SL.name);
}
function slNewSlideObj(layout) {
  const bg = '#ffffff'; const mk = (o) => Object.assign({ id: uid('el') }, o);
  if (layout === 'title') return { bg, els: [mk({ type: 'text', x: 140, y: 230, w: 1000, h: 110, html: '演示文稿标题', size: 50, color: '#1f2328', align: 'center', bold: true }), mk({ type: 'text', x: 240, y: 350, w: 800, h: 60, html: '副标题 · 汇报人 · 日期', size: 24, color: '#6b7280', align: 'center' })] };
  if (layout === 'content') return { bg, els: [mk({ type: 'text', x: 70, y: 40, w: 1140, h: 84, html: '页面标题', size: 38, color: '#1f2328', align: 'left', bold: true }), mk({ type: 'text', x: 70, y: 140, w: 1140, h: 520, html: '• 要点一\n• 要点二\n• 要点三', size: 26, color: '#2b2f33', align: 'left' })] };
  return { bg, els: [] };
}
function slAddSlide(layout = 'content', render = true) {
  if (render) slPushUndo();
  const s = slNewSlideObj(layout); const at = SL.slides.length ? SL.cur + 1 : 0; SL.slides.splice(at, 0, s); SL.cur = at; SL.sel = null;
  if (render) slRenderAll();
}
function slSetName(n) { SL.name = n; const t = $('#slTitle'); if (t) t.textContent = n; MODS.slide.tabTitle = '演示 · ' + baseName(n); renderTabs(); }
function slSlideHtml(sl, interactive = true) {
  return sl.els.map(el => {
    const pos = `left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px`;
    if (el.type === 'text') return `<div class="el txt-el${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};font-size:${el.size}px;color:${el.color || '#222'};text-align:${el.align || 'left'};font-weight:${el.bold ? 700 : 400};font-style:${el.italic ? 'italic' : 'normal'};line-height:1.3"><div class="txt" ${interactive ? 'contenteditable="true" spellcheck="false"' : ''}>${el.html || ''}</div>${interactive ? '<span class="rsz" data-rsz="1"></span>' : ''}</div>`;
    if (el.type === 'image') return `<div class="el img${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos}"><img src="${el.src}" alt="" draggable="false">${interactive ? '<span class="rsz" data-rsz="1"></span>' : ''}</div>`;
    if (el.type === 'shape') {
      const k = el.kind || 'rect'; const fill = el.fill || '#2b579a';
      if (k === 'line') return `<div class="el shape kind-line${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};border-top:${Math.max(4, Math.round(el.h / 6))}px solid ${fill}"><span class="rsz" data-rsz="1" style="${interactive ? '' : 'display:none'}"></span></div>`;
      if (k === 'diamond') return `<div class="el shape kind-diamond${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};background:${fill};clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)"><span class="rsz" data-rsz="1" style="${interactive ? '' : 'display:none'}"></span></div>`;
      if (k === 'triangle') return `<div class="el shape kind-tri${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};background:${fill};clip-path:polygon(50% 0,100% 100%,0 100%)"><span class="rsz" data-rsz="1" style="${interactive ? '' : 'display:none'}"></span></div>`;
      if (k === 'arrow') return `<div class="el shape kind-arrow${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};background:${fill};clip-path:polygon(0 30%,55% 30%,55% 0,100% 50%,55% 100%,55% 70%,0 70%)"><span class="rsz" data-rsz="1" style="${interactive ? '' : 'display:none'}"></span></div>`;
      const r = k === 'ellipse' ? '50%' : k === 'round' ? '18px' : '0';
      return `<div class="el shape${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos};background:${fill};border-radius:${r}">${interactive ? '<span class="rsz" data-rsz="1"></span>' : ''}</div>`;
    }
    if (el.type === 'table') { let h = '<table>'; (el.rows || []).forEach(r => { h += '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>'; }); h += '</table>'; return `<div class="el tbl${SL.sel === el.id && interactive ? ' sel' : ''}" data-id="${el.id}" style="${pos}">${h}${interactive ? '<span class="rsz" data-rsz="1"></span>' : ''}</div>`; }
    return '';
  }).join('');
}
function slRenderThumbs() {
  const box = $('#slThumbs'); if (!box) return;
  box.innerHTML = SL.slides.map((sl, i) => `<button class="sl-thumb${i === SL.cur ? ' on' : ''}" data-i="${i}" title="第 ${i + 1} 页"><span class="no">${i + 1}</span><div class="mini" style="background:${sl.bg || '#fff'};transform:scale(${144 / 1280})">${slSlideHtml(sl, false)}</div></button>`).join('');
  $$('.sl-thumb', box).forEach(b => b.onclick = () => { SL.cur = +b.dataset.i; SL.sel = null; slRenderAll(); });
  const on = $('.sl-thumb.on', box); if (on) on.scrollIntoView({ block: 'nearest' });
}
function slFit() {
  const stage = $('#slStage'), box = $('#slBox'), slide = $('#slSlide'); if (!stage || !slide) return;
  const availW = stage.clientWidth - 56, availH = stage.clientHeight - 56;
  const s = Math.min(availW / SL.W, availH / SL.H); SL.scale = Math.max(0.2, s);
  slide.style.transform = `scale(${SL.scale})`; box.style.width = SL.W * SL.scale + 'px'; box.style.height = SL.H * SL.scale + 'px';
}
function slRenderCurrent() {
  const sl = SL.slides[SL.cur]; const slide = $('#slSlide'); if (!slide) return;
  if (!sl) { slide.innerHTML = '<div class="slide-empty">暂无幻灯片，点功能区「新建幻灯片」开始</div>'; slide.style.background = '#fff'; return; }
  slide.style.background = sl.bg || '#fff'; slide.innerHTML = slSlideHtml(sl, true) + '<div id="slGuide" class="sguide"></div>'; slFit();
  $$('.el', slide).forEach(dom => {
    const el = sl.els.find(e => e.id === dom.dataset.id); if (!el) return;
    const guide = $('#slGuide');
    const showGuides = (vx, hy) => { if (!guide) return; guide.style.display = vx || hy ? 'block' : 'none'; if (vx) { guide.classList.add('v'); guide.style.left = (vx === 'c' ? SL.W / 2 : vx) + 'px'; } else guide.classList.remove('v'); if (hy) guide.classList.add('h'); else guide.classList.remove('h'); guide.style.setProperty('--gy', (hy === 'c' ? SL.H / 2 : hy) + 'px'); };
    const startDrag = e => {
      if (e.target.closest('.rsz')) return;
      const wasSel = (SL.sel === el.id);
      if (wasSel && e.target.closest('.txt')) { SL.editing = true; slPushUndo(); return; }
      e.preventDefault();
      if (!wasSel) { slSelect(el.id); return; }
      const sx = e.clientX, sy = e.clientY, ox = el.x, oy = el.y; let moved = false;
      const move = ev => {
        const dx = (ev.clientX - sx) / SL.scale, dy = (ev.clientY - sy) / SL.scale; if (!moved && Math.abs(dx) + Math.abs(dy) < 1) return; if (!moved) { slPushUndo(); moved = true; }
        let nx = Math.round(clamp(ox + dx, -el.w + 60, SL.W - 60)), ny = Math.round(clamp(oy + dy, -10, SL.H - 30));
        const cx = nx + el.w / 2, cy = ny + el.h / 2; let gv = null, gh = null;
        if (Math.abs(cx - SL.W / 2) < 8) { nx = Math.round((SL.W - el.w) / 2); gv = 'c'; }
        if (Math.abs(cy - SL.H / 2) < 8) { ny = Math.round((SL.H - el.h) / 2); gh = 'c'; }
        el.x = nx; el.y = ny; dom.style.left = el.x + 'px'; dom.style.top = el.y + 'px'; showGuides(gv, gh);
      };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); showGuides(null, null); slThumbLive(); try { syncRibbon(); } catch (er) { } };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    };
    dom.addEventListener('pointerdown', startDrag);
    const rsz = $('.rsz', dom);
    if (rsz) rsz.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault(); const sx = e.clientX, sy = e.clientY, ow = el.w, oh = el.h; let moved = false;
      const move = ev => { if (!moved) { slPushUndo(); moved = true; } el.w = Math.max(40, Math.round(ow + (ev.clientX - sx) / SL.scale)); el.h = Math.max(28, Math.round(oh + (ev.clientY - sy) / SL.scale)); dom.style.width = el.w + 'px'; dom.style.height = el.h + 'px'; slThumbLive(); };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); slRenderThumbs(); };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    });
    const txt = $('.txt', dom);
    if (txt) {
      txt.addEventListener('focus', () => { SL.sel = el.id; SL._txtSnap = slSnap(); $$('#slSlide .el').forEach(x => x.classList.toggle('sel', x === dom)); });
      txt.addEventListener('input', () => { if (SL._txtSnap) { SL._undo.push(SL._txtSnap); if (SL._undo.length > 50) SL._undo.shift(); SL._redo = []; SL._txtSnap = null; } el.html = txt.innerHTML; slThumbLive(); });
      txt.addEventListener('blur', () => { SL.editing = false; SL._txtSnap = null; slRenderThumbs(); syncRibbon(); });
    }
  });
}
let _thumbTimer = 0;
function slThumbLive() { clearTimeout(_thumbTimer); _thumbTimer = setTimeout(() => { try { slRenderThumbs(); } catch (e) { } }, 350); }
function slSelect(id) { SL.sel = id; $$('#slSlide .el').forEach(x => x.classList.toggle('sel', x.dataset.id === id)); syncRibbon(); }
function slRenderAll() { slRenderThumbs(); slRenderCurrent(); slUpdateStat(); }
function slUpdateStat() { setStatus(`第 ${SL.cur + 1} / ${SL.slides.length} 页`, SL.sel ? '方向键微调 · Shift 加速' : ''); }
function slCurEl() { return SL.slides[SL.cur] && SL.slides[SL.cur].els.find(e => e.id === SL.sel) || null; }
function slInit() {
  $('#mod-slide').innerHTML = `
    <div class="docbar"><span class="doctitle" id="slTitle">未命名演示.pptx</span></div>
    <div class="sl-wrap">
      <div class="sl-thumbs" id="slThumbs"></div>
      <div class="sl-stage" id="slStage"><div class="slide-box" id="slBox"><div class="slide" id="slSlide"></div></div></div>
    </div>
    <div id="slExportHost" style="position:fixed;left:-99999px;top:0"></div>`;
  window.addEventListener('resize', debounce(() => { if (App.cur === 'slide') slFit(); }, 120));
  document.addEventListener('keydown', e => {
    if (App.cur !== 'slide' || $('.present')) return;
    const ae = document.activeElement; const typing = ae && (ae.isContentEditable || ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT');
    if (typing) return;
    const mod = e.ctrlKey || e.metaKey; const kl = e.key.toLowerCase();
    if (mod && kl === 'z') { e.preventDefault(); if (e.shiftKey) ACT['slide.redo'].fn(); else ACT['slide.undo'].fn(); return; }
    if (mod && kl === 'y') { e.preventDefault(); ACT['slide.redo'].fn(); return; }
    if (mod && kl === 'd' && SL.sel) { e.preventDefault(); ACT['slide.dupEl'].fn(); return; }
    if (mod && kl === 'c' && SL.sel) { const el = slCurEl(); if (el) { SL.clip = JSON.parse(JSON.stringify(el)); return; } }
    if (mod && kl === 'v' && SL.clip) { e.preventDefault(); ACT['slide.pasteEl'].fn(); return; }
    if (mod && kl === 's') { e.preventDefault(); ACT['slide.exportPptx'].fn(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && SL.sel) { e.preventDefault(); slDeleteEl(); return; }
    if (e.key === 'Escape' && SL.sel) { slSelect(null); return; }
    if (SL.sel && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      const el = slCurEl(); if (!el) return; e.preventDefault(); const step = e.shiftKey ? 10 : 1;
      const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
      if (!SL._nudge) { slPushUndo(); SL._nudge = true; clearTimeout(SL._nudgeT); SL._nudgeT = setTimeout(() => { SL._nudge = false; }, 600); }
      el.x += dx; el.y += dy; const dom = $(`#slSlide .el[data-id="${el.id}"]`); if (dom) { dom.style.left = el.x + 'px'; dom.style.top = el.y + 'px'; } slThumbLive();
    }
  });
  slNewDeck();
}
function slDeleteEl() { const sl = SL.slides[SL.cur]; if (!sl || !SL.sel) return; slPushUndo(); sl.els = sl.els.filter(e => e.id !== SL.sel); SL.sel = null; slRenderAll(); }
function slAddEl(el) { let sl = SL.slides[SL.cur]; slPushUndo(); if (!sl) { sl = slNewSlideObj('blank'); SL.slides.push(sl); SL.cur = SL.slides.length - 1; } sl.els.push(el); SL.sel = el.id; slRenderAll(); }

act('slide.newSlide', () => { slAddSlide('content'); });
act('slide.layout', (btn) => { slAddSlide(btn.dataset.arg); });
act('slide.dupSlide', () => { const s = SL.slides[SL.cur]; if (!s) return; slPushUndo(); const c = JSON.parse(JSON.stringify(s)); c.els.forEach(e => e.id = uid('el')); SL.slides.splice(SL.cur + 1, 0, c); SL.cur++; SL.sel = null; slRenderAll(); });
act('slide.delSlide', async () => { if (SL.slides.length <= 1) { toast('至少保留一页', 'info'); return; } slPushUndo(); SL.slides.splice(SL.cur, 1); SL.cur = Math.max(0, SL.cur - 1); SL.sel = null; slRenderAll(); });
act('slide.moveSlide', (btn) => { const d = btn.dataset.arg === 'up' ? -1 : 1; const i = SL.cur, j = i + d; if (j < 0 || j >= SL.slides.length) return; slPushUndo(); const t = SL.slides[i]; SL.slides[i] = SL.slides[j]; SL.slides[j] = t; SL.cur = j; slRenderAll(); });
act('slide.delEl', () => slDeleteEl());
act('slide.insText', () => slAddEl({ id: uid('el'), type: 'text', x: 370, y: 290, w: 540, h: 130, html: '双击输入文字', size: 30, color: '#1f2328', align: 'left' }));
act('slide.insImage', async () => { const fs = await pickFiles('image/*', false); if (!fs[0]) return; const url = await readAsDataURL(fs[0]); let w = 560, h = 340; try { const im = await loadImage(url); const k = Math.min(760 / im.width, 460 / im.height, 1); w = Math.round(im.width * k); h = Math.round(im.height * k); } catch (e) { } slAddEl({ id: uid('el'), type: 'image', x: (SL.W - w) / 2, y: (SL.H - h) / 2, w, h, src: url }); });
act('slide.insTable', async () => { const v = await uiPrompt({ title: '插入表格', label: '行数 × 列数', value: '3x3' }); if (!v) return; const m = /(\d+)\s*[x×]\s*(\d+)/i.exec(v); const r = clamp(+(m?.[1] || 3), 1, 12), c = clamp(+(m?.[2] || 3), 1, 8); const rows = Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => i === 0 ? '标题 ' + (j + 1) : '内容')); slAddEl({ id: uid('el'), type: 'table', x: 280, y: 220, w: 720, h: 70 + r * 52, rows }); });
act('slide.insShape', (btn) => { const kind = btn.dataset.arg; slAddEl({ id: uid('el'), type: 'shape', kind, x: 460, y: 250, w: 360, h: 220, fill: SL_ACCENTS[Math.floor(Math.random() * 4)] }); });
act('slide.textBold', () => { const el = slCurEl(); if (!el || el.type !== 'text') { toast('请先选中一个文本框', 'info'); return; } slPushUndo(); el.bold = !el.bold; slRenderAll(); }, () => { const el = slCurEl(); return !!(el && el.bold); });
act('slide.textSize', sel => { const el = slCurEl(); if (!el || el.type !== 'text') return; slPushUndo(); el.size = +sel.value; slRenderAll(); });
act('slide.textItalic', () => { const el = slCurEl(); if (!el || el.type !== 'text') { toast('请先选中一个文本框', 'info'); return; } slPushUndo(); el.italic = !el.italic; slRenderAll(); }, () => { const el = slCurEl(); return !!(el && el.italic); });
act('slide.textColor', btn => { const el = slCurEl(); if (!el || el.type !== 'text') { toast('请先选中一个文本框', 'info'); return; } openPalette(btn, c => { if (c) { slPushUndo(); el.color = c; slRenderAll(); } }); });
act('slide.textAlign', btn => { const el = slCurEl(); if (!el || el.type !== 'text') return; slPushUndo(); el.align = btn.dataset.arg; slRenderAll(); }, btn => { const el = slCurEl(); return !!(el && (el.align || 'left') === (btn && btn.dataset ? btn.dataset.arg : '')); });
act('slide.bg', btn => { const sl = SL.slides[SL.cur]; if (!sl) return; openPalette(btn, c => { if (c) { slPushUndo(); sl.bg = c; slRenderAll(); } }); });
act('slide.fill', btn => { const el = slCurEl(); if (!el || el.type !== 'shape') { toast('请先选中一个形状', 'info'); return; } openPalette(btn, c => { if (c) { slPushUndo(); el.fill = c; slRenderAll(); } }); });

act('slide.dupEl', () => { const el = slCurEl(); if (!el) return; slPushUndo(); const c = JSON.parse(JSON.stringify(el)); c.id = uid('el'); c.x = clamp(c.x + 24, 0, SL.W - 40); c.y = clamp(c.y + 24, 0, SL.H - 40); SL.slides[SL.cur].els.push(c); SL.sel = c.id; slRenderAll(); });
act('slide.pasteEl', () => { if (!SL.clip) return; const sl = SL.slides[SL.cur]; if (!sl) return; slPushUndo(); const c = JSON.parse(JSON.stringify(SL.clip)); c.id = uid('el'); c.x = clamp(c.x + 24, 0, SL.W - 40); c.y = clamp(c.y + 24, 0, SL.H - 40); sl.els.push(c); SL.sel = c.id; slRenderAll(); });
act('slide.zTop', () => { const sl = SL.slides[SL.cur], el = slCurEl(); if (!sl || !el) return; slPushUndo(); sl.els = sl.els.filter(e => e.id !== el.id).concat([el]); slRenderAll(); });
act('slide.zBottom', () => { const sl = SL.slides[SL.cur], el = slCurEl(); if (!sl || !el) return; slPushUndo(); sl.els = [el].concat(sl.els.filter(e => e.id !== el.id)); slRenderAll(); });
act('slide.alignEl', (btn) => {
  const el = slCurEl(); if (!el) { toast('请先选中一个元素', 'info'); return; } slPushUndo();
  const a = btn.dataset.arg; if (a === 'hl') el.x = Math.round((SL.W - el.w) / 2); else if (a === 'hr') el.x = SL.W - el.w; else if (a === 'vl') el.y = Math.round((SL.H - el.h) / 2); else if (a === 'vb') el.y = SL.H - el.h; else if (a === 'vlft') el.x = 0; else if (a === 'vt') el.y = 0;
  slRenderAll();
});
/* ---------- 放映 ---------- */
let _present = null, _presentIdx = 0;
act('slide.present', (btn) => {
  if (!SL.slides.length) return; _presentIdx = btn.dataset.arg === 'cur' ? SL.cur : 0;
  const wrap = document.createElement('div'); wrap.className = 'present'; wrap.tabIndex = 0;
  wrap.innerHTML = `<div class="pstage"><div class="slide" style="transform-origin:center center"></div></div><div class="phint">← → / 空格 翻页 · Esc 退出 · 点击右侧前进</div>`;
  document.body.appendChild(wrap); _present = wrap;
  const stage = $('.pstage', wrap), slide = $('.slide', wrap);
  const draw = () => { const s = SL.slides[_presentIdx]; slide.style.background = s.bg || '#fff'; slide.innerHTML = slSlideHtml(s, false); const hint = $('.phint', wrap); if (hint) hint.textContent = s.notes ? ('演讲备注：' + s.notes) : '← → / 空格 翻页 · Esc 退出 · 点击右侧前进'; const k = Math.min(innerWidth / SL.W, innerHeight / SL.H); slide.style.transform = `translate(-50%,-50%) scale(${k})`; slide.style.position = 'fixed'; slide.style.left = '50%'; slide.style.top = '50%'; };
  draw();
  const onKey = e => {
    if (e.key === 'Escape') { close(); } else if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); _presentIdx = Math.min(SL.slides.length - 1, _presentIdx + 1); draw(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); _presentIdx = Math.max(0, _presentIdx - 1); draw(); }
  };
  const onClick = e => { _presentIdx = Math.min(SL.slides.length - 1, _presentIdx + 1); draw(); };
  const close = () => { document.removeEventListener('keydown', onKey, true); wrap.remove(); _present = null; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); };
  document.addEventListener('keydown', onKey, true); wrap.addEventListener('click', onClick);
  try { wrap.requestFullscreen && wrap.requestFullscreen().catch(() => { }); } catch (e) { }
  wrap.focus();
});

/* ---------- 导出 ---------- */
function htmlToPlain(html) { const d = document.createElement('div'); d.innerHTML = String(html || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li)>/gi, '\n'); return (d.innerText || d.textContent || '').replace(/\n+$/, ''); }
async function slExportPptx() {
  const pptx = new PptxGenJS(); pptx.defineLayout({ name: 'W16', width: 13.333, height: 7.5 }); pptx.layout = 'W16'; pptx.author = 'WPS 网页版'; pptx.title = baseName(SL.name);
  const P = px => px / 96;
  SL.slides.forEach(sl => {
    const s = pptx.addSlide(); if (sl.bg) s.background = { color: sl.bg.slice(1) }; if (sl.notes && s.addNotes) { try { s.addNotes(sl.notes); } catch (e) { } }
    sl.els.forEach(el => {
      if (el.type === 'text') s.addText(htmlToPlain(el.html), { x: P(el.x), y: P(el.y), w: P(el.w), h: P(el.h), fontSize: Math.max(8, Math.round(el.size * 0.75)), color: (el.color || '#222222').slice(1), bold: !!el.bold, italic: !!el.italic, align: el.align || 'left', valign: 'top', margin: 4, lineSpacingMultiple: 1.15 });
      else if (el.type === 'image') s.addImage({ data: el.src, x: P(el.x), y: P(el.y), w: P(el.w), h: P(el.h) });
      else if (el.type === 'shape') { const k = el.kind || 'rect'; const st = k === 'ellipse' ? pptx.ShapeType.ellipse : k === 'round' ? pptx.ShapeType.roundRect : k === 'diamond' ? pptx.ShapeType.diamond : k === 'triangle' ? pptx.ShapeType.triangle : pptx.ShapeType.rect; const col = (el.fill || '#2b579a').slice(1); if (k === 'line') s.addShape(pptx.ShapeType.line, { x: P(el.x), y: P(el.y + el.h / 2), w: P(el.w), h: 0, line: { color: col, width: Math.max(2, el.h / 6 * 0.75) } }); else s.addShape(st, { x: P(el.x), y: P(el.y), w: P(el.w), h: P(el.h), fill: { color: col }, line: { color: col } }); }
      else if (el.type === 'table') { const rows = el.rows.map(r => r.map(t => ({ text: t || '', options: { fontSize: 12, color: '222222' } }))); const cols = (el.rows[0] || ['', '']).length; s.addTable(rows, { x: P(el.x), y: P(el.y), w: P(el.w), colW: Array(cols).fill(P(el.w) / cols), rowH: Array(el.rows.length).fill(P(el.h) / el.rows.length), border: { type: 'solid', color: '888888', pt: 0.75 } }); }
    });
  });
  const blob = await pptx.write({ outputType: 'blob' });
  const fixed = await slSanitizePptx(blob);
  saveBlob(fixed, newName(SL.name, 'pptx'));
}
/* PptxGenJS 生成的 [Content_Types].xml 有时候会多列并不存在的 slideMaster 部件，导致部分解析器（pptx-preview 等）整份读取失败，这里把指向缺失文件的 Override 清掉 */
async function slSanitizePptx(blob) {
  try {
    const zip = await JSZip.loadAsync(blob); const ct = zip.file('[Content_Types].xml'); if (!ct) return blob;
    let xml = await ct.async('string'); let removed = 0;
    xml = xml.replace(/<Override\b[^>]*\/>/g, m => { const pm = /PartName="([^"]+)"/.exec(m); if (!pm) return m; const p = pm[1].replace(/^\//, ''); if (/^ppt\/(slides|slideMasters|slideLayouts|theme)\//.test(p) && !zip.file(p)) { removed++; return ''; } return m; });
    if (!removed) return blob;
    zip.file('[Content_Types].xml', xml);
    return await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' });
  } catch (e) { console.warn('pptx 清理失败', e); return blob; }
}
async function slCanvasOf(sl) {
  const host = $('#slExportHost'); host.innerHTML = `<div class="slide" style="width:1280px;height:720px;position:relative;background:${sl.bg || '#fff'}">${slSlideHtml(sl, false)}</div>`;
  const node = host.firstChild; await sleep(30);
  const c = await html2canvas(node, { scale: 1, backgroundColor: '#ffffff', width: 1280, height: 720, logging: false }); host.innerHTML = ''; return c;
}
act('slide.exportPptx', () => slExportPptx().catch(e => { console.error(e); toast('导出失败：' + e.message, 'err'); }));
act('slide.exportPdf', async () => {
  try {
    const { jsPDF } = window.jspdf; const pdf = new jsPDF({ unit: 'pt', format: [960, 540], orientation: 'landscape' });
    for (let i = 0; i < SL.slides.length; i++) { toast(`正在导出第 ${i + 1}/${SL.slides.length} 页…`, 'info', 900); const c = await slCanvasOf(SL.slides[i]); if (i) pdf.addPage([960, 540], 'landscape'); pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 960, 540); }
    saveBlob(pdf.output('blob'), newName(SL.name, 'pdf'));
  } catch (e) { console.error(e); toast('导出失败：' + e.message, 'err'); }
});
act('slide.print', () => {
  if (!SL.slides.length) return;
  const win = window.open('', '_blank');
  if (!win) { toast('浏览器拦截了打印窗口，请允许弹出窗口', 'err'); return; }
  win.document.write('<html><head><title>打印演示文稿</title><style>@page{size:landscape;margin:8mm}body{margin:0;background:#fff;font-family:sans-serif}img{display:block;width:100%;page-break-after:always;break-after:page}h3{text-align:center;color:#666;padding:30px}</style></head><body><h3>正在排版幻灯片…</h3></body></html>');
  (async () => {
    try {
      const imgs = [];
      for (const sl of SL.slides) { const c = await slCanvasOf(sl); imgs.push(c.toDataURL('image/png')); }
      win.document.body.innerHTML = imgs.map(u => `<img src="${u}">`).join('');
      await new Promise(r => setTimeout(r, 350));
      win.focus(); win.print();
    } catch (e) { console.error(e); win.document.body.innerHTML = '<h3>排版失败：' + esc(e.message) + '</h3>'; }
  })();
});
act('slide.exportPng', async () => { try { const c = await slCanvasOf(SL.slides[SL.cur]); c.toBlob(b => saveBlob(b, `幻灯片-${SL.cur + 1}.png`), 'image/png'); } catch (e) { toast('导出失败：' + e.message, 'err'); } });

act('slide.pageNums', () => {
  if (!SL.slides.length) return; slPushUndo(); const n = SL.slides.length;
  SL.slides.forEach((sl, i) => {
    let e = sl.els.find(x => x.pn);
    if (!e) { e = { id: uid('el'), type: 'text', pn: true, x: 1080, y: 664, w: 140, h: 36, html: '', size: 18, color: '#6b6b6b', align: 'right' }; sl.els.push(e); }
    e.html = `${i + 1} / ${n}`;
  });
  slRenderAll(); toast('已为全部幻灯片添加页码', 'ok', 1400);
});
act('slide.notes', async () => {
  const sl = SL.slides[SL.cur]; if (!sl) return;
  const v = await uiPrompt({ title: `第 ${SL.cur + 1} 页 · 演讲备注`, label: '备注仅在放映时显示在提示条，并随 PPTX 导出（OneNote 风格演讲者备注）', value: sl.notes || '', multiline: true });
  if (v === null || v === undefined) return; sl.notes = v; toast('备注已保存', 'ok', 1200);
});
act('slide.exportPngs', async () => {
  if (!SL.slides.length) return;
  try {
    const zip = new JSZip(); toast('正在导出全部页面 PNG…', 'info', 1600);
    for (let i = 0; i < SL.slides.length; i++) {
      const c = await slCanvasOf(SL.slides[i]);
      const blob = await new Promise(res => c.toBlob(res, 'image/png'));
      zip.file(`第${String(i + 1).padStart(2, '0')}页.png`, blob);
    }
    saveBlob(await zip.generateAsync({ type: 'blob' }), newName(SL.name, 'png.zip'));
    toast(`已导出 ${SL.slides.length} 页 PNG`, 'ok');
  } catch (e) { console.error(e); toast('导出失败：' + (e.message || e), 'err'); }
});

/* ---------- 打开 pptx：高保真预览 + 转可编辑 ---------- */
async function slOpen(file) {
  const buf = await readAsArrayBuffer(file); SL.bytes = buf; SL.name = file.name; slSetName(file.name);
  let preview = null;
  const body = document.createElement('div'); body.innerHTML = `<div id="slPv" style="width:900px;height:520px;overflow:auto;background:#f3f3f5;border:1px solid #ddd;border-radius:4px;padding:8px"></div>`;
  const m = uiModal({ title: '演示预览 · ' + file.name, body, width: 950, buttons: [{ text: '关闭', onClick: c => c() }, { text: '转为可编辑', cls: 'primary', onClick: async (c) => { c(); try { await slImportEditable(buf);  } catch (e) { console.error(e); toast('转换失败：' + e.message, 'err'); } } }] });
  try { preview = pptxPreview.init($('#slPv', m.body), { width: 880, height: 495, mode: 'list' }); await preview.preview(buf); }
  catch (e) { console.error(e); $('#slPv', m.body).innerHTML = `<div style="padding:24px;color:#a33">pptx-preview 渲染失败：${esc(e.message || e)}</div>`; }
}
async function slImportEditable(buf) {
  const zip = await JSZip.loadAsync(buf);
  const names = Object.keys(zip.files).filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => (+a.match(/\d+/)[0]) - (+b.match(/\d+/)[0]));
  if (!names.length) throw new Error('未找到幻灯片 XML');
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main', P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
  const slides = [];
  for (const n of names) {
    const xml = new DOMParser().parseFromString(await zip.files[n].async('string'), 'application/xml');
    const els = [];
    Array.from(xml.getElementsByTagNameNS(P, 'sp')).forEach(sp => {
      const off = sp.getElementsByTagNameNS(A, 'off')[0], ext = sp.getElementsByTagNameNS(A, 'ext')[0]; if (!off || !ext) return;
      const ts = Array.from(sp.getElementsByTagNameNS(A, 't')).map(t => t.textContent); if (!ts.length) return;
      const x = +off.getAttribute('x') / 9525, y = +off.getAttribute('y') / 9525, w = +ext.getAttribute('cx') / 9525, h = +ext.getAttribute('cy') / 9525;
      if (w < 8 || h < 8) return;
      els.push({ id: uid('el'), type: 'text', x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(Math.max(h, 34)), html: esc(ts.join('\n')).replace(/\n/g, '<br>'), size: clamp(Math.round(h / Math.max(1, ts.length) * 0.52), 14, 54), color: '#1f2328', align: 'left' });
    });
    slides.push({ bg: '#ffffff', els });
  }
  SL.slides = slides; SL.cur = 0; SL.sel = null; slRenderAll();
}

defMod('slide', {
  title: '演示', tabTitle: '演示文稿', init() { slInit(); }, open(file) { return slOpen(file); }, new() { slNewDeck(); }, template(k) {
    slSetName('答辩演示.pptx'); SL.slides = [];
    const mk = (o) => Object.assign({ id: uid('el') }, o);
    SL.slides = [
      { bg: '#ffffff', els: [mk({ type: 'shape', kind: 'rect', x: 0, y: 0, w: 42, h: 720, fill: '#c3481f' }), mk({ type: 'text', x: 120, y: 220, w: 1040, h: 110, html: '基于开源引擎的<br>离线办公套件设计与实现', size: 48, color: '#1f2328', align: 'left', bold: true }), mk({ type: 'text', x: 124, y: 400, w: 800, h: 50, html: '答辩人：×××　指导教师：×××　2026 年 12 月', size: 22, color: '#6b7280', align: 'left' })] },
      { bg: '#fbfaf8', els: [mk({ type: 'text', x: 70, y: 40, w: 1140, h: 80, html: '一、研究背景与问题', size: 38, color: '#c3481f', align: 'left', bold: true }), mk({ type: 'text', x: 70, y: 150, w: 1140, h: 500, html: '• 办公文档格式繁多：DOCX / XLSX / PPTX / PDF / 图片 / 视频\n\n• 在线工具依赖网络，数据外泄风险高\n\n• 传统桌面套件安装体积大、跨平台差\n\n• 目标：一个 HTML 文件，双击即用，全程离线', size: 26, color: '#2b2f33', align: 'left' })] },
      { bg: '#ffffff', els: [mk({ type: 'text', x: 70, y: 40, w: 1140, h: 80, html: '二、总体架构', size: 38, color: '#c3481f', align: 'left', bold: true }), mk({ type: 'shape', kind: 'round', x: 120, y: 180, w: 300, h: 110, fill: '#2b579a' }), mk({ type: 'text', x: 120, y: 205, w: 300, h: 60, html: '外壳 · 标签 · 功能区', size: 24, color: '#ffffff', align: 'center', bold: true }), mk({ type: 'shape', kind: 'round', x: 490, y: 180, w: 300, h: 110, fill: '#217346' }), mk({ type: 'text', x: 490, y: 205, w: 300, h: 60, html: '9 大功能模块', size: 24, color: '#ffffff', align: 'center', bold: true }), mk({ type: 'shape', kind: 'round', x: 860, y: 180, w: 300, h: 110, fill: '#0b7285' }), mk({ type: 'text', x: 860, y: 205, w: 300, h: 60, html: '29 个内嵌开源引擎', size: 24, color: '#ffffff', align: 'center', bold: true }), mk({ type: 'text', x: 120, y: 350, w: 1040, h: 260, html: '全部逻辑在浏览器本地执行，文件不上传；二进制资源以 Base64 内嵌，运行时解码为 Blob URL 交给 Worker / WASM。', size: 24, color: '#2b2f33', align: 'left' })] },
      { bg: '#ffffff', els: [mk({ type: 'text', x: 70, y: 40, w: 1140, h: 80, html: '三、关键技术与实测', size: 38, color: '#c3481f', align: 'left', bold: true }), mk({ type: 'table', x: 110, y: 170, w: 1060, h: 300, rows: [['能力', '引擎', '离线实测'], ['DOCX 高保真渲染', 'docx-preview', '✔'], ['XLSX 读写 + 公式', 'SheetJS / ExcelJS / HyperFormula', '✔'], ['PPTX 预览与生成', 'pptx-preview / PptxGenJS', '✔'], ['视频转码 / GIF / 抽帧', 'FFmpeg.wasm', '✔'], ['中文 OCR', 'Tesseract.js', '✔']] }), mk({ type: 'text', x: 110, y: 500, w: 1060, h: 120, html: '结论：成熟开源库组合可以覆盖绝大多数日常办公场景。', size: 26, color: '#1e6b3f', align: 'left', bold: true })] },
      { bg: '#ffffff', els: [mk({ type: 'text', x: 70, y: 40, w: 1140, h: 80, html: '四、不足与展望', size: 38, color: '#c3481f', align: 'left', bold: true }), mk({ type: 'text', x: 70, y: 150, w: 1140, h: 480, html: '• 超大型文件受浏览器内存限制\n\n• 复杂动画、宏、修订记录暂不支持\n\n• 可接入字体子集化，提升 DOCX 还原度\n\n• 可结合 File System Access API 直接读写本地文件', size: 26, color: '#2b2f33', align: 'left' })] },
      { bg: '#c3481f', els: [mk({ type: 'text', x: 140, y: 270, w: 1000, h: 120, html: '感谢聆听 · 敬请指正', size: 56, color: '#ffffff', align: 'center', bold: true }), mk({ type: 'text', x: 240, y: 410, w: 800, h: 60, html: '答辩人：×××　2026 年 12 月', size: 24, color: '#ffe6dc', align: 'center' })] }
    ];
    SL.cur = 0; SL.sel = null; slRenderAll();
  },
  onShow() { slRenderAll(); setTimeout(slFit, 30); },
  ribbon: {
    '开始': [
      { label: '幻灯片', items: [{ t: '新建幻灯片', i: 'plus', a: 'slide.newSlide' }, { html: `<button class="rib-btn" data-act="slide.layout" data-arg="title" title="新建标题页">${ic('present')}<span>标题页</span></button>` }, { html: `<button class="rib-btn" data-act="slide.layout" data-arg="blank" title="新建空白页">${ic('rect')}<span>空白页</span></button>` }] },
      { label: '当前页', items: [{ html: `<button class="rib-btn" data-act="slide.moveSlide" data-arg="up" title="上移">${ic('sort-asc')}<span>上移</span></button>` }, { html: `<button class="rib-btn" data-act="slide.moveSlide" data-arg="down" title="下移">${ic('sort-desc')}<span>下移</span></button>` }, { t: '复制本页', i: 'copy', a: 'slide.dupSlide' }, { t: '删除本页', i: 'trash', a: 'slide.delSlide' }] },
      { label: '操作', items: [{ t: '撤销', i: 'undo', a: 'slide.undo', sm: true }, { t: '重做', i: 'redo', a: 'slide.redo', sm: true }] },
      { label: '文字', items: [{ sel: [{ v: 18, l: '18' }, { v: 22, l: '22' }, { v: 26, l: '26' }, { v: 30, l: '30' }, { v: 38, l: '38' }, { v: 48, l: '48' }, { v: 56, l: '56' }], a: 'slide.textSize', w: 62, title: '字号', get: () => (slCurEl() || {}).size || 26, label: '字号' }, { html: `<button class="rib-btn sm" data-act="slide.textBold" title="加粗"><b>B</b></button>` }, { html: `<button class="rib-btn sm" data-act="slide.textItalic" title="倾斜"><i>I</i></button>` }, { t: '颜色', i: 'color', a: 'slide.textColor', sm: true }] },
      { label: '对齐', items: [{ html: `<button class="rib-btn sm" data-act="slide.textAlign" data-arg="left" title="左对齐">${ic('align-left')}</button>` }, { html: `<button class="rib-btn sm" data-act="slide.textAlign" data-arg="center" title="居中">${ic('align-center')}</button>` }, { html: `<button class="rib-btn sm" data-act="slide.textAlign" data-arg="right" title="右对齐">${ic('align-right')}</button>` }] },
      { label: '排列', items: [{ html: `<button class="rib-btn sm" data-act="slide.alignEl" data-arg="hl" title="水平居中">${ic('align-center')}<span>水平居中</span></button>` }, { html: `<button class="rib-btn sm" data-act="slide.alignEl" data-arg="vl" title="垂直居中">${ic('layers')}<span>垂直居中</span></button>` }, { t: '置顶', i: 'upload', a: 'slide.zTop', sm: true }, { t: '置底', i: 'download', a: 'slide.zBottom', sm: true }, { t: '复制元素', i: 'copy', a: 'slide.dupEl', sm: true }, { t: '删除元素', i: 'eraser', a: 'slide.delEl', sm: true }] },
      { label: '外观', items: [{ t: '背景色', i: 'highlight', a: 'slide.bg' }, { t: '形状填充', i: 'color', a: 'slide.fill' }] }
    ],
    '插入': [
      { label: '插入对象', items: [{ t: '文本框', i: 'text', a: 'slide.insText' }, { t: '图片', i: 'image', a: 'slide.insImage' }, { t: '表格', i: 'table', a: 'slide.insTable' }] },
      { label: '页面', items: [{ t: '插入页码', i: 'file-text', a: 'slide.pageNums', title: '为每页右下角添加 当前页 / 总页数' }] },
      { label: '形状', items: [{ html: `<button class="rib-btn" data-act="slide.insShape" data-arg="rect">${ic('rect')}<span>矩形</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="round">${ic('rect')}<span>圆角</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="ellipse">${ic('circle')}<span>椭圆</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="diamond">${ic('diamond')}<span>菱形</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="triangle" title="三角形"><svg class="ic" viewBox="0 0 24 24"><path d="M12 4l9 16H3z"/></svg><span>三角</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="arrow">${ic('arrow')}<span>箭头</span></button>` }, { html: `<button class="rib-btn" data-act="slide.insShape" data-arg="line" title="线条"><svg class="ic" viewBox="0 0 24 24"><path d="M4 12h16"/></svg><span>线条</span></button>` }] }
    ],
    '放映': [{ label: '开始放映', items: [{ html: `<button class="rib-btn" data-act="slide.present" data-arg="first">${ic('play')}<span>从头放映</span></button>` }, { html: `<button class="rib-btn" data-act="slide.present" data-arg="cur">${ic('present')}<span>从当前页</span></button>` }, { t: '演讲备注', i: 'file-text', a: 'slide.notes' }] }],
    '导出': [{ label: '导出', items: [{ t: '导出 PPTX', i: 'save', a: 'slide.exportPptx' }, { t: '导出 PDF', i: 'export', a: 'slide.exportPdf' }, { t: '打印', i: 'print', a: 'slide.print' }, { t: '当前页 PNG', i: 'image', a: 'slide.exportPng' }, { t: '全部页 PNG', i: 'download', a: 'slide.exportPngs' }, { t: '打开 PPTX', i: 'folder', a: 'slide.open' }] }]
  }
});
act('slide.open', async () => { const fs = await pickFiles('.pptx,.ppt', false); if (fs[0]) slOpen(fs[0]); });