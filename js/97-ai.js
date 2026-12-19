/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 97 · 设置 / AI 联网增强 / 云字体库 / 缓存 ============ */
const AI_KEY = 'wps.ai.cfg.v1';
function aiCfg() { try { return Object.assign({ baseUrl: 'https://api.openai.com/v1', key: '', model: 'gpt-4o-mini', temp: 0.4 }, JSON.parse(localStorage.getItem(AI_KEY) || '{}')); } catch (e) { return { baseUrl: 'https://api.openai.com/v1', key: '', model: 'gpt-4o-mini', temp: 0.4 }; } }
function aiSaveCfg(c) { try { localStorage.setItem(AI_KEY, JSON.stringify(c)); } catch (e) { } }
function aiChatUrl(base) { let b = (base || '').trim().replace(/\/+$/, ''); if (/\/chat\/completions$/.test(b)) return b; return b + '/chat/completions'; }
async function aiRequest(messages, opt = {}) {
  const cfg = Object.assign(aiCfg(), opt.cfg || {});
  if (!cfg.key || !cfg.baseUrl) throw new Error('尚未配置 AI 密钥，请点击右上角「设置」填写 Base URL、API Key 与模型名');
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 90000);
  try {
    const res = await fetch(aiChatUrl(cfg.baseUrl), { method: 'POST', signal: ctrl.signal, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key.trim() }, body: JSON.stringify({ model: cfg.model || 'gpt-4o-mini', temperature: +(cfg.temp ?? 0.4), stream: false, messages }) });
    const raw = await res.text(); let data = null; try { data = JSON.parse(raw); } catch (e) { }
    if (!res.ok) { const msg = data && data.error && (data.error.message || data.error) || raw.slice(0, 220); throw new Error('请求失败（HTTP ' + res.status + '）：' + msg); }
    const content = data && data.choices && data.choices[0] && data.choices[0].message && (data.choices[0].message.content || data.choices[0].message.reasoning_content);
    if (!content) throw new Error('服务返回为空：' + raw.slice(0, 160));
    return String(content).trim();
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('请求超时（90 秒），请检查网络或更换服务商');
    if (e instanceof TypeError) throw new Error('网络请求被拦截：可能是断网、域名不可达，或该服务商不允许浏览器跨域（CORS）直连');
    throw e;
  } finally { clearTimeout(timer); }
}

const AI_TASKS = {
  fix: { label: '纠错', sys: '你是一位严谨的中文校对编辑。修正错别字、标点、语法与明显病句，保持原意和段落结构不变。', user: t => `请校对并修正下面的文字，只输出修正后的完整文本：\n\n${t}` },
  polish: { label: '润色', sys: '你是一位资深的文字编辑，擅长让表达更准确、流畅、有节奏感，但不堆砌辞藻，不改变原意。', user: t => `请润色下面的文字，使其更流畅、更有表现力，保持原意与段落结构，只输出润色后的完整文本：\n\n${t}` },
  expand: { label: '扩写', sys: '你是一位专业写作者。扩写时补充细节、论据与过渡，语言自然，不重复啰嗦。', user: t => `请把下面的文字扩写到约原来的 1.8 倍，内容更充实、逻辑更连贯，只输出扩写后的完整文本：\n\n${t}` },
  shorten: { label: '缩写', sys: '你是一位精炼的编辑。缩写时保留核心事实与逻辑，删去冗余。', user: t => `请把下面的文字压缩到约原来的一半，保留关键信息与段落结构，只输出缩写后的文本：\n\n${t}` },
  continue: { label: '续写', sys: '你是一位文笔成熟的写作者。续写要承接上文语气、视角与风格，自然推进，不总结、不重复。', user: t => `请紧接下面文字的结尾继续写 150–250 字。只输出新续写的内容，不要重复原文：\n\n${t}` },
  summary: { label: '摘要', sys: '你是一位信息整理专家。摘要准确、克制，使用 3–5 条要点。', user: t => `请为下面的文字写一段摘要，用 3–5 条要点概括核心内容：\n\n${t}` },
  translate: { label: '翻译', sys: '你是一位专业翻译，译文忠实、通顺、符合目标语言习惯。', user: (t, o) => `请将下面的文字翻译为${o && o.to || '英文'}，只输出译文，不要解释：\n\n${t}` },
  translateDoc: { label: '全文翻译', sys: '你是一位专业翻译，擅长长文翻译，保留原文段落、标题层级与列表结构。', user: (t, o) => `请将下面的全文翻译为${o && o.to || '英文'}（保留段落与换行），只输出译文：\n\n${t}` }
};
const AI_SYS_BASE = '只输出最终结果本身，不要任何解释、前言、引号或代码块围栏。';

