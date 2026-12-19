#!/usr/bin/env python3
# 方寸 FANG CUN — 离线办公套件
# Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
# SPDX-License-Identifier: AGPL-3.0-or-later
# 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。

"""把 libs + css + js + 二进制资产 打包成单文件 HTML。--lite 跳过二进制（快速自测）。"""
import base64, pathlib, sys, re
ROOT = pathlib.Path(__file__).parent
L = ROOT/'libs'
lite = '--lite' in sys.argv
out_name = sys.argv[sys.argv.index('--out')+1] if '--out' in sys.argv else str(ROOT.parent/'方寸.html')

LIBS = ["tiptap.bundle.js","purify.min.js","marked.min.js","turndown.js","highlight.min.js","jszip.min.js","fflate.js",
        "docx-preview.min.js","mammoth.browser.min.js","docx.umd.js","xlsx.full.min.js","exceljs.min.js",
        "hyperformula.full.min.js","chart.umd.js","pptxgen.bundle.js","pptx-preview.umd.js",
        "pdf.min.js","pdf-lib.min.js","fabric.min.js","cropper.min.js","heic2any.min.js",
        "qrcode.min.js","jsQR.js","diff_match_patch.js","html2canvas.min.js","jspdf.umd.min.js",
        "mermaid.min.js","jsmind.js","tesseract.min.js"]

BIN = [("ffmpeg-main","ffmpeg-umd.js"),("ffmpeg-worker","ffmpeg-814.js"),("ffmpeg-core","ffmpeg-core.js"),
       ("ffmpeg-wasm","ffmpeg-core.wasm"),("pdf-worker","pdf.worker.min.js"),
       ("tess-worker","tesseract.worker.min.js"),("tess-core","tesseract-core-simd-lstm.wasm.js"),
       ("tess-lang-eng","tess-eng.traineddata.gz"),("tess-lang-chi","tess-chi_sim.traineddata.gz")]

def esc_js(s): return s.replace('</script', '<\\/script')

parts = []
parts.append("<!DOCTYPE html>\n<html lang='zh-CN'><head><meta charset='utf-8'>")
parts.append("<meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=overlays-content'>")
parts.append("<meta name='theme-color' content='#1B1A17'>")
parts.append("<link rel='icon' href=\"data:image/svg+xml,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20viewBox%3D%270%200%2064%2064%27%3E%3Crect%20width%3D%2764%27%20height%3D%2764%27%20rx%3D%2714%27%20fill%3D%27%231C1B18%27%2F%3E%3Cg%20transform%3D%27translate%286.4%2C6.4%29%20scale%280.05%29%27%3E%3Cpath%20d%3D%27M164%2C128%20H722%20A36%2C36%200%200%201%20758%2C164%20V283%20A36%2C36%200%200%201%20722%2C319%20H336%20A16%2C16%200%200%200%20320%2C335%20V634%20A16%2C16%200%200%200%20336%2C650%20H408%20A16%2C16%200%200%200%20424%2C634%20V410%20A36%2C36%200%200%201%20460%2C374%20H529%20A36%2C36%200%200%201%20565%2C410%20V805%20A36%2C36%200%200%201%20529%2C841%20H164%20A36%2C36%200%200%201%20128%2C805%20V164%20A36%2C36%200%200%201%20164%2C128%20Z%27%20fill%3D%27%23F3EEE3%27%2F%3E%3Crect%20x%3D%27650%27%20y%3D%27650%27%20width%3D%27245%27%20height%3D%27245%27%20rx%3D%2740%27%20fill%3D%27%23C2542F%27%2F%3E%3C%2Fg%3E%3C%2Fsvg%3E\">")
FONTS = [("FZ Sans", 400, "fonts/noto-sans-sc.woff2"), ("FZ Serif", 400, "fonts/noto-serif-sc.woff2"), ("FZ Kai", 400, "fonts/kai.woff2"), ("FZ FangSong", 400, "fonts/fangsong.woff2")]
ff = []
for fam, wt, fp in FONTS:
    b64 = base64.b64encode((ROOT/fp).read_bytes()).decode()
    ff.append("@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format('woff2')}" % (fam, wt, b64))
parts.append("<style>\n" + "\n".join(ff) + "\n</style>")
parts.append("<title>方寸 · 离线办公套件</title>")
parts.append("<style>\n" + (L/'jsmind.css').read_text() + "\n" + (L/'cropper.min.css').read_text() + "\n" + (ROOT/'css/app.css').read_text() + "\n</style></head><body data-mod='home'>")

parts.append((ROOT/'html/body.html').read_text())

for f in LIBS:
    parts.append(f"<script data-lib='{f}'>\n{esc_js((L/f).read_text(errors='ignore'))}\n</script>")
    if f == "docx-preview.min.js":
        # 该库把渲染器挂到 window.docx 上，但后面的 docx.umd.js（写文档用）会用同名全局覆盖它，这里先另存一份
        parts.append("<script>window.docxPreview = window.docx;</script>")

if not lite:
    for aid, fn in BIN:
        b = base64.b64encode((L/fn).read_bytes()).decode()
        parts.append(f"<script type='text/plain' id='ast-{aid}'>{b}</script>")

js = []
for p in sorted((ROOT/'js').glob('*.js')):
    js.append(f"\n/* ===== {p.name} ===== */\n" + p.read_text())
parts.append("<script>\n(function(){\n'use strict';\n" + "\n".join(js) + "\n})();\n</script></body></html>")

html = "\n".join(parts)
pathlib.Path(out_name).write_text(html)
print("built", out_name, f"{pathlib.Path(out_name).stat().st_size/1048576:.2f} MB")
