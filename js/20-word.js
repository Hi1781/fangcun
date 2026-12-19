/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 20 · 文字（TipTap 编辑器 / docx-preview / mammoth / docx / Turndown / jsPDF） ============ */
const W = { name: '未命名文档.docx', mode: 'edit', bytes: null, page: { size: 'a4', margin: 'normal', orient: 'portrait' }, line: 'normal', indent: false, lastFind: { q: '', idx: -1 }, dirty: false };
let wordEditor = null;

const W_FONTS = {
  '微软雅黑': '"FZ Sans","Microsoft YaHei","PingFang SC",sans-serif',
  '黑体': '"FZ Sans","SimHei","Heiti SC",sans-serif',
  '宋体': '"FZ Serif","SimSun","Songti SC",serif',
  '楷体': '"FZ Kai","KaiTi","Kaiti SC",STKaiti,serif',
  '仿宋': '"FZ FangSong","FangSong","STFangsong",serif',
  '思源黑体': '"FZ Sans",sans-serif',
  '思源宋体': '"FZ Serif",serif',
  'Arial': 'Arial,Helvetica,sans-serif',
  'Times New Roman': '"Times New Roman",Times,serif',
  'Georgia': 'Georgia,serif',
  'Consolas': 'Consolas,"Courier New",monospace'
};
const W_SIZES = [12, 14, 15, 16, 18, 20, 22, 24, 26, 28, 32, 36, 40, 48];
const W_PAPERS = { a4: [595.28, 841.89], a5: [419.53, 595.28], b5: [498.9, 708.66], letter: [612, 792] };

function wordEl() { return $('#wordPage'); }
function wordEd() { return W.mode === 'edit' && wordEditor ? wordEditor : null; }
function wordNeed() { const e = wordEd(); if (!e) toast('预览模式下为只读，请先转为可编辑', 'info', 1800); return e; }

function wordRenderShell() {
  $('#mod-word').innerHTML = `
    <div class="docbar">
      <span class="doctitle" id="wordTitle">未命名文档.docx</span>
      <span class="doccrumb" id="wordMode">编辑</span>
    </div>
    <div class="findbar" id="wordFind" hidden>
      <input class="inp" id="wfQ" placeholder="查找" aria-label="查找">
      <input class="inp" id="wfR" placeholder="替换为" aria-label="替换为">
      <button class="btn sm" data-act="word.findNext">下一个</button>
      <button class="btn sm" data-act="word.replaceOne">替换</button>
      <button class="btn sm" data-act="word.replaceAll">全部替换</button>
      <span id="wfCount" class="find-count"></span>
      <span style="flex:1"></span><button class="dlg-x" data-act="word.findClose" title="关闭">${ic('close')}</button>
    </div>
    <div class="word-wrap">
      <div class="word-paper" id="wordPaper"><div id="wordPage" class="doc-page"></div></div>
      <div class="word-preview" id="wordPreview" hidden></div>
    </div>`;
  $('#wfQ').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT['word.findNext'].fn(); } if (e.key === 'Escape') ACT['word.findClose'].fn(); });
  $('#wfR').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ACT['word.replaceOne'].fn(); } });
  wordApplyPage();
}

function wordApplyPage() {
  const p = $('#wordPaper'); if (!p) return;
  p.dataset.size = W.page.size; p.dataset.margin = W.page.margin;
  p.dataset.orient = W.page.orient === 'landscape' ? 'landscape' : 'portrait';
  p.dataset.line = W.line || 'normal'; p.dataset.indent = W.indent ? '1' : '0';
  $$('#ribbonBody select[data-change="word.lineHeight"]').forEach(s => s.value = W.line || 'normal');
  $$('#ribbonBody select[data-change="word.pageSize"]').forEach(s => s.value = W.page.size);
  $$('#ribbonBody select[data-change="word.pageOrient"]').forEach(s => s.value = W.page.orient);
  $$('#ribbonBody select[data-change="word.pageMargin"]').forEach(s => s.value = W.page.margin);
}

/* ---------- 编辑器挂载 ---------- */
function wordMount(html) {
  const host = wordEl(); const K = window.TipTapKit;
  if (!K) { host.innerHTML = html; host.contentEditable = 'true'; return; }
  if (wordEditor) { try { wordEditor.destroy(); } catch (e) { } wordEditor = null; }
  host.innerHTML = ''; host.removeAttribute('contenteditable');
  wordEditor = new K.Editor({
    element: host,
    extensions: [
      K.StarterKit.configure({ heading: { levels: [1, 2, 3, 4] }, history: { depth: 300, newGroupDelay: 400 } }),
      K.Underline, K.TextStyle, K.FontFamily, K.FontSize, K.Color,
      K.Highlight.configure({ multicolor: true }),
      K.TextAlign.configure({ types: ['heading', 'paragraph'] }),
      K.Table.configure({ resizable: false, allowTableNodeSelection: true }), K.TableRow, K.TableHeader, K.TableCell,
      K.Image.configure({ inline: false, allowBase64: true, HTMLAttributes: { class: 'doc-img' } }),
      K.Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener', target: '_blank' } }),
      K.TaskList, K.TaskItem.configure({ nested: true }),
      K.Subscript, K.Superscript,
      K.Placeholder.configure({ placeholder: '开始输入…' })
    ],
    content: html || '<p></p>',
    editorProps: { attributes: { spellcheck: 'false', class: 'doc-page', 'aria-label': '文档正文' } },
    onUpdate: () => { W.dirty = true; wordUpdateStat(); },
    onSelectionUpdate: () => wordQueueSync(),
    onTransaction: () => wordQueueSync(),
    onFocus: () => wordQueueSync()
  });
  const sync = () => { try { syncRibbon(); } catch (e) { } };
  if (wordEditor.on) { wordEditor.on('update', sync); wordEditor.on('selectionUpdate', sync); }
}
function wordQueueSync() { clearTimeout(wordQueueSync._t); wordQueueSync._t = setTimeout(() => { try { syncRibbon(); } catch (e) { } }, 40); }

function wordSetMode(mode) {
  W.mode = mode;
  $('#wordPaper').hidden = mode !== 'edit';
  $('#wordPreview').hidden = mode !== 'preview';
  $('#wordMode').textContent = mode === 'edit' ? '编辑' : '只读预览';
  try { renderRibbon('word'); } catch (e) { }
}
function wordUpdateStat() {
  const t = wordEditor ? wordEditor.getText() : (wordEl().innerText || '');
  const chars = t.replace(/\s/g, '').length;
  const paras = wordEditor ? wordEditor.state.doc.childCount : wordEl().children.length;
  setStatus(`字数 ${chars} · 段落 ${paras}`, W.mode === 'preview' ? '只读预览' : '');
}