async function aiRun(task, opts = {}) {
  const ed = wordEd();
  if (!ed) { toast('请先进入文字文档的编辑模式', 'info'); return; }
  const meta = AI_TASKS[task]; if (!meta) return;
  const cfg = aiCfg();
  if (!cfg.key || !cfg.baseUrl) { toast('请先配置 AI 密钥', 'info', 1800); openSettings(); return; }
  const st = ed.state.selection; let from = st.from, to = st.to, whole = st.empty;
  const all = ed.getText().trim();
  if (task === 'continue') {
    // 续写始终以选区（或全文末尾）为上文
  } else if (whole && (task === 'translateDoc' || task === 'summary' || task === 'fix' || task === 'polish' || task === 'translate')) {
    from = 0; to = ed.state.doc.content.size;
  }
  const text = whole ? all : ed.state.doc.textBetween(from, to, '\n').trim();
  if (!text) { toast('文档为空，没有可处理的文字', 'info'); return; }
  if (task !== 'translateDoc' && text.length > 14000) { toast('所选文字过长（超过 14000 字），请分段处理', 'err', 2800); return; }
  toast('AI ' + meta.label + '中，请稍候…', 'info', 2200);
  let result;
  try {
    result = await aiRequest([{ role: 'system', content: meta.sys + AI_SYS_BASE }, { role: 'user', content: meta.user(text, opts) }]);
  } catch (e) { console.error(e); toast('AI 请求失败：' + e.message, 'err', 4200); return; }
  if (!result) { toast('AI 未返回内容', 'err'); return; }
  const selRange = whole ? null : { from, to };
  const body = `<div class="ai-res" id="aiRes">${esc(result)}</div><div style="margin-top:10px;font-size:11.5px;color:var(--ink-3)">任务：${esc(meta.label)}${selRange ? ' · 已选中 ' + text.length + ' 字' : ' · 处理对象为全文'} · 请自行核对 AI 结果</div>`;
  const btns = [];
  btns.push({ text: '复制结果', onClick: async (close) => { try { await navigator.clipboard.writeText(result); toast('已复制', 'ok', 1400); } catch (e) { toast('复制失败，请手动全选复制', 'err'); } } });
  const applyReplace = (close) => {
    if (task === 'continue' && selRange) { ed.chain().focus().insertContentAt(selRange.to, '<p>' + esc(result).replace(/\n/g, '</p><p>') + '</p>').run(); }
    else if (selRange) { ed.chain().focus().insertContentAt({ from: selRange.from, to: selRange.to }, esc(result).replace(/\n/g, '<br>')).run(); }
    else if (task === 'summary') { ed.chain().focus().insertContentAt(ed.state.doc.content.size, '<h2>摘要</h2><p>' + esc(result).replace(/\n/g, '</p><p>') + '</p>').run(); }
    else { ed.commands.setContent('<p>' + esc(result).replace(/\n/g, '</p><p>') + '</p>'); }
    W.dirty = true; wordUpdateStat(); toast('已写入文档', 'ok', 1500); close();
  };
  btns.push({ text: selRange ? (task === 'continue' ? '接在选区后' : '替换选区') : (task === 'summary' ? '追加到文末' : task === 'translateDoc' ? '替换全文' : '替换全文'), cls: 'primary', onClick: (close) => applyReplace(close) });
  if (selRange && task !== 'continue') btns.push({ text: '追加到文末', onClick: (close) => { ed.chain().focus().insertContentAt(ed.state.doc.content.size, '<p>' + esc(result).replace(/\n/g, '</p><p>') + '</p>').run(); W.dirty = true; wordUpdateStat(); toast('已追加到文末', 'ok', 1400); close(); } });
  btns.push({ text: '关闭', onClick: c => c() });
  uiModal({ title: 'AI ' + meta.label + '结果', width: 640, body, buttons: btns });
}

function refreshFontSelect() {
  const onlineFams = ONLINE_FONTS.filter(f => !W_FONTS[f.family]);
  document.querySelectorAll('#ribbonBody select[data-change="word.fontName"]').forEach(sel => {
    const cur = sel.value || '';
    const local = Object.keys(W_FONTS);
    let html = `<optgroup label="本机可用 · ${local.length}">` + local.map(f => `<option value="${esc(f)}">${esc(f)}</option>`).join('') + '</optgroup>';
    if (onlineFams.length) html += `<optgroup label="在线字体库 · ${onlineFams.length}（选用后自动下载）">` + onlineFams.map(f => `<option value="${esc(f.family)}">${esc(f.label || f.family)}</option>`).join('') + '</optgroup>';
    html += `<optgroup label="更多"><option value="__pick">更多字体…（全库 ${ONLINE_ALL.length || ONLINE_FONTS.length} 款，可搜索）</option></optgroup>`;
    sel.innerHTML = html;
    if (cur && cur !== '__pick' && (W_FONTS[cur] || onlineFams.find(f => f.family === cur))) sel.value = cur; else if (cur !== '__pick') sel.value = local[0] || '';
  });
}

/* ---------- 在线字体库：整库接入，选中才下 ---------- */
const ONLINE_CAT_KEY = 'wps.onlinefonts.v1';
const ONLINE_CAT_TTL = 7 * 864e5;
let ONLINE_FONTS = [];   // 中文家族，直接进下拉框
let ONLINE_ALL = [];     // 全量目录，选择器里搜
const OF_CACHE = {};
const OF_STATUS = { at: 0, total: 0, cn: 0, src: '' };

function ofLoadCached() {
  try {
    const raw = JSON.parse(localStorage.getItem(ONLINE_CAT_KEY) || 'null');
    if (!raw || !raw.at || Date.now() - raw.at > ONLINE_CAT_TTL) return false;
    if (raw.v !== 2) return false;
    if (!Array.isArray(raw.all) || raw.all.length < 500) return false;
    if (Array.isArray(raw.cn)) {
      ONLINE_FONTS = raw.cn;
      if (Array.isArray(raw.all)) ONLINE_ALL = raw.all.map(a => Array.isArray(a) ? { id: a[0], family: a[1], cn: !!a[2] } : a);
      OF_STATUS.at = raw.at; OF_STATUS.cn = ONLINE_FONTS.length; OF_STATUS.total = ONLINE_ALL.length;
      return ONLINE_FONTS.length > 0;
    }
    if (Array.isArray(raw.list)) { ONLINE_FONTS = raw.list; ONLINE_ALL = raw.list.slice(); OF_STATUS.cn = raw.list.length; return true; }
  } catch (e) { }
  return false;
}
function ofSaveCache(cn, all) {
  ONLINE_FONTS = cn; ONLINE_ALL = all;
  OF_STATUS.at = Date.now(); OF_STATUS.cn = cn.length; OF_STATUS.total = all.length;
  try { localStorage.setItem(ONLINE_CAT_KEY, JSON.stringify({ v: 2, at: Date.now(), cn, all: all.map(f => [f.id, f.family, f.cn ? 1 : 0]) })); } catch (e) { }
}
const OF_FALLBACK = [
  ['noto-sans-sc', 'Noto Sans SC', '思源黑体'], ['noto-serif-sc', 'Noto Serif SC', '思源宋体'],
  ['lxgw-wenkai-tc', 'LXGW WenKai TC', '霞鹜文楷 TC'], ['zcool-xiaowei', 'ZCOOL XiaoWei', '站酷小薇'],
  ['zcool-kuaile', 'ZCOOL KuaiLe', '站酷快乐体'], ['zcool-qingke-huangyou', 'ZCOOL QingKe HuangYou', '站酷庆科黄油体'],
  ['ma-shan-zheng', 'Ma Shan Zheng', '马善政毛笔'], ['long-cang', 'Long Cang', '龙藏手写'],
  ['zhi-mang-xing', 'Zhi Mang Xing', '志莽行书'], ['liu-jian-mao-cao', 'Liu Jian Mao Cao', '柳建毛草'],
  ['noto-sans-mono', 'Noto Sans Mono', '等宽黑体'], ['noto-serif-hk', 'Noto Serif HK', '思源宋体 HK']
].map(([id, family, label]) => ({ id, family, label, cn: true, fallback: /serif/.test(id) ? 'serif' : 'sans-serif' }));

