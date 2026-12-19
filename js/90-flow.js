/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 90 · 流程图 / 白板（Mermaid 10 + Fabric.js 自由白板） ============ */
const FLOW = { mode: 'code', lastSvg: '', seq: 0, canvas: null, tool: 'select', color: '#2b579a', width: 3, ready: false, draw: null };
const FLOW_TPL = [
  ['flow', '流程图'], ['seq', '时序图'], ['cls', '类图'], ['state', '状态图'], ['gantt', '甘特图'], ['pie', '饼图'], ['er', 'ER 图'], ['mind', '思维导图'], ['journey', '用户旅程']
];
const FLOW_CODES = {
  flow: `flowchart TD\n  A([开始]) --> B{是否已登录?}\n  B -- 是 --> C[进入工作台]\n  B -- 否 --> D[跳转登录页]\n  D --> E[输入账号密码]\n  E --> B\n  C --> F[打开文档]\n  F --> G([结束])`,
  seq: `sequenceDiagram\n  participant U as 用户\n  participant W as 网页客户端\n  participant S as 服务端\n  U->>W: 打开文档\n  W->>S: 拉取文档内容\n  S-->>W: 返回 JSON\n  W-->>U: 渲染页面\n  U->>W: 编辑并保存\n  W->>S: 提交变更\n  S-->>W: 保存成功\n  W-->>U: 提示已保存`,
  cls: `classDiagram\n  class Document {\n    +String title\n    +open()\n    +save()\n  }\n  class Spreadsheet {\n    +addRow()\n  }\n  class Presentation {\n    +addSlide()\n  }\n  Document <|-- Spreadsheet\n  Document <|-- Presentation`,
  state: `stateDiagram-v2\n  [*] --> 待提交\n  待提交 --> 审核中: 提交\n  审核中 --> 已通过: 通过\n  审核中 --> 已驳回: 驳回\n  已通过 --> [*]\n  已驳回 --> 待提交: 修改后重提\n  已通过 --> 已归档: 归档`,
  gantt: `gantt\n  title 项目排期\n  dateFormat YYYY-MM-DD\n  section 设计\n    原型设计 :a1, 2026-12-01, 7d\n    视觉评审 :after a1, 3d\n  section 开发\n    前端开发 :2026-12-11, 10d\n    后端开发 :2026-12-11, 12d\n  section 测试\n    联调测试 :2026-12-23, 6d\n    上线 :2026-12-30, 2d`,
  pie: `pie title 预算分布\n  "研发" : 45\n  "市场" : 25\n  "运营" : 20\n  "其他" : 10`,
  er: `erDiagram\n  USER ||--o{ ORDER : places\n  ORDER ||--|{ ORDER_ITEM : contains\n  PRODUCT ||--o{ ORDER_ITEM : "referenced by"\n  USER {\n    string name\n    string phone\n  }`,
  mind: `mindmap\n  root((项目))\n    需求\n      访谈\n      调研\n    设计\n      原型\n      视觉\n    开发\n      前端\n      后端\n    测试\n      回归\n      上线`,
  journey: `journey\n  title 用户下单旅程\n  section 浏览\n    进入首页: 5: 用户\n    搜索商品: 3: 用户\n  section 下单\n    加入购物车: 4: 用户\n    支付: 2: 用户, 支付系统`
};
function flowInit() {
  $('#mod-flow').innerHTML = `
    <div class="docbar"><span class="doctitle" id="flowTitle">未命名流程图.mmd</span><span class="sp"></span>
      <div class="seg" id="flowSeg"><button class="on" data-m="code">代码图</button><button data-m="board">自由白板</button></div></div>
    <div class="flow-wrap" id="flowWrap">
      <div class="flow-edit" id="flowCodePane">
        <div class="fe-top"><select class="rib-sel" id="flowTplSel" style="flex:1" aria-label="选择模板">${FLOW_TPL.map(t => `<option value="${t[0]}">${t[1]}</option>`).join('')}</select><button class="btn sm" data-act="flow.loadTpl">载入模板</button></div>
        <textarea id="flowCode" spellcheck="false" aria-label="Mermaid 代码">${esc(FLOW_CODES.flow)}</textarea>
      </div>
      <div class="flow-prev" id="flowPrev"></div>
      <div class="flow-board-tools" id="flowBoardTools" hidden></div>
      <div id="flowBoardHost" hidden></div>
    </div>`;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'base', themeVariables: { fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif', fontSize: '15px', primaryColor: '#ffffff', primaryTextColor: '#1f2937', primaryBorderColor: '#475569', lineColor: '#475569', secondaryColor: '#f1f5f9', tertiaryColor: '#f8fafc', edgeLabelBackground: '#ffffff', clusterBkg: '#f8fafc', clusterBorder: '#cbd5e1', actorBkg: '#ffffff', actorBorder: '#475569', signalColor: '#475569', signalTextColor: '#1f2937', labelBoxBkgColor: '#f1f5f9', labelBoxBorderColor: '#94a3b8', noteBkgColor: '#fef9c3', noteBorderColor: '#ca8a04', pie1: '#334155', pie2: '#64748b', pie3: '#94a3b8', pie4: '#cbd5e1' }, flowchart: { htmlLabels: false, curve: 'basis', useMaxWidth: false }, sequence: { useMaxWidth: false, mirrorActors: false }, gantt: { useMaxWidth: false }, class: { useMaxWidth: false }, state: { useMaxWidth: false }, er: { useMaxWidth: false }, journey: { useMaxWidth: false }, pie: { useMaxWidth: false } });
  const ta = $('#flowCode'); let t = 0;
  ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(flowRender, 450); });
  $$('#flowSeg button').forEach(b => b.onclick = () => flowSetMode(b.dataset.m));
  flowBuildBoardTools(); flowRender();
}
function flowSetMode(m) {
  FLOW.mode = m; $$('#flowSeg button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
  const code = m === 'code';
  $('#flowCodePane').hidden = !code; $('#flowPrev').hidden = !code; $('#flowBoardTools').hidden = code; $('#flowBoardHost').hidden = code;
  if (!code) { flowEnsureBoard(); } else { flowRender(); }
  try { syncRibbon(); } catch (e) { }
}
async function flowRender() {
  const ta = $('#flowCode'); if (!ta) return; const code = ta.value; const box = $('#flowPrev');
  try {
    const id = 'mmd' + (++FLOW.seq);
    const { svg } = await mermaid.render(id, code);
    box.innerHTML = svg; FLOW.lastSvg = svg;
    const el = $('svg', box); if (el) {
      const vb = /viewBox="([\d.\s-]+)"/.exec(svg); const w0 = vb ? Number(vb[1].trim().split(/\s+/)[2]) : 0;
      el.removeAttribute('width'); el.removeAttribute('height'); el.removeAttribute('style');
      el.style.width = '100%'; el.style.height = 'auto'; el.style.display = 'block'; if (w0) el.style.maxWidth = Math.ceil(w0) + 'px';
      FLOW.zoom = 1;
    }
    const old = document.getElementById('d' + id); if (old) old.remove();
    setStatus('已渲染', '');
  } catch (e) {
    FLOW.lastSvg = '';
    box.innerHTML = `<pre style="color:#a02a1a;white-space:pre-wrap;font-size:12.5px;padding:18px;line-height:1.6">Mermaid 语法错误：\n${esc(String(e.message || e).split('\n').slice(0, 8).join('\n'))}</pre>`;
    const bad = document.querySelector('.mermaid-error, [id^="dmmd"]'); if (bad && bad.parentElement === document.body) bad.remove();
  }
}
act('flow.loadTpl', () => { const k = $('#flowTplSel').value; $('#flowCode').value = FLOW_CODES[k]; flowRender(); $('#flowTitle').textContent = (FLOW_TPL.find(t => t[0] === k)[1]) + '.mmd'; });
act('flow.zoom', (btn) => { const box = $('#flowPrev'); const svg = box.querySelector('svg'); if (!svg) return; FLOW.zoom = FLOW.zoom || 1; FLOW.zoom = clamp(FLOW.zoom * (btn.dataset.arg === 'in' ? 1.15 : 1 / 1.15), 0.4, 4); svg.style.maxWidth = 'none'; svg.style.width = Math.round(svg.getBoundingClientRect().width * (btn.dataset.arg === 'in' ? 1.15 : 1 / 1.15)) + 'px'; });
act('flow.exportSvg', () => { if (!FLOW.lastSvg) { toast('请先渲染出图形', 'info'); return; } saveBlob(new Blob([FLOW.lastSvg], { type: 'image/svg+xml;charset=utf-8' }), newName($('#flowTitle').textContent || '流程图', 'svg')); });
act('flow.exportPng', async () => {
  if (!FLOW.lastSvg && FLOW.mode === 'code') { toast('请先渲染出图形', 'info'); return; }
  if (FLOW.mode === 'board') { flowBoardExport('png'); return; }
  try {
    const svg = FLOW.lastSvg; const m = /viewBox="([\d.\s-]+)"/.exec(svg); let w = 1200, h = 800; if (m) { const p = m[1].trim().split(/\s+/).map(Number); w = Math.ceil(p[2]); h = Math.ceil(p[3]); }
    const fixed = svg.replace(/<svg([^>]*?)style="[^"]*"/, '<svg$1').replace(/width="[^"]*"/, `width="${w}"`).replace(/height="[^"]*"/, `height="${h}"`);
    const url = URL.createObjectURL(new Blob([fixed], { type: 'image/svg+xml;charset=utf-8' })); const img = await loadImage(url);
    const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    c.toBlob(b => saveBlob(b, newName($('#flowTitle').textContent || '流程图', 'png')), 'image/png'); URL.revokeObjectURL(url);
  } catch (e) { console.error(e); toast('PNG 导出失败：' + e.message, 'err'); }
});
act('flow.copyCode', () => { navigator.clipboard.writeText($('#flowCode').value).then(() => toast('已复制 Mermaid 代码', 'ok')).catch(() => toast('复制失败', 'err')); });

/* ---------- 自由白板 ---------- */
function flowBuildBoardTools() {
  $('#flowBoardTools').innerHTML = `
    <div class="im-box"><h4>${ic('rect')}图形工具</h4>
      <div class="fb-grid">
        <button class="im-tool on" data-bt="select">${ic('cursor')}<span>选择</span></button>
        <button class="im-tool" data-bt="rect">${ic('rect')}<span>矩形</span></button>
        <button class="im-tool" data-bt="round">${ic('rect')}<span>圆角</span></button>
        <button class="im-tool" data-bt="diamond">${ic('diamond')}<span>菱形</span></button>
        <button class="im-tool" data-bt="ellipse">${ic('circle')}<span>椭圆</span></button>
        <button class="im-tool" data-bt="arrow">${ic('arrow')}<span>箭头</span></button>
        <button class="im-tool" data-bt="line">${ic('minus')}<span>直线</span></button>
        <button class="im-tool" data-bt="text">${ic('text')}<span>文字</span></button>
        <button class="im-tool" data-bt="pen">${ic('brush')}<span>画笔</span></button>
      </div>
    </div>
    <div class="im-box"><h4>${ic('color')}样式</h4><div class="swatches" id="fbColors"></div>
      <div class="im-slider" style="margin-top:8px"><span>线宽</span><input type="range" min="1" max="20" value="3" id="fbWidth"><output>3</output></div>
    </div>
    <div class="im-box"><h4>${ic('layers')}画布</h4>
      <div class="fb-grid">
        <button class="im-tool" data-act="flow.bDel">${ic('trash')}<span>删除所选</span></button>
        <button class="im-tool" data-act="flow.bClear">${ic('eraser')}<span>清空</span></button>
        <button class="im-tool" data-act="flow.bImg">${ic('image')}<span>插图</span></button>
        <button class="im-tool" data-act="flow.bPng">${ic('download')}<span>PNG</span></button>
        <button class="im-tool" data-act="flow.bJpg">${ic('download')}<span>JPG</span></button>
        <button class="im-tool" data-act="flow.bBg">${ic('highlight')}<span>底色</span></button>
      </div>
    </div>`;
  $('#fbColors').innerHTML = ['#2b579a', '#c3481f', '#217346', '#0b7285', '#8a5a00', '#334155', '#111111'].map((c, i) => `<button class="swatch" style="background:${c}" data-c="${c}"></button>`).join('');
  $$('#fbColors .swatch').forEach(b => b.onclick = () => { FLOW.color = b.dataset.c; if (FLOW.canvas) { FLOW.canvas.freeDrawingBrush.color = FLOW.color; FLOW.canvas.getActiveObjects().forEach(o => { if (o.type === 'i-text') o.set('fill', FLOW.color); else o.set({ stroke: FLOW.color }); }); FLOW.canvas.requestRenderAll(); } });
  $('#fbWidth').oninput = e => { FLOW.width = +e.target.value; e.target.nextElementSibling.value = e.target.value; if (FLOW.canvas) { FLOW.canvas.freeDrawingBrush.width = FLOW.width; FLOW.canvas.getActiveObjects().forEach(o => { if (o.type === 'i-text') o.set('fontSize', 14 + FLOW.width * 3); else o.set('strokeWidth', FLOW.width); }); FLOW.canvas.requestRenderAll(); } };
  $$('.im-tool[data-bt]').forEach(b => b.onclick = () => flowSetTool(b.dataset.bt));
}
function flowEnsureBoard() {
  if (FLOW.ready) return;
  const host = $('#flowBoardHost'); host.innerHTML = `<div style="background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.14)"><canvas id="fbCanvas"></canvas></div>`;
  FLOW.canvas = new fabric.Canvas('fbCanvas', { width: 1500, height: 920, backgroundColor: '#ffffff', preserveObjectStacking: true });
  const c = FLOW.canvas; c.freeDrawingBrush = new fabric.PencilBrush(c); c.freeDrawingBrush.width = 3; c.freeDrawingBrush.color = FLOW.color;
  c.on('mouse:down', fbDown); c.on('mouse:move', fbMove); c.on('mouse:up', fbUp);
  FLOW.ready = true;
}
function flowSetTool(t) {
  if (!FLOW.canvas) return; FLOW.tool = t; $$('.im-tool[data-bt]').forEach(b => b.classList.toggle('on', b.dataset.bt === t));
  FLOW.canvas.isDrawingMode = t === 'pen'; FLOW.canvas.selection = t === 'select'; FLOW.canvas.defaultCursor = t === 'select' ? 'default' : 'crosshair';
  if (t === 'pen') { FLOW.canvas.freeDrawingBrush.color = FLOW.color; FLOW.canvas.freeDrawingBrush.width = FLOW.width; }
  if (t !== 'select') FLOW.canvas.discardActiveObject(); FLOW.canvas.requestRenderAll();
}
function fbDown(o) {
  const t = FLOW.tool; if (t === 'select' || t === 'pen') return; if (o.target) return;
  const p = FLOW.canvas.getPointer(o.e); let shape = null;
  const base = { left: p.x, top: p.y, stroke: FLOW.color, strokeWidth: FLOW.width, fill: 'rgba(255,255,255,0)', strokeUniform: true };
  if (t === 'rect') shape = new fabric.Rect({ ...base, width: 1, height: 1 });
  else if (t === 'round') shape = new fabric.Rect({ ...base, width: 1, height: 1, rx: 14, ry: 14, fill: 'rgba(43,87,154,0.06)' });
  else if (t === 'ellipse') shape = new fabric.Ellipse({ ...base, rx: 1, ry: 1, originX: 'left', originY: 'top' });
  else if (t === 'diamond') shape = new fabric.Polygon([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }], { ...base, left: p.x, top: p.y, objectCaching: false });
  else if (t === 'arrow') shape = new fabric.Line([p.x, p.y, p.x, p.y], { stroke: FLOW.color, strokeWidth: FLOW.width, strokeLineCap: 'round', strokeUniform: true });
  else if (t === 'line') shape = new fabric.Line([p.x, p.y, p.x, p.y], { stroke: FLOW.color, strokeWidth: FLOW.width, strokeLineCap: 'round', strokeUniform: true });
  else if (t === 'text') { const tx = new fabric.IText('双击编辑文字', { left: p.x, top: p.y, fill: FLOW.color, fontSize: 14 + FLOW.width * 3, fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif' }); FLOW.canvas.add(tx); tx.enterEditing(); flowSetTool('select'); FLOW.canvas.setActiveObject(tx); return; }
  if (!shape) return; FLOW.draw = { p, shape, t }; FLOW.canvas.add(shape); FLOW.canvas.requestRenderAll();
}
function fbMove(o) {
  if (!FLOW.draw) return; const p = FLOW.canvas.getPointer(o.e), s = FLOW.draw.shape, a = FLOW.draw.p, t = FLOW.draw.t;
  const x1 = Math.min(a.x, p.x), y1 = Math.min(a.y, p.y), w = Math.abs(p.x - a.x), h = Math.abs(p.y - a.y);
  if (t === 'arrow' || t === 'line') { s.set({ x2: p.x, y2: p.y }); }
  else if (t === 'ellipse') { s.set({ left: x1, top: y1, rx: Math.max(1, w / 2), ry: Math.max(1, h / 2) }); }
  else if (t === 'diamond') { s.set({ left: x1, top: y1, width: Math.max(1, w), height: Math.max(1, h), points: [{ x: w / 2, y: 0 }, { x: w, y: h / 2 }, { x: w / 2, y: h }, { x: 0, y: h / 2 }] }); }
  else s.set({ left: x1, top: y1, width: Math.max(1, w), height: Math.max(1, h) });
  FLOW.canvas.requestRenderAll();
}
function fbUp() { if (FLOW.draw) { if (FLOW.tool === 'arrow') addArrowHead(FLOW.draw.shape); FLOW.draw = null; flowSetTool('select'); } }
function addArrowHead(line) {
  const x1 = line.x1, y1 = line.y1, x2 = line.x2, y2 = line.y2; const ang = Math.atan2(y2 - y1, x2 - x1); const size = 8 + line.strokeWidth * 2.2;
  const tri = new fabric.Triangle({ left: x2, top: y2, width: size, height: size, fill: line.stroke, angle: ang * 180 / Math.PI + 90, originX: 'center', originY: 'center', selectable: true });
  const g = new fabric.Group([line, tri], { selectable: true }); FLOW.canvas.remove(line); FLOW.canvas.add(g); FLOW.canvas.requestRenderAll();
  try { g.toObject = (function (orig) { return function () { const o = orig.call(this); o._arrow = 1; return o; }; })(fabric.Group.prototype.toObject); } catch (e) { }
}
act('flow.bDel', () => { const os = FLOW.canvas.getActiveObjects(); if (!os.length) return; os.forEach(o => FLOW.canvas.remove(o)); FLOW.canvas.discardActiveObject(); FLOW.canvas.requestRenderAll(); });
act('flow.bClear', async () => { if (!FLOW.canvas) return; if (!(await uiConfirm({ title: '清空白板', message: '确定清除画布上的全部图形？', okText: '清空' }))) return; FLOW.canvas.clear(); FLOW.canvas.backgroundColor = '#ffffff'; FLOW.canvas.requestRenderAll(); });
act('flow.bImg', async () => { const fs = await pickFiles('image/*', false); if (!fs[0] || !FLOW.canvas) return; const url = await readAsDataURL(fs[0]); const im = await new Promise((res, rej) => fabric.Image.fromURL(url, o => res(o))); const k = Math.min(1, 520 / im.width, 420 / im.height); im.scale(k); im.set({ left: 80, top: 80 }); FLOW.canvas.add(im); FLOW.canvas.setActiveObject(im); FLOW.canvas.requestRenderAll(); });
act('flow.bBg', () => openPalette($('#fbColors') || document.body, c => { if (c && FLOW.canvas) { FLOW.canvas.backgroundColor = c; FLOW.canvas.requestRenderAll(); } }));
function flowBoardExport(fmt) { if (!FLOW.canvas) return; const url = FLOW.canvas.toDataURL('image/' + (fmt === 'jpg' ? 'jpeg' : 'png'), 0.92); saveBlob(dataURLtoBlob(url), newName('流程白板', fmt === 'jpg' ? 'jpg' : 'png')); }
act('flow.bPng', () => flowBoardExport('png')); act('flow.bJpg', () => flowBoardExport('jpg'));

defMod('flow', {
  title: '流程图', tabTitle: '流程图 / 白板', init() { flowInit(); }, new() { FLOW.seq++; $('#flowCode').value = FLOW_CODES.flow; flowSetMode('code'); flowRender(); },
  onShow() { if (FLOW.mode === 'board' && FLOW.canvas) FLOW.canvas.calcOffset(); else flowRender(); try { syncRibbon(); } catch (e) { } },
  ribbon: {
    'Mermaid 图': [
      { label: '模板', items: [{ sel: FLOW_TPL.map(t => ({ v: t[0], l: t[1] + '（' + t[0] + '）' })), a: 'flow.tplChange', w: 150, title: '切换示例模板', get: () => 'flow' }, { t: '载入模板', i: 'file-text', a: 'flow.loadTpl' }] },
      { label: '渲染', items: [{ t: '立即渲染', i: 'play', a: 'flow.renderNow' }, { t: '复制代码', i: 'copy', a: 'flow.copyCode' }] },
      { label: '导出', items: [{ t: '导出 SVG', i: 'export', a: 'flow.exportSvg' }, { t: '导出 PNG', i: 'image', a: 'flow.exportPng' }] }
    ],
    '白板工具': [
      { label: '模式', items: [{ t: '代码图', i: 'flow', a: 'flow.modeCode', on: () => FLOW.mode === 'code' }, { t: '白板', i: 'rect', a: 'flow.modeBoard', on: () => FLOW.mode === 'board' }] },
      { label: '图形', items: [{ html: `<button class="rib-btn" data-act="flow.tool" data-arg="select">${ic('cursor')}<span>选择</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="rect">${ic('rect')}<span>矩形</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="diamond">${ic('diamond')}<span>菱形</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="ellipse">${ic('circle')}<span>椭圆</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="arrow">${ic('arrow')}<span>箭头</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="text">${ic('text')}<span>文字</span></button>` }, { html: `<button class="rib-btn" data-act="flow.tool" data-arg="pen">${ic('brush')}<span>画笔</span></button>` }] },
      { label: '画布', items: [{ t: '删除所选', i: 'trash', a: 'flow.bDel' }, { t: '清空', i: 'eraser', a: 'flow.bClear' }, { t: '导出 PNG', i: 'download', a: 'flow.bPng' }] }
    ]
  }
});
act('flow.modeCode', () => flowSetMode('code')); act('flow.modeBoard', () => flowSetMode('board'));
act('flow.tool', (btn) => { flowSetMode('board'); flowSetTool(btn.dataset.arg); }, (btn) => FLOW.mode === 'board' && FLOW.tool === (btn.dataset.arg));
act('flow.renderNow', () => flowRender());
act('flow.tplChange', (sel) => { $('#flowTplSel').value = sel.value; ACT['flow.loadTpl'].fn(); });