/* ---------- 新建 / 打开 / 模板 ---------- */
function wordBlank() {
  W.name = '未命名文档.docx'; W.bytes = null; W.dirty = false;
  $('#wordTitle').textContent = W.name; $('#wordPreview').innerHTML = '';
  wordSetMode('edit');
  wordMount('<h1>标题</h1><p>从这里开始撰写正文。</p>');
  wordUpdateStat();
  MODS.word.tabTitle = '文字 · ' + baseName(W.name);
}
function wordTemplate(key) {
  const T = {
    minutes: `<h1 style="text-align:center">项目周例会 · 会议纪要</h1><p style="text-align:center;color:#666">时间：2026 年 12 月 18 日 14:00　地点：三楼会议室　记录人：×××</p><h2>一、参会人员</h2><p>主持人：×××　参会：×××、×××、×××　请假：×××</p><h2>二、上周行动项回顾</h2><ul><li>完成登录模块联调，遗留 1 个边界问题已提缺陷单。</li><li>完成首页改版视觉评审，按意见调整第二版。</li><li>压测报告延后至本周五提交。</li></ul><h2>三、本次讨论要点</h2><ol><li><b>范围确认：</b>一期只做核心流程，报表导出挪到二期。</li><li><b>排期风险：</b>设计资源下周被占用两天，相关页面顺延。</li><li><b>验收口径：</b>以演示环境数据为准，截图留档。</li></ol><h2>四、决议与待办</h2><table><tbody><tr><th>事项</th><th>负责人</th><th>截止时间</th></tr><tr><td>补充边界用例</td><td>×××</td><td>12 月 22 日</td></tr><tr><td>压测报告</td><td>×××</td><td>12 月 19 日</td></tr><tr><td>二期范围清单</td><td>×××</td><td>12 月 25 日</td></tr></tbody></table><p style="color:#888">—— 纪要同步发送至参会人邮箱</p>`,
    resume: `<h1 style="text-align:center">张 三</h1><p style="text-align:center;color:#555">前端工程师 · 杭州　｜　138-0000-0000　｜　zhangsan@example.com</p><hr><h2>个人简介</h2><p>5 年前端开发经验，熟悉 Vue / React 生态与可视化方向，主导过两个中后台系统的架构与落地。</p><h2>工作经历</h2><h3>某某科技 · 高级前端工程师　2022.03 — 至今</h3><ul><li>负责数据看板平台搭建，首屏加载时间下降 42%。</li><li>沉淀组件库 30+ 组件，需求交付周期缩短约 25%。</li></ul><h3>某某网络 · 前端工程师　2020.06 — 2022.02</h3><ul><li>参与低代码平台的渲染引擎开发与性能优化。</li></ul><h2>教育背景</h2><p>某某大学 · 计算机科学与技术 · 本科　2016 — 2020</p><h2>技能清单</h2><ul><li>语言：JavaScript / TypeScript / HTML / CSS</li><li>框架：Vue 3、React、Vite、Node.js</li><li>方向：可视化、性能优化、工程化</li></ul>`,
    notice: `<h1 style="text-align:center">关于×××有关事项的通知</h1><p style="text-align:center;color:#666">各部门、各项目组：</p><p>为规范工作流程、提高协作效率，经研究决定，现将有关事项通知如下。</p><h2>一、适用范围</h2><p>本通知适用于公司全体在职员工及外派人员，自发布之日起执行。</p><h2>二、具体要求</h2><ol><li>各部门于每周五 17:00 前提交本周进展，统一使用标准模板。</li><li>跨部门协作事项须在系统内建档，明确责任人与完成时限。</li><li>涉及对外发布的材料，须经分管负责人审核后报办公室备案。</li></ol><h2>三、执行时间</h2><p>自 2026 年 12 月 22 日起施行，原有规定与本通知不一致的，以本通知为准。</p><p style="text-align:right;margin-top:36px">×××办公室</p><p style="text-align:right;color:#666">2026 年 12 月 19 日</p>`,
    contract: `<h1 style="text-align:center">项目合作合同</h1><p style="text-align:center;color:#666">合同编号：FC-2026-012</p><p><b>甲方（委托方）：</b>××× 有限公司　　地址：×××　　联系人：×××</p><p><b>乙方（承接方）：</b>××× 科技有限公司　　地址：×××　　联系人：×××</p><p>甲乙双方本着平等自愿、诚实信用的原则，就本项目合作事宜达成如下协议：</p><h2>第一条　合作内容</h2><p>乙方按甲方确认的需求文档，完成系统的设计、开发、测试与交付，具体范围以附件一《需求清单》为准。</p><h2>第二条　合同金额与支付</h2><p>合同总金额为人民币（大写）××× 元整。签订后 5 个工作日内支付 30%，验收通过后 10 个工作日内支付 60%，质保期满支付余款 10%。</p><h2>第三条　交付与验收</h2><p>乙方应于 2027 年 3 月 31 日前完成交付。甲方应在收到交付物后 10 个工作日内完成验收，逾期未提出书面异议视为验收通过。</p><h2>第四条　知识产权</h2><p>本项目定制开发成果的著作权归甲方所有；乙方原有技术组件及通用工具仍归乙方所有，甲方享有永久免费使用权。</p><h2>第五条　保密</h2><p>双方对合作中知悉的对方商业秘密负有保密义务，保密期限自合同终止之日起三年。</p><h2>第六条　违约与争议</h2><p>任何一方违约，应赔偿对方因此遭受的直接损失。争议由双方协商解决，协商不成提交合同签订地人民法院管辖。</p><p style="margin-top:34px">甲方（盖章）：＿＿＿＿＿＿＿＿　　乙方（盖章）：＿＿＿＿＿＿＿＿</p><p>授权代表：＿＿＿＿＿＿　　　　　　授权代表：＿＿＿＿＿＿</p><p style="color:#666">签订日期：　　年　　月　　日　　签订地点：×××</p>`,
    proposal: `<h1 style="text-align:center">×××项目实施方案</h1><p style="text-align:center;color:#666">编制单位：×××　　版本：V1.0　　日期：2026-12-19</p><h2>一、项目背景</h2><p>现有流程依赖人工台账与线下沟通，数据分散、口径不一，难以支撑快速决策。本项目拟通过统一平台整合业务数据，缩短流转周期。</p><h2>二、目标与指标</h2><ul><li>关键流程线上化率 ≥ 90%。</li><li>单笔业务平均处理时长由 3.5 天压缩至 1 天以内。</li><li>数据口径统一，月度报表人工整理工时下降 70%。</li></ul><h2>三、范围</h2><p>一期覆盖申请、审批、归档三个环节；统计分析、移动端、外部系统对接列入二期。</p><h2>四、实施计划</h2><table><tbody><tr><th>阶段</th><th>时间</th><th>主要交付物</th></tr><tr><td>需求与设计</td><td>第 1—3 周</td><td>需求规格说明书、原型</td></tr><tr><td>开发与联调</td><td>第 4—9 周</td><td>可运行系统、接口文档</td></tr><tr><td>试运行</td><td>第 10—11 周</td><td>试运行报告</td></tr><tr><td>验收上线</td><td>第 12 周</td><td>验收报告、运维手册</td></tr></tbody></table><h2>五、资源与预算</h2><p>投入人力：产品 1 人、开发 3 人、测试 1 人。预算合计 ××× 万元，其中软件与云资源占 60%，人力占 40%。</p><h2>六、风险与应对</h2><ul><li><b>需求变更：</b>建立变更评审机制，超出范围的需求进入二期。</li><li><b>数据迁移：</b>提前两周做字段映射与清洗演练。</li><li><b>人员流动：</b>关键模块双人备份，文档随代码同步。</li></ul>`,
    summary: `<h1 style="text-align:center">2026 年度工作总结</h1><p style="text-align:center;color:#666">部门：×××　　汇报人：×××　　日期：2026-12-19</p><h2>一、全年主要工作</h2><ol><li>完成核心业务系统重构，接口平均响应时间下降 46%。</li><li>推动三项流程线上化，人工环节由 12 步减至 5 步。</li><li>组织内部分享 24 场，沉淀文档 130 余篇。</li></ol><h2>二、量化成绩</h2><table><tbody><tr><th>指标</th><th>年初目标</th><th>实际完成</th><th>达成率</th></tr><tr><td>项目按期交付率</td><td>90%</td><td>94%</td><td>104%</td></tr><tr><td>线上故障数</td><td>≤ 6 次</td><td>3 次</td><td>150%</td></tr><tr><td>用户满意度</td><td>85 分</td><td>91 分</td><td>107%</td></tr></tbody></table><h2>三、存在的问题</h2><ul><li>需求评审不够前置，个别项目返工两次以上。</li><li>测试自动化覆盖不足，回归依赖人工。</li><li>跨部门信息同步滞后，接口联调周期偏长。</li></ul><h2>四、明年计划</h2><ol><li>建立需求分级评审机制，返工率压到 5% 以内。</li><li>核心链路自动化测试覆盖率达到 60%。</li><li>推进二期功能上线，完成与三个外部系统的对接。</li></ol>`,
    letter: `<h1 style="text-align:center">邀 请 函</h1><p style="text-align:center;color:#666">INVITATION</p><p>尊敬的 ××× 先生／女士：</p><p>您好！</p><p>为共同探讨行业发展趋势，分享实践经验，我方定于 2027 年 1 月 16 日（星期六）下午 14:00，在×××会议中心（×××路 88 号）举办「×××年度交流会」。诚挚邀请您莅临指导。</p><h2>活动安排</h2><table><tbody><tr><th>时间</th><th>环节</th></tr><tr><td>13:30—14:00</td><td>签到入场</td></tr><tr><td>14:00—15:30</td><td>主题分享</td></tr><tr><td>15:30—16:10</td><td>圆桌对话</td></tr><tr><td>16:10—17:00</td><td>自由交流与茶歇</td></tr></tbody></table><p>如蒙应允，烦请于 2027 年 1 月 8 日前回复，以便安排席位。联系人：×××　电话：138-0000-0000　邮箱：example@example.com。</p><p>期待与您相见。</p><p style="text-align:right;margin-top:32px">××× 有限公司</p><p style="text-align:right;color:#666">2026 年 12 月 19 日</p>`,
    report: `<h1 style="text-align:center">工作周报（第 51 周）</h1><p>姓名：×××　部门：×××　周期：12.14 — 12.18</p><h2>一、本周完成</h2><ol><li>完成 A 项目接口补全与联调，覆盖 12 个接口。</li><li>修复缺陷 9 个（严重 1 个，一般 6 个，轻微 2 个）。</li><li>输出《导出模块设计方案》并通过评审。</li></ol><h2>二、下周计划</h2><ol><li>启动 B 模块开发，完成数据层与列表页。</li><li>配合测试完成回归与上线准备。</li></ol><h2>三、问题与风险</h2><ul><li>第三方接口限流，批量任务需要改成分片执行。</li><li>设计稿变更 2 处，需评估排期影响。</li></ul><h2>四、需要支持</h2><p>需要运维协助申请新的测试环境账号。</p>` };
  wordBlank(); W.dirty = false; wordMount(T[key] || T.minutes); wordEditor && wordEditor.commands.focus('end'); wordUpdateStat();
}
async function wordOpen(file) {
  const e = extOf(file.name); W.name = file.name; W.dirty = false; $('#wordTitle').textContent = file.name;
  $('#wordPreview').innerHTML = '';
  MODS.word.tabTitle = '文字 · ' + baseName(file.name); renderTabs();
  if (e === 'docx' || e === 'doc') {
    const buf = await readAsArrayBuffer(file); W.bytes = buf;
    try {
      const container = $('#wordPreview');
      await docxPreview.renderAsync(buf.slice(0), container, null, { className: 'docx', inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: true, experimental: false });
      wordMapPreviewFonts(container);
    } catch (err) { console.error(err); container.innerHTML = `<div style="padding:30px;color:#a33">渲染失败：${esc(err.message)}。可直接转为可编辑。</div>`; }
    wordSetMode('preview'); wordUpdateStat();
    return;
  }
  let html = '';
  if (e === 'md' || e === 'markdown') html = DOMPurify.sanitize(marked.parse(await readAsText(file)));
  else if (e === 'html' || e === 'htm') html = DOMPurify.sanitize((await readAsText(file)).replace(/^[\s\S]*?<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, ''));
  else { const t = await readAsText(file); html = `<p>${esc(t).replace(/\n/g, '<br>')}</p>`; }
  W.bytes = null; wordSetMode('edit'); wordMount(html || '<p></p>'); W.dirty = false; wordUpdateStat();
}
async function wordToEditable() {
  if (W.mode === 'edit') return;
  if (!W.bytes) { wordSetMode('edit'); return; }
  try {
    const res = await mammoth.convertToHtml({ arrayBuffer: W.bytes.slice(0) });
    wordSetMode('edit'); wordMount(DOMPurify.sanitize(res.value || '<p></p>')); W.dirty = false; wordUpdateStat();
  } catch (e) { console.error(e); toast('转换失败：' + e.message, 'err'); }
}
act('word.showPreview', () => { if (W.bytes) wordSetMode('preview'); else toast('当前文档没有原始 .docx 可预览', 'info'); });
act('word.toEdit', () => wordToEditable());

