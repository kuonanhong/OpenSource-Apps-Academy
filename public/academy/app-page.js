/* Per-app page (apps/<id>.html). The app's data is inline (<script type="application/json" id="app-data">) so the
 * page works by double-click. Renders: what it is, live forge facts, scenarios, how to use, one-click services,
 * README, related apps, notes, quiz, sources — in the viewer's language. */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n, U = OSS.u, t = I.t, esc = U.esc, h = U.h;
  var A, readme = '', main;
  function L() { var c = I.contentLang(); return c === 'zh-TW' ? 'zh' : c === 'zh-CN' ? 'cn' : 'en'; }
  function summary() { var s = A.s || {}; return s[L()] || s.en || s.zh || ''; }
  function subName() { var L2 = I.lang(); return A.subN ? (L2 === 'zh-TW' ? A.subN[0] : L2 === 'zh-CN' ? A.subN[1] : U.subName(A.sub)) : U.subName(A.sub); }
  function nm() { if (!A.nm) return A.name; var l = L(); return l === 'zh' ? A.nm[0] : l === 'cn' ? A.nm[1] : A.nm[2]; }
  function steps() {
    if (A.how) {
      var l = L();
      if (l === 'en' && A.howEn && A.howEn.length) return A.howEn.map(function (s) { return { text: s, en: true }; });
      if (l === 'cn' && A.howCn && A.howCn.length) return A.howCn.map(function (s) { return { text: s }; });
      return A.how.map(function (s) { return { text: s, zh: A.howLang === 'zh' }; });
    }
    return (A.howT || []).map(function (x) { return { text: t('how.' + x[0], x[1] || {}) }; });
  }
  var CMD = /^(\$ ?)?(git|npm|npx|pnpm|yarn|bun|pip3?|pipx|uv|python3?|docker|curl|wget|brew|apt|cargo|go |make|bash|sh |ollama|codex|claude|kimi|aider|conda|cd |export |\.\/|OLLAMA_|winget|choco|scoop|flatpak|snap )/;
  function stepHtml(s) { return CMD.test(s.text.trim()) && s.text.length < 260 ? '<li><div class="cmd"><code>' + esc(s.text) + '</code><button data-copy="' + esc(s.text) + '">' + esc(t('btn.copy')) + '</button></div></li>' : '<li' + (s.zh && I.lang() !== 'zh-TW' ? ' data-tr="' + esc(s.text) + '" data-tr-from="zh-Hant"' : s.en && I.needsTranslation() ? ' data-tr="' + esc(s.text) + '"' : '') + '>' + esc(s.text) + '</li>'; }
  function uc(c) { var l = L(); return l === 'zh' ? [c[0], c[1]] : l === 'cn' ? [c[4], c[5]] : [c[2], c[3]]; }
  function quiz() {
    var seed = 0; for (var i = 0; i < A.id.length; i++) seed = (seed * 31 + A.id.charCodeAt(i)) >>> 0;
    var rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
    var cats = (A.otherCats || []).slice(0, 3).concat([A.cat]); shuffle(cats);
    var plats = ['browser', 'selfhost', 'desktop', 'android', 'cli', 'library', 'mcp'], mine = (A.platforms || []).map(function (p) { return p === 'docker' ? 'selfhost' : p === 'macos' || p === 'windows' || p === 'linux' ? 'desktop' : p; }).filter(function (p) { return plats.indexOf(p) >= 0; });
    var right = mine[0] || 'library', wrong = shuffle(plats.filter(function (p) { return mine.indexOf(p) < 0; })).slice(0, 3), q2 = shuffle([right].concat(wrong));
    var fs = function (name, ans, items, label) { return '<fieldset data-answer="' + esc(ans) + '"><legend><b>' + esc(label) + '</b></legend>' + items.map(function (v) { return '<label><input type="radio" name="' + name + '" value="' + esc(v[0]) + '"> ' + esc(v[1]) + '</label>'; }).join('') + '</fieldset>'; };
    return '<form id="quiz" class="quiz">' + fs('q1', A.cat, cats.map(function (c) { return [c, U.catName(c)]; }), t('quiz.q1')) + fs('q2', right, q2.map(function (p) { return [p, t('filter.' + p)]; }), t('quiz.q2')) + '<button class="button" type="submit">' + esc(t('quiz.check')) + '</button></form>';
  }
  function render() {
    var icon = A.icon ? '<img class="app-icon" src="' + esc(A.icon) + '" alt="" loading="lazy" onerror="this.remove()">' : '<span class="app-icon emoji">' + (A.catIcon || '📦') + '</span>';
    var st = steps(), cases = A.uc || [];
    var tabs = [['main', A.demo && A.demo.kind && A.demo.kind !== 'repo-oneclick' ? t('tab.demo') : t('tab.oneclick')]];
    if (A.demo && A.demo.kind && A.demo.kind !== 'repo-oneclick') tabs.push(['oc', t('tab.oneclick')]);
    tabs.push(['cli', t('tab.cli')]);
    main.innerHTML =
      '<div class="page-head">' + icon + '<div class="min0"><div class="crumb"><a href="../index.html#cat/' + esc(A.cat) + '">' + (A.catIcon || '') + ' ' + esc(U.catName(A.cat)) + '</a>' + (A.sub ? ' · <a href="../index.html#cat/' + esc(A.cat) + '/' + A.subIdx + '">' + esc(subName()) + '</a>' : '') + '</div><h1>' + esc(nm()) + '</h1>' +
      '<p class="sub" dir="auto"' + (I.needsTranslation() ? ' data-tr="' + esc((A.s || {}).en || '') + '"' : '') + '>' + esc(summary()) + '</p>' +
      '<div class="badges">' + (A.platforms || []).slice(0, 6).map(function (p) { return '<span class="badge">' + esc(t('plat.' + p) !== 'plat.' + p ? t('plat.' + p) : p) + '</span>'; }).join('') + (A.forge && A.forge !== 'github' ? '<span class="badge hosted">' + esc(A.forge) + '</span>' : '') + (A.license ? '<span class="badge">' + esc(A.license) + '</span>' : '') + (A.stars ? '<span class="star">★ ' + esc(typeof A.stars === 'number' ? U.short(A.stars) : A.stars) + '</span>' : '') + (A.rich ? '<span class="badge rich">★ ' + esc(t('badge.rich')) + '</span>' : '') + '</div></div></div>' +
      '<div class="actions"><button id="speak" class="button light">▶ ' + esc(t('btn.speak')) + '</button><button id="stop" class="button light">■ ' + esc(t('btn.stop')) + '</button><button id="ask" class="button light">✳ ' + esc(t('btn.ask')) + '</button><button id="fav" class="button light"></button><button id="done" class="button"></button></div>' +
      '<section class="block"><h2><span class="ico">🎯</span>' + esc(t('page.what')) + '</h2><p class="lead" dir="auto">' + esc(summary()) + '</p><p id="ghDesc" class="note"></p>' + (A.nonfree ? '<p class="note">⚠ ' + esc(t('page.nonfree')) + '</p>' : '') + '</section>' +
      '<section class="block"><h2><span class="ico">📦</span>' + esc(t('page.oss')) + '</h2><div class="kv" id="live"><div><small>' + esc(A.forge || 'repo') + '</small><b class="muted">' + esc(t('status.loading')) + '</b></div></div><div class="kv mt"><div><small>Repository</small><b><a href="' + esc(A.repo) + '" target="_blank" rel="noopener">' + esc(A.repo.replace(/^https?:\/\//, '')) + '</a></b></div>' + (A.homepage ? '<div><small>Website</small><b><a href="' + esc(A.homepage) + '" target="_blank" rel="noopener">' + esc(A.homepage.replace(/^https?:\/\//, '')) + '</a></b></div>' : '') + (A.release ? '<div><small>' + esc(t('gh.release')) + '</small><b>' + esc(A.release) + '</b></div>' : '') + (A.updated ? '<div><small>' + esc(t('gh.pushed')) + '</small><b>' + esc(A.updated) + '</b></div>' : '') + '</div></section>' +
      (cases.length ? '<section class="block"><h2><span class="ico">💡</span>' + esc(t('page.cases')) + '</h2><div class="uc-grid">' + cases.map(function (c) { var x = uc(c); return '<div class="uc" dir="auto"><b' + (I.needsTranslation() ? ' data-tr="' + esc(c[2]) + '"' : '') + '>' + esc(x[0]) + '</b><p' + (I.needsTranslation() ? ' data-tr="' + esc(c[3]) + '"' : '') + '>' + esc(x[1]) + '</p></div>'; }).join('') + '</div>' + (A.ucFrom ? '<p class="note small">' + esc(t('page.casesSub', { sub: subName() })) + '</p>' : '') + '</section>' : '') +
      '<section class="block"><h2><span class="ico">🛠️</span>' + esc(t('page.how')) + '</h2><ol id="howto">' + st.map(stepHtml).join('') + '</ol></section>' +
      '<section class="block"><h2><span class="ico">⚡</span>' + esc(t('page.oneclick')) + '</h2><p class="notice small">' + esc(t('oneclick.hint')) + '</p><div class="tabs">' + tabs.map(function (x, i) { return '<button type="button" data-tab="' + x[0] + '" class="' + (i === 0 ? 'active' : '') + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>' + tabs.map(function (x, i) { return '<div class="tab-pane' + (i === 0 ? ' active' : '') + '" data-pane="' + x[0] + '"><div class="demo" id="pane-' + x[0] + '"></div></div>'; }).join('') + '</section>' +
      '<section class="block"><h2><span class="ico">📖</span>' + esc(t('page.readme')) + '</h2><button id="rmBtn" class="button light small">⇩ README</button><div id="readme" class="mt"></div></section>' +
      (A.videos && A.videos.length ? '<section class="block"><h2><span class="ico">📺</span>' + esc(t('page.video')) + '</h2><ul>' + A.videos.map(function (v) { return '<li>' + (/^[A-Za-z0-9_-]{11}$/.test(v[0]) ? '<a href="https://www.youtube.com/shorts/' + esc(v[0]) + '" target="_blank" rel="noopener">' + esc(v[1]) + '</a>' : esc(v[1])) + '</li>'; }).join('') + '</ul></section>' : '') +
      (A.related && A.related.length ? '<section class="block"><h2><span class="ico">🔗</span>' + esc(t('page.related')) + '</h2><div class="related">' + A.related.map(function (r) { return '<a href="' + esc(r[0]) + '.html">' + esc(r[1]) + '</a>'; }).join('') + '</div></section>' : '') +
      '<section class="block"><h2><span class="ico">🗒️</span>' + esc(t('page.notes')) + '</h2><textarea id="notes" placeholder="' + esc(t('page.notesPh')) + '"></textarea></section>' +
      '<section class="block"><h2><span class="ico">📝</span>' + esc(t('page.quiz')) + '</h2>' + quiz() + '</section>' +
      '<section class="block"><h2><span class="ico">🔎</span>' + esc(t('page.sources')) + '</h2><ul class="small muted"><li><a href="' + esc(A.repo) + '" target="_blank" rel="noopener">' + esc(A.repo) + '</a></li>' + (A.srcList ? '<li>' + esc(t('page.listedIn')) + ' <a href="' + esc(A.srcList[1]) + '" target="_blank" rel="noopener">' + esc(A.srcList[0]) + '</a></li>' : '') + (A.source_note && /^http/.test(A.source_note) ? '<li><a href="' + esc(A.source_note) + '" target="_blank" rel="noopener">' + esc(A.source_note) + '</a></li>' : '') + '</ul></section>';
    wire();
  }
  function wire() {
    var sp = main.querySelector('#speak');
    sp.onclick = function () { sp.disabled = true; var txt = [A.name, summary(), t('page.how')].concat(steps().map(function (s, i) { return (i + 1) + '. ' + s.text; })).join('。 '); if (!U.speak(txt, function () { sp.disabled = false; })) sp.disabled = false; };
    main.querySelector('#stop').onclick = function () { U.stopSpeak(); sp.disabled = false; };
    main.querySelector('#ask').onclick = function () { OSS.tutorPanel.ask(t('tutor.ask.howto', { name: A.name })); };
    var fav = main.querySelector('#fav'), done = main.querySelector('#done');
    var rf = function () { fav.textContent = (U.favs()[A.id] ? '♥ ' : '♡ ') + t('btn.fav'); done.textContent = U.isDone(A.id) ? '✓ ' + t('btn.undone') : t('btn.done'); done.classList.toggle('light', U.isDone(A.id)); };
    fav.onclick = function () { U.toggleFav(A.id); rf(); }; done.onclick = function () { U.setDone(A.id, !U.isDone(A.id)); rf(); }; rf();
    main.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () { U.copy(b.dataset.copy); }; });
    main.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { main.querySelectorAll('.tabs button').forEach(function (x) { x.classList.toggle('active', x === b); }); main.querySelectorAll('.tab-pane').forEach(function (p) { p.classList.toggle('active', p.dataset.pane === b.dataset.tab); }); }; });
    var notes = main.querySelector('#notes'), all = U.ls.json('oss-notes', {}); notes.value = all[A.id] || ''; notes.oninput = function () { var a = U.ls.json('oss-notes', {}); a[A.id] = notes.value; U.ls.set('oss-notes', JSON.stringify(a)); };
    main.querySelector('#quiz').onsubmit = function (e) { e.preventDefault(); var ok = 0, fs = main.querySelectorAll('#quiz fieldset'); fs.forEach(function (f) { var pk = f.querySelector('input:checked'); f.querySelectorAll('label').forEach(function (l) { l.classList.remove('ok', 'bad'); }); if (pk) { var l = pk.closest('label'); if (pk.value === f.dataset.answer) { l.classList.add('ok'); ok++; } else l.classList.add('bad'); } }); var all2 = ok === fs.length; U.toast(all2 ? t('quiz.correct') : t('quiz.wrong')); if (all2 && !U.isDone(A.id)) { U.setDone(A.id, true); rf(); } };
    main.querySelector('#rmBtn').onclick = loadReadme;
    // demos
    var ctx = {};
    OSS.demos.mount(A, main.querySelector('#pane-main'), ctx);
    if (main.querySelector('#pane-oc')) OSS.demos.kinds['repo-oneclick'](A, main.querySelector('#pane-oc'), ctx);
    var cli = main.querySelector('#pane-cli'), cmds = steps().map(function (s) { return s.text; }).filter(function (s) { return CMD.test(s.trim()); });
    if (/github\.com|gitlab|codeberg|invent\.kde/.test(A.repo) && !A.template) cmds.unshift('git clone ' + A.repo + '.git');
    OSS.demos.kinds.cli(A, cli, ctx, { commands: cmds.length ? cmds : ['git clone ' + A.repo] });
    live(); I.translateAll(main, { gesture: false }); trBar();
  }
  /* Languages other than 繁中／简中／English: app texts are translated on this device (Chrome's built-in Translator)
   * or, when the browser has none, with the learner's own AI route — offered as a button, never automatic. */
  async function trBar() {
    if (!I.needsTranslation()) return;
    var name = (I.languages().find(function (l) { return l.code === I.lang(); }) || {}).name || I.lang(), aiOK = false;
    try { aiOK = (await OSS.tutor.available()).some(function (x) { return x === 'proxy' || x === 'server' || x === 'byok'; }); } catch (e) { }
    var bar = h('div', { class: 'notice small tr-bar' });
    var go = function (opts) { return async function () { this.disabled = true; await I.translateAll(main, opts); if (main.querySelector('.translated')) bar.remove(); else { this.disabled = false; bar.prepend(h('span', {}, '🌐 ' + t('tr.unsupported') + ' ')); } }; };
    if (window.Translator && I.translatorState() !== 'available') bar.append(h('button', { class: 'button small light', onclick: go({ gesture: true, ai: aiOK }) }, '🌐 ' + t('tr.button', { lang: name })));
    else if (!window.Translator) {
      bar.append(h('span', {}, '🌐 ' + t('tr.unsupported') + ' '));
      if (aiOK) bar.append(h('button', { class: 'button small light', onclick: go({ ai: true }) }, '✳ ' + t('tutor.title') + ' → ' + name));
    }
    if (bar.childNodes.length) main.querySelector('.page-head').after(bar);
  }
  async function loadReadme() {
    var el = main.querySelector('#readme'), b = main.querySelector('#rmBtn'); b.disabled = true; el.innerHTML = '<p class="note">' + esc(t('status.loading')) + '</p>';
    try { readme = await U.readme(A.repo); el.className = 'readme mt'; await U.markdown(readme, el); }
    catch (e) { el.innerHTML = '<p class="note">' + esc(e.message === 'rate-limit' ? t('gh.ratelimit') : t('gh.unavailable')) + ' — <a href="' + esc(A.repo) + '" target="_blank" rel="noopener">' + esc(A.repo) + '</a></p>'; }
    b.disabled = false;
  }
  async function live() {
    var box = main.querySelector('#live');
    try {
      var g = await U.repoInfo(A.repo);
      box.innerHTML = '<div><small>' + esc(t('gh.stars')) + '</small><b>★ ' + U.fmt(g.stars) + '</b></div><div><small>' + esc(t('gh.forks')) + '</small><b>' + U.fmt(g.forks) + '</b></div><div><small>' + esc(t('gh.issues')) + '</small><b>' + U.fmt(g.issues) + '</b></div><div><small>' + esc(t('gh.license')) + '</small><b>' + esc(g.license || A.license || '—') + '</b></div><div><small>' + esc(t('gh.pushed')) + '</small><b>' + (g.pushed ? new Date(g.pushed).toLocaleDateString(I.lang()) : '—') + '</b></div><div><small>' + esc(t('gh.language')) + '</small><b>' + esc(g.lang || '—') + '</b></div>';
      if (g.desc) { var d = main.querySelector('#ghDesc'); d.textContent = '“' + g.desc + '”'; if (I.lang() !== 'en') { d.setAttribute('data-tr', d.textContent); I.translateAll(d.parentNode); } }
      if (g.archived) box.insertAdjacentHTML('beforeend', '<div><small>⚠</small><b>' + esc(t('gh.archived')) + '</b></div>');
    } catch (e) { box.innerHTML = '<div><small>' + esc(A.forge || 'repo') + '</small><b class="muted small">' + esc(e.message === 'rate-limit' ? t('gh.ratelimit') : e.message === 'unsupported-forge' ? t('gh.otherForge') : t('gh.unavailable')) + '</b></div>'; }
  }
  OSS.start = async function () {
    main = document.getElementById('main');
    A = JSON.parse(document.getElementById('app-data').textContent);
    await I.init();
    OSS.tutorPanel.init({ getContext: function () { return { app: A, readme: readme }; } });
    U.chrome({ onLang: function () { document.getElementById('pageTitle').textContent = nm(); render(); } });
    document.getElementById('pageTitle').textContent = nm(); document.title = nm() + ' · ' + t('brand');
    render();
  };
})();