async function loadOnlineFontCatalog(force) {
  if (!ONLINE_FONTS.length && navigator.onLine) { ONLINE_FONTS = OF_FALLBACK.slice(); ONLINE_ALL = OF_FALLBACK.slice(); refreshFontSelect(); }
  if (!force && ofLoadCached()) { refreshFontSelect(); return ONLINE_FONTS; }
  if (!navigator.onLine) return ONLINE_FONTS;
  try {
    const r = await cfFetch('https://api.fontsource.org/v1/fonts', 14000);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const raw = await r.json();
    const all = (raw || []).filter(f => f && f.id && f.family).map(f => {
      const subs = f.subsets || [];
      const cn = subs.some(x => /chinese/.test(x));
      return { id: f.id, family: f.family, cn, label: f.family, fallback: /serif|song|ming|kai/i.test(f.id) ? 'serif' : 'sans-serif' };
    });
    if (!all.length) throw new Error('目录为空');
    const cn = all.filter(f => f.cn);
    ofSaveCache(cn, all);
    OF_STATUS.src = 'fontsource';
    refreshFontSelect();
    return cn;
  } catch (e) {
    refreshFontSelect(); return ONLINE_FONTS;
  }
}

/* 应用一款字体：本机直用，在线先下 */
async function fzApplyFont(family) {
  if (!family || family === '__pick') return;
  if (W_FONTS[family]) { wordCmd(c => c.setFontFamily(W_FONTS[family])); return; }
  const meta = ONLINE_FONTS.find(f => f.family === family) || ONLINE_ALL.find(f => f.family === family);
  if (!meta) { wordCmd(c => c.setFontFamily(family)); return; }
  toast('正在下载「' + (meta.label || family) + '」…', 'info', 2500);
  try {
    const st = await ensureOnlineFont(family);
    wordCmd(c => c.setFontFamily(st));
    toast('「' + (meta.label || family) + '」已就绪，之后可离线使用', 'ok', 2000);
  } catch (e) { toast('字体加载失败：' + e.message, 'err', 3600); }
}

/* 全库字体选择器（可搜索） */
function openFontPicker() {
  if (!ONLINE_ALL.length && navigator.onLine) { toast('正在拉取在线字体目录…', 'info', 1600); loadOnlineFontCatalog().then(() => { }); }
  let kw = '';
  uiModal({
    title: '选择字体', width: 560,
    body: `<div class="fp-stat" id="fpStat"></div><input class="fp-search" id="fpQ" placeholder="搜字体名，中英文都行" autocomplete="off"><div class="fp-list" id="fpList"></div>`,
    buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }]
  });
  const q = document.getElementById('fpQ'), list = document.getElementById('fpList'), stat = document.getElementById('fpStat');
  const paintStat = () => {
    if (!stat) return;
    const total = ONLINE_ALL.length, cn = ONLINE_ALL.filter(f => f.cn).length;
    if (total >= 500) stat.innerHTML = `<b>全库 ${total.toLocaleString()} 款</b><span>中文 ${cn} · 西文 ${total - cn} · 来自 Fontsource</span>`;
    else if (!navigator.onLine) stat.innerHTML = `<b>当前离线</b><span>只显示本机与已下载字体</span>`;
    else stat.innerHTML = `<b>正在拉取字体目录…</b><span>首次约 600KB，拉完缓存 7 天</span><button class="fp-retry" id="fpRetry">重试</button>`;
    const rb = document.getElementById('fpRetry');
    if (rb) rb.onclick = () => { rb.disabled = true; loadOnlineFontCatalog(true).then(() => { paintStat(); draw(); }); };
  };
  let tick = 0;
  const pol = setInterval(() => { tick++; paintStat(); if (tick === 1 || ONLINE_ALL.length >= 500 || tick > 20) draw(); if (tick > 20 || ONLINE_ALL.length >= 500) clearInterval(pol); }, 900);
  const locals = Object.keys(W_FONTS);
  const draw = () => {
    const k = kw.trim().toLowerCase();
    const hitL = k ? locals.filter(f => f.toLowerCase().includes(k)) : locals;
    const src = ONLINE_ALL.length ? ONLINE_ALL : ONLINE_FONTS;
    const hitC = (k ? src.filter(f => f.cn && (f.family + ' ' + (f.label || '') + ' ' + f.id).toLowerCase().includes(k)) : src.filter(f => f.cn)).slice(0, k ? 40 : 30);
    const hitO = k ? src.filter(f => !f.cn && (f.family + ' ' + f.id).toLowerCase().includes(k)).slice(0, 30) : [];
    let html = '';
    if (hitL.length) html += `<div class="fp-grp">本机可用 · ${hitL.length}</div>` + hitL.map(f => `<div class="fp-i" data-f="${esc(f)}" style="font-family:${esc(W_FONTS[f])}">${esc(f)}<em>内置</em></div>`).join('');
    if (hitC.length) html += `<div class="fp-grp">在线中文 · ${(ONLINE_ALL.length ? ONLINE_ALL.filter(f => f.cn).length : ONLINE_FONTS.length)}</div>` + hitC.map(f => `<div class="fp-i" data-f="${esc(f.family)}">${esc(f.label || f.family)}<em>${esc(f.family === (f.label || f.family) ? '选用后下载' : f.family)}</em></div>`).join('');
    if (hitO.length) html += `<div class="fp-grp">在线西文 · 全库 ${ONLINE_ALL.filter(f => !f.cn).length}</div>` + hitO.map(f => `<div class="fp-i" data-f="${esc(f.family)}">${esc(f.family)}<em>选用后下载</em></div>`).join('');
    if (!html) html = `<div class="fp-more">没找到。换个关键词，或确认网络可用。</div>`;
    if (k && (hitL.length + hitC.length + hitO.length) >= 40) html += `<div class="fp-more">还有更多，继续输入缩小范围</div>`;
    list.innerHTML = html;
    list.querySelectorAll('.fp-i').forEach(el => el.onclick = async () => { const f = el.dataset.f; document.querySelectorAll('.mask').forEach(m => m.remove()); await fzApplyFont(f); });
  };
  q.oninput = () => { kw = q.value; draw(); };
  q.focus();
  paintStat();
  draw();
  if (ONLINE_ALL.length < 500 && navigator.onLine) loadOnlineFontCatalog(true).then(() => { paintStat(); draw(); });
}

