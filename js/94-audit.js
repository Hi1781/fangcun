/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* =========================================================
   94-audit.js · 文档体检（审计）· 查重 · 纠错
   ========================================================= */
const AUDIT_TYPO = [
  ['按步就班', '按部就班'], ['甘败下风', '甘拜下风'], ['自抱自弃', '自暴自弃'], ['一愁莫展', '一筹莫展'],
  ['迫不急待', '迫不及待'], ['既使', '即使'], ['一如继往', '一如既往'], ['娇揉造作', '矫揉造作'],
  ['再接再励', '再接再厉'], ['天翻地复', '天翻地覆'], ['言简意骇', '言简意赅'], ['竭泽而鱼', '竭泽而渔'],
  ['滥芋充数', '滥竽充数'], ['世外桃园', '世外桃源'], ['沤心沥血', '呕心沥血'], ['一股作气', '一鼓作气'],
  ['悬梁刺骨', '悬梁刺股'], ['粗旷', '粗犷'], ['震憾', '震撼'], ['凑和', '凑合'], ['侯车室', '候车室'],
  ['坐阵', '坐镇'], ['萤光屏', '荧光屏'], ['迫在眉捷', '迫在眉睫'], ['松驰', '松弛'], ['萎糜不振', '萎靡不振'],
  ['谈笑风声', '谈笑风生'], ['走头无路', '走投无路'], ['脍灸人口', '脍炙人口'], ['金榜提名', '金榜题名'],
  ['以经', '已经'], ['因该', '应该'], ['在次', '再次'], ['做为', '作为'], ['布署', '部署'],
  ['编篡', '编纂'], ['部置', '布置'], ['竟争', '竞争'], ['决对', '绝对'], ['必须品', '必需品'],
  ['侯选人', '候选人'], ['莫明其妙', '莫名其妙'], ['明知固犯', '明知故犯'], ['记律', '纪律'],
  ['电话号玛', '电话号码'], ['年令', '年龄'], ['复盖', '覆盖'], ['即使如此', '即使如此']
];

