# 方寸 · Agent 接入接口 v1.0

给你的 AI agent 用的口子。页面里有两种接法，任选一种，不需要改网页源码。

打开 `方寸.html` 后，全局对象 `window.FangcunAgent` 就已经在。

---

## 一、直接调用（控制台 / Playwright / CDP / Tampermonkey）

```js
// 环境自检
FangcunAgent.status()
// → { ok, app:'方寸', version:'1.0.0', module:'word', title:'文字', tabs:['home','word'], chars:128, aiReady:false, at:1797652532102 }

// 读
FangcunAgent.text()                 // 当前文档纯文本
FangcunAgent.html()                 // 当前文档 HTML
FangcunAgent.tabs()                 // 打开着的文档

// 写
FangcunAgent.setHtml('<h1>标题</h1><p>正文</p>')   // 整体替换
FangcunAgent.append('<p>追加一段</p>')            // 追加到文末
FangcunAgent.replaceAll('旧词', '新词')            // 全文替换，返回替换次数

// 动
FangcunAgent.open('sheet')                        // 切模块：word / sheet / slide / pdf / image / mind / flow …
FangcunAgent.run('word.print')                    // 触发任一动作，动作名见下
FangcunAgent.run('word.exportDocx')

// 听
const off = FangcunAgent.on('change', e => console.log('改动了', e));
off();  // 取消订阅
```

动作名 = 页面上按钮的 `data-act`。取法：

```js
[...document.querySelectorAll('[data-act]')].map(b => b.dataset.act)
```

常用的：`word.bold` `word.exportDocx` `word.exportPdf` `word.print` `word.find` `app.macro` `app.revision` `app.aiPanel` `app.settings` `app.mobileMenu` `app.sideDrawer`。

---

## 二、postMessage（iframe / 宿主页 / 不碰页面内部作用域）

请求：

```js
iframe.contentWindow.postMessage(
  { __fangcun: 1, id: 'req-1', method: 'text', params: {} }, '*'
);
```

应答：

```js
window.addEventListener('message', ev => {
  const d = ev.data;
  if (!d || d.__fangcun !== 1) return;
  console.log(d.id, d.result, d.error);
});
// → { __fangcun:1, id:'req-1', result:{ text:'……' } }
```

方法表：

| method | params | 返回 |
|---|---|---|
| `status` | — | 环境与文档状态 |
| `text` | — | `{ text }` |
| `html` | — | `{ html }` |
| `setHtml` | `{ html }` | `{ ok }` |
| `append` | `{ html }` 或 `{ text }` | `{ ok }` |
| `replaceAll` | `{ find, replace }` | `{ ok, count }` |
| `select` | — | `{ text }` 选中内容 |
| `run` | `{ action }` | `{ ok, action }` |
| `open` | `{ module }` | `{ ok, module }` |
| `tabs` | — | `{ tabs }` |
| `macros` | — | `{ macros }` |
| `macro` | `{ id \| name }` | `{ ok, ran }` |
| `audit` | — | `{ total, issues[] }` 文档体检结果 |
| `dupcheck` | `{ text }` 可空 | `{ paras, pairs[], cross[], rate }` 查重结果 |
| `ask` | `{ prompt }` | `{ answer }`（需要先在设置里填 AI 密钥） |

失败时返回 `{ __fangcun:1, id, error:{ message } }`，不会抛到宿主页。

---

## 三、给 agent 的系统提示（可直接粘）

> 你操作的是一个离线文档编辑器网页「方寸」。读内容用 `FangcunAgent.text()`；写内容优先用 `append(html)` 增量写入，只有用户明确要求重写时才用 `setHtml(html)`。改完用 `run('word.exportDocx')` 落盘。不要用 `innerHTML` 直接改 `.ProseMirror`，那样编辑器状态会不同步。

---

## 四、边界（说清楚，免得踩）

- 只能在**页面上下文**里调用。方寸是单文件离线应用，本身不监听端口，没有 HTTP 端点；要远程调，用 Playwright / CDP / 浏览器扩展把上面两种接法包一层。
- `text()` / `html()` 目前对**文字文档**完整支持；表格返回 CSV，演示返回逐页文字；PDF、图片、视频不返回内容。
- `setHtml` 只对文字文档生效，其它模块返回 `false`。
- 所有调用都在本机，不外发；`ask` 是唯一会联网的方法，走你在设置里填的接口。