async function ensureOnlineFont(family) {
  if (W_FONTS[family]) return W_FONTS[family];
  const meta = ONLINE_FONTS.find(f => f.family === family) || ONLINE_ALL.find(f => f.family === family);
  if (!meta) return null;
  if (OF_CACHE[family]) return OF_CACHE[family];
  const bases = ['https://fastly.jsdelivr.net/npm/', 'https://gcore.jsdelivr.net/npm/', 'https://cdn.jsdelivr.net/npm/'];
  for (const b of bases) {
    const href = b + '@fontsource/' + meta.id + '/400.css';
    try {
      const r = await cfFetch(href, 8000); if (!r.ok) throw new Error('HTTP ' + r.status);
      await r.text();
      await new Promise((res, rej) => {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
        l.onload = res; l.onerror = () => { l.remove(); rej(new Error('样式加载失败')); };
        document.head.appendChild(l);
      });
      const stack = `"${meta.family}",${meta.fallback || 'sans-serif'}`;
      W_FONTS[family] = stack; OF_CACHE[family] = stack;
      refreshFontSelect();
      return stack;
    } catch (e) { /* 换下一个镜像 */ }
  }
  throw new Error('在线字体下载失败，请检查网络');
}

/* ---------- 设置 ---------- */
const AI_PROVIDERS = [
  { name: 'OpenAI', base: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { name: 'DeepSeek 深度求索', base: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
  { name: '通义千问（阿里云百炼）', base: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { name: 'Kimi 月之暗面', base: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { name: '智谱 GLM', base: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  { name: '硅基流动 SiliconFlow', base: 'https://api.siliconflow.cn/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
  { name: '本地 Ollama', base: 'http://localhost:11434/v1', model: 'qwen2.5' }
];
function openSettings() {
  const c = aiCfg();
  const offline = location.protocol === 'file:';
  const body = `<div class="set-sec">
      <h4>${ic('wand')}AI 助手（可选 · 需联网）</h4>
      <p>兼容 OpenAI 接口格式的服务均可：OpenAI、DeepSeek、通义千问、Kimi、智谱、硅基流动、Ollama 本地模型等。密钥只保存在此浏览器的本机存储中，不会发往除你填写的服务地址以外的任何地方。</p>
      <div class="field"><label>服务商（选一个自动填好地址与模型，也可手动改）</label><select class="inp" id="setAiPreset">${AI_PROVIDERS.map(p => `<option value="${esc(p.base)}|${esc(p.model)}">${esc(p.name)} · ${esc(p.model)}</option>`).join('')}<option value="|">自定义</option></select></div>
      <div class="field" style="margin-top:10px"><label>Base URL（接口地址）</label><input class="inp" id="setAiBase" placeholder="https://api.openai.com/v1" value="${esc(c.baseUrl)}"></div>
      <div class="set-2" style="margin-top:10px"><div class="field"><label>模型名称</label><input class="inp" id="setAiModel" placeholder="gpt-4o-mini / deepseek-chat" value="${esc(c.model)}"></div><div class="field"><label>API Key（密钥）</label><input class="inp" id="setAiKey" type="password" autocomplete="off" placeholder="sk-…" value="${esc(c.key)}"></div></div>
      <div class="field" style="margin-top:10px"><label>创意程度 temperature（0–1，越低越严谨）</label><input class="inp" id="setAiTemp" type="number" min="0" max="1" step="0.1" value="${esc(String(c.temp))}"></div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="btn sm" id="setAiTest">${ic('png')}测试连接</button><span id="setAiMsg" style="font-size:12px;color:var(--ink-3);align-self:center"></span></div>
      <div style="margin-top:8px;font-size:11.5px;color:var(--ink-3);line-height:1.7">常见地址：DeepSeek <code>https://api.deepseek.com/v1</code>；通义千问 <code>https://dashscope.aliyuncs.com/compatible-mode/v1</code>；Kimi <code>https://api.moonshot.cn/v1</code>；本地 Ollama <code>http://localhost:11434/v1</code>。若提示跨域拦截，说明该服务商不允许网页直连，可换用支持浏览器直连的服务。</div>
    </div>
    <div class="set-sec">
      <h4>${ic('download')}云字体库（可选 · 下载后离线可用）</h4>
      <p>内置 4 款中文常用字体全部离线。联网时，文字文档的字体下拉框里会直接出现整个在线字体库——选中哪一款就只下哪一款，下载过的会存进本机，断网也能继续用。</p>
      <button class="btn sm" id="setCloud">${ic('palette')}打开云字体库</button>
    </div>
    <div class="set-sec">
      <h4>${ic('layers')}缓存与离线</h4>
      <p id="setCacheState">当前以${offline ? '本地文件方式打开，整个应用已完整内嵌在本文件中，断网可离线使用全部离线功能' : '网页方式访问，首次加载后浏览器会自动缓存页面资源，第二次打开更快，断网也可继续使用'}。AI 助手与云字体下载属于可选联网功能。</p>
      <div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn sm" id="setClear">${ic('trash')}清理离线缓存</button><button class="btn sm" id="setAbout">${ic('info')}关于与开源引擎</button></div>
      <span id="setCacheMsg" style="font-size:12px;color:var(--ink-3)"></span>
    </div>`;
  const m = uiModal({ title: '设置', width: 620, body, buttons: [{ text: '取消', onClick: c2 => c2() }, { text: '保存设置', cls: 'primary', onClick: (close, b) => {
    const t = parseFloat($('#setAiTemp', b).value); aiSaveCfg({ baseUrl: $('#setAiBase', b).value.trim() || 'https://api.openai.com/v1', key: $('#setAiKey', b).value.trim(), model: $('#setAiModel', b).value.trim() || 'gpt-4o-mini', temp: isNaN(t) ? 0.4 : clamp(t, 0, 1) });
    toast('设置已保存到本机', 'ok', 1600); close();
  } }] });
  const b = m.body;
  const preset = $('#setAiPreset', b);
  if (preset) {
    const cur = AI_PROVIDERS.find(p => p.base === c.baseUrl);
    preset.value = cur ? cur.base + '|' + cur.model : '|';
    preset.onchange = () => {
      const [base, model] = preset.value.split('|');
      if (base) { $('#setAiBase', b).value = base; $('#setAiModel', b).value = model; }
    };
  }
  $('#setAiTest', b).onclick = async () => {
    const msg = $('#setAiMsg', b); msg.textContent = '正在连接…'; msg.style.color = 'var(--ink-3)';
    const cfg = { baseUrl: $('#setAiBase', b).value.trim(), key: $('#setAiKey', b).value.trim(), model: $('#setAiModel', b).value.trim() || 'gpt-4o-mini' };
    if (!cfg.key) { msg.textContent = '请先填写 API Key'; msg.style.color = '#B5432F'; return; }
    const t0 = performance.now();
    try { const r = await aiRequest([{ role: 'user', content: '回复两个字：可用' }], { cfg }); msg.textContent = '✓ 连接成功（' + ((performance.now() - t0) / 1000).toFixed(1) + 's）：' + r.slice(0, 24); msg.style.color = '#2E6A4E'; }
    catch (e) { msg.textContent = '✗ ' + e.message; msg.style.color = '#B5432F'; }
  };
  $('#setCloud', b).onclick = () => openCloudFonts();
  $('#setAbout', b).onclick = () => { m.close(); renderAbout(); };
  $('#setClear', b).onclick = async () => {
    const msg = $('#setCacheMsg', b); msg.textContent = '正在清理…';
    try {
      if (window.caches) { for (const k of await caches.keys()) await caches.delete(k); }
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) { for (const r of await navigator.serviceWorker.getRegistrations()) { try { await r.unregister(); } catch (e) { } } }
      msg.textContent = '✓ 已清理离线缓存，刷新页面后将重新下载（内置字体与工具不受影响）';
    } catch (e) { msg.textContent = '清理失败：' + e.message; }
  };
}
act('app.settings', () => openSettings());

/* ---------- 云字体库 ---------- */
const CLOUD_FONTS = [
  { family: 'Ma Shan Zheng', key: '马善政毛笔楷书', pkg: '@fontsource/ma-shan-zheng', ver: '5.3.2', css: 'chinese-simplified-400.css', desc: '毛笔书法 · 标题与海报', fallback: 'cursive' },
  { family: 'ZCOOL XiaoWei', key: '站酷小薇体', pkg: '@fontsource/zcool-xiaowei', ver: '5.3.1', css: 'chinese-simplified-400.css', desc: '纤细优雅 · 文艺标题', fallback: 'serif' },
  { family: 'Long Cang', key: '龙藏手写体', pkg: '@fontsource/long-cang', ver: '5.3.1', css: 'chinese-simplified-400.css', desc: '硬笔手写 · 随笔手账', fallback: 'cursive' },
  { family: 'Zhi Mang Xing', key: '志莽行书', pkg: '@fontsource/zhi-mang-xing', ver: '5.3.1', css: 'chinese-simplified-400.css', desc: '行书 · 古风题字', fallback: 'cursive' }
];
function idbOpen() { return new Promise((res, rej) => { const r = indexedDB.open('wps-cloud-fonts', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('fonts')) r.result.createObjectStore('fonts'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
async function idbPut(k, v) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('fonts', 'readwrite'); tx.objectStore('fonts').put(v, k); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); rej(tx.error); }; }); }
async function idbGet(k) { const db = await idbOpen(); return new Promise((res, rej) => { const rq = db.transaction('fonts', 'readonly').objectStore('fonts').get(k); rq.onsuccess = () => { db.close(); res(rq.result); }; rq.onerror = () => { db.close(); rej(rq.error); }; }); }
async function idbDel(k) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction('fonts', 'readwrite'); tx.objectStore('fonts').delete(k); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => { db.close(); rej(tx.error); }; }); }
function u8ToB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
function b64ToU8(b64) { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
const CFONT_KEY = 'wps.cloudfonts.v1';
function cfList() { try { return JSON.parse(localStorage.getItem(CFONT_KEY) || '[]'); } catch (e) { return []; } }
function cfSave(list) { try { localStorage.setItem(CFONT_KEY, JSON.stringify(list)); } catch (e) { } }
async function cfRegister(family, buf) { const ff = new FontFace(family, buf.buffer ? buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) : buf); await ff.load(); document.fonts.add(ff); }
async function cfInstall(meta, buf, persist = true) {
  await cfRegister(meta.family, buf);
  W_FONTS[meta.key] = `"${meta.family}",${meta.fallback || 'serif'}`;
  if (persist) { await idbPut(meta.family, { name: meta.key, family: meta.family, fallback: meta.fallback, b64: u8ToB64(new Uint8Array(buf)) }); const l = cfList(); if (!l.find(x => x.family === meta.family)) { l.push({ family: meta.family, key: meta.key, name: meta.name || meta.key, fallback: meta.fallback }); cfSave(l); } }
  refreshFontSelect();
}
async function cfFetch(url, ms = 25000) {
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try { return await fetch(url, { signal: ctrl.signal }); } finally { clearTimeout(t); }
}
async function cfDownload(meta) {
  const mirrors = ['https://fastly.jsdelivr.net/npm/', 'https://gcore.jsdelivr.net/npm/', 'https://cdn.jsdelivr.net/npm/'];
  let lastErr = null;
  for (const base of mirrors) {
    const cssUrl = base + meta.pkg + '@' + meta.ver + '/' + meta.css;
    try {
      const r = await cfFetch(cssUrl, 15000); if (!r.ok) throw new Error('样式 HTTP ' + r.status);
      const css = await r.text(); const mm = css.match(/url\(([^)]+\.woff2)\)/); if (!mm) throw new Error('未找到字体文件地址');
      const u = new URL(mm[1].replace(/^['"]|['"]$/g, ''), cssUrl).href;
      const rf = await cfFetch(u, 90000); if (!rf.ok) throw new Error('字体 HTTP ' + rf.status);
      const buf = await rf.arrayBuffer(); if (buf.byteLength < 1024) throw new Error('字体文件异常');
      await cfInstall(meta, buf, true); return buf.byteLength;
    } catch (e) { lastErr = e; }
  }
  throw new Error((lastErr && lastErr.message) || '网络不可达');
}
async function restoreCloudFonts() {
  const l = cfList(); const keep = [];
  for (const item of l) {
    try { const rec = await idbGet(item.family); if (!rec) continue; await cfRegister(item.family, b64ToU8(rec.b64)); W_FONTS[item.key] = `"${item.family}",${item.fallback || 'serif'}`; keep.push(item); }
    catch (e) { console.warn('云字体恢复失败', item.family, e); }
  }
  if (keep.length !== l.length) cfSave(keep);
  refreshFontSelect();
}
function openCloudFonts() {
  const installed = cfList();
  const rows = CLOUD_FONTS.map(f => `<div class="font-row" data-fam="${f.family}"><div class="fn"><b>${esc(f.key)}</b><span>${esc(f.desc)} · ${f.pkg.split('/')[1]}</span></div><div class="fprev" style="font-family:'${f.family}',${f.fallback}">永字八法 Aa</div><button class="btn sm" data-cf="${f.family}">${installed.find(x => x.family === f.family) ? '移除' : '下载'}</button></div>`).join('');
  const custom = installed.filter(x => !CLOUD_FONTS.find(f => f.family === x.family));
  const body = `<div class="set-sec"><p style="margin:0 0 4px">以下字体来自开源字体项目（SIL OFL 等许可），通过网络从 jsDelivr 下载一次后加密存入本机 IndexedDB，之后断网也能继续使用。下载失败通常是网络不可达，请稍后重试。</p></div>
  <div id="cfRows">${rows}${custom.map(x => `<div class="font-row" data-fam="${x.family}"><div class="fn"><b>${esc(x.name || x.key)}</b><span>本地上传的字体</span></div><div class="fprev" style="font-family:'${x.family}',serif">永字八法 Aa</div><button class="btn sm" data-cf="${x.family}">移除</button></div>`).join('')}</div>
  <div class="set-sec" style="margin-top:12px;border-top:1px solid var(--line-3);padding-top:14px"><h4>${ic('upload')}上传本地字体文件</h4><p>支持 TTF / OTF / WOFF / WOFF2，完全离线注册并保存在本机。</p><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><input class="inp" id="cfName" placeholder="字体显示名称" style="flex:1;min-width:140px"><button class="btn sm" id="cfUp">${ic('folder')}选择字体文件</button><input type="file" id="cfFile" accept=".ttf,.otf,.woff,.woff2" hidden><span id="cfMsg" style="font-size:12px;color:var(--ink-3)"></span></div></div>`;
  const m = uiModal({ title: '云字体库', width: 620, body, buttons: [{ text: '完成', cls: 'primary', onClick: c => { c(); refreshFontSelect(); } }] });
  const b = m.body; const msg = $('#cfMsg', b);
  b.addEventListener('click', async e => {
    const btn = e.target.closest('[data-cf]'); if (!btn) return; const fam = btn.dataset.cf;
    const meta = CLOUD_FONTS.find(f => f.family === fam) || custom.find(x => x.family === fam) || { family: fam, key: fam };
    if (btn.textContent.trim() === '移除') {
      await idbDel(fam); cfSave(cfList().filter(x => x.family !== fam)); delete W_FONTS[meta.key]; refreshFontSelect(); btn.textContent = '下载'; toast('已移除字体：' + (meta.key || fam), 'ok', 1500); return;
    }
    btn.disabled = true; btn.textContent = '下载中…';
    try { const size = await cfDownload(meta); btn.textContent = '移除'; toast('「' + meta.key + '」已下载（' + fmtBytes(size) + '），离线可用，可在文字文档的字体下拉框中选择', 'ok', 3000); }
    catch (err) { console.error(err); btn.disabled = false; btn.textContent = '重试'; msg.textContent = '下载失败：' + err.message; msg.style.color = '#B5432F'; }
  });
  $('#cfUp', b).onclick = () => $('#cfFile', b).click();
  $('#cfFile', b).onchange = async e => {
    const f = e.target.files[0]; if (!f) return; const nm = ($('#cfName', b).value.trim()) || baseName(f.name).slice(0, 14);
    try { const buf = await f.arrayBuffer(); const fam = 'WPSU_' + uid('f'); await cfRegister(fam, buf); W_FONTS[nm] = `"${fam}",serif`; await idbPut(fam, { name: nm, family: fam, fallback: 'serif', b64: u8ToB64(new Uint8Array(buf)) }); const l = cfList(); l.push({ family: fam, key: nm, name: nm, fallback: 'serif', custom: true }); cfSave(l); toast('字体「' + nm + '」已导入并离线保存', 'ok', 2200); m.close(); openCloudFonts(); }
    catch (err) { console.error(err); msg.textContent = '导入失败：' + err.message; msg.style.color = '#B5432F'; }
  };
}
act('app.cloudFonts', () => openCloudFonts());

/* ---------- Service Worker 注册（HTTP/HTTPS 部署时加速二次加载并支持断网） ---------- */
function registerWpsCache() {
  if (!('serviceWorker' in navigator)) return;
  if (!/^https?:$/.test(location.protocol)) return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    // 首次加载完成即把当前页面存入离线缓存：第二次打开直接命中缓存，之后断网也能打开
    const cachePage = () => { try { caches.open('wps-offline-v1').then(c => c.add(new Request(location.href.split('#')[0])).catch(() => { })).catch(() => { }); } catch (e) { } };
    if (navigator.serviceWorker.controller) cachePage();
    else navigator.serviceWorker.addEventListener('controllerchange', cachePage, { once: true });
    if (reg && reg.active) setTimeout(() => { caches.open('wps-offline-v1').then(async c => { const hit = await c.match(location.href.split('#')[0]); if (!hit) cachePage(); }).catch(() => { }); }, 1200);
  }).catch(() => { /* 未放置 sw.js 时静默降级为浏览器 HTTP 缓存 */ });
}
restoreCloudFonts();
registerWpsCache();

/* ============ AI 侧边对话框 ============ */
const AI_SIDE = { msgs: [], busy: false, inited: false };

function aipEl() { return $('#aiPanel'); }
function aipScroll() { const b = $('#aipBody'); if (b) b.scrollTop = b.scrollHeight; }

function aipEmptyHtml() {
  const c = aiCfg();
  const ready = !!(c.key && c.baseUrl);
  return `<div class="aip-empty"><b>${ready ? '它在。问吧。' : '先给它一个接口'}</b>${ready
    ? '选一段文字，或者直接把问题打出来。<br>结果可以一键写回文档。'
    : 'AI 需要你自己填一个 OpenAI 兼容接口。<br>密钥只存在这台机器上。'}<div style="margin-top:14px"><button class="btn sm" data-aip="cfg">${ic('settings')}${ready ? '修改接口' : '填写接口'}</button></div></div>`;
}

function aipRender() {
  const body = $('#aipBody'); if (!body) return;
  if (!AI_SIDE.msgs.length) { body.innerHTML = aipEmptyHtml(); return; }
  body.innerHTML = AI_SIDE.msgs.map(m => {
    if (m.role === 'user') return `<div class="aip-msg me"><div class="aip-bub">${esc(m.content)}</div></div>`;
    return `<div class="aip-msg"><div class="aip-bub">${m.pending ? '<span class="aip-think"><i></i><i></i><i></i></span>' : esc(m.content)}</div>${m.pending ? '' : `<div class="aip-acts"><button data-aip="copy" data-i="${m.i}">复制</button><button data-aip="insert" data-i="${m.i}">写进文档</button><button data-aip="replace" data-i="${m.i}">替换选中</button><button data-aip="again" data-i="${m.i}">重说</button></div>`}</div>`;
  }).join('');
  aipScroll();
}

function aipPush(role, content, extra) {
  const m = Object.assign({ role, content, i: AI_SIDE.msgs.length }, extra || {});
  AI_SIDE.msgs.push(m); return m;
}

function openAiPanel() {
  const el = aipEl(); if (!el) return;
  el.hidden = false;
  requestAnimationFrame(() => { el.dataset.open = '1'; });
  if (!AI_SIDE.inited) { AI_SIDE.inited = true; aipRender(); }
  const c = aiCfg();
  const sub = $('#aipModel'); if (sub) sub.textContent = c.key ? (c.model || '') : '未配置';
  const inp = $('#aipInput'); if (inp) setTimeout(() => inp.focus(), 320);
  aipChips();
  document.body.dataset.ai = '1';
}

function closeAiPanel() {
  const el = aipEl(); if (!el) return;
  el.dataset.open = '0';
  setTimeout(() => { if (el.dataset.open !== '1') el.hidden = true; }, 320);
  delete document.body.dataset.ai;
}

function aipToggle() { const el = aipEl(); if (el && el.dataset.open === '1') closeAiPanel(); else openAiPanel(); }
act('app.aiPanel', () => aipToggle());

const AI_CHIPS = [
  { t: '总结当前文档', p: '把当前文档的内容总结成 5 条要点，每条一行。' },
  { t: '润色选中', p: '__SEL__请润色我选中的这段文字，保持原意，让它更顺、更有节奏。只输出润色后的文字。' },
  { t: '翻成英文', p: '__SEL__把这段文字翻译成地道的英文，只输出译文。' },
  { t: '挑毛病', p: '__SEL__以严格编辑的角度指出这段文字的问题：逻辑、用词、标点、冗余，逐条列出。' },
  { t: '写个提纲', p: '根据当前文档的主题，给我一个更清晰的三级提纲。' }
];
function aipChips() {
  const box = $('#aipChips'); if (!box) return;
  box.innerHTML = AI_CHIPS.map((c, i) => `<button data-chip="${i}">${esc(c.t)}</button>`).join('');
}

function aipSelText() {
  if (typeof wordEd !== 'function') return '';
  const ed = wordEd(); if (!ed) return '';
  try { const { from, to } = ed.state.selection; if (from === to) return ''; return ed.state.doc.textBetween(from, to, '\n').trim(); } catch (e) { return ''; }
}
function aipDocText() {
  if (typeof wordEd !== 'function') return '';
  const ed = wordEd(); if (!ed) return '';
  try { return ed.getText().trim(); } catch (e) { return ''; }
}

async function aiStream(messages, onDelta) {
  const cfg = aiCfg();
  if (!cfg.key || !cfg.baseUrl) throw new Error('NO_KEY');
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 120000);
  try {
    const res = await fetch(aiChatUrl(cfg.baseUrl), {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + cfg.key.trim() },
      body: JSON.stringify({ model: cfg.model || 'gpt-4o-mini', temperature: +(cfg.temp ?? 0.4), stream: true, messages })
    });
    if (!res.ok) { const raw = await res.text(); throw new Error('HTTP ' + res.status + '：' + raw.slice(0, 180)); }
    if (!res.body || !res.body.getReader) { const txt = await res.text(); const j = JSON.parse(txt); const c = j.choices?.[0]?.message?.content || ''; onDelta(c, c); return c; }
    const reader = res.body.getReader(); const dec = new TextDecoder();
    let buf = '', full = '';
    while (true) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, idx).trim(); buf = buf.slice(idx + 1);
        if (!line || !line.startsWith('data:')) continue;
        const d = line.slice(5).trim();
        if (d === '[DONE]') return full;
        try { const j = JSON.parse(d); const t = (j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content) || ''; if (t) { full += t; onDelta(t, full); } } catch (e) { }
      }
    }
    return full;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('请求超时（120 秒）');
    if (e instanceof TypeError) throw new Error('网络被拦截：断网、域名不可达，或该服务不允许网页直连（CORS）');
    throw e;
  } finally { clearTimeout(timer); }
}

