<p align="center"><img src="assets/fangcun-mark.svg" width="96" alt="方寸"></p>

<h1 align="center">方寸 · FANG CUN</h1>

**十种工具，一个离线工作台。** 打开本地文件，或从空白开始。所有处理都在你的浏览器里完成——不联网也能用，文件不上传。

一个用单个 HTML 文件承载的办公套件：文字、表格、演示、PDF、图片、视频、思维导图、流程图、格式转换、工具箱。约 72 MB，双击即开，无需安装、无需服务端。

> **在线版**：[hi1781.github.io/fangcun](https://hi1781.github.io/fangcun/) —— 直接打开就能用（首屏 73 MB，网络快时一两分钟加载完；弱网建议本地构建）。
> **源码**：[github.com/Hi1781/fangcun](https://github.com/Hi1781/fangcun) · **许可**：AGPL-3.0

![首页](docs/screenshots/home.png)

---

## 目录

- [它是什么](#它是什么)
- [功能](#功能)
- [快速开始](#快速开始)
- [目录结构](#目录结构)
- [构建](#构建)
- [离线与隐私](#离线与隐私)
- [Agent 接口](#agent-接口)
- [浏览器支持](#浏览器支持)
- [许可证](#许可证)
- [贡献](#贡献)
- [免责声明](#免责声明)

---

## 它是什么

方寸不是"云端文档"的网页壳。它把编辑引擎、渲染器、编解码器、字体全部压进一个 `.html` 文件：`file://` 直接打开就跑，断网、离线、U 盘拷贝、内网分发都不受影响。

设计取向是**纸与墨**：墨色顶栏、米纸底色、朱砂点缀；界面按"工具"而非"功能点"组织，减少层级。

## 功能

| 模块 | 能力 |
| --- | --- |
| 文字文档 | 富文本编辑、样式刷、页眉页脚、分栏、批注、修订记录、宏、查找替换、docx 导入导出、Markdown 双向转换 |
| 电子表格 | 公式引擎（HyperFormula）、A1 引用、条件格式、图表、XLSX/CSV 读写、多工作表 |
| 演示文稿 | 幻灯片编辑、版式、放映、PPTX 导出 |
| PDF | 阅读、合并、拆分、水印、OCR（Tesseract，中英） |
| 图片 | 裁剪、滤镜、标注、OCR、批量转换、HEIC 解码 |
| 视频 | 转码、裁剪、GIF、提取音频（ffmpeg.wasm） |
| 思维导图 | jsMind 节点编辑、主题、多种格式导出 |
| 流程图 | Mermaid 代码图 + 自由画布 |
| 格式转换 | 文档 / 表格 / 图片 / PDF 互转，本机完成 |
| 工具箱 | 十余个离线小工具（二维码、哈希、编码、文本处理等） |

配套能力：

- **审阅**：文档体检（14 类规则）、段落查重、错别字纠错，可定位、可一键修改。
- **AI 助手**：右侧可收起的对话侧栏，支持七家服务商的 OpenAI 兼容接口，SSE 流式；不需要时可在设置里关闭，不会自动联网。
- **宏与修订**：脚本化宏，4 秒快照的修订历史与差异对比。
- **云端字体（可选）**：联网时按需从 Fontsource 拉取全库字体目录（约 1900 款，含 35+ 中文家族），点选即下载并缓存到本地；断网时自动回落到内置字体，功能不降级。

## 快速开始

```bash
git clone https://github.com/Hi1781/fangcun.git
cd fangcun
python3 build.py                 # 产出 ./方寸.html（约 72 MB）
```

然后双击 `方寸.html`，或拖进浏览器。

只想快速冒烟（跳过二进制依赖，约 20 MB，图像/视频/OCR 不可用）：

```bash
python3 build.py --lite --out /tmp/fangcun-lite.html
```

## 目录结构

```
build.py            单文件打包器（拼 HTML + 内联字体 + 内联 JS/CSS + base64 二进制）
html/body.html      页面骨架（顶栏、侧栏抽屉、各模块容器、AI 面板）
css/app.css         全部样式（设计令牌在 :root）
js/00-util.js       基础工具
js/10-shell.js      外壳、首页、模块切换、最近文件
js/20-word.js       文字文档
js/30-sheet.js      电子表格
js/40-slide.js      演示文稿
js/50-pdf.js        PDF
js/55-convert.js    格式转换
js/60-image.js      图片
js/70-video.js      视频
js/80-mind.js       思维导图
js/90-flow.js       流程图
js/94-audit.js      审阅：体检 / 查重 / 纠错
js/95-tools.js      工具箱
js/96-macro.js      宏、修订记录、文档读写原语
js/97-ai.js         云端字体目录、AI 侧栏、设置
js/98-agent.js      对外 Agent 接口（window.FangcunAgent + postMessage）
js/99-boot.js       启动
libs/               第三方运行时（见「第三方组件」）
fonts/              内置中文 Web 字体（woff2，子集）
assets/             标识
docs/               截图与文档
sw.js               可选的 Service Worker（离线缓存）
```

## 构建

`build.py` 的行为很简单：按固定顺序把 `libs/` 里的库、`css/app.css`、按文件名排序的 `js/*.js`、`html/body.html` 拼成一个 `<script>`/`<style>`/DOM 结构，字体与 wasm 以 base64 内联。

约束：

- 所有 `js/*.js` 拼进同一个作用域，顶层声明互相可见，**不要重复声明同名顶层常量**。
- 新增样式一律写入 `css/app.css`，`build.py` 只读这一个 CSS 文件。
- 修改后建议先 `--lite` 构建自查，再出完整版。

## 离线与隐私

- 默认零网络请求：文件在本地解析、本地渲染、本地导出。
- 唯一的网络行为是用户主动触发：云端字体下载、AI 对话（走你自己填的接口地址与密钥）。密钥只存在浏览器 `localStorage`，不上报、不内置。
- 没有埋点、没有遥测、没有账号体系。
- 建议首次使用前把 `方寸.html` 复制一份留存，避免浏览器清缓存时丢失本地记录（记录存在 `localStorage`，随文件路径变化）。

## Agent 接口

`js/98-agent.js` 暴露两套入口，供外部 AI Agent 或本机脚本驱动编辑器：

```js
await FangcunAgent.open('word');
await FangcunAgent.append('第一段正文');
await FangcunAgent.audit();          // 文档体检
await FangcunAgent.ask('把第二段改得更简洁');
```

同时支持 `postMessage` RPC（`{__fangcun:1, id, method, params}`），可直接从 WebView / iframe / 浏览器插件调用。完整方法表、事件与示例见 [AGENT-API.md](AGENT-API.md)。

## 浏览器支持

Chromium 系（Chrome / Edge 100+）、Safari 16+、Firefox 110+。`file://` 下全部功能可用；Safari 的 `file://` 对部分 Worker 有限制，视频转码建议用 Chromium 或本地起一个静态服务器。

## 许可证

本项目以 **GNU Affero General Public License v3.0（AGPL-3.0）** 发布，全文见 [LICENSE](LICENSE)。

```
Copyright (C) 2025-2026 烟雨吟风 (Hi1781)

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as published
by the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
```

### 为什么是 AGPL-3.0

选它有三个具体原因，不是顺手抄的：

1. **这是一个会"通过网络被使用"的程序。** 任何人把方寸挂到服务器上、让用户通过浏览器访问，就已经在"通过网络提供服务"。GPL-3.0 管不到这种用法，AGPL-3.0 的第 13 条管得到——使用者有权拿到那一份被改过的源码。这恰好堵住"改一改、架起来、收会员费、源码不给"的路径。
2. **它保护下游，也保护上游。** 本项目打包了 `hyperformula`（GPL-3.0）等强著佐权组件。AGPL-3.0 第 13 条明确允许与 GPL-3.0 组合，整包统一在 AGPL-3.0 之下是唯一不需要拆许可证的做法。
3. **它对个人和小团队几乎零成本。** 自己用、公司内部用、改了自己用、非商业分发——都不需要联系作者、不需要付费、不需要报备。

### 你可以做什么

- 自由使用、复制、修改、分发，商业环境内部使用（含公司内网部署）同样免费。
- 基于它做自己的产品或服务，包括收费。
- 修改源码，不必公开你的修改——**只要你没有把修改后的版本分发出去，也没有把它作为网络服务提供给别人用。**

### 你必须做什么

- **分发时**（发 zip、发链接、随硬件交付、放进你的 App 包）：附上完整源码或获取源码的明确方式，保留版权声明与许可证全文，修改过的文件要标注"已修改"。
- **作为网络服务提供时**（SaaS、在线编辑器、内网多人平台）：向使用者提供获取对应源码的途径（例如页面底部一个"源码"链接），且必须是**你实际运行的那一版**，不是上游原版。
- **不得**以更严格的条款再许可，不得移除许可证声明，不得把 AGPL 代码并入闭源专有产品后再闭源分发。

### 第三方组件

仓库内 `libs/`、`fonts/` 为随包分发的第三方产物，各自保留原许可证，其条款不因本项目采用 AGPL-3.0 而改变：

| 组件 | 许可证 |
| --- | --- |
| Tiptap、Marked、Turndown、JSZip、fflate、docx、docx-preview、ExcelJS、SheetJS(xlsx)、Chart.js、Fabric.js、Cropper.js、heic2any、html2canvas、jsPDF、pdf-lib、PDF.js、PptxGenJS、pptx-preview、Mermaid、qrcode、jsMind | MIT / Apache-2.0 / BSD（见各包头部声明） |
| highlight.js、jsMind | BSD-3-Clause |
| mammoth | BSD-2-Clause |
| jsQR、diff-match-patch、Tesseract.js、tessdata 语言包 | Apache-2.0 |
| DOMPurify | MPL-2.0 或 Apache-2.0（双许可） |
| FFmpeg（ffmpeg-core.wasm / ffmpeg.wasm 包装） | LGPL-2.1-or-later（核心） / MIT（包装） |
| HyperFormula | GPL-3.0 |
| Noto Sans SC / Noto Serif SC 子集 | SIL OFL 1.1 |

完整条款以各项目官方仓库为准。若你要把本项目用于闭源商业产品，请注意上表中 GPL-3.0 与 LGPL 组件的约束同样适用。

### 商业授权

如果你需要在**闭源分发**或**不公开修改**的前提下使用本项目（例如嵌入专有客户端），可联系作者协商单独的商业许可。AGPL-3.0 并不禁止你这么做——它只是不允许你在不分发源码的同时分发本程序。

## 贡献

欢迎 Issue 与 PR。提交代码即表示你同意以 AGPL-3.0 授权你的贡献，并确认你对所提交内容拥有相应权利。请保持一条 PR 只做一件事，附上复现步骤或截图。

## 免责声明

本程序按"现状"提供，不附带任何明示或暗示的担保。文档转换、格式解析、视频转码均有可能损坏或丢失数据，**重要文件请先备份**。作者不对因使用本程序造成的任何直接或间接损失承担责任。
