/* Shared helpers on window.OSS.u — DOM, toast, theme, progress, speech, forge APIs (GitHub/GitLab/Codeberg), markdown. */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n, CFG = window.OSS_CONFIG || {};
  var U = OSS.u = {};
  U.CFG = CFG;
  U.esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  U.h = function (tag, attrs) {
    var e = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) { var v = attrs[k]; if (v === false || v == null) return; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'text') e.textContent = v; else if (k.indexOf('on') === 0) e[k] = v; else e.setAttribute(k, v === true ? '' : v); });
    for (var i = 2; i < arguments.length; i++) { var kid = arguments[i]; [].concat(kid).forEach(function (k) { if (k == null || k === false) return; e.append(k.nodeType ? k : document.createTextNode(String(k))); }); }
    return e;
  };
  U.ls = { get: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } }, json: function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, del: function (k) { try { localStorage.removeItem(k); } catch (e) { } } };
  var tt; U.toast = function (msg, ms) { var el = document.getElementById('toast'); if (!el) return; el.textContent = msg; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(function () { el.classList.remove('show'); }, ms || 2600); };
  U.dialog = function (title, html) { var d = document.getElementById('dialog'); if (!d) return; document.getElementById('dialogTitle').textContent = title; var b = document.getElementById('dialogBody'); if (typeof html === 'string') b.innerHTML = html; else { b.innerHTML = ''; b.append(html); } if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };
  U.copy = function (text) {
    var done = function () { U.toast(I.t('toast.copied')); };
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(done).catch(fallback);
    fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { } ta.remove(); done(); }
  };
  U.download = function (blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); };
  U.fmt = function (n) { if (n == null || n === '') return '—'; if (typeof n === 'string') return n; try { return Number(n).toLocaleString(I.lang() === 'zh-TW' ? 'zh-Hant' : I.lang()); } catch (e) { return String(n); } };
  U.short = function (n) { if (typeof n !== 'number') return n || ''; return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(n); };
  /* ---------- theme ---------- */
  U.theme = function (v) { if (v) U.ls.set('oss-theme', v); v = U.ls.get('oss-theme', 'auto'); if (v === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', v); return v; };
  U.cycleTheme = function () { var c = U.ls.get('oss-theme', 'auto'), n = c === 'auto' ? 'light' : c === 'light' ? 'dark' : 'auto'; U.theme(n); U.toast(I.t('settings.theme') + ': ' + I.t('settings.theme.' + n)); };
  U.theme();
  /* ---------- progress ---------- */
  var PK = 'oss-progress-v2';
  U.progress = function () { return U.ls.json(PK, {}); };
  U.isDone = function (id) { return !!U.progress()[id]; };
  U.setDone = function (id, on) { var p = U.progress(); if (on) p[id] = Date.now(); else delete p[id]; U.ls.set(PK, JSON.stringify(p)); return p; };
  U.favs = function () { return U.ls.json('oss-favs', {}); };
  U.toggleFav = function (id) { var f = U.favs(); if (f[id]) delete f[id]; else f[id] = Date.now(); U.ls.set('oss-favs', JSON.stringify(f)); return !!f[id]; };
  U.exportAll = function () {
    var out = { exported: new Date().toISOString(), site: CFG.version, progress: U.progress(), favs: U.favs(), notes: U.ls.json('oss-notes', {}), prefs: { lang: U.ls.get('oss-lang'), theme: U.ls.get('oss-theme'), voice: U.ls.get('oss-voice'), rate: U.ls.get('oss-rate') } };
    U.download(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' }), 'oss-academy-progress.json');
  };
  U.importAll = async function (file) { var j = JSON.parse(await file.text()); if (j.progress) U.ls.set(PK, JSON.stringify(Object.assign(U.progress(), j.progress))); if (j.favs) U.ls.set('oss-favs', JSON.stringify(Object.assign(U.favs(), j.favs))); if (j.notes) U.ls.set('oss-notes', JSON.stringify(j.notes)); };
  /* ---------- speech (師傅講解) ---------- */
  U.speak = function (text, onEnd) {
    U.stopSpeak();
    if (!('speechSynthesis' in window)) { U.toast(I.t('toast.novoice')); return false; }
    var u = new SpeechSynthesisUtterance(String(text).slice(0, 4000)); var code = I.lang(); u.lang = code;
    var voices = speechSynthesis.getVoices(), pref = U.ls.get('oss-voice', '');
    var base = code.split('-')[0];
    var v = voices.find(function (x) { return pref && x.name === pref; }) || voices.find(function (x) { return x.lang.replace('_', '-').toLowerCase() === code.toLowerCase(); }) || (base === 'zh' ? voices.find(function (x) { return /zh[-_](TW|HK|Hant)/i.test(x.lang) === (code === 'zh-TW'); }) : null) || voices.find(function (x) { return x.lang.toLowerCase().indexOf(base) === 0; });
    if (!v && voices.length) { U.toast(I.t('toast.novoice')); return false; }
    if (v) u.voice = v; u.rate = Number(U.ls.get('oss-rate', '1')) || 1;
    u.onend = function () { onEnd && onEnd(); }; u.onerror = function () { onEnd && onEnd(); };
    speechSynthesis.speak(u); return true;
  };
  U.stopSpeak = function () { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
  /* ---------- device ---------- */
  U.os = function () { var ua = navigator.userAgent || ''; if (/android/i.test(ua)) return 'android'; if (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'; if (/Mac OS X|Macintosh/.test(ua)) return 'mac'; if (/Windows/.test(ua)) return 'windows'; if (/Linux|X11|CrOS/.test(ua)) return 'linux'; return 'other'; };
  U.arch = function () { var ua = navigator.userAgent || ''; if (/arm64|aarch64/i.test(ua)) return 'arm64'; return 'x64'; };
  /* ---------- forges ---------- */
  U.parseRepo = function (url) {
    var m = /^https?:\/\/(www\.)?([^/]+)\/(.+?)(\.git)?\/?$/.exec(url || ''); if (!m) return null;
    var host = m[2].toLowerCase(), path = m[3].split(/\/(?:-\/)?(?:tree|blob)\//)[0];
    var parts = path.split('/');
    var kind = host === 'github.com' ? 'github' : host === 'codeberg.org' ? 'gitea' : (host === 'gitlab.com' || /^gitlab\.|invent\.kde\.org|salsa\.debian\.org|framagit\.org|code\.videolan\.org/.test(host)) ? 'gitlab' : 'other';
    return { host: host, kind: kind, owner: parts[0], repo: parts[1], path: path, sub: (url.split(/\/tree\/[^/]+\//)[1] || '') };
  };
  function ghHeaders() { var h = { accept: 'application/vnd.github+json' }; var tok = U.ls.get('oss-gh-token', ''); if (tok) h.authorization = 'Bearer ' + tok; return h; }
  var memo = {};
  function cached(key, fn, ttl) { var c = U.ls.json('oss-c:' + key, null); if (c && Date.now() - c.at < (ttl || 6 * 36e5)) return Promise.resolve(c.v); if (memo[key]) return memo[key]; memo[key] = fn().then(function (v) { try { localStorage.setItem('oss-c:' + key, JSON.stringify({ at: Date.now(), v: v })); } catch (e) { } return v; }).finally(function () { delete memo[key]; }); return memo[key]; }
  async function jget(url, headers) { var r = await fetch(url, { headers: headers || {} }); if (!r.ok) throw new Error(r.status === 403 ? 'rate-limit' : 'HTTP ' + r.status); return r.json(); }
  U.repoInfo = function (url) {
    var p = U.parseRepo(url); if (!p || !p.repo) return Promise.reject(new Error('no-repo'));
    return cached('info:' + p.host + '/' + p.owner + '/' + p.repo, async function () {
      if (p.kind === 'github') { var j = await jget('https://api.github.com/repos/' + p.owner + '/' + p.repo, ghHeaders()); return { stars: j.stargazers_count, forks: j.forks_count, issues: j.open_issues_count, license: j.license && (j.license.spdx_id || j.license.name), pushed: j.pushed_at, desc: j.description, homepage: j.homepage, lang: j.language, archived: j.archived, topics: j.topics || [], branch: j.default_branch }; }
      if (p.kind === 'gitlab') { var g = await jget('https://' + p.host + '/api/v4/projects/' + encodeURIComponent(p.path)); return { stars: g.star_count, forks: g.forks_count, issues: g.open_issues_count, pushed: g.last_activity_at, desc: g.description, lang: null, topics: g.topics || g.tag_list || [], branch: g.default_branch }; }
      if (p.kind === 'gitea') { var c = await jget('https://' + p.host + '/api/v1/repos/' + p.owner + '/' + p.repo); return { stars: c.stars_count, forks: c.forks_count, issues: c.open_issues_count, pushed: c.updated_at, desc: c.description, lang: c.language, archived: c.archived, branch: c.default_branch }; }
      throw new Error('unsupported-forge');
    });
  };
  U.readme = function (url) {
    var p = U.parseRepo(url); if (!p || !p.repo) return Promise.reject(new Error('no-repo'));
    return cached('readme:' + p.host + '/' + p.path + '/' + p.sub, async function () {
      var r;
      if (p.kind === 'github') { var path = p.sub ? '/contents/' + p.sub + '/README.md' : '/readme'; r = await fetch('https://api.github.com/repos/' + p.owner + '/' + p.repo + path, { headers: Object.assign(ghHeaders(), { accept: 'application/vnd.github.raw+json' }) }); }
      else if (p.kind === 'gitlab') r = await fetch('https://' + p.host + '/api/v4/projects/' + encodeURIComponent(p.path) + '/repository/files/README.md/raw?ref=HEAD');
      else if (p.kind === 'gitea') r = await fetch('https://' + p.host + '/api/v1/repos/' + p.owner + '/' + p.repo + '/raw/README.md');
      else throw new Error('unsupported-forge');
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return (await r.text()).slice(0, 120000);
    }, 24 * 36e5);
  };
  U.latestRelease = function (url) {
    var p = U.parseRepo(url); if (!p || !p.repo) return Promise.reject(new Error('no-repo'));
    return cached('rel:' + p.host + '/' + p.path, async function () {
      if (p.kind === 'github') { var j = await jget('https://api.github.com/repos/' + p.owner + '/' + p.repo + '/releases/latest', ghHeaders()); return { tag: j.tag_name, name: j.name, date: j.published_at, url: j.html_url, assets: (j.assets || []).map(function (a) { return { name: a.name, size: a.size, url: a.browser_download_url, n: a.download_count }; }) }; }
      if (p.kind === 'gitlab') { var g = await jget('https://' + p.host + '/api/v4/projects/' + encodeURIComponent(p.path) + '/releases?per_page=1'); var x = g[0]; if (!x) throw new Error('none'); return { tag: x.tag_name, name: x.name, date: x.released_at, url: x._links && x._links.self, assets: ((x.assets && x.assets.links) || []).map(function (a) { return { name: a.name, url: a.direct_asset_url || a.url }; }) }; }
      if (p.kind === 'gitea') { var c = await jget('https://' + p.host + '/api/v1/repos/' + p.owner + '/' + p.repo + '/releases/latest'); return { tag: c.tag_name, name: c.name, date: c.published_at, url: c.html_url, assets: (c.assets || []).map(function (a) { return { name: a.name, size: a.size, url: a.browser_download_url }; }) }; }
      throw new Error('unsupported-forge');
    }, 6 * 36e5);
  };
  /** Rank release assets for the viewer's OS/CPU. */
  U.pickAssets = function (assets) {
    var os = U.os(), arch = U.arch();
    var rules = { mac: /\.(dmg|pkg)$|mac|darwin|osx|universal/i, windows: /\.(exe|msi|msix|appx)$|win(dows)?(32|64)?[._-]/i, linux: /\.(appimage|deb|rpm|flatpak|snap|tar\.(gz|xz|zst))$|linux/i, android: /\.apk$|android/i, ios: /\.ipa$/i };
    var skip = /\.(sha\d+|sig|asc|txt|json|yml|sbom|blockmap|sum)$|checksums?|source/i;
    return (assets || []).filter(function (a) { return !skip.test(a.name); }).map(function (a) {
      var s = 0; if (rules[os] && rules[os].test(a.name)) s += 10; if (arch === 'arm64' ? /arm64|aarch64|apple|universal/i.test(a.name) : /x86_64|x64|amd64|intel|universal|win64/i.test(a.name)) s += 3;
      Object.keys(rules).forEach(function (k) { if (k !== os && rules[k].test(a.name) && !(rules[os] && rules[os].test(a.name))) s -= 5; });
      return Object.assign({ score: s }, a);
    }).sort(function (a, b) { return b.score - a.score; });
  };
  /* ---------- markdown ---------- */
  U.markdown = async function (md, el) {
    try { await OSS.loadScript(CFG.cdn.marked); await OSS.loadScript(CFG.cdn.dompurify); el.innerHTML = window.DOMPurify.sanitize(window.marked.parse(md || ''), { FORBID_TAGS: ['script', 'style', 'iframe', 'form'] }); }
    catch (e) { el.textContent = md; el.style.whiteSpace = 'pre-wrap'; }
    el.querySelectorAll('a').forEach(function (a) { a.target = '_blank'; a.rel = 'noopener noreferrer'; });
  };
  /* ---------- tiny IndexedDB key-value store (learner documents for the AI tutor) ---------- */
  U.idb = (function () {
    var dbp = null;
    function db() { if (dbp) return dbp; dbp = new Promise(function (res, rej) { if (!window.indexedDB) return rej(new Error('no-idb')); var r = indexedDB.open('oss-academy', 1); r.onupgradeneeded = function () { r.result.createObjectStore('docs'); }; r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); return dbp; }
    function tx(mode, fn) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction('docs', mode), s = t.objectStore('docs'), out = fn(s); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; }); }); }
    return { put: function (k, v) { return tx('readwrite', function (s) { return s.put(v, k); }); }, del: function (k) { return tx('readwrite', function (s) { return s.delete(k); }); }, all: function () { return db().then(function (d) { return new Promise(function (res, rej) { var out = [], c = d.transaction('docs').objectStore('docs').openCursor(); c.onsuccess = function () { var cur = c.result; if (cur) { out.push(Object.assign({ key: cur.key }, cur.value)); cur.continue(); } else res(out); }; c.onerror = function () { rej(c.error); }; }); }); } };
  })();
  /* ---------- category helpers ---------- */
  U.CAT_ICON = {};
  U.catName = function (id) { return I.t('cat.' + id); };
  U.subKey = function (sub) { return 's.' + String(sub || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
  U.subName = function (sub, zh) { var k = U.subKey(sub); if (I.has(k)) return I.t(k); return sub; };
  U.FLAG = { browser: 1, selfhost: 2, docker: 4, desktop: 8, macos: 16, android: 32, cli: 64, library: 128, mcp: 256, web: 512, gitlab: 1024, rich: 2048, demo: 4096, fdroid: 8192, codeberg: 16384, template: 32768, windows: 65536, linux: 131072, ios: 262144 };
  U.hasFlag = function (f, name) { return (f & U.FLAG[name]) !== 0; };
  /* ---------- shell chrome shared by every page ---------- */
  U.chrome = function (opts) {
    var sel = document.getElementById('language');
    if (sel) { I.fillSelect(sel); sel.onchange = function () { I.set(sel.value).then(function () { I.fillSelect(sel); opts && opts.onLang && opts.onLang(); }); }; }
    var tb = document.getElementById('themeButton'); if (tb) tb.onclick = U.cycleTheme;
    var cd = document.getElementById('closeDialog'); if (cd) cd.onclick = function () { var d = document.getElementById('dialog'); d.close ? d.close() : d.removeAttribute('open'); };
    var mb = document.getElementById('mentorButton'); if (mb) mb.onclick = function () { OSS.tutorPanel && OSS.tutorPanel.toggle(); };
    var bt = document.getElementById('bottomTutor'); if (bt) bt.onclick = function (e) { e.preventDefault(); OSS.tutorPanel && OSS.tutorPanel.toggle(); };
    var menu = document.getElementById('menu'); if (menu) menu.onclick = function () { var sb = document.getElementById('sidebar'); if (sb) sb.classList.toggle('open'); };
    I.apply(document);
    if (OSS.fileMode) document.documentElement.classList.add('file-mode');
  };
})();