async function aipSend(text) {
  if (AI_SIDE.busy) return;
  const t = String(text || '').trim(); if (!t) return;
  const cfg = aiCfg();
  if (!cfg.key || !cfg.baseUrl) { toast('先填写 AI 接口', 'info', 2000); openSettings(); return; }
  const inp = $('#aipInput'); if (inp) { inp.value = ''; inp.style.height = 'auto'; }

  const sel = aipSelText();
  const docTxt = aipDocText();
  const isTask = t.startsWith('__SEL__');
  let content = isTask ? t.replace('__SEL__', '') : t;
  if (isTask && sel) content = content + '\n\n【选中的文字】\n' + sel;
  else if (isTask && !sel) content = content + '\n\n（用户没有选中文字，请提示他先选一段）';
  if (/当前文档/.test(content) && docTxt) content += '\n\n【当前文档】\n' + docTxt.slice(0, 12000);

  aipPush('user', isTask ? (sel ? '（针对选中 ' + sel.length + ' 字）' + t.replace('__SEL__', '') : t.replace('__SEL__', '')) : t);
  const pend = aipPush('assistant', '', { pending: true });
  AI_SIDE.busy = true; aipRender();
  const sendBtn = $('#aipSend'); if (sendBtn) sendBtn.disabled = true;
  const bubble = () => { const list = $$('#aipBody .aip-msg'); const last = list[list.length - 1]; return last ? $('.aip-bub', last) : null; };

  const payload = [{ role: 'system', content: '你是一位严谨、克制的中文写作与技术助手。回答直接给结论，需要步骤时给编号步骤；不要客套，不要重复用户的话。输出使用纯文本，可用简单换行，不要 Markdown 表格。' }]
    .concat(AI_SIDE.msgs.filter(m => !m.pending).slice(-9).map(m => ({ role: m.role, content: m.content })));

  try {
    let acc = '';
    const full = await aiStream(payload, (d, all) => {
      acc = all; pend.pending = false; pend.content = all;
      const b = bubble(); if (b) { b.textContent = all; aipScroll(); }
    });
    pend.pending = false; pend.content = (full || acc || '').trim() || '（没有返回内容）';
    aipRender();
  } catch (e) {
    pend.pending = false;
    pend.content = e.message === 'NO_KEY' ? '还没填接口。' : '出错了：' + e.message;
    aipRender();
  } finally {
    AI_SIDE.busy = false; if (sendBtn) sendBtn.disabled = false; aipScroll();
  }
}

