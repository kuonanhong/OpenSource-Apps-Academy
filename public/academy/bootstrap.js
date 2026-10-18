/* 開源應用學院 · classic-script loader.
 * Works when index.html is double-clicked (file://), on GitHub Pages / any static host, and behind the optional
 * Python backend. ES-module imports and fetch() of local files are blocked under file://, so every part of the
 * site is a classic script that attaches to window.OSS, and all data ships as .js files (window.OSS_*). */
(function () {
  'use strict';
  var me = document.currentScript;
  var BASE = (me && me.src) ? me.src.replace(/[^/]*$/, '') : './';
  var OSS = window.OSS = window.OSS || {};
  OSS.BASE = BASE;
  OSS.fileMode = location.protocol === 'file:';
  OSS.loaded = {};
  OSS.loadScript = function (src, opts) {
    var url = /^https?:|^\/\//.test(src) ? src : BASE + src;
    if (OSS.loaded[url]) return OSS.loaded[url];
    OSS.loaded[url] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = false;
      if (opts && opts.crossorigin) s.crossOrigin = 'anonymous';
      s.onload = function () { resolve(); };
      s.onerror = function () { delete OSS.loaded[url]; reject(new Error('Unable to load ' + url)); };
      document.head.appendChild(s);
    });
    return OSS.loaded[url];
  };
  OSS.loadCss = function (href) {
    var url = /^https?:/.test(href) ? href : BASE + href;
    if (document.querySelector('link[href="' + url + '"]')) return;
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; document.head.appendChild(l);
  };
  var page = document.body.getAttribute('data-page') || 'portal';
  var common = ['config.js', 'i18n/index.js', 'i18n.js', 'common.js', 'tutor.js'];
  var perPage = page === 'app' ? ['demos.js', 'app-page.js'] : page === 'math' ? ['math-ext.js'] : ['data/index-core.js', 'app.js'];
  (async function () {
    for (var i = 0; i < common.length; i++) await OSS.loadScript(common[i]);
    for (var j = 0; j < perPage.length; j++) await OSS.loadScript(perPage[j]);
    if (OSS.start) await OSS.start();
  })().catch(function (e) {
    console.error(e);
    var m = document.getElementById('main') || document.body;
    var div = document.createElement('div');
    div.style.cssText = 'margin:24px;padding:16px;border-left:4px solid #df8a51;background:#fbeee6;font:15px/1.6 system-ui';
    div.textContent = '載入失敗 / Failed to load: ' + (e && e.message) + ' — 請確認已完整解壓縮整個資料夾（不要只抽出一個 HTML）。Please extract the whole ZIP folder.';
    m.prepend(div);
  });
})();