/* ---------- 行内 / 段落命令 ---------- */
function wordCmd(fn) { const ed = wordNeed(); if (!ed) return; fn(ed.chain().focus()).run(); wordQueueSync(); }
act('word.bold', () => wordCmd(c => c.toggleBold()), () => wordEditor && wordEditor.isActive('bold'));
act('word.italic', () => wordCmd(c => c.toggleItalic()), () => wordEditor && wordEditor.isActive('italic'));
act('word.underline', () => wordCmd(c => c.toggleUnderline()), () => wordEditor && wordEditor.isActive('underline'));
act('word.strike', () => wordCmd(c => c.toggleStrike()), () => wordEditor && wordEditor.isActive('strike'));
act('word.superscript', () => wordCmd(c => c.toggleSuperscript()), () => wordEditor && wordEditor.isActive('superscript'));
act('word.subscript', () => wordCmd(c => c.toggleSubscript()), () => wordEditor && wordEditor.isActive('subscript'));
act('word.code', () => wordCmd(c => c.toggleCode()), () => wordEditor && wordEditor.isActive('code'));

act('word.foreColor', btn => openPalette(btn, c => { if (c) wordCmd(c2 => c2.setColor(c)); }));
act('word.hilite', btn => openPalette(btn, c => { if (c === null) wordCmd(c2 => c2.unsetHighlight()); else if (c) wordCmd(c2 => c2.setHighlight({ color: c })); }, { clear: true }));
act('word.fontName', sel => {
  const v = sel.value;
  if (v === '__pick') { refreshFontSelect(); openFontPicker(); return; }
  fzApplyFont(v);
});
act('word.fontSize', sel => { const px = Number(sel.value); if (px) wordCmd(c => c.setFontSize(px + 'px')); });
act('word.block', btn => {
  const a = btn.dataset.arg;
  wordCmd(c => { if (a === 'H1') return c.toggleHeading({ level: 1 }); if (a === 'H2') return c.toggleHeading({ level: 2 }); if (a === 'H3') return c.toggleHeading({ level: 3 }); if (a === 'pre') return c.toggleCodeBlock(); if (a === 'blockquote') return c.toggleBlockquote(); return c.setParagraph(); });
}, btn => { if (!wordEditor) return false; const a = btn.dataset.arg; return a === 'pre' ? wordEditor.isActive('codeBlock') : a === 'blockquote' ? wordEditor.isActive('blockquote') : /^H[1-3]$/.test(a) ? wordEditor.isActive('heading', { level: +a[1] }) : wordEditor.isActive('paragraph'); });
act('word.blockSel', sel => {
  const a = sel.value;
  wordCmd(c => {
    if (a === 'p') return c.setParagraph();
    if (a === 'pre') return wordEditor.isActive('codeBlock') ? null : c.toggleCodeBlock();
    const lv = +a[1];
    if (wordEditor.isActive('heading', { level: lv })) return null;
    return c.setHeading({ level: lv });
  });
});
['justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull'].forEach(c => {
  act('word.' + c, () => { const al = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right', justifyFull: 'justify' }[c]; wordCmd(c2 => c2.setTextAlign(al)); }, () => wordEditor && wordEditor.isActive({ textAlign: { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right', justifyFull: 'justify' }[c] }));
});
act('word.insertUnorderedList', () => wordCmd(c => c.toggleBulletList()), () => wordEditor && wordEditor.isActive('bulletList'));
act('word.insertOrderedList', () => wordCmd(c => c.toggleOrderedList()), () => wordEditor && wordEditor.isActive('orderedList'));
act('word.taskList', () => wordCmd(c => c.toggleTaskList()), () => wordEditor && wordEditor.isActive('taskList'));
act('word.blockquote', () => wordCmd(c => c.toggleBlockquote()), () => wordEditor && wordEditor.isActive('blockquote'));
act('word.codeBlock', () => wordCmd(c => c.toggleCodeBlock()), () => wordEditor && wordEditor.isActive('codeBlock'));
act('word.clearFormat', () => wordCmd(c => c.unsetAllMarks().clearNodes()));
act('word.undo', () => wordCmd(c => c.undo()));
act('word.redo', () => wordCmd(c => c.redo()));
act('word.new', () => wordBlank());
act('word.open', async () => { const fs = await pickFiles('.docx,.doc,.txt,.md,.markdown,.html,.htm', false); if (fs[0]) wordOpen(fs[0]); });
act('word.cut', () => { const ed = wordNeed(); if (!ed) return; ed.commands.focus(); setTimeout(() => { try { document.execCommand('cut'); } catch (e) { } }, 0); });
act('word.copy', () => { const ed = wordNeed(); if (!ed) return; ed.commands.focus(); setTimeout(() => { try { document.execCommand('copy'); toast('已复制', 'ok', 1100); } catch (e) { } }, 0); });
act('word.paste', async () => {
  const ed = wordNeed(); if (!ed) return;
  try {
    const t = await navigator.clipboard.readText(); if (!t) return;
    const lines = t.replace(/\r/g, '').split('\n');
    ed.chain().focus().insertContent(lines.map(l => ({ type: 'paragraph', content: l ? [{ type: 'text', text: l }] : [] }))).run();
  } catch (e) { toast('浏览器未授权读取剪贴板，请按 Ctrl+V', 'info'); }
});

