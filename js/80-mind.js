/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 80 · 思维导图（jsMind） ============ */
const MIND = { jm: null, theme: 'primary', name: '未命名导图.jm', zoom: 1, data: null };
const MIND_THEMES = [['primary', '经典蓝'], ['success', '清新绿'], ['warning', '暖阳橙'], ['danger', '醒目红'], ['info', '天空蓝'], ['greensea', '深海青'], ['nobby', '复古棕'], ['cafee', '咖啡']];
const MIND_DEFAULT = { meta: { name: '项目计划', author: 'WPS 网页版', version: '1.0' }, format: 'node_tree', data: { id: 'root', topic: '项目计划', children: [
  { id: 'n1', topic: '需求分析', children: [{ id: 'n1-1', topic: '用户访谈' }, { id: 'n1-2', topic: '竞品调研' }, { id: 'n1-3', topic: '需求文档' }] },
  { id: 'n2', topic: '方案设计', children: [{ id: 'n2-1', topic: '原型设计' }, { id: 'n2-2', topic: '技术选型' }, { id: 'n2-3', topic: '评审定稿' }] },
  { id: 'n3', topic: '开发实现', children: [{ id: 'n3-1', topic: '前端开发' }, { id: 'n3-2', topic: '后端开发' }, { id: 'n3-3', topic: '联调测试' }] },
  { id: 'n4', topic: '上线运营', children: [{ id: 'n4-1', topic: '灰度发布' }, { id: 'n4-2', topic: '数据监控' }, { id: 'n4-3', topic: '复盘总结' }] }
] } };
function mindInit() {
  $('#mod-mind').innerHTML = `<div class="docbar"><span class="doctitle" id="mindTitle">项目计划.jm</span></div><div id="mindCanvas"></div>`;
  const opts = { container: 'mindCanvas', editable: true, theme: 'primary', view: { hmargin: 60, vmargin: 40, line_width: 2, line_color: '#9aa7b5', draggable: false, hide_scrollbars_when_draggable: false, node_overflow: 'wrap' }, layout: { hspace: 46, vspace: 20, pspace: 14 }, shortcut: { enable: true } };
  MIND.jm = new jsMind(opts); MIND.jm.enable_edit();
  MIND.jm.add_event_listener('select', () => { try { syncRibbon(); } catch (e) { } });
  MIND.jm.show(JSON.parse(JSON.stringify(MIND_DEFAULT)));
  setTimeout(() => MIND.jm.resize && MIND.jm.resize(), 60);
  mindSetTitle('项目计划.jm');
  const host = $('#mindCanvas');
  host.addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); mindZoom(e.deltaY < 0 ? 1.1 : 1 / 1.1); } }, { passive: false });
  window.addEventListener('resize', debounce(() => { if (App.cur === 'mind' && MIND.jm) MIND.jm.resize(); }, 150));
}
function mindSetTitle(n) { MIND.name = n; const t = $('#mindTitle'); if (t) t.textContent = n; MODS.mind.tabTitle = '导图 · ' + baseName(n); renderTabs(); }
function mindShow(data) { MIND.data = data; MIND.jm.show(data); setTimeout(() => { try { MIND.jm.scroll_node_to_center(MIND.jm.get_root()); } catch (e) { } }, 30); mindStat(); }
function mindStat() { const d = MIND.jm ? MIND.jm.get_data('node_tree') : null; let n = 0; const walk = x => { n++; (x.children || []).forEach(walk); }; if (d) walk(d.data || d); setStatus(`节点 ${n} · 缩放 ${Math.round(MIND.zoom * 100)}%`, ''); }
function mindZoom(f) { MIND.zoom = clamp(MIND.zoom * f, 0.3, 2.5); MIND.jm.set_zoom(MIND.zoom); mindStat(); }
function mindNew() { MIND.theme = 'primary'; MIND.zoom = 1; MIND.jm.set_theme('primary'); mindShow({ meta: { name: '新建导图', version: '1.0' }, format: 'node_tree', data: { id: 'root', topic: '中心主题', children: [{ id: 'a1', topic: '分支主题 1' }, { id: 'a2', topic: '分支主题 2' }, { id: 'a3', topic: '分支主题 3' }] } }); mindSetTitle('未命名导图.jm'); }
function mindSel() { if (!MIND.jm) return null; const n = MIND.jm.get_selected_node(); return n || MIND.jm.get_root(); }
act('mind.addChild', () => { const p = mindSel(); if (!p) return; const id = uid('n'); MIND.jm.add_node(p, id, '新主题'); const n = MIND.jm.get_node(id); if (n) { MIND.jm.select_node(n); MIND.jm.begin_edit(n); } mindStat(); });
act('mind.addSibling', () => { const p = mindSel(); if (!p) return; if (p.isroot) { ACT['mind.addChild'].fn(); return; } const id = uid('n'); MIND.jm.insert_node_after(p, id, '新主题'); const n = MIND.jm.get_node(id); if (n) { MIND.jm.select_node(n); MIND.jm.begin_edit(n); } mindStat(); });
act('mind.delNode', () => { const p = mindSel(); if (!p) return; if (p.isroot) { toast('根节点不能删除', 'info'); return; } const par = p.parent; MIND.jm.remove_node(p); if (par) MIND.jm.select_node(par); mindStat(); });
act('mind.edit', () => { const p = mindSel(); if (p) MIND.jm.begin_edit(p); });
act('mind.expandAll', () => { MIND.jm.expand_all(); });
act('mind.collapseAll', () => { const r = MIND.jm.get_root(); MIND.jm.collapse_all(); if (r) MIND.jm.expand_node(r); });
act('mind.zoomIn', () => mindZoom(1.15)); act('mind.zoomOut', () => mindZoom(1 / 1.15));
act('mind.zoomReset', () => { MIND.zoom = 1; MIND.jm.set_zoom(1); mindStat(); });
act('mind.theme', sel => { MIND.theme = sel.value; MIND.jm.set_theme(MIND.theme); mindStat(); });
act('mind.new', () => mindNew());
act('mind.saveJson', () => { const d = MIND.jm.get_data('node_tree'); const json = JSON.stringify({ meta: { name: baseName(MIND.name), version: '1.0', engine: 'jsMind' }, format: 'node_tree', data: d }, null, 2); saveBlob(new Blob([json], { type: 'application/json' }), newName(MIND.name, 'jm.json')); });
act('mind.saveMd', () => { const d = MIND.jm.get_data('node_tree'); let out = ''; const walk = (n, depth) => { out += '  '.repeat(depth) + '- ' + n.topic + '\n'; (n.children || []).forEach(c => walk(c, depth + 1)); }; walk(d, 0); saveBlob(new Blob([out], { type: 'text/markdown' }), newName(MIND.name, 'md')); });
act('mind.import', async () => {
  const v = await uiPrompt({ title: '导入大纲文本为导图', label: '每行一个节点：用 # 的个数或行首 2 个空格表示层级（例如 "# 中心" 下接 "  - 子节点"）', value: '# 中心主题\n- 分支一\n  - 子节点 A\n  - 子节点 B\n- 分支二\n  - 子节点 C', multiline: true });
  if (!v) return; try { const data = mindParseOutline(v); mindShow({ meta: { name: '导入导图', version: '1.0' }, format: 'node_tree', data }); mindSetTitle('导入导图.jm'); toast('已生成导图', 'ok'); } catch (e) { toast('解析失败：' + e.message, 'err'); }
});
function mindParseOutline(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  const items = lines.map(l => { const m = /^(\s*)(#+)?\s*(?:[-*+]\s+)?(.*)$/.exec(l); const indent = (m[1] || '').replace(/\t/g, '  ').length; const level = m[2] ? m[2].length * 2 : indent; return { level, topic: (m[3] || '').trim() || '（空）' }; });
  const base = Math.min(...items.map(i => i.level));
  let root = null; const stack = [];
  items.forEach(it => { const node = { id: uid('n'), topic: it.topic, children: [] }; const lv = it.level - base; if (!root) { root = node; stack[0] = node; return; } while (stack.length > lv) stack.pop(); const parent = stack[Math.max(0, Math.min(stack.length - 1, lv - 1))] || root; parent.children.push(node); stack[lv] = node; });
  const clean = n => { if (!n.children.length) delete n.children; else n.children.forEach(clean); return n; };
  root.id = 'root'; return clean(root);
}
act('mind.savePng', async () => {
  try {
    toast('正在渲染 PNG…', 'info', 1200);
    const host = $('#mindCanvas');
    const canvas = await html2canvas(host, { backgroundColor: '#ffffff', scale: 2, logging: false, useCORS: true });
    canvas.toBlob(b => saveBlob(b, newName(MIND.name, 'png')), 'image/png');
  } catch (e) { console.error(e); toast('PNG 导出失败：' + e.message + '（可改用导出 JSON / Markdown）', 'err'); }
});
async function mindOpenFile(file) { try { const txt = await readAsText(file); let d; if (/\.(md|markdown|txt)$/i.test(file.name)) d = { meta: { name: file.name, version: '1.0' }, format: 'node_tree', data: mindParseOutline(txt) }; else { const j = JSON.parse(txt); d = j.data ? j : { format: 'node_tree', data: j }; if (!d.meta) d.meta = { name: file.name, version: '1.0' }; } mindShow(d); mindSetTitle(file.name); } catch (e) { console.error(e); toast('无法解析该文件', 'err'); } }
act('mind.openJson', async () => { const fs = await pickFiles('.json,.jm,.jm.json,.md,.markdown,.txt', false); if (fs[0]) mindOpenFile(fs[0]); });
act('mind.fullscreen', () => { const el = $('#mindCanvas'); if (el.requestFullscreen) el.requestFullscreen(); });

defMod('mind', {
  title: '思维导图', tabTitle: '思维导图', init() { mindInit(); }, open(file) { return mindOpenFile(file); }, new() { mindNew(); },
  template() { mindSetTitle('项目计划.jm'); mindShow(JSON.parse(JSON.stringify(MIND_DEFAULT))); MIND.theme = 'primary'; MIND.jm.set_theme('primary'); },
  onShow() { setTimeout(() => { try { MIND.jm.resize(); mindStat(); } catch (e) { } }, 50); },
  ribbon: {
    '开始': [
      { label: '文件', items: [{ t: '新建导图', i: 'file-new', a: 'mind.new' }, { t: '导入大纲', i: 'upload', a: 'mind.import' }, { t: '导入 JSON', i: 'folder', a: 'mind.openJson' }] },
      { label: '节点', items: [{ t: '子节点', i: 'plus', a: 'mind.addChild', title: '添加子节点 (Tab)' }, { t: '同级节点', i: 'plus', a: 'mind.addSibling', title: '添加同级节点 (Enter)' }, { t: '编辑文字', i: 'text', a: 'mind.edit', title: '编辑选中节点 (F2)' }, { t: '删除节点', i: 'trash', a: 'mind.delNode', title: '删除节点 (Delete)' }] },
      { label: '显示', items: [{ t: '全部展开', i: 'fit', a: 'mind.expandAll' }, { t: '折叠分支', i: 'minus', a: 'mind.collapseAll' }] },
      { label: '主题', items: [{ sel: MIND_THEMES.map(t => ({ v: t[0], l: t[1] })), a: 'mind.theme', w: 100, title: '主题风格', label: '主题', get: () => MIND.theme }] },
      { label: '缩放', items: [{ t: '缩小', i: 'zoom-out', a: 'mind.zoomOut' }, { t: '放大', i: 'zoom-in', a: 'mind.zoomIn' }, { t: '100%', i: 'search', a: 'mind.zoomReset' }] }
    ],
    '导出': [
      { label: '导出', items: [{ t: '导出 PNG', i: 'image', a: 'mind.savePng' }, { t: '导出 JSON', i: 'save', a: 'mind.saveJson' }, { t: '导出 Markdown', i: 'file-text', a: 'mind.saveMd' }] }
    ]
  }
});