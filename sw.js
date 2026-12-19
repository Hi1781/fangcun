/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* WPS 网页版 · 离线缓存 Service Worker
 * 部署到任意 HTTP/HTTPS 静态服务器后，与 WPS网页版.html 放在同一目录即可。
 * 首次打开后自动缓存页面，第二次打开直接命中缓存；断网时仍可进入并离线使用。
 * 发布新版本时把 VERSION 加一即可让旧缓存自动淘汰。 */
const VERSION = 'wps-offline-v1';
const CACHE = VERSION;
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('wps-offline-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 跨域 AI / 云字体请求不拦截
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === 'navigate') { const page = await cache.match(self.registration.scope) || await cache.match('./WPS网页版.html'); if (page) return page; }
      throw err;
    }
  })());
});