act('word.table', async () => {
  const v = await uiPrompt({ title: '插入表格', label: '行数 × 列数', value: '3x4' });
  if (!v) return; const m = /(\d+)\s*[x×*,，]\s*(\d+)/i.exec(v); const r = clamp(+((m || [])[1] || 3), 1, 50), c = clamp(+((m || [])[2] || 3), 1, 20);
  const ed = wordNeed(); if (ed) ed.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
});
act('word.image', async () => {
  const fs = await pickFiles('image/*', false); if (!fs[0]) return;
  const url = await readAsDataURL(fs[0]); W.dirty = true;
  const ed = wordNeed(); if (ed) ed.chain().focus().setImage({ src: url, alt: fs[0].name, title: fs[0].name }).run();
});
act('word.link', async () => {
  const ed = wordNeed(); if (!ed) return;
  const hasSel = !ed.state.selection.empty;
  const url = await uiPrompt({ title: '插入链接', label: '链接地址', value: 'https://', placeholder: 'https://example.com' }); if (!url) return;
  if (hasSel) ed.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  else ed.chain().focus().insertContent(`<a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>`).run();
});
act('word.unlink', () => wordCmd(c => c.extendMarkRange('link').unsetLink()));
act('word.hr', () => wordCmd(c => c.setHorizontalRule()));
act('word.print', () => wordPrint());

/* 表格命令 */
act('word.tRowAfter', () => wordCmd(c => c.addRowAfter()));
act('word.tRowBefore', () => wordCmd(c => c.addRowBefore()));
act('word.tColAfter', () => wordCmd(c => c.addColumnAfter()));
act('word.tColBefore', () => wordCmd(c => c.addColumnBefore()));
act('word.tDelRow', () => wordCmd(c => c.deleteRow()));
act('word.tDelCol', () => wordCmd(c => c.deleteColumn()));
act('word.tMerge', () => wordCmd(c => c.mergeCells()));
act('word.tSplit', () => wordCmd(c => c.splitCell()));
act('word.tHead', () => wordCmd(c => c.toggleHeaderRow()));
act('word.tDel', () => wordCmd(c => c.deleteTable()));

/* 页面设置 */
act('word.pageSize', sel => { W.page.size = sel.value; wordApplyPage(); });
act('word.pageOrient', sel => { W.page.orient = sel.value; wordApplyPage(); });
act('word.pageMargin', sel => { W.page.margin = sel.value; wordApplyPage(); });