const AUDIT_REDUNDANT = ['进行了', '通过……来', '基本上', '可以说', '众所周知', '在一定程度上', '从某种意义上说', '的话'];
const AUDIT_RULES = [
  {
    id: 'punct-mix', name: '中英标点混用', level: 'warn',
    test(t) {
      const out = [];
      const re = /[\u4e00-\u9fa5][,;:?!](?![0-9A-Za-z])/g; let m;
      while ((m = re.exec(t))) out.push({ at: m.index, snippet: m[0], hint: '中文句子里用了英文标点，换成全角', fix: null });
      return out;
    }
  },
  {
    id: 'typo', name: '常见错别字', level: 'error',
    test(t) {
      const out = [];
      AUDIT_TYPO.forEach(([bad, good]) => {
        let i = t.indexOf(bad);
        while (i > -1) { out.push({ at: i, snippet: bad, hint: '应为「' + good + '」', fix: { find: bad, to: good } }); i = t.indexOf(bad, i + bad.length); }
      });
      return out;
    }
  },
  {
    id: 'dup-char', name: '重复字', level: 'error',
    test(t) {
      const out = []; const re = /([的地得了是就都也还和与在有不我没你他这那])\1/g; let m;
      const OK = /^(哈哈|妈妈|爸爸|谢谢|刚刚|天天|慢慢|看看|试试|处处|人人|个个|事事)$/;
      while ((m = re.exec(t))) if (!OK.test(m[0])) out.push({ at: m.index, snippet: m[0], hint: '可能是手误重复，删掉一个', fix: { find: m[0], to: m[1] } });
      return out;
    }
  },
  {
    id: 'dup-word', name: '重复词', level: 'warn',
    test(t) {
      const out = []; const re = /(非常|特别|十分|比较|一下|我们|你们|他们|这个|那个)\1/g; let m;
      while ((m = re.exec(t))) out.push({ at: m.index, snippet: m[0], hint: '连着说了两遍', fix: { find: m[0], to: m[1] } });
      return out;
    }
  },
  {
    id: 'punct-double', name: '连续标点', level: 'warn',
    test(t) {
      const out = []; const re = /([，。；：])\1+/g; let m;
      while ((m = re.exec(t))) out.push({ at: m.index, snippet: m[0], hint: '标点叠了，留一个', fix: { find: m[0], to: m[1] } });
      return out;
    }
  },
  {
    id: 'space-double', name: '多余空格', level: 'info',
    test(t) {
      const out = []; const re = /[ \t]{2,}/g; let m;
      while ((m = re.exec(t))) out.push({ at: m.index, snippet: '␣'.repeat(Math.min(m[0].length, 6)), hint: '连续空格，压成一个', fix: null });
      return out;
    }
  },
  {
    id: 'quote-pair', name: '引号不配对', level: 'error',
    test(t) {
      const out = [];
      const l = (t.match(/“/g) || []).length, r = (t.match(/”/g) || []).length;
      if (l !== r) out.push({ at: 0, snippet: '“ ' + l + ' 个 · ” ' + r + ' 个', hint: '左右引号数量不一致', fix: null });
      return out;
    }
  },
  {
    id: 'paren-pair', name: '括号不配对', level: 'error',
    test(t) {
      const out = [];
      const l = (t.match(/（/g) || []).length, r = (t.match(/）/g) || []).length;
      if (l !== r) out.push({ at: 0, snippet: '（ ' + l + ' 个 · ） ' + r + ' 个', hint: '左右括号数量不一致', fix: null });
      return out;
    }
  },
  {
    id: 'book-pair', name: '书名号不配对', level: 'warn',
    test(t) {
      const out = [];
      const l = (t.match(/《/g) || []).length, r = (t.match(/》/g) || []).length;
      if (l !== r) out.push({ at: 0, snippet: '《 ' + l + ' 个 · 》 ' + r + ' 个', hint: '左右书名号数量不一致', fix: null });
      return out;
    }
  },
  {
    id: 'no-end', name: '句末缺标点', level: 'info',
    test(t) {
      const out = [];
      t.split(/\n/).forEach((line, i) => {
        const s = line.trim();
        if (s.length > 12 && !/[。！？…”』」）\)\.!\?]$/.test(s)) out.push({ at: 0, snippet: s.slice(0, 26) + (s.length > 26 ? '…' : ''), hint: '这一行结尾没有标点', fix: null });
      });
      return out;
    }
  },
  {
    id: 'redundant', name: '冗余表达', level: 'info',
    test(t) {
      const out = [];
      AUDIT_REDUNDANT.forEach(w => {
        if (w.includes('……')) return;
        let i = t.indexOf(w);
        while (i > -1) { out.push({ at: i, snippet: w, hint: '可以删掉，句子更紧', fix: { find: w, to: '' } }); i = t.indexOf(w, i + w.length); }
      });
      return out;
    }
  },
  {
    id: 'long-para', name: '段落过长', level: 'info',
    test(t) {
      const out = [];
      t.split(/\n{2,}|\n/).forEach(p => {
        const s = p.trim();
        if (s.length > 420) out.push({ at: 0, snippet: s.slice(0, 24) + '…（' + s.length + ' 字）', hint: '拆成两三段更好读', fix: null });
      });
      return out;
    }
  },
  {
    id: 'cn-en-space', name: '中英文之间缺空格', level: 'info',
    test(t) {
      const out = []; const re = /[\u4e00-\u9fa5][A-Za-z]{2,}|[A-Za-z]{2,}[\u4e00-\u9fa5]/g; let m; let n = 0;
      while ((m = re.exec(t)) && n < 12) { out.push({ at: m.index, snippet: m[0], hint: '建议中英文之间空一格', fix: null }); n++; }
      return out;
    }
  }
];

function fzAudit() {
  const text = fzDocText();
  let issues = [];
  AUDIT_RULES.forEach(rule => {
    try { (rule.test(text) || []).forEach(x => issues.push(Object.assign({ rule: rule.id, ruleName: rule.name, level: rule.level }, x))); } catch (e) { }
  });
  const order = { error: 0, warn: 1, info: 2 };
  issues.sort((a, b) => (order[a.level] - order[b.level]) || (a.at - b.at));
  return { total: issues.length, issues, chars: text.length };
}