/* 侧栏事件（一次绑定） */
(function bindAiPanel() {
  const el = aipEl(); if (!el) return;
  el.addEventListener('click', async e => {
    const chip = e.target.closest('[data-chip]');
    if (chip) { const c = AI_CHIPS[+chip.dataset.chip]; if (c) aipSend(c.p); return; }
    const cfgBtn = e.target.closest('[data-aip="cfg"]'); if (cfgBtn) { openSettings(); return; }
    const b = e.target.closest('[data-aip]'); if (!b) return;
    const act2 = b.dataset.aip, i = +b.dataset.i, msg = AI_SIDE.msgs[i];
    if (!msg) return;
    if (act2 === 'copy') { try { await navigator.clipboard.writeText(msg.content); toast('已复制', 'ok', 1300); } catch (er) { toast('复制失败，请手动选择', 'err'); } }
    if (act2 === 'insert') { aipWriteDoc(msg.content, false); }
    if (act2 === 'replace') { aipWriteDoc(msg.content, true); }
    if (act2 === 'again') {
      const prev = AI_SIDE.msgs[i - 1]; if (!prev || prev.role !== 'user') return;
      AI_SIDE.msgs.splice(i - 1, 2); aipSend(prev.content.startsWith('（针对选中') ? prev.content.replace(/^（针对选中[^）]*）/, '') : prev.content);
    }
  });
  const send = $('#aipSend'); if (send) send.onclick = () => aipSend($('#aipInput').value);
  const inp = $('#aipInput');
  if (inp) {
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); aipSend(inp.value); }
    });
    inp.addEventListener('input', () => { inp.style.height = 'auto'; inp.style.height = Math.min(120, inp.scrollHeight) + 'px'; });
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && el.dataset.open === '1') { e.stopPropagation(); closeAiPanel(); } }, true);
})();

function aipWriteDoc(text, replaceSel) {
  if (typeof wordEd !== 'function' || !wordEd()) { toast('先打开一个文字文档', 'info', 2000); return; }
  const ed = wordEd(); const { from, to } = ed.state.selection;
  const html = text.split(/\n{1,}/).map(line => '<p>' + esc(line) + '</p>').join('');
  if (replaceSel) {
    if (from === to) { ed.chain().focus().insertContentAt(from, html).run(); }
    else { ed.chain().focus().insertContentAt({ from, to }, html).run(); }
  } else {
    const end = ed.state.doc.content.size;
    ed.chain().focus().insertContentAt(end, html).run();
  }
  W.dirty = true;
  if (typeof wordUpdateStat === 'function') wordUpdateStat();
  toast('已写入文档', 'ok', 1500);
}

/* 联网时后台拉一次在线字体目录 */
if (navigator.onLine) setTimeout(() => { loadOnlineFontCatalog().catch(() => { }); }, 2600);
window.addEventListener('online', () => { loadOnlineFontCatalog().catch(() => { }); });