/* ---------- 查找 / 替换 ---------- */
act('word.find', () => { const f = $('#wordFind'); f.hidden = !f.hidden; if (!f.hidden) { $('#wfQ').focus(); $('#wfQ').select(); } });
act('word.findClose', () => { $('#wordFind').hidden = true; $('#wfCount').textContent = ''; const ed = wordEd(); if (ed) ed.commands.focus(); });
function wordFindMatches(q) {
  const out = []; const ed = wordEditor; if (!q || !ed) return out;
  const ql = q.toLowerCase();
  ed.state.doc.descendants((node, pos) => {
    if (!node.isText) return;
    const low = (node.text || '').toLowerCase(); let i = 0;
    while ((i = low.indexOf(ql, i)) >= 0) { out.push({ from: pos + i, to: pos + i + q.length }); i += Math.max(1, q.length); }
  });
  return out;
}
act('word.findNext', () => {
  const ed = wordNeed(); if (!ed) return;
  const q = $('#wfQ').value.trim(); const c = $('#wfCount'); if (!q) return;
  const ms = wordFindMatches(q);
  if (!ms.length) { c.textContent = '未找到'; return; }
  if (W.lastFind.q !== q) W.lastFind = { q, idx: -1 };
  W.lastFind.idx = (W.lastFind.idx + 1) % ms.length;
  const m = ms[W.lastFind.idx];
  ed.chain().focus().setTextSelection({ from: m.from, to: m.to }).scrollIntoView().run();
  c.textContent = `${W.lastFind.idx + 1} / ${ms.length}`;
});
act('word.replaceOne', () => {
  const ed = wordNeed(); if (!ed) return;
  const q = $('#wfQ').value.trim(), r = $('#wfR').value; if (!q) return;
  const sel = ed.state.selection; const cur = ed.state.doc.textBetween(sel.from, sel.to, '');
  if (!sel.empty && cur.toLowerCase() === q.toLowerCase()) {
    ed.chain().focus().insertContentAt({ from: sel.from, to: sel.to }, r).run();
    wordUpdateStat(); ACT['word.findNext'].fn();
  } else ACT['word.findNext'].fn();
});
act('word.replaceAll', () => {
  const ed = wordNeed(); if (!ed) return;
  const q = $('#wfQ').value.trim(), r = $('#wfR').value; if (!q) return;
  const ms = wordFindMatches(q); if (!ms.length) { $('#wfCount').textContent = '未找到'; return; }
  let tr = ed.state.tr;
  for (let i = ms.length - 1; i >= 0; i--) tr = tr.insertText(r, ms[i].from, ms[i].to);
  ed.view.dispatch(tr); W.dirty = true; wordUpdateStat();
  $('#wfCount').textContent = `已替换 ${ms.length} 处`; W.lastFind = { q: '', idx: -1 };
});
act('word.stats', () => {
  const ed = wordEd(); if (!ed) return;
  const txt = ed.getText(); const noSpace = txt.replace(/\s/g, '');
  const cjk = (txt.match(/[\u3400-\u9fff]/g) || []).length;
  const latin = (txt.replace(/[\u3400-\u9fff]/g, ' ').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length;
  const est = Math.max(1, Math.ceil($('#wordPage').scrollHeight / 1040));
  const row = (k, v) => `<div class="kv-row"><span>${k}</span><b>${v}</b></div>`;
  uiModal({ title: '字数统计', width: 340, body: `<div class="kv-stack">${row('字符（不计空格）', noSpace.length)}${row('汉字', cjk)}${row('英文 / 数字词', latin)}${row('总词数', cjk + latin)}${row('段落', ed.state.doc.childCount)}${row('预估页数', est + ' 页')}${row('阅读时长', '约 ' + Math.max(1, Math.ceil((cjk + latin) / 400)) + ' 分钟')}</div>`, buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }] });
});

