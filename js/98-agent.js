/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* =========================================================
   98-agent.js · 对外 Agent 接口
   window.FangcunAgent.*   +   postMessage RPC 桥
   ========================================================= */
const FZ_AGENT_VER = '1.0.0';
const FZ_AGENT_EVT = { change: [], open: [] };

function fzAgentEmit(name, payload) { (FZ_AGENT_EVT[name] || []).forEach(fn => { try { fn(payload); } catch (e) { } }); }

function fzAgentStatus() {
  let ai = false;
  try { ai = !!aiCfg().key; } catch (e) { }
  return {
    ok: true, app: '方寸', version: FZ_AGENT_VER,
    module: App.cur, title: (MODS[App.cur] || {}).title || '',
    tabs: (App.tabs || []).slice(), chars: fzDocText().length,
    aiReady: ai, at: Date.now()
  };
}

function fzAgentRun(action, arg) {
  const el = document.querySelector(`[data-act="${action}"]`);
  if (!el) throw new Error('找不到动作：' + action);
  el.click();
  return { ok: true, action, arg: arg === undefined ? null : arg };
}

function fzAgentOpen(mod) {
  if (!MODS[mod]) throw new Error('未知模块：' + mod);
  switchMod(mod);
  fzAgentEmit('open', { module: mod });
  return { ok: true, module: mod };
}

function fzAgentTabs() {
  return (App.tabs || []).map(id => ({ id, title: (MODS[id] || {}).tabTitle || (MODS[id] || {}).title || id, active: id === App.cur }));
}

/* 统一方法表 */
async function fzAgentCall(method, params) {
  params = params || {};
  switch (method) {
    case 'status': return fzAgentStatus();
    case 'text': return { text: fzDocText() };
    case 'html': return { html: fzDocHtml() };
    case 'setHtml':
      if (!fzSetHtml(String(params.html || ''))) throw new Error('当前文档不支持写入');
      fzAgentEmit('change', { kind: 'set' }); return { ok: true };
    case 'append':
      if (!fzAppendHtml(String(params.html || params.text || ''))) throw new Error('当前文档不支持追加');
      fzAgentEmit('change', { kind: 'append' }); return { ok: true };
    case 'replaceAll': {
      const n = fzReplaceAll(String(params.find || ''), String(params.replace || ''));
      fzAgentEmit('change', { kind: 'replace', count: n });
      return { ok: true, count: n };
    }
    case 'select': return { text: (function () { const w = fzWordEditor(); if (!w) return ''; const s = w.state.selection; return w.state.doc.textBetween(s.from, s.to, '\n'); })() };
    case 'run': return fzAgentRun(String(params.action || ''), params.arg);
    case 'open': return fzAgentOpen(String(params.module || 'word'));
    case 'tabs': return { tabs: fzAgentTabs() };
    case 'export': return fzAgentRun('word.' + String(params.format || 'pdf'));
    case 'macro': {
      const list = fzMacros();
      const m = list.find(x => x.id === params.id || x.name === params.name);
      if (!m) throw new Error('没有这个宏');
      fzRunMacro(m.code, m.name); return { ok: true, ran: m.name };
    }
    case 'macros': return { macros: fzMacros().map(m => ({ id: m.id, name: m.name, desc: m.desc || '' })) };
    case 'audit': return fzAudit();
    case 'dupcheck': return fzDupCheck(String(params.text || ''));
    case 'ask': {
      if (!aiCfg().key) throw new Error('AI 未配置密钥');
      const r = await aiRequest([{ role: 'system', content: '你是方寸文档助手。' }, { role: 'user', content: String(params.prompt || '') }]);
      return { answer: r };
    }
    default: throw new Error('未知方法：' + method);
  }
}

/* ---------- 对外暴露 ---------- */
window.FangcunAgent = {
  version: FZ_AGENT_VER,
  status: fzAgentStatus,
  text: () => fzDocText(),
  html: () => fzDocHtml(),
  setHtml: h => fzSetHtml(h),
  append: h => fzAppendHtml(h),
  replaceAll: (a, b) => fzReplaceAll(a, b),
  run: fzAgentRun,
  open: fzAgentOpen,
  tabs: fzAgentTabs,
  call: fzAgentCall,
  on(evt, fn) { (FZ_AGENT_EVT[evt] = FZ_AGENT_EVT[evt] || []).push(fn); return () => { FZ_AGENT_EVT[evt] = FZ_AGENT_EVT[evt].filter(f => f !== fn); }; }
};

/* ---------- postMessage RPC（给 iframe / 宿主页 / 自动化脚本） ---------- */
window.addEventListener('message', async ev => {
  const d = ev.data;
  if (!d || d.__fangcun !== 1) return;
  const reply = { __fangcun: 1, id: d.id === undefined ? null : d.id };
  try {
    reply.result = await fzAgentCall(String(d.method || ''), d.params);
  } catch (err) {
    reply.error = { message: String((err && err.message) || err) };
  }
  try { (ev.source || window).postMessage(reply, ev.origin && ev.origin !== 'null' ? ev.origin : '*'); } catch (e) { }
});

/* ---------- 变更轮询（给外部监听用，不侵入编辑器） ---------- */
(function fzAgentWatch() {
  let last = '';
  setInterval(() => {
    if (App.cur !== 'word') return;
    const t = fzDocText();
    if (t !== last) { last = t; fzAgentEmit('change', { kind: 'input', chars: t.length }); }
  }, 900);
})();
