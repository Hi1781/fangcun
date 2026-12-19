/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* =========================================================
   96-macro.js · 文档通用读写 · 宏 · 修订记录（版本快照 + 差异）
   ========================================================= */
const FZ_UI = { macroKey: 'fz.macros.v1', revMax: 40 };

function fzWordEditor() { return (typeof wordEditor !== 'undefined' && wordEditor) ? wordEditor : null; }

function fzDocText() {
  const w = fzWordEditor();
  if (App.cur === 'word' && w) return w.getText();
  if (App.cur === 'sheet' && typeof XL !== 'undefined' && XL.wb) {
    const ws = XL.wb.Sheets[XL.wb.SheetNames[XL.idx || 0]];
    return ws ? XLSX.utils.sheet_to_csv(ws) : '';
  }
  if (App.cur === 'slide' && typeof SL !== 'undefined' && SL.deck) {
    return (SL.deck.slides || []).map((s, i) => `[第 ${i + 1} 页] ` + (s.items || []).map(t => t.text || '').join(' ')).join('\n');
  }
  const el = document.querySelector('.mod.on .ProseMirror, .mod.on textarea');
  return el ? (el.innerText || el.value || '') : '';
}

function fzDocHtml() {
  const w = fzWordEditor();
  if (App.cur === 'word' && w) return w.getHTML();
  return '<p>' + esc(fzDocText()).replace(/\n/g, '<br>') + '</p>';
}

function fzSetHtml(html) {
  const w = fzWordEditor();
  if (App.cur === 'word' && w) {
    w.commands.setContent(html || '<p></p>', false);
    try { wordUpdateStat && wordUpdateStat(); } catch (e) { }
    return true;
  }
  return false;
}

function fzAppendHtml(html) {
  const w = fzWordEditor();
  if (App.cur === 'word' && w) {
    const end = w.state.doc.content.size;
    w.chain().focus().insertContentAt(end, html || '').run();
    try { wordUpdateStat && wordUpdateStat(); } catch (e) { }
    return true;
  }
  return false;
}

function fzReplaceAll(find, rep) {
  const w = fzWordEditor();
  if (App.cur !== 'word' || !w) { toast('替换仅支持文字文档', 'info', 1800); return 0; }
  const { state } = w; let n = 0;
  let tr = state.tr;
  const pos = [];
  state.doc.descendants((node, p) => {
    if (!node.isText) return;
    let idx = node.text.indexOf(find);
    while (idx > -1) { pos.push({ from: p + idx, to: p + idx + find.length }); idx = node.text.indexOf(find, idx + find.length); }
  });
  for (let i = pos.length - 1; i >= 0; i--) { tr = tr.insertText(rep, pos[i].from, pos[i].to); n++; }
  if (n) w.view.dispatch(tr);
  return n;
}

/* ---------- 宏 ---------- */
const MACRO_BUILTIN = [
  {
    id: 'tidy', name: '清理空行与行尾空格', desc: '把连续空段压成一段',
    code: `const t = api.text().replace(/[ \\t]+$/gm, '').replace(/\\n{3,}/g, '\\n\\n');\nconst ps = t.split(/\\n{2,}/).filter(Boolean).map(x => '<p>' + x.replace(/\\n/g, '<br>') + '</p>').join('');\napi.set(ps);\napi.toast('已清理 ' + t.length + ' 字');`
  },
  {
    id: 'numbering', name: '给标题自动编号', desc: '一、二、三…',
    code: `const CN = ['一','二','三','四','五','六','七','八','九','十'];\nconst hs = api.headings();\nconst map = {};let c = 0;\nconst html = api.html().replace(/<(h2)([^>]*)>([\\s\\S]*?)<\\/h2>/g, (m, tag, attr, inner) => {\n  c++; const t = inner.replace(/^[一二三四五六七八九十]+、\\s*/, '');\n  return '<h2' + attr + '>' + (CN[c-1] || c) + '、' + t + '</h2>';\n});\napi.set(html);\napi.toast('已编号 ' + c + ' 个二级标题');`
  },
  {
    id: 'toc', name: '按标题生成目录', desc: '插在文首',
    code: `const hs = api.headings();\nif (!hs.length) { api.toast('没有找到标题'); return; }\nconst list = hs.map((h, i) => '<p style="margin:2px 0">' + '　'.repeat(Math.max(0, h.level - 1)) + (i + 1) + '. ' + h.text + '</p>').join('');\napi.set('<h2>目录</h2>' + list + '<hr>' + api.html());\napi.toast('目录已生成');`
  },
  {
    id: 'quote', name: '整体套成引文格式', desc: '每段加左侧竖线',
    code: `const html = api.html().replace(/<p>/g, '<p style="border-left:3px solid #B84A2E;padding-left:12px;color:#4A4640">');\napi.set(html);\napi.toast('已套用引文样式');`
  },
  {
    id: 'stat', name: '出字数报表', desc: '段数 / 字数 / 标题数',
    code: `const t = api.text();\nconst ps = (api.html().match(/<p[ >]/g) || []).length;\nconst hs = api.headings().length;\napi.toast('段落 ' + ps + ' · 字数 ' + t.replace(/\\s/g, '').length + ' · 标题 ' + hs, 'info', 3200);`
  }
];