/* ---------- 版式增强 ---------- */
act('word.lineHeight', sel => { W.line = sel.value; wordApplyPage(); toast('全文行距已调整', 'ok', 1000); }, () => W.line || 'normal');
act('word.firstIndent', () => { W.indent = !W.indent; wordApplyPage(); }, () => !!W.indent);
act('word.insertDate', () => {
  const ed = wordNeed(); if (!ed) return;
  const d = new Date(); const txt = `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  ed.chain().focus().insertContent(txt).run();
});
act('word.insertToc', () => {
  const ed = wordNeed(); if (!ed) return;
  const items = [];
  ed.state.doc.descendants((node, pos) => { if (node.type.name === 'heading') items.push({ level: node.attrs.level, text: node.textContent.trim(), pos }); });
  if (!items.length) { toast('文档中还没有标题（标题 1–4），先设置标题再插入目录', 'info', 2200); return; }
  const html = '<p><b>目录</b></p>' + items.map(it => `<p style="margin-left:${(it.level - 1) * 1.6}em;line-height:1.7">${esc(it.level)}　${esc(it.text || '（无标题）')}</p>`).join('') + '<p></p>';
  ed.chain().focus().insertContent(html).run(); toast(`已插入目录（${items.length} 个标题）`, 'ok', 1600);
});
act('word.selectAll', () => { const ed = wordNeed(); if (!ed) return; ed.chain().focus().selectAll().run(); });

/* ---------- 导出 ---------- */
function wordStyleInfo(el) {
  const cs = getComputedStyle(el); const st = el.style || {};
  const color = (st.color || cs.color || ''); const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(color);
  return {
    bold: st.fontWeight === 'bold' || +cs.fontWeight >= 600, italic: st.fontStyle === 'italic' || cs.fontStyle === 'italic', underline: (cs.textDecorationLine || '').includes('underline'), strike: (cs.textDecorationLine || '').includes('line-through'),
    color: m && !(m[1] === '0' && m[2] === '0' && m[3] === '0') ? [m[1], m[2], m[3]].map(x => (+x).toString(16).padStart(2, '0')).join('') : null,
    sizePx: parseFloat(cs.fontSize) || 15, font: st.fontFamily || cs.fontFamily || '', hi: (st.backgroundColor && st.backgroundColor !== 'transparent' && st.backgroundColor !== 'rgba(0, 0, 0, 0)') ? st.backgroundColor : null, al: cs.textAlign, tag: el.tagName
  };
}
function wordInlineRuns(node, D, inherit) {
  const out = [];
  node.childNodes.forEach(n => {
    if (n.nodeType === 3) {
      if (!n.nodeValue) return;
      const o = { text: n.nodeValue };
      if (inherit.bold) o.bold = true; if (inherit.italic) o.italics = true; if (inherit.underline) o.underline = { type: 'single' }; if (inherit.strike) o.strike = true;
      if (inherit.color) o.color = inherit.color;
      const half = Math.round(inherit.sizePx * 1.5); if (half >= 12 && half <= 200) o.size = half;
      if (inherit.font) { const _f = String(inherit.font).split(',')[0].replace(/["']/g, '').trim(); o.font = ({ 'FZ Sans': '微软雅黑', 'FZ Serif': '宋体', 'FZ Kai': '楷体', 'FZ FangSong': '仿宋' })[_f] || _f; }
      if (inherit.hi) { const h = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(inherit.hi); if (h) o.shading = { fill: [h[1], h[2], h[3]].map(x => (+x).toString(16).padStart(2, '0')).join('') }; }
      out.push(new D.TextRun(o)); return;
    }
    if (n.nodeType !== 1) return;
    if (n.tagName === 'BR') { out.push(new D.TextRun({ text: '\n' })); return; }
    if (n.tagName === 'IMG') return;
    if (n.tagName === 'INPUT' || n.tagName === 'LABEL') return;
    const st = wordStyleInfo(n);
    const inh = { bold: inherit.bold || st.bold, italic: inherit.italic || st.italic, underline: inherit.underline || st.underline, strike: inherit.strike || st.strike, color: st.color || inherit.color, sizePx: parseFloat(st.sizePx) || inherit.sizePx, font: st.font || inherit.font, hi: (n.style.backgroundColor && n.style.backgroundColor !== 'transparent' ? n.style.backgroundColor : inherit.hi) };
    if (n.tagName === 'A') { out.push(new D.ExternalHyperlink({ link: n.getAttribute('href') || '#', children: wordInlineRuns(n, D, inh) })); return; }
    out.push(...wordInlineRuns(n, D, inh));
  });
  if (!out.length) out.push(new D.TextRun({ text: '' }));
  return out;
}
async function wordExportDocx() {
  const D = window.docx; if (!D) { toast('DOCX 导出组件未就绪', 'err'); return; }
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType, Table, TableRow, TableCell, WidthType, ImageRun, BorderStyle } = D;
  const children = [];
  const align = el => { const a = getComputedStyle(el).textAlign; return ({ center: AlignmentType.CENTER, right: AlignmentType.RIGHT, justify: AlignmentType.JUSTIFIED }[a] || undefined); };
  const baseInh = { bold: false, italic: false, underline: false, strike: false, color: null, sizePx: 15, font: '' };
  const blocks = Array.from(wordEl().children);
  for (const el of blocks) {
    const tag = el.tagName;
    if (/^H[1-6]$/.test(tag)) {
      const lvl = { H1: HeadingLevel.HEADING_1, H2: HeadingLevel.HEADING_2, H3: HeadingLevel.HEADING_3 }[tag] || HeadingLevel.HEADING_4;
      children.push(new Paragraph({ heading: lvl, alignment: align(el), children: wordInlineRuns(el, D, { ...baseInh, sizePx: parseFloat(getComputedStyle(el).fontSize) || 24, bold: true }) }));
    } else if (tag === 'P' || tag === 'DIV') {
      const imgs = $$('img', el);
      if (!el.textContent.trim() && imgs.length) {
        for (const im of imgs) { try { const buf = await (await fetch(im.src)).arrayBuffer(); const nat = await loadImage(im.src); const w = Math.min(480, nat.naturalWidth || 400), h = Math.round(w * (nat.naturalHeight || 300) / (nat.naturalWidth || 400)); children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: buf, transformation: { width: w, height: h } })] })); } catch (e) { } }
        continue;
      }
      const runs = wordInlineRuns(el, D, { ...baseInh, sizePx: parseFloat(getComputedStyle(el).fontSize) || 15 });
      children.push(new Paragraph({ alignment: align(el), spacing: { after: 120, line: 300 }, children: runs }));
      for (const im of imgs) {
        if (im.src.startsWith('data:')) { try { const buf = await (await fetch(im.src)).arrayBuffer(); const nat = await loadImage(im.src); const w = Math.min(480, nat.naturalWidth || 400), h = Math.round(w * (nat.naturalHeight || 300) / (nat.naturalWidth || 400)); children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: buf, transformation: { width: w, height: h } })] })); } catch (e) { } }
      }
    } else if (tag === 'UL' || tag === 'OL') {
      let i = 0; $$('li', el).forEach(li => {
        i++; const p = li.querySelector(':scope > p') || li;
        const kids = wordInlineRuns(p, D, baseInh);
        if (tag === 'OL') kids.unshift(new TextRun({ text: i + '. ' }));
        children.push(new Paragraph(tag === 'UL' ? { bullet: { level: 0 }, spacing: { after: 60 }, children: kids } : { spacing: { after: 60 }, children: kids }));
      });
    } else if (tag === 'BLOCKQUOTE') {
      $$(':scope > p', el).forEach(p => children.push(new Paragraph({ indent: { left: 420 }, spacing: { after: 100 }, children: wordInlineRuns(p, D, { ...baseInh, italic: true, color: '555555' }) })));
    } else if (tag === 'PRE') {
      el.innerText.split('\n').forEach(line => children.push(new Paragraph({ spacing: { after: 0 }, children: [new TextRun({ text: line, font: 'Consolas', size: 20 })] })));
      children.push(new Paragraph({ children: [new TextRun({ text: '' })] }));
    } else if (tag === 'HR') {
      children.push(new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'BBBBBB' } }, children: [new TextRun({ text: '' })] }));
    } else if (tag === 'TABLE') {
      const rows = $$('tr', el).map(tr => new TableRow({ children: $$('th,td', tr).map(td => new TableCell({ shading: td.tagName === 'TH' ? { fill: 'F1F3F5' } : undefined, children: [new Paragraph({ children: wordInlineRuns(td, D, { ...baseInh, bold: td.tagName === 'TH', sizePx: 14 }) })] })) }));
      if (rows.length) children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows }));
      children.push(new Paragraph({ children: [new TextRun({ text: '' })] }));
    } else if (tag === 'IMG' && el.src.startsWith('data:')) {
      try { const buf = await (await fetch(el.src)).arrayBuffer(); const nat = await loadImage(el.src); const w = Math.min(480, nat.naturalWidth || 400), h = Math.round(w * (nat.naturalHeight || 300) / (nat.naturalWidth || 400)); children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ data: buf, transformation: { width: w, height: h } })] })); } catch (e) { }
    } else {
      children.push(new Paragraph({ children: wordInlineRuns(el, D, baseInh) }));
    }
  }
  if (!children.length) children.push(new Paragraph({ children: [new TextRun('')] }));
  const doc = new Document({ styles: { default: { document: { run: { font: 'Microsoft YaHei', size: 22 }, paragraph: { spacing: { line: 300 } } } } }, sections: [{ properties: {}, children }] });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, newName(W.name, 'docx'));
}
async function htmlToPdf(el, fileName) {
  const { jsPDF } = window.jspdf;
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
  const base = W_PAPERS[W.page.size] || W_PAPERS.a4; const land = W.page.orient === 'landscape';
  const format = land ? [base[1], base[0]] : base;
  const pdf = new jsPDF({ unit: 'pt', format, orientation: land ? 'landscape' : 'portrait' });
  const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
  const ratio = pw / canvas.width; const pageH = Math.floor(ph / ratio);
  let y = 0, first = true;
  while (y < canvas.height) {
    const slice = document.createElement('canvas'); slice.width = canvas.width; slice.height = Math.min(pageH, canvas.height - y);
    const cx = slice.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, slice.width, slice.height); cx.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (!first) pdf.addPage();
    pdf.addImage(slice.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, slice.height * ratio); first = false; y += pageH;
  }
  saveBlob(pdf.output('blob'), fileName);
}
act('word.exportDocx', () => wordExportDocx().catch(e => { console.error(e); toast('导出失败：' + e.message, 'err'); }));
act('word.exportPdf', async () => { try { toast('正在导出 PDF…', 'info', 1400); await htmlToPdf($('#wordPaper'), newName(W.name, 'pdf')); } catch (e) { console.error(e); toast('导出失败：' + e.message, 'err'); } });
act('word.exportHtml', () => { const full = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(baseName(W.name))}</title><style>body{max-width:820px;margin:40px auto;font-family:'Microsoft YaHei',sans-serif;line-height:1.8}table{border-collapse:collapse}td,th{border:1px solid #999;padding:6px 10px}blockquote{border-left:3px solid #ccc;margin:0;padding-left:14px;color:#555}</style></head><body>${wordEl().innerHTML}</body></html>`; saveBlob(new Blob([full], { type: 'text/html' }), newName(W.name, 'html')); });
act('word.exportMd', () => { const td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced' }); td.keep(['table']); saveBlob(new Blob([td.turndown(wordEl().innerHTML)], { type: 'text/markdown' }), newName(W.name, 'md')); });
act('word.exportTxt', () => saveBlob(new Blob([wordEl().innerText], { type: 'text/plain' }), newName(W.name, 'txt')));

/* ---------- 功能区定义 ---------- */
defMod('word', {
  title: '文字', tabTitle: '文字文档',
  init() { wordRenderShell(); wordBlank(); },
  open(file) { return wordOpen(file); },
  new() { wordBlank(); },
  template(k) { wordTemplate(k); },
  onShow() { wordApplyPage(); wordQueueSync(); wordUpdateStat(); },
  ribbon: {
    '开始': [
      { label: '文件', items: [{ t: '新建', i: 'file-new', a: 'word.new' }, { t: '打开', i: 'folder', a: 'word.open' }, { t: '撤销', i: 'undo', a: 'word.undo', sm: true }, { t: '重做', i: 'redo', a: 'word.redo', sm: true }] },
      { label: '剪贴板', items: [{ col: [{ t: '粘贴', i: 'paste', a: 'word.paste', sm: true }, { t: '清除格式', i: 'eraser', a: 'word.clearFormat', sm: true }] }, { col: [{ t: '剪切', i: 'scissors', a: 'word.cut', sm: true }, { t: '复制', i: 'copy', a: 'word.copy', sm: true }] }] },
      {
        label: '字体', items: [
          {
            col: [
              { html: `<div class="rib-field"><select class="rib-sel" style="width:128px" data-change="word.fontName" title="字体" aria-label="字体">${Object.keys(W_FONTS).map(f => `<option value="${f}">${f}</option>`).join('')}</select><select class="rib-sel" style="width:70px" data-change="word.fontSize" title="字号" aria-label="字号">${W_SIZES.map(s => `<option value="${s}"${s === 15 ? ' selected' : ''}>${s}px</option>`).join('')}</select></div>` },
              { html: `<div class="rrow"><button class="rib-btn sm" data-act="word.bold" title="加粗 Ctrl+B">${ic('bold')}</button><button class="rib-btn sm" data-act="word.italic" title="倾斜 Ctrl+I">${ic('italic')}</button><button class="rib-btn sm" data-act="word.underline" title="下划线 Ctrl+U">${ic('underline')}</button><button class="rib-btn sm" data-act="word.strike" title="删除线">${ic('strike')}</button><button class="rib-btn sm" data-act="word.superscript" title="上标">x²</button><button class="rib-btn sm" data-act="word.subscript" title="下标">x₂</button><button class="rib-btn sm" data-act="word.code" title="行内代码">${ic('code')}</button></div>` }
            ]
          }
        ]
      },
      { label: '颜色', items: [{ col: [{ t: '文字颜色', i: 'color', a: 'word.foreColor', sm: true }, { t: '高亮', i: 'highlight', a: 'word.hilite', sm: true }] }] },
      {
        label: '段落', items: [
          { col: [{ t: '左对齐', i: 'align-left', a: 'word.justifyLeft', sm: true }, { t: '右对齐', i: 'align-right', a: 'word.justifyRight', sm: true }] },
          { col: [{ t: '居中', i: 'align-center', a: 'word.justifyCenter', sm: true }, { t: '两端', i: 'align-justify', a: 'word.justifyFull', sm: true }] },
          { col: [{ t: '项目符号', i: 'list-ul', a: 'word.insertUnorderedList', sm: true }, { t: '编号', i: 'list-ol', a: 'word.insertOrderedList', sm: true }] },
          { col: [{ t: '任务列表', i: 'check', a: 'word.taskList', sm: true }, { t: '引用', i: 'quote', a: 'word.blockquote', sm: true }] }
        ]
      },
      { label: '样式', items: [{ html: `<div class="rib-field"><select class="rib-sel" style="width:104px" data-change="word.blockSel" title="段落样式" aria-label="段落样式"><option value="p">正文</option><option value="h1">标题 1</option><option value="h2">标题 2</option><option value="h3">标题 3</option><option value="pre">代码块</option></select></div>` }, { t: '代码块', i: 'code', a: 'word.codeBlock', sm: true }] },
      { label: '编辑', items: [{ t: '查找替换', i: 'search', a: 'word.find' }, { t: '字数统计', i: 'file-text', a: 'word.stats' }, { t: '转为可编辑', i: 'wand', a: 'word.toEdit' }, { t: '宏', i: 'code', a: 'app.macro' }, { t: '修订记录', i: 'clock', a: 'app.revision' }] }
    ],
    '插入': [
      { label: '插入', items: [{ t: '表格', i: 'table', a: 'word.table' }, { t: '图片', i: 'image', a: 'word.image' }, { t: '链接', i: 'link', a: 'word.link' }, { t: '取消链接', i: 'close', a: 'word.unlink', sm: true }, { t: '分隔线', i: 'hr', a: 'word.hr' }] },
      { label: '日期与目录', items: [{ t: '插入日期', i: 'clock', a: 'word.insertDate' }, { t: '自动目录', i: 'list-ul', a: 'word.insertToc' }] },
      {
        label: '表格', items: [
          { col: [{ t: '上方加行', i: 'plus', a: 'word.tRowBefore', sm: true }, { t: '下方加行', i: 'plus', a: 'word.tRowAfter', sm: true }, { t: '删除行', i: 'trash', a: 'word.tDelRow', sm: true }] },
          { col: [{ t: '左侧加列', i: 'plus', a: 'word.tColBefore', sm: true }, { t: '右侧加列', i: 'plus', a: 'word.tColAfter', sm: true }, { t: '删除列', i: 'trash', a: 'word.tDelCol', sm: true }] },
          { col: [{ t: '合并单元格', i: 'merge', a: 'word.tMerge', sm: true }, { t: '拆分', i: 'layers', a: 'word.tSplit', sm: true }, { t: '表头行', i: 'table', a: 'word.tHead', sm: true }] },
          { t: '删除表格', i: 'trash', a: 'word.tDel', sm: true }
        ]
      },
      { label: '浏览', items: [{ t: '只读预览', i: 'file', a: 'word.showPreview', title: '查看原始 docx 的高保真渲染' }, { t: '转为可编辑', i: 'wand', a: 'word.toEdit' }] }
    ],
    '页面': [
      {
        label: '页面设置', items: [
          { sel: [{ v: 'a4', l: 'A4' }, { v: 'a5', l: 'A5' }, { v: 'b5', l: 'B5' }, { v: 'letter', l: 'Letter' }], a: 'word.pageSize', get: () => W.page.size, lbl: '纸张', w: 92 },
          { sel: [{ v: 'portrait', l: '纵向' }, { v: 'landscape', l: '横向' }], a: 'word.pageOrient', get: () => W.page.orient, lbl: '方向', w: 84 },
          { sel: [{ v: 'normal', l: '常规' }, { v: 'narrow', l: '窄' }, { v: 'wide', l: '宽' }], a: 'word.pageMargin', get: () => W.page.margin, lbl: '页边距', w: 84 }
        ]
      },
      { label: '版式', items: [{ sel: [{ v: 'normal', l: '单倍' }, { v: 'loose', l: '1.5 倍' }, { v: 'double', l: '2 倍' }], a: 'word.lineHeight', get: () => W.line || 'normal', lbl: '全文行距', w: 86 }, { t: '首行缩进', i: 'indent', a: 'word.firstIndent', title: '正文段落首行缩进两字符' }] }
    ],
    'AI 助手': [
      { label: 'AI 写作（需在设置中配置密钥）', items: [{ t: '纠错', i: 'check', a: 'word.aiFix' }, { t: '润色', i: 'wand', a: 'word.aiPolish' }, { t: '扩写', i: 'plus', a: 'word.aiExpand' }, { t: '缩写', i: 'minus', a: 'word.aiShorten' }, { t: '续写', i: 'file-text', a: 'word.aiContinue' }, { t: '摘要', i: 'file', a: 'word.aiSummary' }] },
      { label: '翻译', items: [{ t: '译为英文', i: 'export', a: 'word.aiEn' }, { t: '译为中文', i: 'download', a: 'word.aiZh' }, { t: '全文翻译', i: 'layers', a: 'word.aiDoc' }] },
      { label: '配置', items: [{ t: 'AI 设置', i: 'settings', a: 'app.settings' }, { t: '云字体库', i: 'download', a: 'app.cloudFonts' }] }
    ],
    '审阅': [
      {
        label: '检查', items: [
          { t: '文档体检', i: 'check', a: 'app.audit' },
          { t: '查重', i: 'layers', a: 'app.dupCheck' },
          { t: '纠错', i: 'wand', a: 'app.proofread' }
        ]
      },
      { label: '修订', items: [{ t: '修订记录', i: 'clock', a: 'app.revision' }, { t: '字数统计', i: 'file-text', a: 'word.stats' }] },
      { label: '批注与宏', items: [{ t: '宏', i: 'code', a: 'app.macro' }, { t: 'AI 校对', i: 'wand', a: 'word.aiFix' }, { t: 'AI 摘要', i: 'file', a: 'word.aiSummary' }] }
    ],
    '导出': [
      { label: '导出', items: [{ t: '导出 DOCX', i: 'save', a: 'word.exportDocx' }, { t: '导出 PDF', i: 'export', a: 'word.exportPdf' }, { t: '导出 HTML', i: 'file', a: 'word.exportHtml' }, { t: '导出 Markdown', i: 'file-text', a: 'word.exportMd' }, { t: '导出 TXT', i: 'file-text', a: 'word.exportTxt' }, { t: '打印', i: 'print', a: 'word.print' }] }
    ]
  }
});
/* ---------- 预览字体映射 / 打印 / 划词工具条 / AI 入口 ---------- */
function wordMapPreviewFonts(container) {
  const map = [[/simsun|songti|st ?song|宋体|serif/i, '"FZ Serif","Songti SC",SimSun,serif'], [/simhei|heiti|黑体|microsoft yahei|微软雅黑|pingfang|sans-serif/i, '"FZ Sans","Microsoft YaHei",sans-serif'], [/kaiti|stkaiti|楷体/i, '"FZ Kai","KaiTi",serif'], [/fangsong|仿宋/i, '"FZ FangSong","FangSong",serif']];
  container.querySelectorAll('[style]').forEach(el => {
    const ff = el.style.fontFamily; if (!ff) return;
    for (const [re, val] of map) { if (re.test(ff)) { el.style.fontFamily = val; break; } }
  });
}
function wordPrint() {
  const html = W.mode === 'edit' && wordEditor ? wordEditor.getHTML() : $('#wordPreview').innerHTML;
  if (!html || !html.trim()) { toast('文档为空，没有可打印内容', 'info'); return; }
  document.body.dataset.printing = 'word';
  setTimeout(() => { window.print(); setTimeout(() => { delete document.body.dataset.printing; }, 300); }, 30);
}
(function initWordSelBar() {
  const bar = document.createElement('div'); bar.className = 'selbar'; bar.id = 'wordSelbar'; bar.hidden = true;
  bar.innerHTML = `<button data-sb="copy" title="复制">${ic('copy')}复制</button><button data-sb="cut" title="剪切">${ic('scissors')}剪切</button><button data-sb="all" title="全选">${ic('layers')}全选</button><span class="sb-sep"></span><button data-sb="bold" title="加粗">${ic('bold')}加粗</button><button data-sb="hilite" title="高亮">${ic('highlight')}高亮</button><button data-sb="find" title="查找">${ic('search')}查找</button><span class="sb-sep"></span><button class="ai" data-sb="fix" title="AI 纠错">${ic('check')}纠错</button><button class="ai" data-sb="polish" title="AI 润色">${ic('wand')}润色</button><button class="ai" data-sb="expand" title="AI 扩写">${ic('plus')}扩写</button><button class="ai" data-sb="continue" title="AI 续写">${ic('file-text')}续写</button><button class="ai" data-sb="en" title="AI 译为英文">${ic('export')}译英</button><button class="ai" data-sb="zh" title="AI 译为中文">${ic('download')}译中</button>`;
  document.body.appendChild(bar);
  let curText = '';
  const hide = () => { bar.hidden = true; };
  const selText = () => { try { const s = wordEditor.state.selection; if (s.empty) return ''; return wordEditor.state.doc.textBetween(s.from, s.to, '\n').trim(); } catch (e) { return ''; } };
  const place = () => {
    if (document.body.dataset.mod !== 'word' || W.mode !== 'edit' || !wordEditor || !wordEditor.isFocused) return hide();
    if (document.body.dataset.printing) return hide();
    const txt = selText(); if (!txt) return hide();
    curText = txt;
    const dom = window.getSelection(); if (!dom || !dom.rangeCount) return hide();
    const r = dom.getRangeAt(0).getBoundingClientRect(); if (!r || (!r.width && !r.height)) return hide();
    bar.hidden = false;
    const bw = bar.offsetWidth || 320, bh = bar.offsetHeight || 42, vw = window.innerWidth, vh = window.innerHeight;
    let left = r.left + r.width / 2 - bw / 2; left = Math.max(8, Math.min(vw - bw - 8, left));
    let top = r.top - bh - 10;
    if (top < 52) top = Math.min(vh - bh - 8, r.bottom + 10);
    bar.style.left = left + 'px'; bar.style.top = top + 'px';
  };
  let raf = 0; const queue = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
  document.addEventListener('selectionchange', () => { if (document.body.dataset.mod === 'word') queue(); });
  document.addEventListener('pointerdown', e => { if (!bar.hidden && !bar.contains(e.target) && !e.target.closest('#wordPage')) hide(); }, true);
  window.addEventListener('resize', queue);
  const wrap = document.querySelector('#mod-word');
  document.addEventListener('scroll', () => { if (document.body.dataset.mod === 'word') queue(); }, true);
  bar.addEventListener('pointerdown', e => e.preventDefault());
  bar.addEventListener('click', async e => {
    const b = e.target.closest('[data-sb]'); if (!b) return;
    const k = b.dataset.sb; const ed = wordNeed(); if (!ed) return;
    if (k === 'copy' || k === 'cut') {
      try { await navigator.clipboard.writeText(curText); } catch (err) { const ta = document.createElement('textarea'); ta.value = curText; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { } ta.remove(); }
      if (k === 'cut') wordCmd(c => c.deleteSelection());
      toast(k === 'copy' ? '已复制到剪贴板' : '已剪切', 'ok', 1400);
    } else if (k === 'all') { ed.commands.selectAll(); }
    else if (k === 'bold') { wordCmd(c => c.toggleBold()); }
    else if (k === 'hilite') { wordCmd(c => c.toggleHighlight({ color: '#FCE588' })); }
    else if (k === 'find') { const f = $('#wordFind'); f.hidden = false; $('#wfQ').value = curText; $('#wfQ').focus(); $('#wfQ').select(); hide(); }
    else if (k === 'en') { aiRun('translate', { to: '英文' }); }
    else if (k === 'zh') { aiRun('translate', { to: '中文' }); }
    else { aiRun(k); }
  });
})();
['fix', 'polish', 'expand', 'shorten', 'continue', 'summary'].forEach(k => act('word.ai' + k[0].toUpperCase() + k.slice(1), () => aiRun(k)));
act('word.aiEn', () => aiRun('translate', { to: '英文' }));
act('word.aiZh', () => aiRun('translate', { to: '中文' }));
act('word.aiDoc', () => aiRun('translateDoc', { to: '由模型自动判断：中文译英文，英文译中文' }));
