/* Portal (index.html): explore 5,000+ apps, categories, scenarios, math module, my documents, AI tutor setup,
 * progress, settings, GitHub Pages guide, sources. Data: window.OSS_INDEX (+ OSS_TEXT per language). */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n, U = OSS.u, CFG = window.OSS_CONFIG || {}, t = I.t, esc = U.esc;
  var X = window.OSS_INDEX, main, state = { q: '', filter: 'all', sort: 'stars', shown: 60, cat: null, sub: null };
  var CAT = {}, CATS = [];
  function text(i) { var L = I.contentLang(), T = window.OSS_TEXT || {}; return (T[L] && T[L][i]) || (T.en && T.en[i]) || ''; }
  function sub(i) { var s = X.subs[i]; if (!s) return ''; var L = I.lang(); if (L === 'zh-TW' || L === 'zh-HK') return s[2] || s[1]; if (L === 'zh-CN') return s[3] || s[1]; return U.subName(s[1]); }
  function appUrl(a) { return 'apps/' + a[0] + '.html'; }
  function nameOf(a, i) { var n = X.nm && X.nm[i]; if (!n) return a[1]; var L = I.contentLang(); return L === 'zh-TW' ? n[0] : L === 'zh-CN' ? n[1] : n[2]; }
  async function loadText() { var L = I.contentLang(); var need = ['en']; if (L !== 'en') need.push(L); for (var i = 0; i < need.length; i++) { try { await OSS.loadScript('data/text-' + need[i] + '.js'); } catch (e) { } } }
  function flagBadges(f) { var b = []; if (U.hasFlag(f, 'rich')) b.push(['rich', '★ ' + t('badge.rich')]); if (U.hasFlag(f, 'browser')) b.push(['browser', t('badge.browser')]); if (U.hasFlag(f, 'selfhost')) b.push(['docker', t('badge.selfhost')]); if (U.hasFlag(f, 'macos')) b.push(['', ' macOS']); if (U.hasFlag(f, 'android')) b.push(['', 'Android']); if (U.hasFlag(f, 'cli')) b.push(['', 'CLI']); if (U.hasFlag(f, 'mcp')) b.push(['local', 'MCP']); if (U.hasFlag(f, 'gitlab')) b.push(['hosted', 'GitLab']); if (U.hasFlag(f, 'codeberg')) b.push(['hosted', 'Codeberg']); if (U.hasFlag(f, 'demo')) b.push(['hosted', t('badge.demo')]); return b.slice(0, 4).map(function (x) { return '<span class="badge ' + x[0] + '">' + esc(x[1]) + '</span>'; }).join(''); }
  function card(a, i) {
    var c = CATS[a[2]], done = U.isDone(a[0]), tr = I.needsTranslation() ? ' data-tr="' + esc(text(i)) + '"' : '';
    return '<article class="app-card"><div class="head"><div class="ico">' + (c ? c[1] : '📦') + '</div><div class="min0"><div class="cat-label">' + esc(sub(a[3]) || U.catName(c && c[0])) + '</div><h3><a href="' + appUrl(a) + '">' + esc(nameOf(a, i)) + '</a></h3></div></div><p dir="auto"' + tr + '>' + esc(text(i)) + '</p><div class="foot">' + flagBadges(a[5]) + (a[4] ? '<span class="star">★ ' + U.short(a[4]) + '</span>' : '') + (done ? '<span class="badge done">✓</span>' : '') + '<a class="button small" href="' + appUrl(a) + '">' + esc(t('card.open')) + ' →</a></div></article>';
  }
  var FILTERS = ['all', 'rich', 'browser', 'selfhost', 'desktop', 'macos', 'android', 'cli', 'mcp', 'library', 'gitlab', 'demo'];
  function matches(a, i, q) {
    if (state.cat != null && CATS[a[2]][0] !== state.cat) return false;
    if (state.sub != null && a[3] !== state.sub) return false;
    if (state.filter !== 'all') { if (state.filter === 'gitlab') { if (!U.hasFlag(a[5], 'gitlab') && !U.hasFlag(a[5], 'codeberg')) return false; } else if (!U.hasFlag(a[5], state.filter)) return false; }
    if (!q) return true;
    var hay = (a[1] + ' ' + (X.nm && X.nm[i] ? X.nm[i].join(' ') + ' ' : '') + a[0] + ' ' + text(i) + ' ' + ((window.OSS_TEXT || {}).en || [])[i] + ' ' + (X.subs[a[3]] || []).join(' ') + ' ' + (CATS[a[2]] || [])[0]).toLowerCase();
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; });
  }
  function results() {
    var q = state.q.trim().toLowerCase(), out = [];
    for (var i = 0; i < X.apps.length; i++) if (matches(X.apps[i], i, q)) out.push(i);
    if (state.sort === 'name') out.sort(function (a, b) { return X.apps[a][1].localeCompare(X.apps[b][1]); });
    else if (state.sort === 'rich') out.sort(function (a, b) { return (U.hasFlag(X.apps[b][5], 'rich') - U.hasFlag(X.apps[a][5], 'rich')) || ((X.apps[b][4] || 0) - (X.apps[a][4] || 0)); });
    else out.sort(function (a, b) { return (X.apps[b][4] || 0) - (X.apps[a][4] || 0); });
    return out;
  }
  function grid(el) {
    var list = results(), html = list.slice(0, state.shown).map(function (i) { return card(X.apps[i], i); }).join('');
    el.querySelector('#grid').innerHTML = html || '<p class="notice">' + esc(t('home.none')) + '</p>';
    el.querySelector('#count').textContent = t('home.count', { n: U.fmt(list.length), total: U.fmt(X.apps.length) });
    var more = el.querySelector('#more'); more.hidden = list.length <= state.shown; more.textContent = t('home.more', { n: Math.min(60, list.length - state.shown) });
    translateCards(el);
  }
  async function translateCards(el) {
    if (!I.needsTranslation()) return;
    var bar = el.querySelector('#trbar');
    if (!window.Translator) { if (bar) bar.innerHTML = '<p class="note">🌐 ' + esc(t('tr.unsupported')) + '</p>'; return; }
    var avail = I.translatorState();
    await I.translateAll(el.querySelector('#grid'));
    if (bar && I.translatorState() !== 'available') { bar.innerHTML = ''; bar.append(U.h('button', { class: 'button small light', onclick: async function () { await I.translateAll(el.querySelector('#grid'), { gesture: true }); bar.innerHTML = ''; } }, '🌐 ' + t('tr.button', { lang: (I.languages().find(function (l) { return l.code === I.lang(); }) || {}).name || I.lang() }))); }
    return avail;
  }
  function toolbar() {
    return '<div class="toolbar"><label class="search">🔍<input id="q" type="search" value="' + esc(state.q) + '" placeholder="' + esc(t('search.placeholder')) + '" aria-label="search"></label><select id="sort" class="sel" aria-label="sort"><option value="stars">' + esc(t('sort.stars')) + '</option><option value="rich">' + esc(t('sort.rich')) + '</option><option value="name">' + esc(t('sort.name')) + '</option></select></div><div class="chips" id="filters">' + FILTERS.map(function (f) { return '<button class="chip' + (state.filter === f ? ' active' : '') + '" data-f="' + f + '">' + esc(t('filter.' + f)) + '</button>'; }).join('') + '</div><div id="trbar"></div><div class="section-head"><h2 id="listTitle">' + esc(state.q || state.filter !== 'all' ? t('home.results') : t('home.all')) + '</h2><small id="count" class="muted"></small></div><div class="app-grid" id="grid"></div><div class="center"><button class="button light" id="more" hidden></button></div>';
  }
  function wireList(el) {
    var qi = el.querySelector('#q'), tm; qi.oninput = function () { clearTimeout(tm); tm = setTimeout(function () { state.q = qi.value; state.shown = 60; grid(el); }, 160); };
    var so = el.querySelector('#sort'); so.value = state.sort; so.onchange = function () { state.sort = so.value; grid(el); };
    el.querySelectorAll('[data-f]').forEach(function (b) { b.onclick = function () { state.filter = b.dataset.f; state.shown = 60; el.querySelectorAll('[data-f]').forEach(function (x) { x.classList.toggle('active', x === b); }); grid(el); }; });
    el.querySelector('#more').onclick = function () { state.shown += 60; grid(el); };
    grid(el);
  }
  /* ---------------- pages ---------------- */
  function home() {
    state.cat = null; state.sub = null;
    var rich = X.apps.filter(function (a) { return U.hasFlag(a[5], 'rich'); }).length, browser = X.apps.filter(function (a) { return U.hasFlag(a[5], 'browser'); }).length;
    main.innerHTML = '<section class="hero"><div><span class="eyebrow">GITHUB · GITLAB · CODEBERG · OPEN SOURCE</span><h1>' + esc(t('hero.title')) + '</h1><p>' + esc(t('hero.desc')) + '</p><div class="stats"><div><b>' + U.fmt(X.apps.length) + '</b><small>' + esc(t('stats.apps')) + '</small></div><div><b>' + CATS.length + '</b><small>' + esc(t('stats.categories')) + '</small></div><div><b>' + U.fmt(X.subs.length) + '</b><small>' + esc(t('stats.subs')) + '</small></div><div><b>' + rich + '</b><small>' + esc(t('stats.rich')) + '</small></div><div><b>' + browser + '</b><small>' + esc(t('stats.browser')) + '</small></div></div></div><div class="hero-art">' + CATS.slice(0, 16).map(function (c) { return '<a href="#cat/' + c[0] + '" title="' + esc(U.catName(c[0])) + '">' + c[1] + '</a>'; }).join('') + '</div></section>' +
      (OSS.fileMode ? '<p class="notice small">💻 ' + esc(t('home.fileMode')) + '</p>' : '') +
      '<div class="feature-row"><a class="feature" href="math722/index.html"><span>∑</span><div><b>' + esc(t('nav.math')) + '</b><small>' + esc(t('math.card')) + '</small></div></a><a class="feature" href="#scenarios"><span>💡</span><div><b>' + esc(t('nav.scenarios')) + '</b><small>' + esc(t('scen.card')) + '</small></div></a><a class="feature" href="#ai"><span>✳</span><div><b>' + esc(t('nav.ai')) + '</b><small>' + esc(t('ai.card')) + '</small></div></a><a class="feature" href="#publish"><span>🚀</span><div><b>' + esc(t('nav.publish')) + '</b><small>' + esc(t('pub.card')) + '</small></div></a></div>' +
      '<div class="section-head"><h2>' + esc(t('nav.categories')) + '</h2><a href="#cats">' + esc(t('categories.open')) + ' →</a></div><div class="cat-grid">' + CATS.map(function (c) { return '<a class="cat" href="#cat/' + c[0] + '"><div class="ico">' + c[1] + '</div><div class="min0"><b>' + esc(U.catName(c[0])) + '</b><small>' + esc(t('cat.' + c[0] + '.desc')) + '</small></div><span class="count">' + c[2] + '</span></a>'; }).join('') + '</div>' + toolbar();
    wireList(main);
  }
  function cats() {
    main.innerHTML = '<h1>' + esc(t('nav.categories')) + '</h1><p class="muted lead">' + esc(t('categories.desc', { n: CATS.length, s: X.subs.length })) + '</p>' + CATS.map(function (c, ci) {
      var subs = X.subs.map(function (s, i) { return [s, i]; }).filter(function (x) { return x[0][0] === c[0]; });
      var counts = {}; X.apps.forEach(function (a) { if (a[2] === ci) counts[a[3]] = (counts[a[3]] || 0) + 1; });
      return '<section class="block"><h2><span class="ico">' + c[1] + '</span><a href="#cat/' + c[0] + '">' + esc(U.catName(c[0])) + '</a> <small class="muted">' + c[2] + '</small></h2><p class="muted small">' + esc(t('cat.' + c[0] + '.desc')) + '</p><div class="chips">' + subs.filter(function (x) { return counts[x[1]]; }).map(function (x) { return '<a class="chip" href="#cat/' + c[0] + '/' + x[1] + '">' + esc(sub(x[1])) + ' <small>' + counts[x[1]] + '</small></a>'; }).join('') + '</div></section>';
    }).join('');
  }
  function catPage(id, subIdx) {
    var ci = CAT[id]; if (ci == null) return cats();
    state.cat = id; state.sub = subIdx != null && subIdx !== '' ? +subIdx : null; state.shown = 60;
    var counts = {}; X.apps.forEach(function (a) { if (a[2] === ci) counts[a[3]] = (counts[a[3]] || 0) + 1; });
    var subs = Object.keys(counts).map(Number).sort(function (a, b) { return counts[b] - counts[a]; });
    main.innerHTML = '<div class="page-head"><a class="crumb" href="#cats">← ' + esc(t('nav.categories')) + '</a><h1>' + CATS[ci][1] + ' ' + esc(U.catName(id)) + '</h1><p class="sub">' + esc(t('cat.' + id + '.desc')) + '</p></div><div class="chips"><a class="chip' + (state.sub == null ? ' active' : '') + '" href="#cat/' + id + '">' + esc(t('filter.all')) + ' <small>' + CATS[ci][2] + '</small></a>' + subs.map(function (s) { return '<a class="chip' + (state.sub === s ? ' active' : '') + '" href="#cat/' + id + '/' + s + '">' + esc(sub(s)) + ' <small>' + counts[s] + '</small></a>'; }).join('') + '</div>' + (state.sub != null ? '<div id="ucBox"></div>' : '') + toolbar();
    wireList(main);
    if (state.sub != null) scenariosFor(state.sub, main.querySelector('#ucBox'));
  }
  function ucText(c) { var L = I.contentLang(); return L === 'zh-TW' ? [c[0], c[1]] : L === 'zh-CN' ? [c[4], c[5]] : [c[2], c[3]]; }
  async function scenariosFor(subIdx, box) {
    try { await OSS.loadScript('data/usecases.js'); } catch (e) { return; }
    var list = (window.OSS_UC || {})[subIdx]; if (!list || !box) return;
    box.innerHTML = '<section class="block"><h2><span class="ico">💡</span>' + esc(t('scen.title', { sub: sub(subIdx) })) + '</h2><div class="uc-grid">' + list.map(function (c) { var x = ucText(c); return '<div class="uc" dir="auto"><b' + (I.needsTranslation() ? ' data-tr="' + esc(c[2]) + '"' : '') + '>' + esc(x[0]) + '</b><p' + (I.needsTranslation() ? ' data-tr="' + esc(c[3]) + '"' : '') + '>' + esc(x[1]) + '</p></div>'; }).join('') + '</div></section>';
    I.translateAll(box);
  }
  async function scenarios() {
    main.innerHTML = '<h1>' + esc(t('nav.scenarios')) + '</h1><p class="muted lead">' + esc(t('scen.desc')) + '</p><div class="toolbar"><label class="search">🔍<input id="sq" type="search" placeholder="' + esc(t('scen.search')) + '"></label></div><div id="scen"><p class="loading">…</p></div>';
    await OSS.loadScript('data/usecases.js');
    var UC = window.OSS_UC || {}, box = main.querySelector('#scen');
    var render = function () {
      var q = main.querySelector('#sq').value.toLowerCase();
      box.innerHTML = CATS.map(function (c) {
        var items = X.subs.map(function (s, i) { return [s, i]; }).filter(function (x) { return x[0][0] === c[0] && UC[x[1]]; });
        var rows = items.map(function (x) { var list = UC[x[1]].filter(function (u) { return !q || u.join(' ').toLowerCase().indexOf(q) >= 0 || sub(x[1]).toLowerCase().indexOf(q) >= 0; }); if (!list.length) return ''; return '<div class="uc-sub"><h3><a href="#cat/' + c[0] + '/' + x[1] + '">' + esc(sub(x[1])) + ' →</a></h3><div class="uc-grid">' + list.map(function (u) { var tx = ucText(u); return '<div class="uc" dir="auto"><b>' + esc(tx[0]) + '</b><p>' + esc(tx[1]) + '</p></div>'; }).join('') + '</div></div>'; }).join('');
        return rows ? '<section class="block"><h2><span class="ico">' + c[1] + '</span>' + esc(U.catName(c[0])) + '</h2>' + rows + '</section>' : '';
      }).join('') || '<p class="notice">' + esc(t('home.none')) + '</p>';
    };
    var tm; main.querySelector('#sq').oninput = function () { clearTimeout(tm); tm = setTimeout(render, 200); }; render();
  }
  function progress() {
    var p = U.progress(), f = U.favs(), byId = {}; X.apps.forEach(function (a, i) { byId[a[0]] = i; });
    var done = Object.keys(p).filter(function (id) { return byId[id] != null; }).sort(function (a, b) { return p[b] - p[a]; }), favs = Object.keys(f).filter(function (id) { return byId[id] != null; });
    var row = function (id, ts) { var a = X.apps[byId[id]]; return '<a href="' + appUrl(a) + '"><span>' + (CATS[a[2]] || [])[1] + '</span><b>' + esc(nameOf(a, byId[id])) + '</b><small class="muted">' + (ts ? new Date(ts).toLocaleDateString(I.lang()) : '') + '</small></a>'; };
    main.innerHTML = '<h1>' + esc(t('progress.title')) + '</h1><p class="muted">' + esc(t('progress.done')) + ' ' + done.length + ' / ' + U.fmt(X.apps.length) + '</p><div class="progress-bar"><i style="width:' + Math.max(1, done.length / X.apps.length * 100) + '%"></i></div><div class="actions"><button class="button light" id="exp">⇩ ' + esc(t('progress.export')) + '</button><label class="button light">⇧ ' + esc(t('progress.import')) + '<input type="file" accept="application/json" hidden id="imp"></label><button class="button light" id="rst">' + esc(t('progress.reset')) + '</button></div>' +
      '<div class="section-head"><h2>♥ ' + esc(t('progress.favs')) + '</h2></div>' + (favs.length ? '<div class="list">' + favs.map(function (id) { return row(id, f[id]); }).join('') + '</div>' : '<p class="notice">' + esc(t('progress.nofavs')) + '</p>') +
      '<div class="section-head"><h2>✓ ' + esc(t('progress.doneList')) + '</h2></div>' + (done.length ? '<div class="list">' + done.map(function (id) { return row(id, p[id]); }).join('') + '</div>' : '<p class="notice">' + esc(t('progress.empty')) + '</p>') +
      '<div class="section-head"><h2>' + esc(t('progress.bycat')) + '</h2></div><div class="kv">' + CATS.map(function (c, ci) { var tot = 0, d = 0; X.apps.forEach(function (a) { if (a[2] === ci) { tot++; if (p[a[0]]) d++; } }); return '<div><small>' + esc(U.catName(c[0])) + '</small><b>' + d + ' / ' + tot + '</b></div>'; }).join('') + '</div>';
    main.querySelector('#exp').onclick = U.exportAll;
    main.querySelector('#imp').onchange = async function (e) { if (e.target.files[0]) { await U.importAll(e.target.files[0]); U.toast(t('toast.saved')); progress(); } };
    main.querySelector('#rst').onclick = function () { if (confirm(t('progress.reset') + '?')) { U.ls.del('oss-progress-v2'); progress(); } };
  }
  async function docs() {
    main.innerHTML = '<h1>' + esc(t('nav.docs')) + '</h1><p class="muted lead">' + esc(t('docs.desc')) + '</p><section class="block"><h2>📎 ' + esc(t('docs.mine')) + '</h2><label class="drop" id="drop"><input type="file" id="files" multiple accept=".txt,.md,.markdown,.csv,.json,.html,.htm,.pdf,.docx,.pptx,.xlsx,.py,.js,.ts,.sh,.yaml,.yml" hidden><b>⇧ ' + esc(t('docs.drop')) + '</b><small>' + esc(t('docs.types')) + '</small></label><div id="mine" class="list"></div></section><section class="block"><h2>📚 ' + esc(t('docs.owner')) + '</h2><p id="owner" class="muted"></p><p class="note">' + esc(t('docs.ownerHow')) + '</p><div class="cmd"><code>bash academy.sh index &amp;&amp; bash upload-all.sh</code></div></section><section class="block"><h2>🔎 ' + esc(t('docs.test')) + '</h2><div class="row"><input id="dq" type="text" placeholder="' + esc(t('docs.testPh')) + '"><button class="button" id="dgo">' + esc(t('btn.run')) + '</button></div><div id="dres" class="out"></div></section>';
    var refresh = async function () {
      var list = []; try { list = await U.idb.all(); } catch (e) { }
      main.querySelector('#mine').innerHTML = list.length ? list.map(function (d) { return '<div class="doc-row"><b>📄 ' + esc(d.name) + '</b><small class="muted">' + (d.chunks || []).length + ' ' + esc(t('docs.chunks')) + ' · ' + new Date(d.at).toLocaleDateString(I.lang()) + '</small><button class="icon-btn" data-del="' + esc(d.key) + '">🗑</button></div>'; }).join('') : '<p class="note">' + esc(t('docs.none')) + '</p>';
      main.querySelectorAll('[data-del]').forEach(function (b) { b.onclick = async function () { await U.idb.del(b.dataset.del); OSS.rag.reset(); refresh(); }; });
      OSS.rag.reset(); var c = await OSS.rag.count(); main.querySelector('#owner').textContent = t('docs.ownerCount', { n: c.owner });
    };
    var add = async function (files) {
      for (var i = 0; i < files.length; i++) {
        var f = files[i]; U.toast(t('status.loading') + ' ' + f.name);
        try { var txt = await extractText(f); if (!txt.trim()) { U.toast(t('docs.empty', { f: f.name })); continue; } await U.idb.put('doc:' + f.name, { name: f.name, at: Date.now(), size: f.size, chunks: OSS.rag.chunk(txt) }); } catch (e) { U.toast('⚠ ' + f.name + ': ' + e.message, 5000); }
      }
      refresh();
    };
    main.querySelector('#files').onchange = function (e) { add(e.target.files); };
    var drop = main.querySelector('#drop'); drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = function () { drop.classList.remove('over'); }; drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('over'); add(e.dataTransfer.files); };
    main.querySelector('#dgo').onclick = async function () { var r = await OSS.rag.search(main.querySelector('#dq').value, 5); main.querySelector('#dres').textContent = r.length ? r.map(function (x) { return (x.mine ? '📎 ' : '📚 ') + x.file + ' #' + x.chunk + ' (' + x.score.toFixed(2) + ')\n' + x.text.slice(0, 300); }).join('\n\n') : t('home.none'); };
    refresh();
  }
  async function extractText(f) {
    var n = f.name.toLowerCase();
    if (/\.pdf$/.test(n)) { var P = await import(CFG.cdn.pdfjs); P.GlobalWorkerOptions.workerSrc = CFG.cdn.pdfjsWorker; var doc = await P.getDocument({ data: await f.arrayBuffer() }).promise, out = ''; for (var i = 1; i <= Math.min(doc.numPages, 300); i++) { var tc = await (await doc.getPage(i)).getTextContent(); out += '\n\n[page ' + i + ']\n' + tc.items.map(function (x) { return x.str; }).join(' '); } return out; }
    if (/\.(docx|pptx|xlsx)$/.test(n)) { await OSS.loadScript(CFG.cdn.jszip); var z = await window.JSZip.loadAsync(await f.arrayBuffer()), parts = Object.keys(z.files).filter(function (p) { return /word\/document\.xml|ppt\/slides\/slide\d+\.xml|xl\/sharedStrings\.xml/.test(p); }).sort(), txt = ''; for (var j = 0; j < parts.length; j++) { var xml = await z.file(parts[j]).async('string'); txt += '\n\n' + xml.replace(/<\/w:p>|<\/a:p>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' '); } return txt; }
    var raw = await f.text(); if (/\.html?$/.test(n)) raw = raw.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' '); return raw;
  }
  async function ai() {
    var s = OSS.tutor.settings(), P = CFG.providers || {}, p = OSS.tutor.providerCfg(s);
    main.innerHTML = '<h1>✳ ' + esc(t('nav.ai')) + '</h1><p class="muted lead">' + esc(t('ai.desc')) + '</p>' +
      '<section class="block"><h2>① ' + esc(t('ai.route')) + '</h2><div class="settings-grid"><label>' + esc(t('tutor.route')) + '<select id="route">' + ['auto', 'proxy', 'byok', 'chrome', 'webgpu', 'cpu', 'server', 'extract'].map(function (r) { return '<option value="' + r + '"' + (s.route === r ? ' selected' : '') + '>' + esc(t('tutor.route.' + r)) + '</option>'; }).join('') + '</select></label><p class="note">' + esc(t('ai.routeHelp')) + '</p><div id="avail" class="chips"></div></div></section>' +
      '<section class="block"><h2>② ' + esc(t('ai.byok')) + '</h2><p class="note">' + esc(t('ai.byokHelp')) + '</p><div class="settings-grid"><label>' + esc(t('ai.provider')) + '<select id="prov">' + Object.keys(P).map(function (k) { return '<option value="' + k + '"' + (s.provider === k ? ' selected' : '') + '>' + esc(P[k].label) + (P[k].free ? ' · ' + esc(t('ai.freeTier')) : '') + '</option>'; }).join('') + '</select></label><label>API key <input id="key" type="password" autocomplete="off" placeholder="' + esc(t('ai.keyPh')) + '"></label><p class="note" id="keyLink"></p><label class="check"><input type="checkbox" id="remember"' + (s.remember ? ' checked' : '') + '> ' + esc(t('ai.remember')) + '</label><label>' + esc(t('ai.model')) + '<input id="model" type="text"></label><label>' + esc(t('ai.base')) + '<input id="base" type="url" placeholder="https://…/v1"></label><div class="row"><button class="button" id="save">' + esc(t('settings.save')) + '</button><button class="button light" id="test">▶ ' + esc(t('ai.test')) + '</button></div><div id="testOut" class="out" hidden></div></div></section>' +
      '<section class="block"><h2>③ ' + esc(t('ai.local')) + '</h2><p>' + esc(t('ai.localHelp')) + '</p><div class="cmd"><code>OLLAMA_ORIGINS="*" ollama serve</code><button data-copy="OLLAMA_ORIGINS=&quot;*&quot; ollama serve">' + esc(t('btn.copy')) + '</button></div><div class="cmd"><code>ollama pull qwen3:4b</code><button data-copy="ollama pull qwen3:4b">' + esc(t('btn.copy')) + '</button></div><p class="note">' + esc(t('ai.browserModels')) + '</p><label>' + esc(t('ai.localModel')) + '<select id="lm">' + CFG.webllmModels.map(function (m) { return '<option value="' + m.id + '">WebGPU · ' + esc(m.label) + '</option>'; }).join('') + CFG.ggufModels.map(function (m) { return '<option value="' + m.id + '">CPU · ' + esc(m.label) + '</option>'; }).join('') + '</select></label><p class="note">Chrome built-in AI: <b id="chromeAI">—</b></p></section>' +
      '<section class="block"><h2>④ ' + esc(t('ai.owner')) + '</h2><p>' + esc(t('ai.ownerHelp')) + '</p><div class="cmd"><code>bash academy.sh ai-proxy</code><button data-copy="bash academy.sh ai-proxy">' + esc(t('btn.copy')) + '</button></div><p class="note">' + esc(CFG.aiProxyUrl ? t('ai.proxyOn', { url: CFG.aiProxyUrl }) : t('ai.proxyOff')) + '</p><label>' + esc(t('settings.backend')) + '<input id="backend" type="url" placeholder="https://your-server.example" value="' + esc(U.ls.get('oss-backend', '')) + '"></label><label>GitHub token (' + esc(t('ai.ghToken')) + ')<input id="ghtok" type="password" value="' + esc(U.ls.get('oss-gh-token', '')) + '"></label></section>';
    var prov = main.querySelector('#prov'), fill = function () { var c = P[prov.value] || {}; main.querySelector('#key').value = OSS.tutor.key(prov.value); main.querySelector('#model').value = s.provider === prov.value && s.model ? s.model : c.model || ''; main.querySelector('#base').value = s.provider === prov.value && s.base ? s.base : c.base || ''; main.querySelector('#base').closest('label').style.display = ['gemini', 'anthropic'].indexOf(prov.value) >= 0 ? 'none' : ''; main.querySelector('#key').closest('label').style.display = c.noKey ? 'none' : ''; main.querySelector('#keyLink').innerHTML = c.keyUrl ? esc(t('ai.getKey')) + ' <a href="' + esc(c.keyUrl) + '" target="_blank" rel="noopener">' + esc(c.keyUrl) + ' ↗</a>' : (c.noKey ? esc(t('ai.ollamaNote')) : ''); };
    prov.onchange = fill; fill(); main.querySelector('#lm').value = s.localModel || CFG.webllmModels[0].id;
    var save = function () { var n = OSS.tutor.settings(); n.route = main.querySelector('#route').value; n.provider = prov.value; n.model = main.querySelector('#model').value.trim(); n.base = main.querySelector('#base').value.trim(); n.remember = main.querySelector('#remember').checked; n.localModel = main.querySelector('#lm').value; OSS.tutor.save(n); OSS.tutor.setKey(prov.value, main.querySelector('#key').value.trim(), n.remember); U.ls.set('oss-backend', main.querySelector('#backend').value.trim()); U.ls.set('oss-gh-token', main.querySelector('#ghtok').value.trim()); s = n; };
    main.querySelector('#save').onclick = function () { save(); U.toast(t('toast.saved')); avail(); };
    main.querySelector('#test').onclick = async function () { save(); var o = main.querySelector('#testOut'); o.hidden = false; o.textContent = t('tutor.thinking'); try { var out = ''; var m = await OSS.tutor.chat({ route: s.route, system: 'Reply in the language with BCP-47 code ' + I.lang() + '.', messages: [{ role: 'user', content: 'Say hello in one short sentence and name the model you are.' }], onDelta: function (d) { out += d; o.textContent = out; }, model: s.localModel, status: function (x) { o.textContent = x; } }); o.textContent = '✓ ' + m + '\n' + out; } catch (e) { o.textContent = '⚠ ' + (e.message || e); } };
    main.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { U.copy(b.dataset.copy); }; });
    var avail = async function () { var a = await OSS.tutor.available(); main.querySelector('#avail').innerHTML = a.map(function (r) { return '<span class="chip active">' + esc(t('tutor.route.' + r)) + '</span>'; }).join(''); }; avail();
    var ce = main.querySelector('#chromeAI'); if (window.LanguageModel) window.LanguageModel.availability().then(function (v) { ce.textContent = v; }).catch(function () { ce.textContent = 'error'; }); else ce.textContent = t('ai.chromeNo');
  }
  function settings() {
    main.innerHTML = '<h1>' + esc(t('settings.title')) + '</h1><div class="settings-grid"><label>' + esc(t('settings.language')) + '<select id="sl"></select></label><p class="note">' + esc(t('settings.langNote', { n: I.languages().length })) + '</p><label>' + esc(t('settings.theme')) + '<select id="st"><option value="auto">' + esc(t('settings.theme.auto')) + '</option><option value="light">' + esc(t('settings.theme.light')) + '</option><option value="dark">' + esc(t('settings.theme.dark')) + '</option></select></label><label>' + esc(t('settings.voice')) + '<select id="sv"></select></label><label>' + esc(t('settings.rate')) + '<input id="sr" type="range" min="0.6" max="1.6" step="0.1" value="' + U.ls.get('oss-rate', '1') + '"></label><div class="row"><button class="button light" id="tst">▶ ' + esc(t('btn.speak')) + '</button><button class="button light" id="stp">■ ' + esc(t('btn.stop')) + '</button></div><p class="note">🌐 ' + esc(t('settings.translator')) + ': <b id="trs">' + esc(window.Translator ? t('tr.supported') : t('tr.unsupported')) + '</b></p><div class="row"><button class="button light" id="exp">⇩ ' + esc(t('progress.export')) + '</button><button class="button light" id="clr">' + esc(t('settings.clearCache')) + '</button></div></div>';
    var sl = main.querySelector('#sl'); I.fillSelect(sl); sl.onchange = function () { I.set(sl.value).then(function () { I.fillSelect(document.getElementById('language')); route(); }); };
    var st = main.querySelector('#st'); st.value = U.ls.get('oss-theme', 'auto'); st.onchange = function () { U.theme(st.value); };
    var sv = main.querySelector('#sv'), fillV = function () { var vs = 'speechSynthesis' in window ? speechSynthesis.getVoices() : []; sv.innerHTML = '<option value="">— auto —</option>' + vs.map(function (v) { return '<option value="' + esc(v.name) + '"' + (U.ls.get('oss-voice') === v.name ? ' selected' : '') + '>' + esc(v.name) + ' (' + esc(v.lang) + ')</option>'; }).join(''); }; fillV(); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = fillV;
    sv.onchange = function () { U.ls.set('oss-voice', sv.value); }; main.querySelector('#sr').oninput = function (e) { U.ls.set('oss-rate', e.target.value); };
    main.querySelector('#tst').onclick = function () { U.speak(t('hero.title')); }; main.querySelector('#stp').onclick = U.stopSpeak; main.querySelector('#exp').onclick = U.exportAll;
    main.querySelector('#clr').onclick = function () { Object.keys(localStorage).filter(function (k) { return k.indexOf('oss-c:') === 0 || k === 'oss-tcache'; }).forEach(function (k) { localStorage.removeItem(k); }); U.toast(t('toast.saved')); };
  }
  function publish() {
    var repo = (CFG.siteRepo || 'https://github.com/<you>/OpenSource-Apps-Academy').replace(/\/$/, ''), m = /github\.com\/([^/]+)\/([^/]+)/.exec(repo) || [0, 'you', 'OpenSource-Apps-Academy'], pages = 'https://' + m[1].toLowerCase() + '.github.io/' + m[2] + '/';
    var step = function (n, title, body, cmds) { return '<section class="block step"><h2><span class="num">' + n + '</span>' + esc(title) + '</h2><p>' + body + '</p>' + (cmds || []).map(function (c) { return '<div class="cmd"><code>' + esc(c) + '</code><button data-copy="' + esc(c) + '">' + esc(t('btn.copy')) + '</button></div>'; }).join('') + '</section>'; };
    main.innerHTML = '<h1>🚀 ' + esc(t('nav.publish')) + '</h1><p class="muted lead">' + esc(t('pub.desc')) + '</p><p class="notice">' + esc(t('pub.result')) + ' <b>' + esc(pages) + '</b></p>' +
      step(1, t('pub.s1'), esc(t('pub.s1d')), ['git --version', 'brew install gh   # optional · GitHub CLI']) +
      step(2, t('pub.s2'), esc(t('pub.s2d')) + ' <a href="https://github.com/new" target="_blank" rel="noopener">github.com/new ↗</a>', []) +
      step(3, t('pub.s3'), esc(t('pub.s3d')), ['cd ~/Downloads/OpenSource_Apps_Academy_v2', 'bash upload-all.sh ' + m[1] + '/' + m[2]]) +
      step(4, t('pub.s4'), esc(t('pub.s4d')), ['bash upload-all.sh']) +
      step(5, t('pub.s5'), esc(t('pub.s5d')) + ' <a href="' + esc(repo) + '/settings/pages" target="_blank" rel="noopener">' + esc(repo.replace(/^https?:\/\//, '')) + '/settings/pages ↗</a>', []) +
      step(6, t('pub.s6'), esc(t('pub.s6d')) + ' <a href="' + esc(repo) + '/actions" target="_blank" rel="noopener">Actions ↗</a>', []) +
      step(7, t('pub.s7'), esc(t('pub.s7d')), ['bash academy.sh models --download qwen3-06b', 'bash academy.sh models-upload']) +
      step(8, t('pub.s8'), esc(t('pub.s8d')), ['cp ~/Documents/my-notes/*.md documents/', 'bash upload-all.sh']) +
      '<section class="block"><h2>❓ ' + esc(t('pub.faq')) + '</h2><ul class="faq"><li>' + esc(t('pub.f1')) + '</li><li>' + esc(t('pub.f2')) + '</li><li>' + esc(t('pub.f3')) + '</li><li>' + esc(t('pub.f4')) + '</li><li>' + esc(t('pub.f5')) + '</li><li>' + esc(t('pub.f6')) + '</li></ul></section>';
    main.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { U.copy(b.dataset.copy); }; });
  }
  function sources() {
    var S = X.sources || [];
    main.innerHTML = '<h1>' + esc(t('nav.sources')) + '</h1><p class="muted lead">' + esc(t('sources.desc')) + '</p><section class="block"><h2>📚 ' + esc(t('sources.lists')) + '</h2><table class="tbl"><tr><th>' + esc(t('sources.list')) + '</th><th>' + esc(t('sources.apps')) + '</th><th>License</th></tr>' + S.map(function (s) { return '<tr><td><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a></td><td>' + U.fmt(s.n) + '</td><td>' + esc(s.license || '') + '</td></tr>'; }).join('') + '</table></section>' +
      '<section class="block"><h2>📺 ' + esc(t('sources.channels')) + '</h2>' + ((X.shorts || {}).channels || []).map(function (ch) { return '<p><a href="' + esc(ch.url) + '" target="_blank" rel="noopener"><b>' + esc(ch.name) + '</b> ↗</a></p><ul class="small">' + ch.videos.map(function (v) { return '<li>' + (/^[A-Za-z0-9_-]{11}$/.test(v.id) ? '<a href="https://www.youtube.com/shorts/' + v.id + '" target="_blank" rel="noopener">' + esc(v.title) + '</a>' : esc(v.title)) + ' → ' + v.apps.map(function (id) { return '<a href="apps/' + id + '.html"><code>' + esc(id) + '</code></a>'; }).join(' ') + '</li>'; }).join('') + '</ul>'; }).join('') + '</section>' +
      '<section class="block"><h2>⚖️ ' + esc(t('sources.license')) + '</h2><p>' + esc(t('sources.license.text')) + '</p></section><section class="block"><h2>ℹ️ ' + esc(t('sources.scope')) + '</h2><p>' + esc(t('sources.scope.text')) + '</p></section>';
  }
  function guide() {
    U.dialog(t('nav.guide'), '<ol class="guide">' + [1, 2, 3, 4, 5, 6].map(function (i) { return '<li>' + esc(t('guide.' + i)) + '</li>'; }).join('') + '</ol>');
  }
  var PAGES = { home: home, cats: cats, scenarios: scenarios, progress: progress, docs: docs, ai: ai, settings: settings, publish: publish, sources: sources };
  function route() {
    var hsh = location.hash.replace(/^#/, '') || 'home', parts = hsh.split('/'), pg = parts[0];
    document.querySelectorAll('[data-page]').forEach(function (a) { a.classList.toggle('active', a.dataset.page === (pg === 'cat' ? 'cats' : pg)); });
    var sb = document.getElementById('sidebar'); if (sb) sb.classList.remove('open');
    if (pg === 'tutor') { OSS.tutorPanel.toggle(true); history.replaceState(null, '', '#home'); pg = 'home'; }
    if (pg === 'guide') { guide(); pg = 'home'; }
    if (pg === 'cat') catPage(parts[1], parts[2]); else (PAGES[pg] || home)();
    var titles = { home: 'nav.home', cats: 'nav.categories', cat: 'nav.categories', scenarios: 'nav.scenarios', progress: 'nav.progress', docs: 'nav.docs', ai: 'nav.ai', settings: 'nav.settings', publish: 'nav.publish', sources: 'nav.sources' };
    document.getElementById('pageTitle').textContent = pg === 'cat' && CAT[parts[1]] != null ? U.catName(parts[1]) : t(titles[pg] || 'nav.home');
    document.title = document.getElementById('pageTitle').textContent + ' · ' + t('brand');
    I.apply(main); window.scrollTo(0, 0);
  }
  OSS.start = async function () {
    main = document.getElementById('main');
    await I.init();
    X.cats.forEach(function (c, i) { CAT[c[0]] = i; }); CATS = X.cats;
    await loadText();
    OSS.tutorPanel.init({ getContext: function () { return {}; } });
    U.chrome({ onLang: async function () { await loadText(); route(); } });
    var n = document.getElementById('navCount'); if (n) n.textContent = U.short(X.apps.length);
    var g = document.getElementById('guideButton'); if (g) g.onclick = guide;
    window.addEventListener('hashchange', route);
    route();
  };
})();
