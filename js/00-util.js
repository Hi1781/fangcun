/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 00 · 基础工具 ============ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = (p = 'id') => p + Math.random().toString(36).slice(2, 9);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmtBytes = n => { n = Number(n) || 0; if (n < 1024) return n + ' B'; if (n < 1048576) return (n / 1024).toFixed(1) + ' KB'; if (n < 1073741824) return (n / 1048576).toFixed(2) + ' MB'; return (n / 1073741824).toFixed(2) + ' GB'; };
const fmtTime = (d = new Date()) => { const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const extOf = name => { const m = /\.([a-z0-9]+)$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
const baseName = name => String(name || '').replace(/\.[^.]+$/, '');
const newName = (name, ext) => baseName(name || '未命名') + '.' + ext;
const ic = (name, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
window.__errs = [];
window.addEventListener('error', e => window.__errs.push(String(e.message || e.error)));
window.addEventListener('unhandledrejection', e => window.__errs.push('reject: ' + String(e.reason && e.reason.message || e.reason)));

/* ---------- 动作注册表（功能区/按钮统一走 data-act） ---------- */
const ACT = {};
function act(name, fn, isOn) { ACT[name] = { fn, on: isOn }; }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const a = ACT[t.dataset.act];
  if (!a) return;
  if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
  e.preventDefault();
  try { a.fn(t, e); } catch (err) { console.error(err); toast('操作失败：' + (err.message || err), 'err'); }
});
/* 功能区按钮按下时不抢编辑器选区 */
document.addEventListener('mousedown', e => {
  const t = e.target.closest('.rib-btn[data-act],.rib-btn[data-cmd],#ribbonTabs .rtab');
  if (t) e.preventDefault();
});
document.addEventListener('change', e => {
  const t = e.target.closest('[data-change]');
  if (!t) return;
  const a = ACT[t.dataset.change];
  if (a) { try { a.fn(t, e); } catch (err) { console.error(err); toast('操作失败：' + (err.message || err), 'err'); } }
});
document.addEventListener('input', e => {
  const t = e.target.closest('[data-input]');
  if (!t) return;
  const a = ACT[t.dataset.input];
  if (a) { try { a.fn(t, e); } catch (err) { console.error(err); } }
});

/* ---------- Toast ---------- */
let _toastT = 0;
function toast(msg, type = 'info', ms = 2600) {
  const box = $('#toasts'); if (!box) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type === 'ok' ? 'ok' : type === 'err' ? 'err' : '');
  el.textContent = msg; box.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 220); }, ms);
  while (box.children.length > 3) box.firstChild.remove();
}

/* ---------- 下载 ---------- */
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast('已导出：' + name, 'ok');
}
function dataURLtoBlob(dataUrl) {
  const [head, body] = String(dataUrl).split(',');
  const mime = /data:([^;]+)/.exec(head)?.[1] || 'application/octet-stream';
  if (/;base64/.test(head)) { const bin = atob(body); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return new Blob([u8], { type: mime }); }
  return new Blob([decodeURIComponent(body)], { type: mime });
}
function readAsText(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsText(file); }); }
function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); }); }
function readAsArrayBuffer(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsArrayBuffer(file); }); }
function loadImage(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('图片解码失败')); i.src = src; }); }
function pickFiles(accept = '', multiple = false) {
  return new Promise(res => {
    const inp = $('#globalFile'); inp.value = ''; inp.accept = accept; inp.multiple = multiple;
    const done = () => { inp.removeEventListener('change', done); res(Array.from(inp.files || [])); };
    inp.addEventListener('change', done); inp.click();
  });
}

/* ---------- 内嵌二进制资源（惰性解码） ---------- */
const Assets = {
  _cache: {},
  has(id) { return !!document.getElementById('ast-' + id); },
  b64(id) { const n = document.getElementById('ast-' + id); if (!n) throw new Error('缺少内嵌资源：' + id + '（精简构建不含此引擎）'); return n.textContent.trim(); },
  u8(id) {
    if (this._cache[id]) return this._cache[id];
    const s = atob(this.b64(id)); const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return (this._cache[id] = a);
  },
  text(id) {
    if (this._cache['t:' + id]) return this._cache['t:' + id];
    return (this._cache['t:' + id] = new TextDecoder('utf-8').decode(this.u8(id)));
  },
  url(id, mime = 'application/octet-stream') {
    const k = 'u:' + id;
    if (!this._cache[k]) this._cache[k] = URL.createObjectURL(new Blob([this.u8(id)], { type: mime }));
    return this._cache[k];
  },
  textUrl(id) {
    const k = 'tu:' + id;
    if (!this._cache[k]) this._cache[k] = URL.createObjectURL(new Blob([this.text(id)], { type: 'text/javascript' }));
    return this._cache[k];
  }
};