/* ---------- 查重 ---------- */
function fzNorm(s) { return s.replace(/[\s\p{P}]/gu, ''); }
function fzLCS(a, b) {
  if (!a || !b) return 0;
  const m = a.length, n = b.length;
  if (m * n > 400000) { // 太长退化成 3-gram Jaccard
    const g = s => { const set = new Set(); for (let i = 0; i < s.length - 2; i++) set.add(s.slice(i, i + 3)); return set; };
    const A = g(a), B = g(b); let inter = 0;
    A.forEach(x => { if (B.has(x)) inter++; });
    return inter / Math.max(1, A.size + B.size - inter);
  }
  let prev = new Array(n + 1).fill(0), cur = new Array(n + 1).fill(0), best = 0;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : 0;
      if (cur[j] > best) best = cur[j];
    }
    [prev, cur] = [cur, prev];
  }
  return best / Math.max(m, n);
}
function fzDupCheck(extraText) {
  const paras = fzDocText().split(/\n+/).map(s => s.trim()).filter(s => s.length >= 24);
  const pairs = [];
  for (let i = 0; i < paras.length; i++) {
    for (let j = i + 1; j < paras.length; j++) {
      const r = fzLCS(fzNorm(paras[i]), fzNorm(paras[j]));
      if (r >= 0.6) pairs.push({ a: paras[i], b: paras[j], rate: r, kind: 'self' });
    }
  }
  let cross = [];
  if (extraText && extraText.trim()) {
    const others = extraText.split(/\n+/).map(s => s.trim()).filter(s => s.length >= 16);
    paras.forEach(p => {
      let best = { rate: 0, b: '' };
      others.forEach(o => { const r = fzLCS(fzNorm(p), fzNorm(o)); if (r > best.rate) best = { rate: r, b: o }; });
      if (best.rate >= 0.5) cross.push({ a: p, b: best.b, rate: best.rate, kind: 'cross' });
    });
  }
  pairs.sort((x, y) => y.rate - x.rate);
  return { paras: paras.length, pairs: pairs.slice(0, 30), cross, rate: paras.length ? Math.min(100, Math.round((pairs.length / paras.length) * 100)) : 0 };
}

/* ---------- 面板 ---------- */
function fzLocateIssue(snippet) {
  const w = fzWordEditor(); if (!w || !snippet) return;
  const key = snippet.replace(/….*$/, '').replace(/␣/g, ' ').trim();
  if (!key) return;
  let pos = -1;
  w.state.doc.descendants((node, p) => { if (pos < 0 && node.isText && node.text.indexOf(key) > -1) pos = p + node.text.indexOf(key); });
  if (pos > -1) { w.chain().focus().setTextSelection({ from: pos, to: pos + key.length }).run(); toast('已定位', 'ok', 1200); }
  else toast('这段在正文里找不到了，可能已经改过', 'info', 2000);
}