function fzMacros() {
  let mine = [];
  try { mine = JSON.parse(localStorage.getItem(FZ_UI.macroKey) || '[]'); } catch (e) { mine = []; }
  return MACRO_BUILTIN.concat(mine);
}

function fzSaveMacros(list) { try { localStorage.setItem(FZ_UI.macroKey, JSON.stringify(list)); } catch (e) { } }

function fzRunMacro(code, name) {
  const api = {
    text: fzDocText, html: fzDocHtml, set: fzSetHtml, append: fzAppendHtml,
    replaceAll: fzReplaceAll, toast: (m, k, d) => toast(m, k || 'info', d || 2000),
    headings: () => {
      const out = [];
      const w = fzWordEditor(); if (!w) return out;
      w.state.doc.descendants(n => { if (n.type.name === 'heading') out.push({ level: n.attrs.level, text: n.textContent }); });
      return out;
    },
    select: () => { const w = fzWordEditor(); if (!w) return ''; const { from, to } = w.state.selection; return w.state.doc.textBetween(from, to, '\n'); }
  };
  try {
    const fn = new Function('api', '"use strict";\n' + code);
    fn(api);
    toast('运行完毕：' + (name || '宏'), 'ok', 1800);
  } catch (err) {
    toast('宏出错：' + (err && err.message || err), 'error', 4200);
  }
}

function openMacroPanel() {
  const list = fzMacros();
  const rows = list.map((m, i) => `<div class="mc-row"><b>${esc(m.name)}</b><span>${esc(m.desc || '')}</span><button data-mc-run="${i}">运行</button>${m.custom ? `<button data-mc-del="${i}">删除</button>` : ''}</div>`).join('');
  uiModal({
    title: '宏', width: 660,
    body: `<div class="mc-list">${rows || '<div class="sd-empty">还没有宏</div>'}</div>
      <div class="mc-hint">宏是一段跑在当前文档上的 JavaScript，可用 <code>api.text()</code> / <code>api.html()</code> / <code>api.set(html)</code> / <code>api.append(html)</code> / <code>api.replaceAll(a,b)</code> / <code>api.headings()</code> / <code>api.select()</code> / <code>api.toast(msg)</code>。只在本机执行，不外发。</div>`,
    buttons: [
      { text: '写一个新宏', onClick: c => { c(); macroEditor(); } },
      { text: '关闭', cls: 'primary', onClick: c => c() }
    ]
  });
  document.querySelectorAll('[data-mc-run]').forEach(b => b.onclick = () => {
    const m = fzMacros()[+b.dataset.mcRun]; if (!m) return;
    fzRunMacro(m.code, m.name);
  });
  document.querySelectorAll('[data-mc-del]').forEach(b => b.onclick = () => {
    const all = fzMacros().filter(x => x.custom); all.splice(+b.dataset.mcDel - MACRO_BUILTIN.length, 1);
    fzSaveMacros(all);
    const row = b.closest('.mc-row'); if (row) row.remove();
    toast('已删除该宏', 'ok', 1600);
  });
}

