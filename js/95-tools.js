/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 95 · 工具箱（12 个离线小工具） ============ */
const TOOLS = [
  { id: 'text', t: '文本整理', d: '排序 · 去重 · 去空行 · 大小写', i: 'file-text' },
  { id: 'pwd', t: '随机密码', d: '本地生成，可调长度与字符集', i: 'settings' },
  { id: 'jsoncsv', t: 'CSV / JSON 互转', d: '表格数据与 JSON 双向转换', i: 'table' },
  { id: 'md', t: 'Markdown 预览', d: '编辑并实时渲染 Markdown，可导出 HTML', i: 'file-text' },
  { id: 'diff', t: '文本对比', d: 'diff-match-patch 逐字差异高亮', i: 'layers' },
  { id: 'json', t: 'JSON 格式化', d: '格式化 / 压缩 / 语法校验', i: 'file' },
  { id: 'b64', t: 'Base64 编解码', d: '支持中文与任意 UTF-8 文本', i: 'export' },
  { id: 'url', t: 'URL 编解码', d: 'encodeURIComponent / decodeURIComponent', i: 'link' },
  { id: 'hash', t: '哈希计算', d: 'SHA-1 / SHA-256 / SHA-384 / SHA-512', i: 'search' },
  { id: 'qr', t: '二维码', d: '生成二维码 PNG · 识别图片中的二维码', i: 'qr' },
  { id: 'zip', t: 'ZIP 压缩 / 解压', d: '打包多个文件，或查看并解压 ZIP', i: 'folder' },
  { id: 'regex', t: '正则测试', d: '高亮匹配并列出分组', i: 'search' },
  { id: 'time', t: '时间戳转换', d: 'Unix 秒 / 毫秒 ↔ 本地时间', i: 'clock' },
  { id: 'color', t: '颜色转换', d: 'HEX / RGB / HSL 互转与取色', i: 'color' },
  { id: 'number', t: '进制与字节', d: '二 / 八 / 十 / 十六进制互转，字节单位换算', i: 'settings' },
  { id: 'stats', t: '文本统计', d: '字符 / 行数 / 词数 / 阅读时长实时统计', i: 'chart' },
  { id: 'urlparse', t: 'URL 参数解析', d: '拆解协议、主机、路径与查询参数', i: 'link' },
  { id: 'base64img', t: '图片 Base64', d: '图片转 Data URL，或从 Data URL 预览下载', i: 'image' },
  { id: 'aes', t: '文本加密 AES', d: 'AES-256-GCM 口令加密与解密，全程本地', i: 'settings' }
];
const bytesToB64 = buf => { const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf); let s = ''; const CH = 0x8000; for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); };
const b64ToBytes = b64 => { const bin = atob(b64.replace(/\s/g, '')); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); return u8; };