function openAuditPanel(tab) {
  if (App.cur !== 'word') { toast('体检、查重、纠错目前用于文字文档', 'info', 2200); return; }
  let mode = tab || 'audit';
  const wrapId = 'auditWrap';
  uiModal({
    title: '审阅', width: 720,
    body: `<div class="au-tabs" id="auTabs">
        <button data-au="audit">文档体检</button><button data-au="dup">查重</button><button data-au="fix">纠错</button></div>
      <div id="${wrapId}"></div>`,
    buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }]
  });
  const wrap = document.getElementById(wrapId);
  document.querySelectorAll('#auTabs [data-au]').forEach(b => b.onclick = () => { mode = b.dataset.au; paint(); });
  const paint = () => {
    document.querySelectorAll('#auTabs [data-au]').forEach(b => b.classList.toggle('on', b.dataset.au === mode));
    if (mode === 'audit') {
      const r = fzAudit();
      const lv = { error: '错误', warn: '注意', info: '建议' };
      const rows = r.issues.length ? r.issues.map((x, i) => `<div class="au-row lv-${x.level}"><span class="au-lv">${lv[x.level]}</span><span class="au-bd"><b>${esc(x.ruleName)}</b><span class="au-sn">${esc(x.snippet)}</span><span class="au-hint">${esc(x.hint || '')}</span></span><span class="au-act"><button data-au-loc="${i}">定位</button>${x.fix ? `<button data-au-fix="${i}">修</button>` : ''}</span></div>`).join('')
        : `<div class="au-empty">${r.chars} 字，没查出问题。干净。</div>`;
      wrap.innerHTML = `<div class="au-sum">共 ${r.total} 处 · 错误 ${r.issues.filter(x => x.level === 'error').length} · 注意 ${r.issues.filter(x => x.level === 'warn').length} · 建议 ${r.issues.filter(x => x.level === 'info').length}</div><div class="au-list">${rows}</div><div class="mc-hint">规则在本机跑，不上传。定位会选中正文对应的那句，「修」直接改。</div>`;
      wrap.querySelectorAll('[data-au-loc]').forEach(b => b.onclick = () => fzLocateIssue(r.issues[+b.dataset.auLoc].snippet));
      wrap.querySelectorAll('[data-au-fix]').forEach(b => b.onclick = () => {
        const it = r.issues[+b.dataset.auFix]; const n = fzReplaceAll(it.fix.find, it.fix.to);
        toast(n ? '改了 ' + n + ' 处' : '没找到可改的', n ? 'ok' : 'info', 1600); paint();
      });
    } else if (mode === 'dup') {
      wrap.innerHTML = `<div class="au-sum">本机查重：比对文档内部段落，可选粘贴一份对照文本跨文档比对。全网库查重需要服务端，这里做不到。</div>
        <textarea class="mc-code" id="auExtra" placeholder="可选：把要对照的文本粘进来，逐段比对（留空只查文档内部重复）"></textarea>
        <div style="margin:10px 0"><button class="btn sm" id="auRun">开始查重</button></div><div id="auDupOut"></div>`;
      document.getElementById('auRun').onclick = () => {
        const extra = document.getElementById('auExtra').value;
        const d = fzDupCheck(extra);
        const rowsP = d.pairs.map(p => `<div class="au-row lv-warn"><span class="au-lv">重复</span><span class="au-bd"><b>${Math.round(p.rate * 100)}% 相似</b><span class="au-sn">${esc(p.a.slice(0, 40))}…</span><span class="au-hint">与：${esc(p.b.slice(0, 40))}…</span></span></div>`).join('');
        const rowsX = d.cross.map(p => `<div class="au-row lv-error"><span class="au-lv">撞车</span><span class="au-bd"><b>${Math.round(p.rate * 100)}% 与对照文本重合</b><span class="au-sn">${esc(p.a.slice(0, 40))}…</span><span class="au-hint">对方：${esc(p.b.slice(0, 40))}…</span></span></div>`).join('');
        document.getElementById('auDupOut').innerHTML = `<div class="au-sum">段落 ${d.paras} 个 · 内部重复 ${d.pairs.length} 组 · 内部重复率约 ${d.rate}%${d.cross.length ? ' · 与对照文本撞车 ' + d.cross.length + ' 段' : ''}</div><div class="au-list">${rowsX + rowsP || '<div class="au-empty">没发现重复。段落都挺独立。</div>'}</div>`;
      };
    } else {
      const hit = [];
      const t = fzDocText();
      AUDIT_TYPO.forEach(([bad, good]) => { let n = 0, i = t.indexOf(bad); while (i > -1) { n++; i = t.indexOf(bad, i + bad.length); } if (n) hit.push({ bad, good, n }); });
      wrap.innerHTML = `<div class="au-sum">错别字 ${hit.reduce((a, b) => a + b.n, 0)} 处，涉及 ${hit.length} 个词。AI 深度纠错要在设置里填密钥。</div>
        <div class="au-list">${hit.map(h => `<div class="au-row lv-error"><span class="au-lv">改</span><span class="au-bd"><b>${esc(h.bad)} → ${esc(h.good)}</b><span class="au-hint">出现 ${h.n} 次</span></span><span class="au-act"><button data-au-one="${esc(h.bad)}|${esc(h.good)}">全改</button></span></div>`).join('') || '<div class="au-empty">没有命中常见错别字。</div>'}</div>
        <div class="au-act-row"><button class="btn sm" id="auAll">全部改正</button><button class="btn sm" id="auAI">用 AI 再检一遍</button></div>`;
      wrap.querySelectorAll('[data-au-one]').forEach(b => b.onclick = () => {
        const [bad, good] = b.dataset.auOne.split('|'); const n = fzReplaceAll(bad, good);
        toast('改了 ' + n + ' 处', 'ok', 1500); paint();
      });
      const all = document.getElementById('auAll');
      if (all) all.onclick = () => { let n = 0; hit.forEach(h => { n += fzReplaceAll(h.bad, h.good); }); toast('共改了 ' + n + ' 处', 'ok', 1800); paint(); };
      const ai = document.getElementById('auAI');
      if (ai) ai.onclick = async () => {
        if (!aiCfg().key) { toast('先填 AI 接口', 'info', 1800); return; }
        ai.disabled = true; ai.textContent = '检查中…';
        try {
          const r = await aiRequest([{ role: 'system', content: '你是中文校对。只输出问题列表，格式每行：原句 || 建议 && 原因。最多 12 条。' }, { role: 'user', content: fzDocText().slice(0, 4000) }]);
          uiModal({ title: 'AI 校对结果', width: 680, body: `<div class="au-list">${esc(r).split('\n').filter(Boolean).map(l => `<div class="au-row lv-info"><span class="au-bd">${esc(l)}</span></div>`).join('')}</div>`, buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }] });
        } catch (e) { toast('失败：' + e.message, 'err', 3600); }
        ai.disabled = false; ai.textContent = '用 AI 再检一遍';
      };
    }
  };
  paint();
}
