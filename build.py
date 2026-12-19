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
parts.append("<link rel='icon' href=\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cpath d='M6%206%20H58%20V38%20H38%20V58%20H6%20Z' fill='%231B1A17'/%3E%3Crect%20x='40'%20y='40'%20width='16'%20height='16'%20fill='%23C2542F'/%3E%3C/svg%3E\">")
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
