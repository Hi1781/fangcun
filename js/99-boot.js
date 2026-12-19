/* 方寸 FANG CUN — 离线办公套件
 * Copyright (C) 2025-2026 烟雨吟风 (Hi1781) <https://github.com/Hi1781/fangcun>
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * 本文件是自由软件，依 GNU AGPL v3.0 或更高版本发布；详见根目录 LICENSE。
 */
/* ============ 99 · 启动 ============ */
(function boot() {
  try {
    // 预检内嵌资产（lite 构建下缺失的会在使用时提示）
    renderTabs();
    switchMod('home');
    if (MODS.word && !MODS.word.inited) { /* 惰性初始化，首次进入模块时再构建 DOM */ }
    window.__wps = { switchMod, MODS, App, Router };
    // 收起启动页
    const sp = $('#splash');
    if (sp) setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 520); }, 480);
    initMobileViewportLock();
  } catch (e) {
    console.error(e);
    const sp = $('#splash'); if (sp) sp.remove();
    document.body.insertAdjacentHTML('afterbegin', '<pre style="color:#b00;padding:20px">启动失败：' + esc(e.message) + '</pre>');
  }
  function initMobileViewportLock() {
    const app = $('#app'); if (!app) return;
    const isInput = el => !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable));
    let lockedH = 0;
    const lock = () => {
      if (lockedH) return;
      lockedH = window.innerHeight;
      app.style.height = lockedH + 'px';
      app.style.bottom = 'auto';
    };
    const unlock = () => {
      if (!lockedH) return;
      lockedH = 0; app.style.height = ''; app.style.bottom = '';
      requestAnimationFrame(() => window.scrollTo(0, 0));
    };
    // 触摸/点击输入区域时立刻锁定页面高度，不等键盘弹起
    document.addEventListener('pointerdown', e => {
      if (window.innerWidth > 900) return;
      const t = e.target && e.target.closest && e.target.closest('#wordPage,input,textarea,select,[contenteditable="true"]');
      if (t) lock();
    }, true);
    document.addEventListener('focusin', e => {
      if (window.innerWidth > 900 || !isInput(e.target)) return;
      lock();
      // 部分浏览器仍会滚动布局视口，聚焦后立即复位，确保整页不被键盘顶起
      setTimeout(() => { window.scrollTo(0, 0); }, 60);
      setTimeout(() => { window.scrollTo(0, 0); }, 320);
    });
    document.addEventListener('focusout', () => { setTimeout(() => { if (!isInput(document.activeElement)) unlock(); }, 120); });
    window.addEventListener('resize', () => { if (!isInput(document.activeElement)) { if (!lockedH) { lockedH = 0; app.style.height = ''; } } });
    window.addEventListener('orientationchange', () => { unlock(); setTimeout(unlock, 300); });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('scroll', () => { if (lockedH && window.scrollY) window.scrollTo(0, 0); });
    }
  }
})();
