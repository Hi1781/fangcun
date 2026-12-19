/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 70 · 视频（FFmpeg.wasm：转码 / 裁剪 / GIF / 提取音频 / 抽帧 / 压缩 / 变速 / 旋转） ============ */
const VID = { ff: null, loading: false, _p: null, file: null, inName: 'input.mp4', out: null, busy: false, probe: '', logBuf: [] };

function vidLog(m) {
  VID.logBuf.push(m); if (VID.logBuf.length > 400) VID.logBuf.shift();
  const el = $('#vdLog'); if (!el) return; el.textContent += m + '\n'; el.scrollTop = el.scrollHeight;
  const d = /Duration:\s*(\d+):(\d+):([\d.]+)/.exec(m); if (d) VID.dur = (+d[1]) * 3600 + (+d[2]) * 60 + parseFloat(d[3]);
  const v = /Video:.*?(\d{2,5})x(\d{2,5})/.exec(m); if (v && !VID.vres) { VID.vres = v[1] + '×' + v[2]; }
  if (/Audio:\s/.test(m)) VID.hasAudio = true;
}
function vidInit() {
  $('#mod-video').innerHTML = `
    <div class="docbar"><span class="doctitle" id="vdTitle">未打开视频</span><span class="sp"></span><button class="btn sm primary" data-act="vd.download" id="vdDlBtn" hidden>${ic('download')}下载结果</button></div>
    <div class="vd-wrap">
      <aside class="vd-side">
        <div class="im-box" id="vdInfo"><h4>${ic('film')}文件信息</h4><div style="font-size:12px;color:#666;line-height:1.7" id="vdInfoBody">尚未选择文件。</div></div>
        <div class="vd-prog"><i id="vdProg"></i></div>
        <div id="vdResult" hidden></div>
        <div class="im-box"><h4>${ic('wand')}一键转换</h4>
          <div class="vd-op"><span>转 MP4（H.264 + AAC）</span><button class="btn sm" data-act="vd.op" data-arg="mp4">执行</button></div>
          <div class="vd-op"><span>转 WebM（VP8 + Vorbis）</span><button class="btn sm" data-act="vd.op" data-arg="webm">执行</button></div>
          <div class="vd-op"><span>转 GIF 动图（480p / 10fps）</span><button class="btn sm" data-act="vd.op" data-arg="gif">执行</button></div>
          <div class="vd-op"><span>提取音频 MP3</span><button class="btn sm" data-act="vd.op" data-arg="mp3">执行</button></div>
          <div class="vd-op"><span>提取音频 WAV（无损）</span><button class="btn sm" data-act="vd.op" data-arg="wav">执行</button></div>
          <div class="vd-op"><span>提取音频 M4A（AAC）</span><button class="btn sm" data-act="vd.op" data-arg="m4a">执行</button></div>
          <div class="vd-op"><span>去除音轨（画面直拷）</span><button class="btn sm" data-act="vd.op" data-arg="mute">执行</button></div>
        </div>
        <div class="im-box"><h4>${ic('scissors')}裁剪与截取</h4>
          <div class="row"><span style="font-size:12px;width:60px">开始（秒）</span><input class="inp" id="vdSS" type="number" value="0" min="0" step="0.1" style="flex:1"></div>
          <div class="row" style="margin-top:6px"><span style="font-size:12px;width:60px">时长（秒）</span><input class="inp" id="vdDur" type="number" value="5" min="0.1" step="0.1" style="flex:1"></div>
          <div class="vd-op" style="margin-top:8px"><span>裁剪片段 → MP4</span><button class="btn sm" data-act="vd.op" data-arg="trim">执行</button></div>
          <div class="row" style="margin-top:8px"><span style="font-size:12px;width:60px">封面在第</span><input class="inp" id="vdShot" type="number" value="1" min="0" step="0.1" style="flex:1"></div>
          <div class="vd-op" style="margin-top:8px"><span>截取封面 → JPG</span><button class="btn sm" data-act="vd.op" data-arg="jpg">执行</button></div>
        </div>
        <div class="im-box"><h4>${ic('settings')}高级处理</h4>
          <div class="row"><span style="font-size:12px;width:74px">压缩质量 CRF</span><input class="inp" id="vdCrf" type="number" value="28" min="16" max="42" style="flex:1"></div>
          <div class="vd-op" style="margin-top:8px"><span>压缩体积 → MP4</span><button class="btn sm" data-act="vd.op" data-arg="compress">执行</button></div>
          <div class="row" style="margin-top:8px"><span style="font-size:12px;width:74px">速度倍率</span><select class="inp" id="vdSpeed" style="flex:1"><option value="0.5">0.5×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></div>
          <div class="vd-op" style="margin-top:8px"><span>调整播放速度</span><button class="btn sm" data-act="vd.op" data-arg="speed">执行</button></div>
          <div class="row" style="margin-top:8px"><span style="font-size:12px;width:74px">旋转方向</span><select class="inp" id="vdRot" style="flex:1"><option value="cw">顺时针 90°</option><option value="ccw">逆时针 90°</option></select></div>
          <div class="vd-op" style="margin-top:8px"><span>旋转画面</span><button class="btn sm" data-act="vd.op" data-arg="rotate">执行</button></div>
          <div class="row" style="margin-top:8px"><span style="font-size:12px;width:74px">画面镜像</span><select class="inp" id="vdFlip" style="flex:1"><option value="hflip">水平翻转</option><option value="vflip">垂直翻转</option></select></div>
          <div class="vd-op" style="margin-top:8px"><span>镜像画面</span><button class="btn sm" data-act="vd.op" data-arg="flip">执行</button></div>
          <div class="row" style="margin-top:8px"><span style="font-size:12px;width:74px">输出分辨率</span><select class="inp" id="vdRes" style="flex:1"><option value="480">480p</option><option value="720" selected>720p</option><option value="1080">1080p</option></select></div>
          <div class="vd-op" style="margin-top:8px"><span>缩放分辨率</span><button class="btn sm" data-act="vd.op" data-arg="resize">执行</button></div>
        </div>
        <div class="im-box"><h4>${ic('text')}自定义 FFmpeg 命令</h4>
          <textarea class="inp" id="vdCustom" rows="3" placeholder="例：-i {in} -vf scale=640:-1 -c:v libx264 -y {out}" style="font-family:var(--mono);font-size:12px"></textarea>
          <div class="row" style="margin-top:8px"><input class="inp" id="vdCustomOut" value="out.mp4" style="flex:1;width:100px" aria-label="输出文件名"><button class="btn sm primary" data-act="vd.op" data-arg="custom">执行</button></div>
          <div style="font-size:11px;color:#999;margin-top:6px;line-height:1.5">占位符：{in} 输入文件、{out} 输出文件。输出名决定封装格式，如 out.gif / out.mp3。</div>
        </div>
      </aside>
      <div class="vd-main">
        <div class="vd-player" id="vdPlayer">
          <div class="vd-empty" id="vdEmpty"><div class="empty-art">${ic('film')}</div><b>未打开视频</b><span>MP4 / WebM / MOV / MKV / AVI / MP3 / WAV 等</span><button class="btn primary" data-act="vd.open">${ic('folder')}打开视频</button></div>
          <video id="vdVideo" controls hidden playsinline></video>
          <img id="vdImg" hidden alt="处理结果预览">
        </div>
        <div class="vd-log" id="vdLog" aria-label="FFmpeg 日志"></div>
      </div>
    </div>`;
  $('#vdLog').textContent = '';
  vidUpdateInfo();
}
function vidUpdateInfo() {
  const b = $('#vdInfoBody'); if (!b) return;
  if (!VID.file) { b.textContent = '尚未选择文件。'; return; }
  b.innerHTML = `<b style="color:#222;word-break:break-all">${esc(VID.file.name)}</b><br>大小：${fmtBytes(VID.file.size)}<br>时长：${VID.dur ? VID.dur.toFixed(2) + ' 秒' : '—'}<br>画面：${VID.vres || '—'}　音轨：${VID.hasAudio ? '有' : '—'}`;
}
async function vidFF() {
  if (VID.ff) return VID.ff;
  if (!VID._p) VID._p = (async () => {
    if (!window.FFmpegWASM) {
      const src = Assets.text('ffmpeg-main').replace('throw new Error("Automatic publicPath is not supported in this browser")', 't="https://offline.local/"').replace('{type:"module"}', '{type:"classic"}');
      const s = document.createElement('script'); s.textContent = src; document.head.appendChild(s);
    }
    const coreSrc = Assets.text('ffmpeg-core');
    const wsrc = Assets.text('ffmpeg-worker').replace('importScripts(r)', '(self.createFFmpegCore?0:importScripts(r))');
    const wblob = URL.createObjectURL(new Blob([coreSrc + '\n;\n' + wsrc], { type: 'text/javascript' }));
    const wasmurl = URL.createObjectURL(new Blob([Assets.u8('ffmpeg-wasm')], { type: 'application/wasm' }));
    const ff = new FFmpegWASM.FFmpeg();
    ff.on('log', e => vidLog(e.message));
    ff.on('progress', e => { const p = $('#vdProg'); if (p) p.style.width = Math.round(clamp(e.progress, 0, 1) * 100) + '%'; });
    await ff.load({ coreURL: 'https://offline.local/ffmpeg-core.js', wasmURL: wasmurl, classWorkerURL: wblob });
    vidLog('[系统] FFmpeg.wasm 核心已加载到浏览器内存');
    return (VID.ff = ff);
  })();
  try { return await VID._p; } catch (e) { VID._p = null; throw e; }
}
function vidSetProgress(v) { const p = $('#vdProg'); if (p) p.style.width = v + '%'; }
async function vidOpen(file) {
  vidLog('[系统] 正在读取 ' + file.name + ' …');
  const buf = new Uint8Array(await readAsArrayBuffer(file));
  VID.file = { name: file.name, size: file.size, ext: extOf(file.name) || 'mp4' }; VID.dur = 0; VID.vres = ''; VID.hasAudio = false; VID.out = null; VID.logBuf = [];
  VID.inName = 'in.' + VID.file.ext;
  $('#vdTitle').textContent = file.name; MODS.video.tabTitle = '视频 · ' + baseName(file.name); renderTabs();
  $('#vdResult').hidden = true; $('#vdDlBtn').hidden = true; $('#vdLog').textContent = ''; vidSetProgress(0);
  const v = $('#vdVideo'), im = $('#vdImg'); v.hidden = true; im.hidden = true; v.removeAttribute('src');
  toast('正在准备转码引擎…', 'info', 1800);
  try {
    const ff = await vidFF();
    await ff.writeFile(VID.inName, buf);
    vidLog('[系统] 输入文件已写入虚拟文件系统：' + VID.inName + '（' + fmtBytes(file.size) + '）');
    // 探测元信息
    try { await ff.exec(['-i', VID.inName]); } catch (e) { /* -i 无输出文件会返回非 0，属正常 */ }
    vidUpdateInfo();
    const url = URL.createObjectURL(new Blob([buf], { type: file.type || 'video/mp4' }));
    v.src = url; v.hidden = false; $('#vdEmpty').hidden = true; if (file.type.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'].includes(VID.file.ext)) { v.style.height = '54px'; } else v.style.height = '';
    vidLog('[系统] 已就绪，可执行右侧任一操作');
    setStatus(VID.file.name + (VID.dur ? ' · ' + VID.dur.toFixed(1) + ' 秒' : '') + (VID.vres ? ' · ' + VID.vres : ''), '');
  } catch (e) { console.error(e); vidLog('[错误] ' + (e.message || e)); toast('FFmpeg 加载失败：' + (e.message || e), 'err'); }
}
function vidParseArgs(line) { const out = []; const re = /"([^"]*)"|'([^']*)'|(\S+)/g; let m; while ((m = re.exec(line))) out.push(m[1] ?? m[2] ?? m[3]); return out; }
const VID_OPS = {
  mp4: () => ({ out: 'out.mp4', kind: 'video', label: 'MP4', args: ['-i', VID.inName, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-y', 'out.mp4'] }),
  webm: () => ({ out: 'out.webm', kind: 'video', label: 'WebM', args: ['-i', VID.inName, '-c:v', 'libvpx', '-b:v', '1M', '-crf', '10', '-c:a', 'libvorbis', '-b:a', '96k', '-y', 'out.webm'] }),
  gif: () => ({ out: 'out.gif', kind: 'image', label: 'GIF', args: ['-i', VID.inName, '-vf', 'fps=10,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse', '-loop', '0', '-y', 'out.gif'] }),
  mp3: () => ({ out: 'out.mp3', kind: 'audio', label: 'MP3', args: ['-i', VID.inName, '-vn', '-c:a', 'libmp3lame', '-q:a', '4', '-y', 'out.mp3'] }),
  wav: () => ({ out: 'out.wav', kind: 'audio', label: 'WAV', args: ['-i', VID.inName, '-vn', '-c:a', 'pcm_s16le', '-y', 'out.wav'] }),
  m4a: () => ({ out: 'out.m4a', kind: 'audio', label: 'M4A', args: ['-i', VID.inName, '-vn', '-c:a', 'aac', '-b:a', '160k', '-y', 'out.m4a'] }),
  mute: () => ({ out: 'out.mp4', kind: 'video', label: '去音轨', args: ['-i', VID.inName, '-an', '-c:v', 'copy', '-y', 'out.mp4'] }),
  flip: () => ({ out: 'out.mp4', kind: 'video', label: '镜像', args: ['-i', VID.inName, '-vf', $('#vdFlip').value, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'copy', '-y', 'out.mp4'] }),
  resize: () => { const h = $('#vdRes').value; return { out: 'out.mp4', kind: 'video', label: h + 'p', args: ['-i', VID.inName, '-vf', `scale=-2:${h}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'copy', '-y', 'out.mp4'] }; },
  jpg: () => ({ out: 'out.jpg', kind: 'image', label: '封面 JPG', args: ['-ss', String($('#vdShot').value || 0), '-i', VID.inName, '-frames:v', '1', '-q:v', '2', '-y', 'out.jpg'] }),
  trim: () => ({ out: 'out.mp4', kind: 'video', label: '裁剪片段', args: ['-ss', String($('#vdSS').value || 0), '-i', VID.inName, '-t', String($('#vdDur').value || 5), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-b:a', '128k', '-y', 'out.mp4'] }),
  compress: () => ({ out: 'out.mp4', kind: 'video', label: '压缩 MP4', args: ['-i', VID.inName, '-c:v', 'libx264', '-crf', String(clamp(+$('#vdCrf').value || 28, 16, 42)), '-preset', 'medium', '-c:a', 'aac', '-b:a', '96k', '-y', 'out.mp4'] }),
  speed: () => { const k = $('#vdSpeed').value; return { out: 'out.mp4', kind: 'video', label: '变速 ' + k + '×', args: ['-i', VID.inName, '-vf', `setpts=PTS/${k}`, '-af', `atempo=${k}`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-y', 'out.mp4'] }; },
  rotate: () => ({ out: 'out.mp4', kind: 'video', label: '旋转 90°', args: ['-i', VID.inName, '-vf', $('#vdRot').value === 'cw' ? 'transpose=1' : 'transpose=2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-c:a', 'aac', '-y', 'out.mp4'] }),
  custom: () => { const line = $('#vdCustom').value.trim(); const out = ($('#vdCustomOut').value || 'out.mp4').trim(); if (!line) throw new Error('请先填写自定义命令'); const args = vidParseArgs(line).map(a => a.replace(/\{in\}/g, VID.inName).replace(/\{out\}/g, out)); if (!args.includes('-y') && !args.some(a => a === '-progress')) args.unshift('-y'); if (!args.includes(out) && out) args.push(out); const ext = extOf(out); return { out, kind: ['gif', 'png', 'jpg', 'jpeg', 'webp'].includes(ext) ? 'image' : (['mp3', 'wav', 'aac', 'ogg', 'm4a'].includes(ext) ? 'audio' : 'video'), label: out, args }; }
};
async function vidRunOp(kind) {
  if (VID.busy) { toast('正在处理中，请稍候…', 'info'); return; }
  if (!VID.file) { toast('请先打开视频文件', 'info'); return; }
  let op; try { op = VID_OPS[kind](); } catch (e) { toast(e.message, 'err'); return; }
  VID.busy = true; $('#vdProg').style.width = '0%'; VID.logBuf = [];
  vidLog('\n───────── ' + op.label + ' ─────────'); vidLog('$ ffmpeg ' + op.args.join(' '));
  setStatus('正在处理：' + op.label, '');
  const t0 = performance.now();
  try {
    const ff = await vidFF();
    try { await ff.deleteFile(op.out); } catch (e) { }
    let code = 0; try { code = await ff.exec(op.args); } catch (e) { code = e; vidLog('[FFmpeg 退出码] ' + e); }
    if (typeof code === 'number' && code !== 0) throw new Error('FFmpeg 退出码 ' + code + '，请查看下方日志');
    const data = await ff.readFile(op.out); const mimes = { mp4: 'video/mp4', webm: 'video/webm', gif: 'image/gif', mp3: 'audio/mpeg', wav: 'audio/wav', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac' };
    const ext = extOf(op.out); const blob = new Blob([data.buffer || data], { type: mimes[ext] || 'application/octet-stream' });
    vidSetProgress(100); vidShowResult(blob, baseName(VID.file.name) + '-out.' + ext, op.kind, op.label);
    const secs = ((performance.now() - t0) / 1000).toFixed(1);
    vidLog(`[完成] ${op.label} → ${op.out}（${fmtBytes(blob.size)}，耗时 ${secs} 秒，原文件 ${fmtBytes(VID.file.size)}）`);
    toast(`${op.label} 完成 · ${fmtBytes(blob.size)} · ${secs} 秒`, 'ok', 2200);
  } catch (e) { console.error(e); vidLog('[失败] ' + (e.message || e)); toast('处理失败：' + (e.message || e), 'err'); }
  VID.busy = false; setStatus(VID.file ? VID.file.name : '就绪', '');
}
function vidShowResult(blob, name, kind, label) {
  if (VID.out && VID.out.url) URL.revokeObjectURL(VID.out.url);
  const url = URL.createObjectURL(blob); VID.out = { blob, url, name };
  const bar = $('#vdResult'); bar.hidden = false;
  bar.innerHTML = `<div class="vd-result">${ic('check')}<div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name)}</b><span>${fmtBytes(blob.size)} · ${esc(label || '')}</span></div><button class="btn sm primary" data-act="vd.download">${ic('download')}下载</button></div>`;
  const v = $('#vdVideo'), im = $('#vdImg');
  if (kind === 'image') { im.src = url; im.hidden = false; im.style.maxHeight = '100%'; v.hidden = true; }
  else { v.pause(); v.src = url; v.hidden = false; v.style.height = kind === 'audio' ? '54px' : ''; v.load(); im.hidden = true; }
  $('#vdDlBtn').hidden = false; $('#vdEmpty').hidden = true;
}
act('vd.op', btn => vidRunOp(btn.dataset.arg));
act('vd.download', () => { if (!VID.out) return; const a = document.createElement('a'); a.href = VID.out.url; a.download = VID.out.name; a.click(); toast('已下载：' + VID.out.name, 'ok'); });
act('vd.open', async () => { const fs = await pickFiles('video/*,audio/*,.mp4,.webm,.mov,.mkv,.avi,.flv,.mp3,.wav,.m4a,.gif', false); if (fs[0]) vidOpen(fs[0]); });
act('vd.new', () => { vidInit(); VID.file = null; VID.out = null; });

defMod('video', {
  title: '视频', tabTitle: '视频处理', init() { vidInit(); }, open(file) { return vidOpen(file); }, new() { vidInit(); VID.file = null; VID.out = null; },
  onShow() { setStatus(VID.file ? VID.file.name : '未打开视频', ''); },
  ribbon: {
    '开始': [
      { label: '文件', items: [{ t: '打开视频', i: 'folder', a: 'vd.open' }, { t: '下载结果', i: 'download', a: 'vd.download' }] },
      { label: '常用转换', items: [{ html: `<button class="rib-btn" data-act="vd.op" data-arg="mp4">${ic('film')}<span>转 MP4</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="webm">${ic('film')}<span>转 WebM</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="gif">${ic('image')}<span>转 GIF</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="mp3">${ic('volume')}<span>提取 MP3</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="m4a">${ic('volume')}<span>提取 M4A</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="mute">${ic('volume')}<span>去音轨</span></button>` }] },
      { label: '截取', items: [{ html: `<button class="rib-btn" data-act="vd.op" data-arg="trim">${ic('scissors')}<span>裁剪片段</span></button>` }, { html: `<button class="rib-btn" data-act="vd.op" data-arg="jpg">${ic('image')}<span>截取封面</span></button>` }] }
    ]
  }
});