/* ---------- 模态框 ---------- */
function uiModal({ title = '', body = '', width = 480, buttons = null, foot = true, onOpen = null, cls = '' } = {}) {
  const mask = document.createElement('div'); mask.className = 'mask';
  const dlg = document.createElement('div'); dlg.className = 'dlg ' + cls; dlg.style.width = width + 'px'; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true');
  dlg.innerHTML = `<div class="dlg-head"><span class="t">${esc(title)}</span><button class="dlg-x" title="关闭" aria-label="关闭">${ic('close')}</button></div>
    <div class="dlg-body"></div>${foot ? '<div class="dlg-foot"></div>' : ''}`;
  const bodyEl = $('.dlg-body', dlg); if (typeof body === 'string') bodyEl.innerHTML = body; else bodyEl.appendChild(body);
  const close = () => { mask.remove(); document.removeEventListener('keydown', onKey); if (mask._onClose) mask._onClose(); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  $('.dlg-x', dlg).onclick = close;
  mask.addEventListener('mousedown', e => { if (e.target === mask) close(); });
  if (buttons && buttons.length) {
    const f = $('.dlg-foot', dlg);
    buttons.forEach(b => { const btn = document.createElement('button'); btn.className = 'btn ' + (b.cls || ''); btn.textContent = b.text; btn.onclick = () => b.onClick ? b.onClick(close, bodyEl) : close(close); f.appendChild(btn); });
  }
  mask.appendChild(dlg); $('#modalRoot').appendChild(mask); document.addEventListener('keydown', onKey);
  if (onOpen) onOpen(bodyEl, close);
  return { mask, dlg, body: bodyEl, close };
}
function uiPrompt({ title = '请输入', label = '', value = '', placeholder = '', okText = '确定', multiline = false } = {}) {
  return new Promise(res => {
    const body = `<div class="field"><label for="__pr">${esc(label || title)}</label>${multiline ? `<textarea class="inp" id="__pr" rows="5" placeholder="${esc(placeholder)}">${esc(value)}</textarea>` : `<input class="inp" id="__pr" value="${esc(value)}" placeholder="${esc(placeholder)}">`}</div>`;
    let done = false;
    const m = uiModal({ title, body, width: 420, buttons: [{ text: '取消', onClick: c => c() }, { text: okText, cls: 'primary', onClick: c => { done = true; c(); } }] });
    const inp = $('#__pr', m.body); setTimeout(() => inp.focus(), 30); inp.select && inp.select();
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !multiline) { done = true; m.close(); } });
    m.mask._onClose = () => res(done ? inp.value : null);
  });
}
function uiConfirm({ title = '确认', message = '确定要执行此操作吗？', okText = '确定', danger = false } = {}) {
  return new Promise(res => {
    let ok = false;
    const m = uiModal({ title, body: `<div style="font-size:13px;line-height:1.7">${message}</div>`, width: 380, buttons: [{ text: '取消', onClick: c => c() }, { text: okText, cls: 'primary', onClick: c => { ok = true; c(); } }] });
    m.mask._onClose = () => res(ok);
  });
}

/* ---------- 颜色面板 ---------- */
const PALETTE = ['#000000', '#404040', '#808080', '#b0b0b0', '#d9d9d9', '#ffffff', '#c00000', '#ff0000', '#ff7c80', '#ffc000', '#ffd966', '#fff2cc', '#2f5597', '#2b579a', '#4472c4', '#8faadc', '#00b050', '#217346', '#92d050', '#00b0f0', '#7030a0', '#e8603a', '#c43e1c', '#8a5a00', '#0f766e', '#334155'];
function openPalette(anchor, cb, extra = {}) {
  $$('.palpop').forEach(p => p.remove());
  const pop = document.createElement('div'); pop.className = 'palpop';
  pop.style.cssText = 'position:fixed;z-index:400;background:var(--sheet);border:1px solid var(--line-2);border-radius:10px;box-shadow:var(--shadow-2);padding:10px;display:grid;grid-template-columns:repeat(6,22px);gap:5px';
  PALETTE.forEach(c => { const b = document.createElement('button'); b.className = 'swatch'; b.style.background = c; b.title = c; b.type = 'button'; b.onmousedown = e => e.preventDefault(); b.onclick = () => { pop.remove(); cb(c); }; pop.appendChild(b); });
  if (extra.clear) { const b = document.createElement('button'); b.className = 'swatch'; b.style.cssText = 'grid-column:span 6;width:auto;height:26px;font-size:11.5px;background:#F1ECE1;border-radius:6px;color:var(--ink-2)'; b.textContent = '无颜色 / 清除'; b.onmousedown = e => e.preventDefault(); b.onclick = () => { pop.remove(); cb(null); }; pop.appendChild(b); }
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 8) + 'px'; pop.style.top = (r.bottom + 4 + pop.offsetHeight > innerHeight ? r.top - pop.offsetHeight - 4 : r.bottom + 4) + 'px';
  const off = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
}

/* ---------- 最近文件 ---------- */
const Recent = {
  key: 'wpsweb.recent.v1',
  list() { try { return JSON.parse(localStorage.getItem(this.key) || '[]'); } catch { return []; } },
  add(item) { const l = this.list().filter(x => !(x.name === item.name && x.mod === item.mod)); l.unshift({ ...item, time: Date.now() }); localStorage.setItem(this.key, JSON.stringify(l.slice(0, 12))); },
  clear() { localStorage.removeItem(this.key); }
};

function setStatus(l, r) { const a = $('#statusL'), b = $('#statusR'); if (l != null) a.textContent = l; if (r != null) b.textContent = r; }
function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
function hexToRgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toHex(r, g, b) { return '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }