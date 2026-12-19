/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 10 · 外壳：标题栏 / 文档标签 / 功能区 / 首页 / 路由 ============ */
const MODS = {};
function defMod(id, def) { MODS[id] = Object.assign({ id, inited: false, tabs: null, tab: null }, def); }

const App = { cur: 'home', tabs: ['home'], ribbonTab: {}, ready: false };

const MOD_TAB_META = {
  home: { icon: 'star', color: '#B84A2E' }, word: { icon: 'file-text', color: '#2F5B86' }, sheet: { icon: 'table', color: '#2E6A4E' },
  slide: { icon: 'present', color: '#B4552F' }, pdf: { icon: 'file', color: '#9C3B2C' }, image: { icon: 'image', color: '#2C6A73' },
  video: { icon: 'film', color: '#8A6422' }, mind: { icon: 'mind', color: '#3D6A57' }, flow: { icon: 'flow', color: '#475264' }, tools: { icon: 'wrench', color: '#6E6553' }, convert: { icon: 'export', color: '#8B5E34' }
};

/* ---------- 标签 ---------- */
function renderTabs() {
  const nav = $('#docTabs'); nav.innerHTML = '';
  App.tabs.forEach(mod => {
    const meta = MOD_TAB_META[mod], def = MODS[mod];
    const b = document.createElement('div'); b.className = 'dtab' + (App.cur === mod ? ' active' : ''); b.dataset.mod = mod; b.title = def.tabTitle || def.title;
    b.innerHTML = `${ic(meta.icon)}<span class="dt-name">${esc(def.tabTitle || def.title)}</span>${mod === 'home' ? '' : `<button class="dt-x" title="关闭" aria-label="关闭">${ic('close')}</button>`}`;
    b.onclick = e => { if (e.target.closest('.dt-x')) { closeTab(mod); } else switchMod(mod); };
    nav.appendChild(b);
  });
  const cur = MODS[App.cur] || MODS.home;
  const mt = $('#mDocTitle b'), mi = $('#mDocTitle use');
  if (mt) mt.textContent = String(cur.tabTitle || cur.title || '首页').replace(/^[^·]{1,6}·\s*/, '');
  if (mi) { const m = MOD_TAB_META[App.cur] || {}; mi.setAttribute('href', '#i-' + (m.icon || 'star')); }
}
function closeTab(mod) {
  if (mod === 'home') return;
  const i = App.tabs.indexOf(mod); if (i < 0) return;
  App.tabs.splice(i, 1);
  if (App.cur === mod) { const next = App.tabs[Math.max(0, i - 1)] || 'home'; switchMod(next); }
  else renderTabs();
}
defMod('home', { title: '首页' });

function switchMod(id, opts = {}) {
  if (!MODS[id]) id = 'home';
  const def = MODS[id];
  if (!App.tabs.includes(id)) { App.tabs.push(id); }
  App.cur = id;
  $$('#stage > .mod').forEach(m => { m.hidden = m.id !== 'mod-' + id; });
  document.body.dataset.mod = id;
  if (!def.inited && def.init) { try { def.init(); } catch (e) { console.error(e); toast('模块初始化失败：' + e.message, 'err'); } def.inited = true; }
  renderTabs(); renderRibbon(id);
  if (def.onShow) { try { def.onShow(); } catch (e) { console.error(e); } }
  if (def.status) { try { def.status(); } catch (e) { } } else setStatus('就绪', '');
}

/* ---------- 功能区 ---------- */
function ribbonItemHtml(it) {
  if (it.html) return it.html;
  if (it.col) return `<div class="rcol">${it.col.map(x => ribbonItemHtml(x)).join('')}</div>`;
  if (it.sel) {
    const cur = it.get ? it.get() : '';
    return `<div class="rib-field">${it.lbl ? `<span class="rib-lbl">${esc(it.lbl)}</span>` : ''}<select class="rib-sel" style="width:${it.w || 108}px" data-change="${it.a}" title="${esc(it.title || '')}" aria-label="${esc(it.label || it.title || it.a)}">${it.sel.map(o => `<option value="${esc(o.v)}"${String(o.v) === String(cur) ? ' selected' : ''}>${esc(o.l)}</option>`).join('')}</select></div>`;
  }
  if (it.num) return `<div class="rib-field">${it.lbl ? `<span class="rib-lbl">${esc(it.lbl)}</span>` : ''}<input class="rib-num" style="width:${it.w || 62}px" type="number" value="${esc(it.get ? it.get() : '')}" data-change="${it.a}" data-input="${it.a}" min="${it.min ?? ''}" max="${it.max ?? ''}" step="${it.step || 1}" title="${esc(it.title || '')}" aria-label="${esc(it.title || it.a)}"></div>`;
  if (it.color) return `<button class="rib-btn ${it.sm ? 'sm' : ''}" data-act="${it.a}" title="${esc(it.title || it.t || '')}">${ic(it.i || 'color')}<span>${esc(it.t || '')}</span></button>`;
  const cls = 'rib-btn' + (it.sm ? ' sm' : '');
  return `<button class="${cls}" data-act="${it.a}" title="${esc(it.title || it.t || '')}"${it.dis ? ' disabled' : ''}>${it.i ? ic(it.i) : ''}<span>${esc(it.t || '')}</span></button>`;
}
function renderRibbon(id) {
  const def = MODS[id]; const tabsEl = $('#ribbonTabs'), bodyEl = $('#ribbonBody');
  if (!def.ribbon) { tabsEl.innerHTML = ''; bodyEl.innerHTML = ''; return; }
  const names = Object.keys(def.ribbon);
  let tab = App.ribbonTab[id]; if (!names.includes(tab)) tab = names[0]; App.ribbonTab[id] = tab;
  tabsEl.innerHTML = names.map(n => `<button class="rtab${n === tab ? ' active' : ''}" role="tab" aria-selected="${n === tab}" data-rtab="${esc(n)}">${esc(n)}</button>`).join('');
  $$('.rtab', tabsEl).forEach(b => b.onclick = () => { App.ribbonTab[id] = b.dataset.rtab; renderRibbon(id); });
  const groups = def.ribbon[tab] || [];
  bodyEl.innerHTML = groups.map(g => `<div class="rgroup" data-label="${esc(g.label || '')}"><div class="rgroup-items">${g.items.map(ribbonItemHtml).join('')}</div><div class="rgroup-label">${esc(g.label || '')}</div></div>`).join('');
  syncRibbon();
  if (id === 'word' && typeof refreshFontSelect === 'function') { try { refreshFontSelect(); } catch (e) { } }
}
function syncRibbon() {
  const def = MODS[App.cur]; if (!def || !def.ribbon) return;
  $$('#ribbonBody .rib-btn[data-act]').forEach(b => {
    const a = ACT[b.dataset.act]; if (!a) return;
    if (a.on) { try { b.classList.toggle('on', !!a.on(b)); } catch (e) { } }
    if (a.dis) { try { b.disabled = !!a.dis(b); } catch (e) { } }
  });
  const bodyEl = $('#ribbonBody'); if (!bodyEl) return;
  // 同步下拉框当前值
  const tab = App.ribbonTab[App.cur]; const groups = (def.ribbon[tab] || []);
  const walk = items => items.forEach(it => { if (it.sel && it.get) { const s = bodyEl.querySelector(`select[data-change="${it.a}"]`); if (s && s !== document.activeElement) s.value = it.get(); } });
  groups.forEach(g => { walk(g.items); g.items.forEach(it => { if (it.col) walk(it.col); }); });
}

/* ---------- 弹出菜单 ---------- */
function openMenu(anchor, items, cols = 224) {
  $$('.menupop').forEach(p => p.remove());
  const pop = document.createElement('div'); pop.className = 'menupop palpop';
  pop.style.cssText = `position:fixed;z-index:400;width:${cols}px;background:var(--sheet);border:1px solid var(--line-2);border-radius:10px;box-shadow:var(--shadow-2);padding:6px;max-height:70vh;overflow:auto`;
  items.forEach(it => {
    if (it.sep) { const d = document.createElement('div'); d.style.cssText = 'height:1px;background:var(--line-3);margin:5px 6px'; pop.appendChild(d); return; }
    const b = document.createElement('button'); b.type = 'button'; b.style.cssText = 'display:flex;align-items:center;gap:10px;width:100%;height:34px;padding:0 10px;border:0;background:transparent;border-radius:7px;font-size:13px;text-align:left;color:var(--ink)';
    b.innerHTML = `${it.icon ? ic(it.icon) : ''}<span style="flex:1">${esc(it.label)}</span>${it.sub ? `<span style="font-size:11px;color:var(--ink-4);letter-spacing:.08em">${esc(it.sub)}</span>` : ''}`;
    b.onmouseenter = () => b.style.background = '#F3EEE4'; b.onmouseleave = () => b.style.background = 'transparent';
    b.onclick = () => { pop.remove(); it.fn && it.fn(); };
    pop.appendChild(b);
  });
  document.body.appendChild(pop);
  const r = anchor.getBoundingClientRect();
  pop.style.left = Math.min(r.left, innerWidth - cols - 8) + 'px';
  pop.style.top = (r.bottom + 4 + pop.offsetHeight > innerHeight ? Math.max(8, r.top - pop.offsetHeight - 4) : r.bottom + 4) + 'px';
  const off = e => { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('mousedown', off, true); } };
  setTimeout(() => document.addEventListener('mousedown', off, true), 0);
}

/* ---------- 首页 ---------- */
const HOME_ENGINES = ['TipTap / ProseMirror', 'docx-preview', 'mammoth.js', 'docx', 'SheetJS CE', 'ExcelJS', 'HyperFormula', 'Chart.js', 'PptxGenJS', 'pptx-preview', 'PDF.js', 'pdf-lib', 'Fabric.js', 'Cropper.js', 'heic2any', 'Tesseract.js', 'FFmpeg.wasm', 'jsMind', 'Mermaid', 'marked', 'Turndown', 'DOMPurify', 'highlight.js', 'JSZip', 'fflate', 'html2canvas', 'jsPDF', 'jsQR', 'qrcode.js', 'diff-match-patch'];
const HOME_NEW = [
  { mod: 'word', t: '文字文档', en: 'DOCUMENT', s: 'DOCX · Markdown · TXT' },
  { mod: 'sheet', t: '电子表格', s: 'XLSX · CSV · 公式 · 图表' },
  { mod: 'slide', t: '演示文稿', s: 'PPTX · 幻灯片 · 放映' },
  { mod: 'pdf', t: 'PDF', s: '阅读 · 合并 · 水印 · OCR' },
  { mod: 'image', t: '图片', en: '', s: '裁剪 · 滤镜 · 标注 · OCR' },
  { mod: 'video', t: '视频', s: '转码 · 裁剪 · GIF · 音频' },
  { mod: 'mind', t: '思维导图', s: '节点 · 主题 · 多格式导出' },
  { mod: 'flow', t: '流程图', s: 'Mermaid 代码图 · 自由白板' },
  { mod: 'convert', t: '格式转换', s: '文档 · 表格 · 图片 · PDF 互转，本机完成' },
  { mod: 'tools', t: '工具箱', s: '19 个常用离线小工具' }
];
const HOME_TEMPLATES = [
  { key: 'minutes', mod: 'word', t: '会议纪要', s: '会议记录与待办' },
  { key: 'resume', mod: 'word', t: '个人简历', s: '一页式简历排版' },
  { key: 'report', mod: 'word', t: '工作周报', s: '本周完成与下周计划' },
  { key: 'notice', mod: 'word', t: '通知公告', s: '正式行文格式' },
  { key: 'contract', mod: 'word', t: '合作合同', s: '条款齐全的框架' },
  { key: 'proposal', mod: 'word', t: '项目方案', s: '背景到排期' },
  { key: 'summary', mod: 'word', t: '年度总结', s: '成绩、问题、计划' },
  { key: 'letter', mod: 'word', t: '邀请函', s: '活动邀约行文' },
  { key: 'budget', mod: 'sheet', t: '月度预算表', s: '含公式与图表数据' },
  { key: 'schedule', mod: 'sheet', t: '项目排期表', s: '甘特式任务分解' },
  { key: 'quote', mod: 'sheet', t: '报价单', s: '单价数量小计合计' },
  { key: 'mindplan', mod: 'mind', t: '项目计划导图', s: '四阶段项目拆解' },
  { key: 'defense', mod: 'slide', t: '答辩演示', s: '6 页答辩模板' }
];
function tint(c, pct = 11) { return `background:color-mix(in srgb, ${c} ${pct}%, var(--sheet));color:${c}`; }

function renderAbout() {
  uiModal({
    title: '关于', width: 560,
    body: `<div class="about"><div class="about-head"><span class="about-mark"><svg viewBox="0 0 64 64" width="34" height="34"><path d="M6 6 H58 V38 H38 V58 H6 Z" fill="#1B1A17"/><rect x="40" y="40" width="16" height="16" fill="#B84A2E"/></svg></span><div><b>方寸</b><span>单文件离线办公套件 · 全部处理在本机浏览器完成</span></div></div>
      <div class="about-sub">内嵌开源引擎</div><div class="engines">${HOME_ENGINES.map(e => `<span class="eng">${esc(e)}</span>`).join('')}</div></div>`,
    buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }]
  });
}

function renderHome() {
  const root = $('#mod-home');
  const recent = Recent.list();
  const colOf = m => (MOD_TAB_META[m] || {}).color || '#B84A2E';
  root.innerHTML = `
  <aside class="home-rail" aria-label="工作台导航">
    <div class="rail-group">
      <button class="rail-item on" data-rail="new">${ic('plus')}新建</button>
      <button class="rail-item" data-rail="recent">${ic('clock')}最近</button>
      <button class="rail-item" data-rail="tpl">${ic('file-text')}模板</button>
    </div>
    <div class="rail-group rail-bottom">
      <button class="rail-item" data-rail="about">${ic('info')}关于</button>
    </div>
  </aside>
  <div class="home-main" id="homeMain">
    <header class="home-hero">
      <div class="hero-copy">
        <h1>开始创作</h1>
        <p>十种工具，一个离线工作台。打开本地文件，或从空白开始。</p>
        <div class="hero-tags"><span>本机处理</span><i></i><span>无需联网</span><i></i><span>文件不上传</span></div>
      </div>
      <div class="hactions"><button class="btn primary lg" data-act="app.open">${ic('folder')}打开文件</button><button class="btn lg" data-act="app.homeNewWord">${ic('file-new')}新建文档</button></div>
    </header>
    <section class="hsec" id="secNew">
      <div class="hsec-head"><h2>从空白开始</h2><span class="hrule"></span><span class="hsec-meta">${HOME_NEW.length} 种工具</span></div>
      <div class="newgrid" id="homeGrid"></div>
    </section>
    <div class="home-cols">
      <section id="secRecent">
        <div class="hsec-head"><h2>最近</h2><span class="hrule"></span></div>
        <div class="hlist" id="homeRecent"></div>
      </section>
      <section id="secTpl">
        <div class="hsec-head"><h2>模板</h2><span class="hrule"></span></div>
        <div class="tplgrid" id="homeTpl"></div>
      </section>
    </div>
  </div>`;
  const NR_EN = { word: 'DOCUMENT', sheet: 'SHEET', slide: 'SLIDE', pdf: 'PDF', image: 'IMAGE', video: 'VIDEO', mind: 'MIND', flow: 'FLOW', convert: 'CONVERT', tools: 'TOOLS' };
  $('#homeGrid', root).innerHTML = HOME_NEW.map(c => c.mod === 'word'
    ? `<button class="ncard feat" data-mod="word">
        <span class="nico">${ic('file-text')}</span>
        <span class="ntext"><span class="nt">${c.t}</span><span class="ns">${c.s}</span></span>
        <span class="nen">${NR_EN.word}</span>
        <span class="npreview" aria-hidden="true"><span class="np-sheet back"></span><span class="np-sheet"><i></i><i></i><i></i><i></i><i></i></span></span>
        <span class="narrow">${ic('arrow')}</span></button>`
    : `<button class="ncard${c.mod === 'flow' || c.mod === 'tools' || c.mod === 'convert' ? ' wide third' : ''}" data-mod="${c.mod}">
        <span class="nico" style="${tint(colOf(c.mod), 12)}">${ic(MOD_TAB_META[c.mod].icon)}</span>
        <span class="ntext"><span class="nt">${c.t}</span><span class="ns">${c.s}</span></span>
        <span class="narrow">${ic('arrow')}</span></button>`).join('');
  $$('.ncard', root).forEach(b => b.onclick = () => {
    const m = b.dataset.mod; const def = MODS[m];
    switchMod(m);
    if (def.new) { try { def.new(); } catch (e) { console.error(e); toast('新建失败：' + e.message, 'err'); } }
  });
  $('#homeRecent', root).innerHTML = recent.length ? recent.map(r => `<div class="hrow" data-open="${esc(r.name)}" data-mod="${esc(r.mod)}" role="button" tabindex="0"><span class="fico" style="${tint(colOf(r.mod), 12)}">${ic((MOD_TAB_META[r.mod] || {}).icon || 'file')}</span><span class="hn" title="${esc(r.name)}">${esc(r.name)}</span><span class="hm">${new Date(r.time).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</span><button class="hx" data-rm="${esc(r.name)}" title="从列表移除" aria-label="移除">${ic('close')}</button></div>`).join('')
    : `<div class="empty"><span class="empty-art sm">${ic('clock')}</span><b>暂无最近文件</b><span>打开文件后会显示在这里</span></div>`;
  $$('#homeRecent .hx', root).forEach(b => b.onclick = e => { e.stopPropagation(); const l = Recent.list().filter(x => x.name !== b.dataset.rm); localStorage.setItem(Recent.key, JSON.stringify(l)); renderHome(); });
  $('#homeTpl', root).innerHTML = HOME_TEMPLATES.slice(0, 8).map(t => `<button class="tpl" data-tpl="${t.key}" data-mod="${t.mod}"><span class="tpl-ico" style="${tint(colOf(t.mod), 12)}">${ic(MOD_TAB_META[t.mod].icon)}</span><span class="tpl-text"><b>${t.t}</b><span>${t.s}</span></span>${ic('chev-right', 'tpl-go')}</button>`).join('')
    + `<button class="tpl" data-tpl-more="1"><span class="tpl-ico" style="${tint('#6B6459', 12)}">${ic('layers')}</span><span class="tpl-text"><b>全部模板</b><span>共 ${HOME_TEMPLATES.length} 个，含表格与导图</span></span>${ic('chev-right', 'tpl-go')}</button>`;
  $$('#homeTpl .tpl', root).forEach(b => b.onclick = () => {
    if (b.dataset.tplMore) { openTemplateLibrary(); return; }
    const t = HOME_TEMPLATES.find(x => x.key === b.dataset.tpl); const def = MODS[t.mod];
    switchMod(t.mod); if (def.template) def.template(t.key); else if (def.new) def.new();
  });
  $$('.rail-item', root).forEach(b => b.onclick = () => {
    const r = b.dataset.rail;
    if (r === 'about') { renderAbout(); return; }
    $$('.rail-item', root).forEach(x => x.classList.toggle('on', x === b));
    const map = { new: 'secNew', recent: 'secRecent', tpl: 'secTpl' };
    const sec = $('#' + map[r], root); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
defMod('home', { title: '首页', init() { renderHome(); }, onShow() { renderHome(); setStatus('就绪', ''); } });

/* ---------- 新建菜单 & 打开 ---------- */
act('app.home', () => switchMod('home'));
act('app.open', async () => { const fs = await pickFiles('', true); if (fs.length) Router.openFiles(fs); });
act('app.newMenu', (btn) => {
  openMenu(btn, HOME_NEW.map(c => ({ label: c.t, sub: c.mod, icon: MOD_TAB_META[c.mod].icon, fn: () => { const def = MODS[c.mod]; switchMod(c.mod); if (def.new) def.new(); } })), 240);
});
act('app.homeNewWord', () => { switchMod('word'); MODS.word.new(); });

const Router = {
  route(file) {
    const e = extOf(file.name);
    if (['docx', 'doc', 'txt', 'md', 'markdown', 'html', 'htm', 'rtf', 'tex', 'log'].includes(e)) return 'word';
    if (['xlsx', 'xls', 'csv', 'tsv', 'ods'].includes(e)) return 'sheet';
    if (['pptx', 'ppt', 'odp'].includes(e)) return 'slide';
    if (e === 'pdf') return 'pdf';
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg', 'ico', 'heic', 'heif', 'avif', 'tif', 'tiff'].includes(e)) return 'image';
    if (['mp4', 'webm', 'mov', 'mkv', 'avi', 'flv', 'wmv', 'm4v', 'mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'].includes(e)) return 'video';
    if (['mm', 'xmind', 'json'].includes(e)) return e === 'json' ? 'word' : 'mind';
    if ((file.type || '').startsWith('image/')) return 'image';
    if ((file.type || '').startsWith('video/') || (file.type || '').startsWith('audio/')) return 'video';
    return 'word';
  },
  async openFiles(files) {
    for (const f of files) { await this.open(f); }
  },
  async open(file) {
    const mod = this.route(file); const def = MODS[mod];
    switchMod(mod);
    if (def && def.open) { await def.open(file); Recent.add({ name: file.name, mod, size: file.size }); if (App.cur === 'home') renderHome(); }
    else toast('暂不支持打开该类型：' + file.name, 'err');
  }
};

/* ---------- 全局拖放 / 快捷键 ---------- */
(function initDnD() {
  let depth = 0;
  const mask = $('#dropMask');
  window.addEventListener('dragenter', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { depth++; mask.classList.add('on'); } });
  window.addEventListener('dragleave', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { depth = Math.max(0, depth - 1); if (!depth) mask.classList.remove('on'); } });
  window.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', e => {
    if (!(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length)) return;
    e.preventDefault(); depth = 0; mask.classList.remove('on');
    window.dispatchEvent(new CustomEvent('wps-drop', { detail: Array.from(e.dataTransfer.files) }));
  });
  window.addEventListener('wps-drop', e => { e.preventDefault(); Router.openFiles(e.detail); });
})();
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'o') { e.preventDefault(); ACT['app.open'].fn(); }
});
/* 每次点击后同步功能区开关态 */
document.addEventListener('click', () => { setTimeout(() => { try { syncRibbon(); } catch (e) { } }, 0); });

/* ---------- 顶栏动作（移动端也走这里） ---------- */
act('app.mobileMenu', (btn) => openMenu(btn, [
  { icon: 'plus', label: '新建', sub: 'Ctrl+N', fn: () => ACT['app.newMenu'] && ACT['app.newMenu'].fn(btn) },
  { icon: 'folder', label: '打开本地文件', sub: 'Ctrl+O', fn: () => ACT['app.open'] && ACT['app.open'].fn(btn) },
  { sep: true },
  { icon: 'wand', label: 'AI 助手', sub: '侧边对话', fn: () => openAiPanel() },
  { icon: 'palette', label: '云字体库', fn: () => openCloudFonts() },
  { icon: 'export', label: '格式转换', fn: () => switchMod('convert') },
  { sep: true },
  { icon: 'print', label: '打印当前文档', fn: () => ACT['app.print'] && ACT['app.print'].fn(btn) },
  { icon: 'fit', label: document.fullscreenElement ? '退出全屏' : '全屏', fn: () => ACT['app.fullscreen'] && ACT['app.fullscreen'].fn(btn) },
  { icon: 'settings', label: '设置', fn: () => openSettings() }
], 236));

act('app.print', () => {
  const map = { word: 'word.print', sheet: 'xl.print', slide: 'slide.print' };
  const a = ACT[map[App.cur]];
  if (a) { a.fn(); return; }
  if (App.cur === 'pdf') { toast('PDF 模块请用右上角「导出」打印或另存为 PDF', 'info', 2400); return; }
  toast('当前模块没有可打印的页面，先打开文档、表格或演示', 'info', 2200);
});

act('app.fullscreen', () => {
  if (document.fullscreenElement) { document.exitFullscreen().catch(() => { }); }
  else if (document.documentElement.requestFullscreen) { document.documentElement.requestFullscreen().catch(() => toast('浏览器拒绝了全屏请求', 'err', 2000)); }
  else toast('当前浏览器不支持全屏', 'info', 2000);
});

act('app.search', () => {
  if (App.cur === 'word' && typeof wordShowFind === 'function') { wordShowFind(); return; }
  const ev = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true });
  document.dispatchEvent(ev);
});


/* ---------- 移动端：侧栏抽屉 / 云状态 / 撤销重做 / 宏 / 修订 ---------- */
function sdRenderRecent() {
  const box = document.getElementById('sdRecent'); if (!box) return;
  const list = (typeof Recent !== 'undefined' ? Recent.list() : []).slice(0, 12);
  box.innerHTML = list.length
    ? list.map(r => `<div class="sd-row" data-sd-open="${esc(r.name)}" data-mod="${esc(r.mod)}">${ic((MOD_TAB_META[r.mod] || {}).icon || 'file')}<span>${esc(r.name)}</span><em>${esc(r.mod)}</em></div>`).join('')
    : '<div class="sd-empty">打开过的文件会出现在这里</div>';
  box.querySelectorAll('[data-sd-open]').forEach(el => el.onclick = () => {
    document.querySelectorAll('[data-open]').forEach(x => { if (x.dataset.open === el.dataset.sdOpen) x.click(); });
    sdClose();
  });
}
let SD_TIMER = 0;
function sdOpen() {
  const el = document.getElementById('sideDrawer'); if (!el) return;
  sdRenderRecent(); el.hidden = false;
  requestAnimationFrame(() => { el.dataset.open = '1'; });
}
function sdClose() {
  const el = document.getElementById('sideDrawer'); if (!el) return;
  el.dataset.open = '0'; setTimeout(() => { if (el.dataset.open !== '1') el.hidden = true; }, 320);
}
act('app.sideDrawer', () => {
  const el = document.getElementById('sideDrawer');
  if (el && el.dataset.open === '1') sdClose(); else sdOpen();
});
document.addEventListener('click', e => {
  const el = document.getElementById('sideDrawer');
  if (!el || el.dataset.open !== '1') return;
  if (el.contains(e.target)) return;
  if (e.target.closest('[data-act="app.sideDrawer"]')) return;
  sdClose();
}, true);
document.addEventListener('click', e => {
  const n = e.target.closest('[data-mod-new]');
  if (n) { const m = n.dataset.modNew; sdClose(); const d = MODS[m]; if (d) { switchMod(m); if (d.new) d.new(); } }
}, true);

act('app.cloudState', () => {
  const on = location.protocol.startsWith('http');
  const sw = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
  const t = !navigator.onLine ? '当前离线 · 所有编辑留在本机内存'
    : sw ? '已联网 · 页面已由本机缓存托管，断网仍可打开'
      : on ? '已联网 · 可加载在线字体与 AI'
        : '已联网 · 以本地文件打开，缓存未启用（用 HTTP 部署可离线）';
  toast(t, navigator.onLine ? 'ok' : 'info', 3600);
});
const UNDO_MAP = { word: 'word.undo', sheet: 'xl.undo', slide: 'slide.undo', image: 'im.undo' };
const REDO_MAP = { word: 'word.redo', sheet: 'xl.redo', slide: 'slide.redo' };
act('app.undo', () => { const a = UNDO_MAP[App.cur]; const el = a && document.querySelector('[data-act="' + a + '"]'); if (el) el.click(); else toast('当前文档没有可撤销的操作', 'info', 1600); });
act('app.redo', () => { const a = REDO_MAP[App.cur]; const el = a && document.querySelector('[data-act="' + a + '"]'); if (el) el.click(); else toast('当前文档没有可重做的操作', 'info', 1600); });
act('app.macro', () => openMacroPanel());
act('app.revision', () => openRevisionPanel());
act('app.fontPicker', () => openFontPicker());


function openTemplateLibrary() {
  const rows = HOME_TEMPLATES.map(t => `<div class="mc-row"><b>${esc(t.t)}</b><span>${esc(t.s)}</span><button data-tl="${esc(t.key)}" data-mod="${esc(t.mod)}">新建</button></div>`).join('');
  uiModal({
    title: '模板库', width: 640,
    body: `<div class="mc-list" style="max-height:60vh">${rows}</div><div class="mc-hint">全部在本机生成，不联网取模板。做完可以直接导出 docx / xlsx / pdf。</div>`,
    buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }]
  });
  document.querySelectorAll('[data-tl]').forEach(b => b.onclick = () => {
    const t = HOME_TEMPLATES.find(x => x.key === b.dataset.tl); if (!t) return;
    document.querySelectorAll('.mask').forEach(m => m.remove());
    const def = MODS[t.mod]; switchMod(t.mod); if (def.template) def.template(t.key); else if (def.new) def.new();
  });
}


/* ---------- 审阅：体检 / 查重 / 纠错 ---------- */
act('app.audit', () => openAuditPanel('audit'));
act('app.dupCheck', () => openAuditPanel('dup'));
act('app.proofread', () => openAuditPanel('fix'));
