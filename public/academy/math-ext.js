/* OpenAI 數學 722 · 應用與延伸 — extension layer on top of the bilingual reading guide (math722/index.html).
 * For every result family it adds: real-world connections, prerequisites, what to explore next, questions to think
 * about, the open-source tools of this academy that fit (linked to their app pages) and a small Python lab that runs
 * in the browser with Pyodide (real CPython in WebAssembly). Every field gets a "where this is useful" note.
 * The AI tutor knows which family you are reading. Works by double-click (file://) and on GitHub Pages. */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n, U = OSS.u, t = I.t, esc = U.esc, CFG = window.OSS_CONFIG || {};
  var E = null, lastFam = null, py = null;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function pair(p, tag) { tag = tag || 'div'; return '<' + tag + ' class="mx-pair"><span class="zh">' + esc(p[0]) + '</span><span class="en"' + (I.needsTranslation() ? ' data-tr="' + esc(p[1]) + '"' : '') + '>' + esc(p[1]) + '</span></' + tag + '>'; }
  function list(items) { return '<ul>' + (items || []).map(function (p) { return pair(p, 'li'); }).join('') + '</ul>'; }
  function tools(ids) {
    return (ids || []).map(function (id) { var x = (E.tools || {})[id]; if (!x) return ''; return '<a class="mx-tool" href="../apps/' + esc(id) + '.html"><span>' + (x[1] || '🧰') + '</span>' + esc(x[0]) + '</a>'; }).join('');
  }
  function famBlock(n) {
    var x = E.f[n]; if (!x) return '';
    var lab = x.lab && x.lab.code ? '<div class="mx-lab" data-n="' + n + '"><h5>🧪 ' + esc(t('math.lab')) + '</h5>' + pair([x.lab.zh || x.lab.en, x.lab.en || x.lab.zh]) + '<pre class="mx-code"><code>' + esc(x.lab.code) + '</code></pre><div class="mx-row"><button type="button" class="mx-btn" data-run>' + esc(t('math.run')) + '</button><button type="button" class="mx-btn light" data-copy>' + esc(t('math.copy')) + '</button><button type="button" class="mx-btn light" data-ask>✳ ' + esc(t('btn.ask')) + '</button><span class="mx-status" data-st></span></div><pre class="mx-out" hidden></pre></div>' : '';
    return '<section class="mx-ext" data-n="' + n + '"><h4>🧭 ' + esc(t('math.ext')) + '</h4><p class="mx-note">' + esc(t('math.note')) + '</p><div class="mx-grid">' +
      '<div class="mx-card"><h5>🌍 ' + esc(t('math.real')) + '</h5>' + list(x.real) + '</div>' +
      '<div class="mx-card"><h5>📚 ' + esc(t('math.pre')) + '</h5>' + list(x.pre) + '</div>' +
      '<div class="mx-card"><h5>🔭 ' + esc(t('math.next')) + '</h5>' + list(x.next) + '</div>' +
      '<div class="mx-card"><h5>🤔 ' + esc(t('math.think')) + '</h5>' + list(x.think) + '</div></div>' +
      (x.tools && x.tools.length ? '<div class="mx-tools"><h5>🧰 ' + esc(t('math.tools')) + '</h5><div class="mx-tool-row">' + tools(x.tools) + '</div></div>' : '') + lab + '</section>';
  }
  function decorate() {
    if (!E) return;
    $$('.disc').forEach(function (sec) {
      if (sec.dataset.mx) return; sec.dataset.mx = '1';
      var di = +String(sec.id).slice(1), d = (E.d || [])[di], bl = $('.dh .bl', sec); if (!d || !bl) return;
      bl.insertAdjacentHTML('afterend', '<div class="mx-disc"><b>💡 ' + esc(t('math.discApps')) + '</b>' + pair([d.zh, d.en]) + '<div class="mx-tool-row">' + tools(d.tools) + '</div></div>');
    });
    $$('.fam .fb[data-built]').forEach(function (fb) {
      if (fb.dataset.mx) return; fb.dataset.mx = '1';
      var fe = fb.closest('.fam'), n = String(fe.id).slice(1); lastFam = fe;
      var html = famBlock(n); if (!html) return;
      var flinks = $('.flinks', fb); if (flinks) flinks.insertAdjacentHTML('beforebegin', html); else fb.insertAdjacentHTML('beforeend', html);
    });
    I.translateAll($('#main'));
  }
  function redecorate() { $$('.mx-ext,.mx-disc').forEach(function (x) { x.remove(); }); $$('[data-mx]').forEach(function (x) { delete x.dataset.mx; }); decorate(); }
  async function pyodide(st) {
    if (py) return py;
    py = (async function () { st(t('status.loading') + ' Pyodide…'); await OSS.loadScript(CFG.cdn.pyodide + 'pyodide.js'); return window.loadPyodide({ indexURL: CFG.cdn.pyodide }); })();
    py.catch(function () { py = null; });
    return py;
  }
  async function run(box) {
    var n = box.dataset.n, code = E.f[n].lab.code, out = $('.mx-out', box), st = $('[data-st]', box), b = $('[data-run]', box);
    var set = function (s) { st.textContent = s || ''; };
    b.disabled = true; out.hidden = false; out.textContent = '';
    try {
      var p = await pyodide(set); set('▶ …'); var buf = [];
      p.setStdout({ batched: function (s) { buf.push(s); out.textContent = buf.join('\n'); } });
      p.setStderr({ batched: function (s) { buf.push(s); out.textContent = buf.join('\n'); } });
      var t0 = performance.now(); await p.runPythonAsync(code); set('✓ ' + Math.round(performance.now() - t0) + ' ms');
      if (!buf.length) out.textContent = '(no output)';
    } catch (e) { out.textContent += '\n' + (e && e.message || e); set('✖'); }
    b.disabled = false;
  }
  function famInfo(fe) {
    if (!fe) return null;
    var n = String(fe.id).slice(1), ti = ($('.ftz', fe) || {}).textContent || '', te = ($('.fte', fe) || {}).textContent || '';
    var ov = $('.fb .blk .pair .en', fe), oz = $('.fb .blk .pair .zh', fe), x = E && E.f[n];
    var extra = 'The learner is reading the OpenAI Math 722 guide (AI-generated manuscripts from github.com/openai/math; mostly not peer-reviewed — say so when it matters).\nCurrent result family #' + n + ': ' + te + (ti ? ' / ' + ti : '') + (ov ? '\nOverview: ' + ov.textContent.slice(0, 2500) : '');
    if (x) extra += '\nReal-world connections: ' + (x.real || []).map(function (p) { return p[1]; }).join(' | ') + '\nPrerequisites: ' + (x.pre || []).map(function (p) { return p[1]; }).join('; ') + (x.lab ? '\nBrowser lab "' + x.lab.en + '":\n' + x.lab.code : '');
    return { app: { id: 'math722-' + n, name: 'OpenAI Math 722 · #' + n + ' ' + te, repo: 'https://github.com/openai/math', cat: 'math-science', platforms: ['web'], s: { en: ov ? ov.textContent.slice(0, 600) : te, zh: oz ? oz.textContent.slice(0, 400) : ti } }, extra: extra };
  }
  function labsDialog() {
    var host = $('#mx-labs'); if (host) { host.remove(); return; }
    var byDisc = {};
    $$('.fam').forEach(function (fe) { var n = String(fe.id).slice(1); if (!E.f[n] || !E.f[n].lab) return; var sec = fe.closest('.disc'); var k = sec ? sec.id : 'x'; (byDisc[k] = byDisc[k] || { title: sec ? ($('.dh h2', sec) || {}).textContent : '', items: [] }).items.push([n, E.f[n].lab]); });
    var all = Object.keys(E.f).filter(function (n) { return E.f[n].lab; }).length;
    var html = '<div class="mx-modal" id="mx-labs" role="dialog" aria-label="labs"><div class="mx-modal-box"><div class="mx-row"><h3>🧪 ' + esc(t('math.labsAll')) + ' · ' + all + '</h3><button type="button" class="mx-btn light" data-x>×</button></div>' +
      Object.keys(byDisc).map(function (k) { var g = byDisc[k]; return '<h4>' + esc(g.title) + '</h4><ul>' + g.items.map(function (it) { return '<li><a href="#f' + it[0] + '" data-x>#' + it[0] + '</a> ' + pair([it[1].zh || it[1].en, it[1].en || it[1].zh], 'span') + '</li>'; }).join('') + '</ul>'; }).join('') + '</div></div>';
    document.body.insertAdjacentHTML('beforeend', html);
    $$('#mx-labs [data-x]').forEach(function (a) { a.addEventListener('click', function () { setTimeout(function () { var m = $('#mx-labs'); if (m) m.remove(); }, 0); }); });
  }
  function bar() {
    var all = Object.keys(E.f).filter(function (n) { return E.f[n].lab; }).length;
    var el = document.createElement('div'); el.className = 'mx-bar';
    el.innerHTML = '<a class="mx-back" href="../index.html">' + esc(t('math.back')) + '</a><b class="mx-title">∑ ' + esc(t('math.title')) + '</b><span class="mx-sp"></span><button type="button" class="mx-btn light" id="mxLabs">🧪 <span class="mx-lbl">' + esc(t('math.labsAll')) + '</span> <small>' + all + '</small></button><select id="language" class="mx-sel" aria-label="Language"></select><button type="button" class="mx-btn light" id="themeButton" aria-label="Theme">◐</button><button type="button" class="mx-btn" id="mentorButton">' + esc(t('btn.tutor')) + '</button>';
    document.body.insertBefore(el, document.body.firstChild);
    $('#mxLabs').onclick = labsDialog;
  }
  function syncReadingLang(force) {
    if (!force && U.ls.get('oss-m722-lang')) return; /* the reader already chose 中文 / English / 中英對照 */
    U.ls.set('oss-m722-lang', '1');
    var b = document.getElementById(I.isZh() ? 'lang-zh' : 'lang-en'); if (b) b.click();
  }
  OSS.start = async function () {
    await I.init(); document.documentElement.dir = 'ltr'; /* the guide's layout is left-to-right */
    OSS.loadCss('math722/math-ext.css');
    try { await OSS.loadScript('math722/ext.js'); } catch (e) { }
    E = window.OSS_MATH_EXT || { f: {}, d: [], tools: {} };
    bar();
    OSS.tutorPanel.init({ getContext: function () { return famInfo(lastFam) || { extra: 'The learner is browsing the OpenAI Math 722 reading guide (github.com/openai/math).' }; } });
    U.chrome({ onLang: function () { document.documentElement.dir = 'ltr'; $('.mx-back').textContent = t('math.back'); $('.mx-title').textContent = '∑ ' + t('math.title'); $('#mentorButton').textContent = t('btn.tutor'); syncReadingLang(true); redecorate(); } });
    syncReadingLang(false);
    var main = $('#main'), pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; requestAnimationFrame(function () { pend = false; decorate(); }); }).observe(main, { childList: true, subtree: true });
    main.addEventListener('click', function (e) {
      var fh = e.target.closest('.fh'); if (fh) lastFam = fh.closest('.fam');
      var box = e.target.closest('.mx-lab'); if (!box) return;
      if (e.target.closest('[data-run]')) run(box);
      else if (e.target.closest('[data-copy]')) U.copy(E.f[box.dataset.n].lab.code);
      else if (e.target.closest('[data-ask]')) { lastFam = box.closest('.fam'); OSS.tutorPanel.ask((I.isZh() ? '請逐步解釋這個實驗程式在驗證什麼數學現象，並建議我可以怎麼改參數繼續探索：' : 'Explain step by step what mathematical phenomenon this lab demonstrates and suggest parameter changes to explore further: ') + (E.f[box.dataset.n].lab.en || '')); }
    });
    decorate();
  };
})();
