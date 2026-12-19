/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 60 · 图片（Fabric.js / Cropper.js / heic2any / Tesseract.js） ============ */
const IMG = { canvas: null, img: null, name: '未命名.png', tool: 'select', color: '#e03131', width: 6, history: [], histLock: false, draw: null, filters: { b: 0, c: 0, s: 0, h: 0, blur: 0, gray: false, sepia: false, invert: false }, ocrWorkers: {}, ready: false };

function imBuildShell() {
  $('#mod-image').innerHTML = `
    <div class="docbar"><span class="doctitle" id="imTitle">未打开图片</span></div>
    <div class="im-wrap">
      <aside class="im-side">
        <div class="im-box"><h4>${ic('wand')}滤镜调整</h4>
          <div class="im-slider"><span>亮度</span><input type="range" min="-100" max="100" value="0" data-imf="b"><output>0</output></div>
          <div class="im-slider"><span>对比度</span><input type="range" min="-100" max="100" value="0" data-imf="c"><output>0</output></div>
          <div class="im-slider"><span>饱和度</span><input type="range" min="-100" max="100" value="0" data-imf="s"><output>0</output></div>
          <div class="im-slider"><span>色相</span><input type="range" min="-100" max="100" value="0" data-imf="h"><output>0</output></div>
          <div class="im-slider"><span>模糊</span><input type="range" min="0" max="60" value="0" data-imf="blur"><output>0</output></div>
          <div class="row wrap" style="margin-top:8px">
            <button class="btn sm" data-act="im.preset" data-arg="gray">黑白</button>
            <button class="btn sm" data-act="im.preset" data-arg="sepia">复古</button>
            <button class="btn sm" data-act="im.preset" data-arg="invert">反色</button>
            <button class="btn sm" data-act="im.preset" data-arg="reset">重置滤镜</button>
          </div>
        </div>
        <div class="im-box"><h4>${ic('rect')}标注工具</h4>
          <div class="im-tools">
            <button class="im-tool on" data-tool="select" title="选择 / 移动">${ic('cursor')}<span>选择</span></button>
            <button class="im-tool" data-tool="rect" title="矩形">${ic('rect')}<span>矩形</span></button>
            <button class="im-tool" data-tool="ellipse" title="椭圆">${ic('circle')}<span>椭圆</span></button>
            <button class="im-tool" data-tool="arrow" title="直线 / 箭头">${ic('arrow')}<span>线条</span></button>
            <button class="im-tool" data-tool="text" title="文字">${ic('text')}<span>文字</span></button>
            <button class="im-tool" data-tool="brush" title="自由画笔">${ic('brush')}<span>画笔</span></button>
          </div>
          <div class="row" style="margin-top:9px"><span style="font-size:12px;color:#555">颜色</span><div class="swatches" id="imColors"></div></div>
          <div class="im-slider" style="margin-top:8px"><span>粗细</span><input type="range" min="1" max="40" value="6" data-imw="1"><output>6</output></div>
        </div>
        <div class="im-box"><h4>${ic('crop')}基础操作</h4>
          <div class="im-tools">
            <button class="im-tool" data-act="im.rotL" title="逆时针 90°">${ic('rotate-l')}<span>左转</span></button>
            <button class="im-tool" data-act="im.rotR" title="顺时针 90°">${ic('rotate-r')}<span>右转</span></button>
            <button class="im-tool" data-act="im.crop" title="裁剪">${ic('crop')}<span>裁剪</span></button>
            <button class="im-tool" data-act="im.flipH">${ic('flip-h')}<span>水平翻转</span></button>
            <button class="im-tool" data-act="im.flipV">${ic('flip-v')}<span>垂直翻转</span></button>
            <button class="im-tool" data-act="im.delSel">${ic('trash')}<span>删除所选</span></button>
            <button class="im-tool" data-act="im.undo">${ic('undo')}<span>撤销</span></button>
            <button class="im-tool" data-act="im.clearAnn">${ic('eraser')}<span>清空标注</span></button>
            <button class="im-tool" data-act="im.reset">${ic('fit')}<span>还原</span></button>
          </div>
        </div>
        <div class="im-box"><h4>${ic('export')}导出 / 识别</h4>
          <div class="row"><select class="inp" id="imFmt" style="flex:1" aria-label="导出格式"><option value="png">PNG（无损）</option><option value="jpeg">JPEG</option><option value="webp">WebP</option></select></div>
          <div class="row" style="margin-top:8px"><button class="btn primary" style="flex:1" data-act="im.export">${ic('download')}导出图片</button></div>
          <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" data-act="im.ocr">${ic('scan')}OCR 识别文字</button></div>
          <div class="row" style="margin-top:8px"><select class="inp" id="imOcrLang" style="flex:1" aria-label="识别语言"><option value="chi_sim+eng">中文 + 英文</option><option value="eng">英文</option><option value="chi_sim">简体中文</option></select></div>
        </div>
      </aside>
      <div class="im-stage" id="imStage">
        <div class="im-empty" id="imEmpty"><div class="empty-art">${ic('image')}</div><b>未打开图片</b><span>JPG / PNG / WebP / GIF / BMP / SVG / HEIC / AVIF</span><button class="btn primary" data-act="im.open">${ic('folder')}打开图片</button></div>
        <div class="im-canvas-host" id="imHost" hidden><canvas id="imCanvas"></canvas></div>
      </div>
    </div>`;
  const sw = ['#e03131', '#f08c00', '#2f9e44', '#1971c2', '#ffffff', '#111111'];
  $('#imColors').innerHTML = sw.map((c, i) => `<button class="swatch${i === 0 ? ' on' : ''}" style="background:${c};${c === '#ffffff' ? 'border-color:#bbb' : ''}" data-c="${c}" title="${c}"></button>`).join('');
  $$('#imColors .swatch').forEach(b => b.onclick = () => { IMG.color = b.dataset.c; $$('#imColors .swatch').forEach(x => x.style.outline = x === b ? '2px solid #333' : ''); if (IMG.canvas) { IMG.canvas.freeDrawingBrush.color = b.dataset.c; IMG.canvas.getActiveObjects().forEach(o => { if (o.type === 'i-text') o.set('fill', b.dataset.c); else if (o.type === 'line') o.set('stroke', b.dataset.c); else o.set('stroke', b.dataset.c); }); IMG.canvas.requestRenderAll(); } });
  $$('.im-tool[data-tool]').forEach(b => b.onclick = () => imSetTool(b.dataset.tool));
  $$('.im-slider input[data-imf]').forEach(inp => inp.oninput = () => { IMG.filters[inp.dataset.imf] = +inp.value; inp.nextElementSibling.value = inp.value; imApplyFilters(); });
  $('input[data-imw]').oninput = e => { IMG.width = +e.target.value; e.target.nextElementSibling.value = e.target.value; if (IMG.canvas) { IMG.canvas.freeDrawingBrush.width = IMG.width; IMG.canvas.getActiveObjects().forEach(o => { if (o.type === 'i-text') o.set('fontSize', 14 + IMG.width * 3); else o.set('strokeWidth', IMG.width); }); IMG.canvas.requestRenderAll(); } };
  window.addEventListener('resize', debounce(() => { if (App.cur === 'image' && IMG.img) imFitView(); }, 150));
}
function imEnsureCanvas() {
  if (IMG.ready) return;
  IMG.canvas = new fabric.Canvas('imCanvas', { preserveObjectStacking: true, backgroundColor: '#ffffff', selection: true, fireRightClick: false });
  const c = IMG.canvas;
  c.freeDrawingBrush = new fabric.PencilBrush(c);
  c.on('mouse:down', imMouseDown); c.on('mouse:move', imMouseMove); c.on('mouse:up', imMouseUp);
  c.on('object:modified', () => imPushHistory()); c.on('path:created', () => imPushHistory());
  c.on('mouse:wheel', opt => { opt.e.preventDefault(); const z = c.getZoom() * (opt.e.deltaY > 0 ? 0.92 : 1.08); if (z > 0.15 && z < 8) c.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, z); });
  IMG.ready = true;
}
function imSetTool(t) {
  if (!IMG.canvas) return; IMG.tool = t; $$('.im-tool[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  IMG.canvas.isDrawingMode = t === 'brush'; IMG.canvas.selection = t === 'select'; IMG.canvas.defaultCursor = t === 'select' ? 'default' : 'crosshair';
  if (t === 'brush') { IMG.canvas.freeDrawingBrush.color = IMG.color; IMG.canvas.freeDrawingBrush.width = IMG.width / (IMG.canvas.getZoom() || 1); }
  if (t !== 'select') IMG.canvas.discardActiveObject();
  IMG.canvas.requestRenderAll();
}
function imMouseDown(opt) {
  if (!IMG.img || IMG.tool === 'select' || IMG.tool === 'brush') return;
  if (opt.target && opt.target !== IMG.img) return;
  const p = IMG.canvas.getPointer(opt.e);
  if (IMG.tool === 'text') { const t = new fabric.IText('双击编辑文字', { left: p.x, top: p.y, fill: IMG.color, fontSize: 16 + IMG.width * 3, fontFamily: 'Microsoft YaHei, PingFang SC, sans-serif' }); IMG.canvas.add(t); t.enterEditing(); imPushHistory(); imSetTool('select'); IMG.canvas.setActiveObject(t); return; }
  let shape;
  if (IMG.tool === 'rect') shape = new fabric.Rect({ left: p.x, top: p.y, width: 1, height: 1, fill: 'rgba(0,0,0,0)', stroke: IMG.color, strokeWidth: IMG.width, strokeUniform: true });
  else if (IMG.tool === 'ellipse') shape = new fabric.Ellipse({ left: p.x, top: p.y, rx: 1, ry: 1, originX: 'left', originY: 'top', fill: 'rgba(0,0,0,0)', stroke: IMG.color, strokeWidth: IMG.width, strokeUniform: true });
  else if (IMG.tool === 'arrow') shape = new fabric.Line([p.x, p.y, p.x, p.y], { stroke: IMG.color, strokeWidth: IMG.width, strokeLineCap: 'round', strokeUniform: true });
  if (!shape) return;
  IMG.draw = { p, shape, tool: IMG.tool }; IMG.canvas.add(shape); IMG.canvas.requestRenderAll();
}
function imMouseMove(opt) {
  if (!IMG.draw) return; const p = IMG.canvas.getPointer(opt.e), s = IMG.draw.shape, o = IMG.draw.p;
  if (IMG.draw.tool === 'arrow') { s.set({ x2: p.x, y2: p.y }); }
  else if (IMG.draw.tool === 'ellipse') { s.set({ left: Math.min(o.x, p.x), top: Math.min(o.y, p.y), rx: Math.abs(p.x - o.x) / 2, ry: Math.abs(p.y - o.y) / 2 }); }
  else { s.set({ left: Math.min(o.x, p.x), top: Math.min(o.y, p.y), width: Math.abs(p.x - o.x), height: Math.abs(p.y - o.y) }); }
  IMG.canvas.requestRenderAll();
}
function imMouseUp() { if (IMG.draw) { IMG.draw = null; imPushHistory(); imSetTool('select'); } }
function imPushHistory() {
  if (IMG.histLock || !IMG.canvas || !IMG.img) return;
  try { IMG.history.push(IMG.canvas.toJSON(['isBase'])); if (IMG.history.length > 20) IMG.history.shift(); } catch (e) { }
}
act('im.undo', () => { if (!IMG.history.length) { toast('没有可撤销的操作', 'info'); return; } const s = IMG.history.pop(); IMG.histLock = true; IMG.canvas.loadFromJSON(s, () => { IMG.img = IMG.canvas.getObjects()[0]; if (IMG.img) { IMG.img.selectable = false; IMG.img.evented = false; } IMG.canvas.requestRenderAll(); IMG.histLock = false; }); });
act('im.delSel', () => { const os = IMG.canvas.getActiveObjects().filter(o => o !== IMG.img); if (!os.length) return; os.forEach(o => IMG.canvas.remove(o)); IMG.canvas.discardActiveObject(); IMG.canvas.requestRenderAll(); imPushHistory(); });
act('im.clearAnn', () => { if (!IMG.img) return; IMG.canvas.getObjects().slice().forEach(o => { if (o !== IMG.img) IMG.canvas.remove(o); }); IMG.canvas.discardActiveObject(); IMG.canvas.requestRenderAll(); imPushHistory(); });

function imApplyFilters() {
  const f = IMG.filters; if (!IMG.img) return; const F = fabric.Image.filters; const list = [];
  if (f.b) list.push(new F.Brightness({ brightness: f.b / 100 }));
  if (f.c) list.push(new F.Contrast({ contrast: f.c / 100 }));
  if (f.s) list.push(new F.Saturation({ saturation: f.s / 100 }));
  if (f.h) list.push(new F.HueRotation({ rotation: f.h / 100 }));
  if (f.blur) list.push(new F.Blur({ blur: f.blur / 100 }));
  if (f.gray) list.push(new F.Grayscale());
  if (f.sepia) list.push(new F.Sepia());
  if (f.invert) list.push(new F.Invert());
  IMG.img.filters = list; IMG.img.applyFilters(); IMG.canvas.requestRenderAll();
}
act('im.preset', btn => {
  const k = btn.dataset.arg;
  if (k === 'reset') { IMG.filters = { b: 0, c: 0, s: 0, h: 0, blur: 0, gray: false, sepia: false, invert: false }; $$('.im-slider input[data-imf]').forEach(i => { i.value = 0; i.nextElementSibling.value = 0; }); }
  else if (k === 'gray') IMG.filters.gray = !IMG.filters.gray;
  else if (k === 'sepia') IMG.filters.sepia = !IMG.filters.sepia;
  else if (k === 'invert') IMG.filters.invert = !IMG.filters.invert;
  imApplyFilters(); if (k !== 'reset') syncRibbon();
}, btn => { const k = btn && btn.dataset ? btn.dataset.arg : ''; return k && IMG.filters[k] === true; });

function imFitView() {
  const stage = $('#imStage'); if (!IMG.img || !stage) return;
  const availW = stage.clientWidth - 48, availH = Math.max(300, stage.clientHeight - 48);
  const f = Math.min(1, availW / IMG.img.width, availH / IMG.img.height);
  if (IMG.canvas.getZoom() === 1) { IMG.canvas.setDimensions({ width: Math.round(IMG.img.width * f), height: Math.round(IMG.img.height * f) }, { cssOnly: true }); }
}
function imResetCanvas() {
  IMG.histLock = true; IMG.canvas.clear(); IMG.canvas.backgroundColor = '#ffffff'; IMG.canvas.setDimensions({ width: 300, height: 150 }, { cssOnly: true }); IMG.canvas.setZoom(1); IMG.canvas.setViewportTransform([1, 0, 0, 1, 0, 0]); IMG.history = []; IMG.img = null; IMG.filters = { b: 0, c: 0, s: 0, h: 0, blur: 0, gray: false, sepia: false, invert: false }; IMG.histLock = false;
  $$('.im-slider input[data-imf]').forEach(i => { i.value = 0; i.nextElementSibling.value = 0; });
}
async function imSetBase(url, name) {
  imEnsureCanvas(); imResetCanvas(); $('#imEmpty').hidden = true; $('#imHost').hidden = false;
  const img = await new Promise((res, rej) => fabric.Image.fromURL(url, o => res(o), { crossOrigin: 'anonymous' }));
  img.set({ left: 0, top: 0, selectable: false, evented: false, isBase: true, originX: 'left', originY: 'top' });
  IMG.canvas.setDimensions({ width: img.width, height: img.height });
  IMG.canvas.add(img); IMG.img = img; IMG.canvas.discardActiveObject(); IMG.canvas.requestRenderAll();
  if (name) { IMG.name = name; $('#imTitle').textContent = `${name} · ${img.width}×${img.height}`; MODS.image.tabTitle = '图片 · ' + baseName(name); renderTabs(); }
  imFitView(); setStatus(`图片 ${img.width} × ${img.height} px`, '滚轮缩放 · 拖动标注对象 · Ctrl+Z 由左侧「撤销」');
  IMG.histLock = true; IMG.canvas.renderAll(); imPushHistory(); IMG.histLock = false;
}
async function imOpen(file) {
  let url;
  if (/heic|heif/i.test(extOf(file.name) + ' ' + (file.type || ''))) { toast('正在解码 HEIC（heic2any）…', 'info'); const b = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 }); url = await readAsDataURL(Array.isArray(b) ? b[0] : b); }
  else url = await readAsDataURL(file);
  IMG.baseURL = url;
  try { await imSetBase(url, file.name); toast(`已打开 ${file.name}（${fmtBytes(file.size)}）`, 'ok', 1500); } catch (e) { console.error(e); toast('图片解码失败：' + e.message, 'err'); }
}
async function imRaster(op) {
  if (!IMG.img) return; const w = IMG.img.width, h = IMG.img.height; const c = document.createElement('canvas'); const swap = op === 'rotL' || op === 'rotR'; c.width = swap ? h : w; c.height = swap ? w : h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.translate(c.width / 2, c.height / 2);
  if (op === 'rotL') x.rotate(-Math.PI / 2); else if (op === 'rotR') x.rotate(Math.PI / 2); else if (op === 'flipH') x.scale(-1, 1); else if (op === 'flipV') x.scale(1, -1);
  const src = IMG.img.getElement(); x.drawImage(src, -w / 2, -h / 2);
  await imSetBase(c.toDataURL('image/png'), IMG.name); toast('已应用到图片', 'ok', 1200);
}
act('im.rotL', () => imRaster('rotL')); act('im.rotR', () => imRaster('rotR')); act('im.flipH', () => imRaster('flipH')); act('im.flipV', () => imRaster('flipV'));
act('im.reset', () => { if (IMG.baseURL) imSetBase(IMG.baseURL, IMG.name); else if (IMG.img) imRaster('none'); });
act('im.crop', () => {
  if (!IMG.img) return; let cropper = null;
  const data = IMG.canvas.toDataURL('image/png');
  const m = uiModal({
    title: '裁剪图片（Cropper.js）', width: 760, body: `<div style="max-height:460px;display:flex;justify-content:center;background:#222;border-radius:4px;overflow:hidden"><img id="imCropImg" src="${data}" style="max-width:100%;display:block"></div>`,
    buttons: [{ text: '取消', onClick: c => c() }, { text: '应用裁剪', cls: 'primary', onClick: c => { const cv = cropper.getCroppedCanvas({ maxWidth: 6000, maxHeight: 6000, fillColor: '#fff' }); c(); imSetBase(cv.toDataURL('image/png'), IMG.name); toast('裁剪完成', 'ok'); } }],
    onOpen: (b) => { cropper = new Cropper($('#imCropImg', b), { viewMode: 1, autoCropArea: 0.8, background: false, responsive: true }); }, foot: true
  });
  m.mask._onClose = () => { if (cropper) { try { cropper.destroy(); } catch (e) { } } };
});
act('im.export', () => {
  if (!IMG.img) { toast('请先打开图片', 'info'); return; } const fmt = $('#imFmt').value;
  const url = IMG.canvas.toDataURL('image/' + fmt, 0.92); const blob = dataURLtoBlob(url); saveBlob(blob, newName(IMG.name, fmt === 'jpeg' ? 'jpg' : fmt));
});
async function imGetOcrWorker(langs, onProg) {
  if (IMG.ocrWorkers[langs]) return IMG.ocrWorkers[langs];
  const coreSrc = Assets.text('tess-core'), wsrc = Assets.text('tess-worker');
  const langsJson = JSON.stringify({ eng: Assets.b64('tess-lang-eng'), chi_sim: Assets.b64('tess-lang-chi') });
  const wrapper = 'const __L=' + langsJson + ';const __of=self.fetch.bind(self);self.fetch=async(u,o)=>{u=String(u);if(u.endsWith(".traineddata.gz")){const k=u.split("/").pop().split(".")[0];const b=atob(__L[k]);const a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new Response(a,{status:200});}return __of(u,o);};\n' + coreSrc + '\n;\n' + wsrc;
  const wurl = URL.createObjectURL(new Blob([wrapper], { type: 'text/javascript' }));
  const w = await Tesseract.createWorker(langs, 1, { workerPath: wurl, corePath: 'https://offline.local/tesseract-core.js', langPath: 'https://offline.local/lang', workerBlobURL: false, logger: m => { if (m.status === 'recognizing text' && onProg) onProg(m.progress); } });
  return (IMG.ocrWorkers[langs] = w);
}
act('im.ocr', async () => {
  if (!IMG.img) { toast('请先打开图片', 'info'); return; }
  const langs = $('#imOcrLang').value; toast('正在加载 OCR 引擎（Tesseract.js，首次约 1-2 秒）…', 'info', 2000);
  try {
    const worker = await imGetOcrWorker(langs, p => setStatus('OCR 识别中… ' + Math.round(p * 100) + '%', ''));
    toast('正在识别文字…', 'info', 1400);
    const res = await worker.recognize(IMG.canvas.toDataURL('image/png'));
    const text = (res.data.text || '').trim();
    setStatus('就绪', '');
    uiModal({ title: `OCR 识别结果 · 置信度 ${Math.round(res.data.confidence || 0)}%`, width: 640, body: `<textarea class="inp" id="imOcrOut" style="height:300px">${esc(text || '（未识别到文字）')}</textarea>`, buttons: [{ text: '复制文字', onClick: () => { navigator.clipboard.writeText(text).then(() => toast('已复制', 'ok')).catch(() => toast('复制失败', 'err')); } }, { text: '下载 TXT', cls: 'primary', onClick: () => saveBlob(new Blob([text], { type: 'text/plain' }), newName(IMG.name, 'txt')) }] });
  } catch (e) { console.error(e); setStatus('就绪', ''); toast('OCR 失败：' + (e.message || e), 'err'); }
});
act('im.watermark', async () => {
  if (!IMG.img) { toast('请先打开图片', 'info'); return; }
  const v = await uiPrompt({ title: '添加文字水印', label: '水印文字', value: '仅供内部使用' }); if (!v) return;
  const c = IMG.canvas; const size = Math.max(22, Math.round(Math.min(c.getWidth(), c.getHeight()) * 0.07));
  const t = new fabric.IText(v, { left: c.getWidth() / 2, top: c.getHeight() / 2, originX: 'center', originY: 'center', fontSize: size, fontFamily: '"Microsoft YaHei","PingFang SC",sans-serif', fontWeight: 700, fill: 'rgba(20,20,20,0.28)', angle: -28, selectable: true });
  c.add(t); c.setActiveObject(t); c.requestRenderAll(); imPushHistory();
});
act('im.resize', async () => {
  if (!IMG.img) { toast('请先打开图片', 'info'); return; }
  const w0 = Math.round(IMG.img.width), h0 = Math.round(IMG.img.height);
  const v = await uiPrompt({ title: '调整图片尺寸', label: '宽 × 高（像素）。只填一个数字时按原比例缩放', value: `${w0} x ${h0}` }); if (!v) return;
  const m = /(\d+)\s*(?:[x×,*，\s]\s*(\d+))?/i.exec(v.trim()); if (!m) { toast('格式示例：1920 x 1080', 'err'); return; }
  let w = +m[1], h = m[2] ? +m[2] : Math.round(w * h0 / w0); if (!m[2]) w = +m[1];
  w = clamp(Math.round(w), 16, 8000); h = clamp(Math.round(h), 16, 8000);
  try {
    const src = IMG.canvas.toDataURL('image/png'); const im = await loadImage(src);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
    await imSetBase(c.toDataURL('image/png'), IMG.name); toast(`尺寸已调整为 ${w} × ${h}`, 'ok');
  } catch (e) { console.error(e); toast('调整失败：' + (e.message || e), 'err'); }
});
act('im.info', () => {
  if (!IMG.img) { toast('请先打开图片', 'info'); return; }
  const c = IMG.canvas; const ann = c.getObjects().filter(o => o !== IMG.img).length; const f = IMG.filters;
  const rows = [['当前尺寸', `${Math.round(IMG.img.width)} × ${Math.round(IMG.img.height)} px`], ['画布缩放', `${Math.round(c.getZoom() * 100)}%`], ['标注对象', `${ann} 个`], ['颜色滤镜', ([f.gray ? '黑白' : '', f.sepia ? '复古' : '', f.invert ? '反色' : ''].filter(Boolean).join(' · ') || '无')], ['文件名', IMG.name]];
  uiModal({ title: '图片信息', width: 420, body: `<div class="kv-stack">${rows.map(r => `<div class="kv-row"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')}</div>`, buttons: [{ text: '关闭', cls: 'primary', onClick: x => x() }] });
});

act('im.open', async () => { const fs = await pickFiles('image/*,.heic,.heif,.avif', false); if (fs[0]) imOpen(fs[0]); });
act('im.new', () => { imBuildShell(); IMG.ready = false; IMG.img = null; IMG.canvas = null; });

defMod('image', {
  title: '图片', tabTitle: '图片处理', init() { imBuildShell(); setTimeout(imEnsureCanvas, 0); }, open(file) { imEnsureCanvas(); return imOpen(file); }, new() { imBuildShell(); IMG.ready = false; IMG.img = null; IMG.canvas = null; setTimeout(imEnsureCanvas, 0); },
  onShow() { if (IMG.img) imFitView(); setStatus(IMG.img ? `${IMG.img.width} × ${IMG.img.height} px` : '未打开图片', ''); },
  ribbon: {
    '开始': [
      { label: '文件', items: [{ t: '打开图片', i: 'folder', a: 'im.open' }, { t: '导出图片', i: 'export', a: 'im.export' }] },
      { label: '变换', items: [{ t: '左转 90°', i: 'rotate-l', a: 'im.rotL' }, { t: '右转 90°', i: 'rotate-r', a: 'im.rotR' }, { t: '裁剪', i: 'crop', a: 'im.crop' }, { t: '调整尺寸', i: 'fit', a: 'im.resize' }, { t: '水平翻转', i: 'flip-h', a: 'im.flipH' }, { t: '垂直翻转', i: 'flip-v', a: 'im.flipV' }] },
      { label: '滤镜', items: [{ t: '黑白', i: 'wand', a: 'im.preset', html: `<button class="rib-btn" data-act="im.preset" data-arg="gray">${ic('wand')}<span>黑白</span></button>` }, { html: `<button class="rib-btn" data-act="im.preset" data-arg="sepia">${ic('wand')}<span>复古</span></button>` }, { html: `<button class="rib-btn" data-act="im.preset" data-arg="invert">${ic('circle')}<span>反色</span></button>` }] },
      { label: '编辑', items: [{ t: '撤销', i: 'undo', a: 'im.undo' }, { t: '文字水印', i: 'text', a: 'im.watermark' }, { t: '删除所选', i: 'trash', a: 'im.delSel' }, { t: '清空标注', i: 'eraser', a: 'im.clearAnn' }, { t: '图片信息', i: 'info', a: 'im.info' }] }
    ]
  }
});