function toolsInit() {
  $('#mod-tools').innerHTML = `<div class="tools-head"><h2>工具箱</h2></div><div class="tools-grid" id="toolsGrid"></div>`;
  $('#toolsGrid').innerHTML = TOOLS.map(t => `<button class="tool-card" data-tool="${t.id}"><span class="tico">${ic(t.i)}</span><span class="tinfo"><b>${t.t}</b><span class="td">${t.d}</span></span></button>`).join('');
  $$('#toolsGrid .tool-card').forEach(b => b.onclick = () => openTool(b.dataset.tool));
}
function openTool(id) {
  const meta = TOOLS.find(t => t.id === id); const body = document.createElement('div');
  const m = uiModal({ title: meta.t, width: 760, body, buttons: [{ text: '关闭', cls: 'primary', onClick: c => c() }], onOpen: () => { TOOLFN[id](body); } });
  return m;
}
const TOOLFN = {
  text(el) {
    el.innerHTML = `<div class="field"><label>文本（每行一条）</label><textarea class="inp" id="tlTx" rows="12" style="font-family:var(--mono)">香蕉\n苹果\n香蕉\n\n  橙子  \n苹果</textarea></div><div class="row wrap" style="margin:10px 0"><button class="btn" data-tx="asc">升序</button><button class="btn" data-tx="desc">降序</button><button class="btn" data-tx="uniq">去重</button><button class="btn" data-tx="trim">去首尾空格</button><button class="btn" data-tx="empty">去空行</button><button class="btn" data-tx="rev">反转行序</button><button class="btn" data-tx="upper">转为大写</button><button class="btn" data-tx="lower">转为小写</button><span id="tlTxMsg" style="font-size:12px;color:var(--ink3)"></span></div>`;
    const ta = $('#tlTx', el), msg = $('#tlTxMsg', el);
    el.querySelectorAll('[data-tx]').forEach(b => b.onclick = () => {
      let lines = ta.value.replace(/\r/g, '').split('\n'); const before = lines.length;
      const k = b.dataset.tx;
      if (k === 'asc') lines.sort((a, b) => a.localeCompare(b, 'zh')); else if (k === 'desc') lines.sort((a, b) => b.localeCompare(a, 'zh'));
      else if (k === 'uniq') lines = [...new Set(lines)]; else if (k === 'trim') lines = lines.map(l => l.trim());
      else if (k === 'empty') lines = lines.filter(l => l.trim() !== ''); else if (k === 'rev') lines.reverse();
      else if (k === 'upper') lines = lines.map(l => l.toUpperCase()); else if (k === 'lower') lines = lines.map(l => l.toLowerCase());
      ta.value = lines.join('\n'); msg.textContent = `${before} 行 → ${lines.length} 行`;
    });
  },
  pwd(el) {
    el.innerHTML = `<div class="field"><label>长度：<b id="tlPwLenV">20</b></label><input type="range" id="tlPwLen" min="8" max="64" value="20" style="width:100%;accent-color:var(--accent)"></div><div class="row wrap" style="margin:10px 0;gap:14px"><label class="chk"><input type="checkbox" id="tlPwU" checked>大写</label><label class="chk"><input type="checkbox" id="tlPwL" checked>小写</label><label class="chk"><input type="checkbox" id="tlPwD" checked>数字</label><label class="chk"><input type="checkbox" id="tlPwS" checked>符号</label></div><div class="row"><input class="inp" id="tlPwOut" readonly style="flex:1;font-family:var(--mono);font-size:15px;height:38px"><button class="btn primary" id="tlPwGo">生成</button><button class="btn" id="tlPwCopy">复制</button></div><div class="tool-out" id="tlPwInfo" style="min-height:40px;margin-top:10px"></div>`;
    const sets = [['tlPwU', 'ABCDEFGHJKLMNPQRSTUVWXYZ'], ['tlPwL', 'abcdefghijkmnopqrstuvwxyz'], ['tlPwD', '23456789'], ['tlPwS', '!@#$%^&*-_=+?']];
    const rnd = n => { const a = new Uint32Array(n); crypto.getRandomValues(a); return a; };
    const gen = () => {
      const len = +$('#tlPwLen', el).value; let pool = '', must = ''; sets.forEach(([id, cs]) => { if ($('#' + id, el).checked) { pool += cs; must += cs[Math.floor(rnd(1)[0] / 4294967296 * cs.length)]; } });
      if (!pool) { toast('至少选择一种字符', 'info'); return; } const r = rnd(len); let out = must.split('');
      for (let i = out.length; i < len; i++) out.push(pool[r[i] % pool.length]);
      for (let i = out.length - 1; i > 0; i--) { const j = r[i] % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
      const v = out.slice(0, len).join(''); $('#tlPwOut', el).value = v;
      const bits = Math.round(len * Math.log2(pool.length)); const level = bits >= 128 ? '很强' : bits >= 80 ? '强' : bits >= 50 ? '中等' : '偏弱';
      $('#tlPwInfo', el).textContent = `约 ${bits} bit 熵 · 强度：${level} · 字符池 ${pool.length} 个 · 由浏览器加密随机数生成`;
    };
    $('#tlPwLen', el).oninput = e => { $('#tlPwLenV', el).textContent = e.target.value; gen(); };
    el.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = gen);
    $('#tlPwGo', el).onclick = gen; $('#tlPwCopy', el).onclick = () => { navigator.clipboard.writeText($('#tlPwOut', el).value).then(() => toast('已复制', 'ok')).catch(() => toast('复制失败', 'err')); };
    gen();
  },
  jsoncsv(el) {
    el.innerHTML = `<div class="tool-pane"><div class="field"><label>JSON（对象数组）</label><textarea class="inp" id="tlJCJ" rows="11" style="font-family:var(--mono)">[{"姓名":"张三","部门":"研发","城市":"杭州"},{"姓名":"李四","部门":"设计","城市":"上海"}]</textarea></div><div class="field"><label>CSV</label><textarea class="inp" id="tlJCC" rows="11" style="font-family:var(--mono)"></textarea></div><div class="full row"><button class="btn primary" id="tlJC2">JSON → CSV</button><button class="btn" id="tlJC3">CSV → JSON</button><span id="tlJCMsg" style="font-size:12px;color:var(--ink3)"></span></div></div>`;
    const toCsv = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    $('#tlJC2', el).onclick = () => { try { const arr = JSON.parse($('#tlJCJ', el).value); if (!Array.isArray(arr)) throw new Error('需要 JSON 数组'); const keys = [...new Set(arr.flatMap(o => Object.keys(o)))].filter(k => typeof arr.find(o => o[k] != null)?.[k] !== 'object'); $('#tlJCC', el).value = [keys.join(','), ...arr.map(o => keys.map(k => toCsv(o[k] == null ? '' : String(o[k]))).join(','))].join('\n'); $('#tlJCMsg', el).textContent = `${arr.length} 行 · ${keys.length} 列`; } catch (e) { toast('转换失败：' + e.message, 'err'); } };
    $('#tlJC3', el).onclick = () => { try { const rows = []; let row = [], cur = '', q = false; const t = $('#tlJCC', el).value; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (q) { if (ch === '"' && t[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { row.push(cur); cur = ''; } else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (ch !== '\r') cur += ch; } if (cur !== '' || row.length) { row.push(cur); rows.push(row); } const data = rows.filter(r => r.some(c => c !== '')); if (data.length < 2) throw new Error('至少需要表头和一行数据'); const keys = data[0]; const arr = data.slice(1).map(r => Object.fromEntries(keys.map((k, i) => [k, r[i] ?? '']))); $('#tlJCJ', el).value = JSON.stringify(arr, null, 2); $('#tlJCMsg', el).textContent = `${arr.length} 条记录`; } catch (e) { toast('转换失败：' + e.message, 'err'); } };
  },
  md(el) {
    el.innerHTML = `<div class="tool-pane"><div class="field"><label>Markdown 源文</label><textarea class="inp" id="tlMdIn" rows="16" style="font-family:var(--mono)"># 标题\n\n这里写 **Markdown**，右侧实时预览。\n\n- 支持列表、表格、代码块\n- 支持 \`行内代码\` 与 [链接](https://example.com)\n\n\`\`\`js\nconsole.log('hello');\n\`\`\`\n\n> 引用一段话。</textarea></div><div class="field"><label>预览</label><div class="md-preview" id="tlMdOut" style="height:360px"></div></div><div class="full row"><button class="btn" id="tlMdHtml">导出 HTML 文件</button></div></div>`;
    const inp = $('#tlMdIn', el), out = $('#tlMdOut', el);
    const draw = () => { out.innerHTML = DOMPurify.sanitize(marked.parse(inp.value)); out.querySelectorAll('pre code').forEach(b => { try { hljs.highlightElement(b); } catch (e) { } }); };
    inp.oninput = draw; draw();
    $('#tlMdHtml', el).onclick = () => saveBlob(new Blob([`<!doctype html><meta charset="utf-8"><title>Markdown</title><body style="max-width:780px;margin:40px auto;font-family:system-ui;line-height:1.7">${out.innerHTML}</body>`], { type: 'text/html' }), 'markdown.html');
  },
  diff(el) {
    el.innerHTML = `<div class="tool-pane"><div class="field"><label>原文本</label><textarea class="inp" id="tlDA" rows="9">离线办公套件 1.0 版本</textarea></div><div class="field"><label>新文本</label><textarea class="inp" id="tlDB" rows="9">离线全能办公套件 1.2 版本</textarea></div><div class="full row"><button class="btn primary" id="tlDGo">开始对比</button><span style="font-size:12px;color:#777"><del style="background:#ffe0e0">红色为删除</del>　<ins style="background:#d8f5df">绿色为新增</ins></span></div><div class="full"><div class="diff-out" id="tlDOut"></div></div></div>`;
    $('#tlDGo', el).onclick = () => { const dmp = new diff_match_patch(); const d = dmp.diff_main($('#tlDA', el).value, $('#tlDB', el).value); dmp.diff_cleanupSemantic(d); $('#tlDOut', el).innerHTML = dmp.diff_prettyHtml(d).replace(/&para;/g, '↵<br>'); };
  },
  json(el) {
    el.innerHTML = `<div class="field"><label>JSON 文本</label><textarea class="inp" id="tlJIn" rows="10" style="font-family:var(--mono)">{"name":"WPS 网页版","offline":true,"engines":29,"modules":["文字","表格","演示","PDF","图片","视频","思维导图","流程图","工具箱"]}</textarea></div><div class="row" style="margin:10px 0"><button class="btn primary" data-j="fmt">格式化</button><button class="btn" data-j="min">压缩</button><button class="btn" data-j="chk">校验</button><span id="tlJMsg" style="font-size:12px;color:#666"></span></div><div class="tool-out" id="tlJOut"></div>`;
    el.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { const inp = $('#tlJIn', el), out = $('#tlJOut', el), msg = $('#tlJMsg', el); try { const o = JSON.parse(inp.value); if (b.dataset.j === 'fmt') out.textContent = JSON.stringify(o, null, 2); else if (b.dataset.j === 'min') out.textContent = JSON.stringify(o); else out.textContent = '✔ 语法正确：' + (Array.isArray(o) ? `数组，${o.length} 项` : typeof o === 'object' && o ? `对象，${Object.keys(o).length} 个键` : typeof o); if (b.dataset.j !== 'chk') { inp.value = out.textContent; msg.textContent = '已格式化'; } else msg.textContent = ''; } catch (e) { msg.textContent = '✘ ' + e.message; out.textContent = ''; } });
  },
  b64(el) {
    el.innerHTML = `<div class="tool-pane"><div class="field"><label>原文</label><textarea class="inp" id="tlBIn" rows="8">你好，WPS 网页版！</textarea></div><div class="field"><label>Base64</label><textarea class="inp" id="tlBOut" rows="8" style="font-family:var(--mono)"></textarea></div><div class="full row"><button class="btn primary" id="tlBEnc">编码 →</button><button class="btn" id="tlBDec">← 解码</button></div></div>`;
    const enc = () => { $('#tlBOut', el).value = bytesToB64(new TextEncoder().encode($('#tlBIn', el).value)); };
    $('#tlBEnc', el).onclick = enc;
    $('#tlBDec', el).onclick = () => { try { $('#tlBIn', el).value = new TextDecoder().decode(b64ToBytes($('#tlBOut', el).value)); } catch (e) { toast('不是有效的 Base64', 'err'); } };
    enc();
  },
  url(el) {
    el.innerHTML = `<div class="field"><label>原文</label><textarea class="inp" id="tlUIn" rows="4">https://example.com/搜索?q=离线 办公&lang=中文</textarea></div><div class="row" style="margin:10px 0"><button class="btn primary" id="tlUEnc">编码</button><button class="btn" id="tlUDec">解码</button></div><div class="tool-out" id="tlUOut"></div>`;
    $('#tlUEnc', el).onclick = () => { $('#tlUOut', el).textContent = encodeURIComponent($('#tlUIn', el).value); };
    $('#tlUDec', el).onclick = () => { try { $('#tlUOut', el).textContent = decodeURIComponent($('#tlUIn', el).value); } catch (e) { toast('解码失败：' + e.message, 'err'); } };
  },
  hash(el) {
    el.innerHTML = `<div class="field"><label>待计算文本</label><textarea class="inp" id="tlHIn" rows="4">hello wps</textarea></div><div class="row" style="margin:10px 0"><select class="inp" id="tlHAlg" style="width:160px"><option>SHA-1</option><option selected>SHA-256</option><option>SHA-384</option><option>SHA-512</option></select><button class="btn primary" id="tlHGo">计算哈希</button></div><div class="tool-out" id="tlHOut"></div>`;
    $('#tlHGo', el).onclick = async () => { try { const buf = await crypto.subtle.digest($('#tlHAlg', el).value, new TextEncoder().encode($('#tlHIn', el).value)); $('#tlHOut', el).textContent = Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { toast('计算失败：' + e.message, 'err'); } };
  },
  qr(el) {
    el.innerHTML = `<div class="seg" style="margin-bottom:12px"><button class="on" data-q="gen">生成二维码</button><button data-q="scan">识别二维码</button></div>
      <div id="tlQGen"><div class="field"><label>内容（网址 / 文本）</label><textarea class="inp" id="tlQIn" rows="3">https://example.com 离线办公</textarea></div><div class="row" style="margin:10px 0"><button class="btn primary" id="tlQGo">生成</button><button class="btn" id="tlQDl">下载 PNG</button></div><div class="qr-box" id="tlQBox"></div></div>
      <div id="tlQScan" hidden><div class="row"><input type="file" id="tlQFile" accept="image/*"><span style="font-size:12px;color:#777">选择一张含二维码的图片</span></div><div class="tool-out" id="tlQOut" style="margin-top:10px"></div><div class="qr-box" id="tlQPrev" style="margin-top:10px"></div></div>`;
    el.querySelectorAll('.seg button').forEach(b => b.onclick = () => { el.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b)); $('#tlQGen', el).hidden = b.dataset.q !== 'gen'; $('#tlQScan', el).hidden = b.dataset.q !== 'scan'; });
    let qr = null;
    const make = () => { const box = $('#tlQBox', el); box.innerHTML = ''; qr = new QRCode(box, { text: $('#tlQIn', el).value || ' ', width: 240, height: 240, correctLevel: QRCode.CorrectLevel.M }); };
    $('#tlQGo', el).onclick = make; make();
    $('#tlQDl', el).onclick = () => { const c = $('#tlQBox canvas', el); const img = $('#tlQBox img', el); const url = c ? c.toDataURL('image/png') : (img ? img.src : ''); if (url) saveBlob(dataURLtoBlob(url), '二维码.png'); };
    $('#tlQFile', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; const url = await readAsDataURL(f); const im = await loadImage(url); const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height); const r = jsQR(d.data, d.width, d.height); $('#tlQOut', el).textContent = r ? r.data : '未识别到二维码'; $('#tlQPrev', el).innerHTML = `<img src="${url}" style="max-width:240px">`; };
  },
  zip(el) {
    el.innerHTML = `<div class="row" style="margin-bottom:10px"><button class="btn primary" id="tlZMake">选择文件并打包 ZIP</button><input type="file" id="tlZFile" accept=".zip" style="display:none"><button class="btn" id="tlZOpenBtn">打开 ZIP 查看 / 解压</button></div><div class="tool-out" id="tlZOut" style="min-height:60px">—</div><div id="tlZList" style="margin-top:10px"></div>`;
    $('#tlZMake', el).onclick = async () => { const fs = await pickFiles('', true); if (!fs.length) return; const zip = new JSZip(); fs.forEach(f => zip.file(f.name, f)); const blob = await zip.generateAsync({ type: 'blob' }); saveBlob(blob, '打包_' + fs.length + '个文件.zip'); };
    $('#tlZOpenBtn', el).onclick = () => $('#tlZFile', el).click();
    $('#tlZFile', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const zip = await JSZip.loadAsync(f); const names = Object.keys(zip.files).filter(n => !zip.files[n].dir); $('#tlZOut', el).textContent = `${f.name}：${names.length} 个文件`; $('#tlZList', el).innerHTML = names.map(n => `<div class="vd-op" style="margin-bottom:6px"><span style="word-break:break-all">${esc(n)} <small style="color:#999">${fmtBytes((zip.files[n]._data && zip.files[n]._data.uncompressedSize) || 0)}</small></span><button class="btn sm" data-z="${esc(n)}">下载</button></div>`).join('') + `<button class="btn" id="tlZAll" style="margin-top:6px">解压全部到文件夹（逐个下载）</button>`;
        $$('#tlZList [data-z]', el).forEach(b => b.onclick = async () => { const d = await zip.files[b.dataset.z].async('uint8array'); saveBlob(new Blob([d]), b.dataset.z.split('/').pop()); });
        $('#tlZAll', el).onclick = async () => { for (const n of names) { const d = await zip.files[n].async('uint8array'); saveBlob(new Blob([d]), n.split('/').pop()); await sleep(300); } };
      } catch (err) { toast('不是有效的 ZIP：' + err.message, 'err'); } };
  },
  regex(el) {
    el.innerHTML = `<div class="row"><input class="inp" id="tlRePat" style="flex:1;font-family:var(--mono)" value="(\\d{4})-(\\d{2})-(\\d{2})" placeholder="正则表达式"><input class="inp" id="tlReFlags" style="width:70px;font-family:var(--mono)" value="g" placeholder="flags"></div><div class="field" style="margin-top:10px"><label>测试文本</label><textarea class="inp" id="tlReText" rows="6">截止日期 2026-12-18，另一日期 2026-01-03。</textarea></div><div class="row" style="margin:10px 0"><button class="btn primary" id="tlReGo">测试</button><span id="tlReMsg" style="font-size:12px;color:#666"></span></div><div class="tool-out" id="tlReOut"></div>`;
    $('#tlReGo', el).onclick = () => { const out = $('#tlReOut', el), msg = $('#tlReMsg', el); out.textContent = ''; try { let flags = $('#tlReFlags', el).value; if (!flags.includes('g')) flags += 'g'; const re = new RegExp($('#tlRePat', el).value, flags); const txt = $('#tlReText', el).value; const rows = []; let m; let guard = 0; while ((m = re.exec(txt)) && guard++ < 500) { rows.push(`<tr><td><code>${esc(m[0])}</code></td><td>${m.index}</td><td>${m.slice(1).map(x => x === undefined ? '—' : esc(x)).join(' | ') || '—'}</td></tr>`); if (m[0] === '') re.lastIndex++; } msg.textContent = `共 ${rows.length} 处匹配`; out.innerHTML = rows.length ? `<table class="matches"><tr><th>匹配</th><th>位置</th><th>分组</th></tr>${rows.join('')}</table>` : '无匹配'; } catch (e) { msg.textContent = '✘ ' + e.message; } };
  },
  time(el) {
    el.innerHTML = `<div class="kv"><span>当前时间</span><b id="tlTNow"></b><span>当前时间戳</span><b id="tlTTs"></b></div><hr style="border:0;border-top:1px solid #eee;margin:12px 0"><div class="field"><label>时间戳 → 时间（10 位 = 秒，13 位 = 毫秒）</label><div class="row"><input class="inp" id="tlTIn" value="${Math.floor(Date.now() / 1000)}" style="flex:1"><button class="btn primary" id="tlT1">转换</button></div><div class="tool-out" id="tlTOut1" style="min-height:40px;margin-top:8px"></div></div><div class="field"><label>时间 → 时间戳</label><div class="row"><input class="inp" id="tlTDate" type="datetime-local" style="flex:1"><button class="btn primary" id="tlT2">转换</button></div><div class="tool-out" id="tlTOut2" style="min-height:40px;margin-top:8px"></div></div>`;
    const tick = () => { const d = new Date(); $('#tlTNow', el).textContent = d.toLocaleString('zh-CN', { hour12: false }); $('#tlTTs', el).textContent = Math.floor(d.getTime() / 1000) + '（秒） / ' + d.getTime() + '（毫秒）'; };
    tick(); const iv = setInterval(() => { if (!document.body.contains(el)) return clearInterval(iv); tick(); }, 1000);
    $('#tlT1', el).onclick = () => { const v = Number($('#tlTIn', el).value.trim()); if (!isFinite(v)) { toast('请输入数字', 'err'); return; } const ms = Math.abs(v) < 1e11 ? v * 1000 : v; const d = new Date(ms); $('#tlTOut1', el).textContent = `本地时间：${d.toLocaleString('zh-CN', { hour12: false })}\nISO 8601：${d.toISOString()}\nUTC：${d.toUTCString()}`; };
    const now = new Date(); $('#tlTDate', el).value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}T${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    $('#tlT2', el).onclick = () => { const d = new Date($('#tlTDate', el).value); if (isNaN(d)) { toast('时间格式无效', 'err'); return; } $('#tlTOut2', el).textContent = `秒：${Math.floor(d.getTime() / 1000)}\n毫秒：${d.getTime()}\nISO：${d.toISOString()}`; };
  },
  color(el) {
    el.innerHTML = `<div class="row"><input type="color" id="tlCPick" value="#2b579a" style="width:56px;height:40px;padding:0;border:1px solid #ccc;border-radius:4px"><div class="swatch-lg" id="tlCPrev" style="flex:1"></div></div><div class="kv" style="margin-top:12px"><span>HEX</span><input class="inp" id="tlCHex" value="#2B579A"><span>RGB</span><input class="inp" id="tlCRgb" value="rgb(43, 87, 154)"><span>HSL</span><input class="inp" id="tlCHsl" value="hsl(217, 56%, 39%)"></div>`;
    const pick = $('#tlCPick', el), prev = $('#tlCPrev', el), hex = $('#tlCHex', el), rgb = $('#tlCRgb', el), hsl = $('#tlCHsl', el);
    const fromRgb = (r, g, b) => { prev.style.background = hex.value = '#' + toHex(r, g, b).toUpperCase(); rgb.value = `rgb(${r}, ${g}, ${b})`; const R = r / 255, G = g / 255, B = b / 255; const mx = Math.max(R, G, B), mn = Math.min(R, G, B); let h = 0, s = 0; const l = (mx + mn) / 2; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === R ? ((G - B) / d + (G < B ? 6 : 0)) : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h *= 60; } hsl.value = `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`; pick.value = '#' + toHex(r, g, b); };
    pick.oninput = () => { const [r, g, b] = hexToRgb(pick.value); fromRgb(r, g, b); };
    hex.onchange = () => { const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex.value.trim()); if (!m) { toast('HEX 颜色无效', 'err'); return; } const [r, g, b] = hexToRgb(m[1]); fromRgb(r, g, b); };
    rgb.onchange = () => { const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(rgb.value); if (!m) { toast('RGB 格式无效', 'err'); return; } fromRgb(clamp(+m[1], 0, 255), clamp(+m[2], 0, 255), clamp(+m[3], 0, 255)); };
    hsl.onchange = () => { const m = /([\d.]+)\D+([\d.]+)%\D+([\d.]+)%/.exec(hsl.value); if (!m) { toast('HSL 格式无效', 'err'); return; } const H = +m[1] / 360, S = +m[2] / 100, L = +m[3] / 100; const q = L < 0.5 ? L * (1 + S) : L + S - L * S, p = 2 * L - q; const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; fromRgb(Math.round(f(H + 1 / 3) * 255), Math.round(f(H) * 255), Math.round(f(H - 1 / 3) * 255)); };
    fromRgb(43, 87, 154);
  },
  number(el) {
    el.innerHTML = `<div class="field"><label>数值</label><input class="inp" id="tlNIn" value="255"></div><div class="row wrap" style="margin:10px 0"><button class="btn primary" data-n="2">十进制 → 其它</button><button class="btn" data-n="16">按十六进制解析</button></div><div class="tool-out" id="tlNOut"></div><hr style="border:0;border-top:1px solid #eee;margin:14px 0"><div class="field"><label>字节换算</label><div class="row"><input class="inp" id="tlNByte" type="number" value="1024" style="flex:1"><select class="inp" id="tlNUnit" style="width:120px"><option>B</option><option selected>KB</option><option>MB</option><option>GB</option><option>TB</option></select></div></div><div class="tool-out" id="tlNBOut" style="min-height:40px;margin-top:8px"></div>`;
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const raw = $('#tlNIn', el).value.trim(); const v = b.dataset.n === '16' ? parseInt(raw, 16) : parseInt(raw, 10); const out = $('#tlNOut', el); if (isNaN(v)) { out.textContent = '不是有效的数字'; return; } out.textContent = `十进制：${v}\n二进制：${(v >>> 0).toString(2)}\n八进制：${(v >>> 0).toString(8)}\n十六进制：0x${(v >>> 0).toString(16).toUpperCase()}\n字符（Unicode）：${v >= 0 && v <= 0x10ffff ? String.fromCodePoint(v) : '—'}`; });
    const conv = () => { const v = +$('#tlNByte', el).value, u = $('#tlNUnit', el).value; const mul = { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 }[u]; const bytes = v * mul; $('#tlNBOut', el).textContent = `字节：${bytes.toLocaleString()}\n二进制单位：${['B', 'KiB', 'MiB', 'GiB', 'TiB'].map((k, i) => (bytes / Math.pow(1024, i)).toFixed(2) + ' ' + k).join('  /  ')}\n十进制单位：${['B', 'KB', 'MB', 'GB', 'TB'].map((k, i) => (bytes / Math.pow(1000, i)).toFixed(2) + ' ' + k).join('  /  ')}`; };
    $('#tlNByte', el).oninput = conv; $('#tlNUnit', el).onchange = conv; conv();
  },
  stats(el) {
    el.innerHTML = `<div class="field"><label>输入文本（实时统计）</label><textarea class="inp" id="tlStIn" rows="10">离线办公，不止于离线。
WPS 网页版 · 19 个本地小工具</textarea></div><div class="kv" style="margin-top:10px"><span>字符数（含空白）</span><b id="tlSt1"></b><span>字符数（不含空白）</span><b id="tlSt2"></b><span>行数</span><b id="tlSt3"></b><span>中文字符</span><b id="tlSt4"></b><span>英文单词</span><b id="tlSt5"></b><span>预计阅读时长</span><b id="tlSt6"></b></div>`;
    const ta = $('#tlStIn', el);
    const calc = () => { const v = ta.value; const cjk = (v.match(/[\u4e00-\u9fff]/g) || []).length; const words = (v.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g) || []).length; const mins = cjk / 350 + words / 220; $('#tlSt1', el).textContent = v.length; $('#tlSt2', el).textContent = v.replace(/\s/g, '').length; $('#tlSt3', el).textContent = v ? v.split(/\r?\n/).length : 0; $('#tlSt4', el).textContent = cjk; $('#tlSt5', el).textContent = words; $('#tlSt6', el).textContent = mins < 1 / 60 ? '0 秒' : mins < 1 ? Math.max(1, Math.round(mins * 60)) + ' 秒' : Math.round(mins) + ' 分钟'; };
    ta.oninput = calc; calc();
  },
  urlparse(el) {
    el.innerHTML = `<div class="field"><label>输入 URL</label><input class="inp" id="tlUpIn" value="https://example.com:8080/search?q=离线办公&lang=zh&page=2#results" style="font-family:var(--mono);font-size:12px"></div><div class="row" style="margin:10px 0"><button class="btn primary" id="tlUpGo">解析</button><button class="btn" id="tlUpCopy">复制参数</button></div><div class="kv" id="tlUpKv"></div><div class="field" style="margin-top:10px"><label>查询参数（已解码，每行 key = value）</label><textarea class="inp" id="tlUpOut" rows="7" style="font-family:var(--mono)" readonly></textarea></div>`;
    const go = () => {
      try {
        const raw = $('#tlUpIn', el).value.trim(); let u; try { u = new URL(raw); } catch (e) { u = new URL('https://' + raw); }
        const params = [...u.searchParams.entries()]; const lines = params.map(([k, v]) => `${k} = ${v}`).join('\n');
        $('#tlUpKv', el).innerHTML = `<span>协议</span><b>${esc(u.protocol)}</b><span>主机</span><b>${esc(u.host)}</b><span>路径</span><b>${esc(u.pathname)}</b><span>哈希</span><b>${esc(u.hash || '—')}</b><span>参数个数</span><b>${params.length}</b>`;
        $('#tlUpOut', el).value = lines || '（没有查询参数）';
      } catch (e) { toast('URL 解析失败：' + e.message, 'err'); }
    };
    $('#tlUpGo', el).onclick = go; $('#tlUpCopy', el).onclick = () => { navigator.clipboard.writeText($('#tlUpOut', el).value).then(() => toast('已复制参数', 'ok')).catch(() => toast('复制失败', 'err')); };
    go();
  },
  base64img(el) {
    el.innerHTML = `<div class="row wrap" style="margin-bottom:8px"><input type="file" id="tlBiFile" accept="image/*"><span style="font-size:12px;color:var(--ink-3)">选择图片 → 生成 Data URL</span></div><div class="field"><label>Data URL（可编辑后点击右侧按钮预览）</label><textarea class="inp" id="tlBiOut" rows="7" style="font-family:var(--mono);font-size:11.5px" placeholder="data:image/png;base64,..."></textarea></div><div class="row" style="margin:10px 0"><button class="btn primary" id="tlBiPrevBtn">预览</button><button class="btn" id="tlBiCopy">复制</button><button class="btn" id="tlBiDl">下载图片</button></div><div id="tlBiBox" style="text-align:center;background:var(--sheet-2);border:1px solid var(--line);border-radius:8px;padding:10px;min-height:60px"><span style="font-size:12px;color:var(--ink-4)">预览区域</span></div>`;
    const show = () => { const v = $('#tlBiOut', el).value.trim(); if (!/^data:image\//.test(v)) { toast('不是有效的图片 Data URL', 'err'); return; } $('#tlBiBox', el).innerHTML = `<img src="${esc(v)}" alt="预览" style="max-width:100%;max-height:260px;border-radius:4px">`; };
    $('#tlBiFile', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; $('#tlBiOut', el).value = await readAsDataURL(f); show(); };
    $('#tlBiPrevBtn', el).onclick = show; $('#tlBiCopy', el).onclick = () => { navigator.clipboard.writeText($('#tlBiOut', el).value).then(() => toast('已复制 Data URL', 'ok')).catch(() => toast('复制失败', 'err')); };
    $('#tlBiDl', el).onclick = () => { const v = $('#tlBiOut', el).value.trim(); const m = /^data:image\/([a-z0-9+.-]+);base64,/i.exec(v); if (!m) { toast('不是有效的图片 Data URL', 'err'); return; } saveBlob(dataURLtoBlob(v), 'image.' + (m[1] === 'jpeg' ? 'jpg' : m[1])); };
  },
  aes(el) {
    el.innerHTML = `<div class="field"><label>口令（仅在本机内存中使用，不会上传）</label><input class="inp" id="tlAePw" type="password" placeholder="输入加密口令" autocomplete="off"></div><div class="field" style="margin-top:8px"><label>明文</label><textarea class="inp" id="tlAeIn" rows="5" placeholder="要加密的文本"></textarea></div><div class="row" style="margin:8px 0"><button class="btn primary" id="tlAeEnc">加密 →</button><button class="btn" id="tlAeDec">← 解密</button><button class="btn" id="tlAeCopy">复制结果</button></div><div class="field"><label>密文（WPSAES1: 前缀 + Base64）</label><textarea class="inp" id="tlAeOut" rows="5" style="font-family:var(--mono);font-size:11.5px" placeholder="加密结果或粘贴待解密密文"></textarea></div><div style="font-size:11.5px;color:var(--ink-3);margin-top:6px;line-height:1.6">AES-256-GCM · PBKDF2-SHA256（12 万次迭代）· 随机盐与随机 IV。</div>`;
    const t2b = s => new TextEncoder().encode(s), b2t = b => new TextDecoder().decode(b);
    const cat = (...arrs) => { const n = arrs.reduce((a, x) => a + x.length, 0), o = new Uint8Array(n); let p = 0; arrs.forEach(x => { o.set(x, p); p += x.length; }); return o; };
    const keyOf = async (pw, salt) => { const km = await crypto.subtle.importKey('raw', t2b(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); };
    $('#tlAeEnc', el).onclick = async () => { try { const pw = $('#tlAePw', el).value; if (!pw) { toast('请输入口令', 'info'); return; } const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)); const key = await keyOf(pw, salt); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, t2b($('#tlAeIn', el).value))); $('#tlAeOut', el).value = 'WPSAES1:' + bytesToB64(cat(salt, iv, ct)); toast('加密完成', 'ok', 1200); } catch (e) { toast('加密失败：' + e.message, 'err'); } };
    $('#tlAeDec', el).onclick = async () => { try { const pw = $('#tlAePw', el).value; if (!pw) { toast('请输入口令', 'info'); return; } const raw = $('#tlAeOut', el).value.trim(); if (!raw.startsWith('WPSAES1:')) throw new Error('密文需要以 WPSAES1: 开头'); const buf = b64ToBytes(raw.slice(8)); if (buf.length < 30) throw new Error('密文长度不足'); const salt = buf.slice(0, 16), iv = buf.slice(16, 28), ct = buf.slice(28); const key = await keyOf(pw, salt); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct); $('#tlAeIn', el).value = b2t(pt); toast('解密成功', 'ok', 1200); } catch (e) { toast('解密失败：口令错误或密文已损坏', 'err'); } };
    $('#tlAeCopy', el).onclick = () => { navigator.clipboard.writeText($('#tlAeOut', el).value).then(() => toast('已复制', 'ok')).catch(() => toast('复制失败', 'err')); };
  }
};
TOOLS.forEach(t => { act('tools.open.' + t.id, () => openTool(t.id)); });
defMod('tools', {
  title: '工具箱', tabTitle: '工具箱', init() { toolsInit(); }, new() { toolsInit(); },
  onShow() { setStatus(TOOLS.length + ' 个离线小工具', ''); },
  ribbon: {
    '开始': [{ label: '常用工具（点击打开）', items: TOOLS.slice(0, 12).map(t => ({ t: t.t.replace(' / ', '/'), i: t.i, a: 'tools.open.' + t.id })) }],
    '更多': [{ label: '更多工具（点击打开）', items: TOOLS.slice(12).map(t => ({ t: t.t.replace(' / ', '/'), i: t.i, a: 'tools.open.' + t.id })) }]
  }
});