function macroEditor() {
  uiModal({
    title: '新建宏', width: 660,
    body: `<input class="fp-search" id="mcName" placeholder="宏名称，例如：把全文改成二级标题" />
      <textarea class="mc-code" id="mcCode" spellcheck="false">const html = api.html();\napi.set(html.replace(/<h1/g, '<h2').replace(/<\\/h1>/g, '<\\/h2>'));\napi.toast('改完了');</textarea>
      <div class="mc-hint">保存后出现在宏列表里，随时可跑。代码只在本机运行。</div>`,
    buttons: [
      { text: '取消', onClick: c => c() },
      {
        text: '保存', cls: 'primary', onClick: c => {
          const name = (document.getElementById('mcName').value || '').trim() || '未命名宏';
          const code = document.getElementById('mcCode').value;
          const all = fzMacros().filter(x => x.custom);
          all.push({ id: 'm' + Date.now(), name, desc: '自定义', code, custom: true });
          fzSaveMacros(all); c(); toast('已保存', 'ok', 1500);
        }
      }
    ]
  });
}

/* ---------- 修订记录：版本快照 + 差异 ---------- */
const REVLOG = { list: [], on: true, timer: 0, last: '' };

function revSnapshot(force) {
  const w = fzWordEditor(); if (App.cur !== 'word' || !w) return;
  const html = w.getHTML();
  if (html === REVLOG.last && !force) return;
  REVLOG.last = html;
  REVLOG.list.push({ t: Date.now(), html, len: w.getText().length });
  if (REVLOG.list.length > FZ_UI.revMax) REVLOG.list.shift();
}

function revStartWatch() {
  if (REVLOG.timer) return;
  REVLOG.timer = setInterval(() => { if (REVLOG.on) revSnapshot(); }, 4000);
}

function openRevisionPanel() {
  if (App.cur !== 'word') { toast('修订记录目前用于文字文档', 'info', 2000); return; }
  revSnapshot(true);
  const items = REVLOG.list.slice().reverse();
  const rows = items.map((r, i) => {
    const d = new Date(r.t);
    const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    return `<div class="mc-row"><b>${hm}</b><span>${r.len} 字</span><button data-rev-back="${REVLOG.list.length - 1 - i}">回到这版</button><button data-rev-diff="${REVLOG.list.length - 1 - i}">看差异</button></div>`;
  }).join('') || '<div class="sd-empty">还没有记录。开着这张面板，边改边攒。</div>';
  uiModal({
    title: '修订记录', width: 640,
    body: `<div class="mc-list">${rows}</div><div class="mc-hint">每 4 秒抓一次快照，保留最近 ${FZ_UI.revMax} 个版本。全部留在本机内存，关掉页面就清空。</div>`,
    buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }]
  });
  document.querySelectorAll('[data-rev-back]').forEach(b => b.onclick = () => {
    const r = REVLOG.list[+b.dataset.revBack]; if (!r) return;
    fzSetHtml(r.html); toast('已回到该版本', 'ok', 1800);
  });
  document.querySelectorAll('[data-rev-diff]').forEach(b => b.onclick = () => {
    const r = REVLOG.list[+b.dataset.revDiff]; if (!r) return;
    const now = fzDocText(), old = (() => { const d = document.createElement('div'); d.innerHTML = r.html; return d.innerText; })();
    const dmp = new diff_match_patch();
    const diffs = dmp.diff_main(old, now); dmp.diff_cleanupSemantic(diffs);
    const html = diffs.map(([op, txt]) => {
      const t = esc(txt).replace(/\n/g, '<br>');
      if (op === 1) return `<ins>${t}</ins>`;
      if (op === -1) return `<del>${t}</del>`;
      return t;
    }).join('');
    uiModal({ title: '与当前对比', width: 780, body: `<div style="max-height:60vh;overflow:auto;font-size:14px;line-height:1.9" class="ProseMirror">${html}</div>`, buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }] });
  });
}
