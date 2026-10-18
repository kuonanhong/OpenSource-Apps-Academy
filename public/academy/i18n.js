/* Interface language: dictionaries are classic scripts i18n/<code>.js (window.OSS_I18N[code]) so they load under
 * file://. The language follows the viewer's browser (navigator.languages) unless they pick one.
 * App content ships in zh-TW, zh-CN and en; other languages are translated on the viewer's device with the
 * browser's built-in Translator API (Chrome 138+), or with the AI tutor route they configured, then cached. */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n = {};
  var KEY = 'oss-lang', RTL = { ar: 1, he: 1, fa: 1, ur: 1, ps: 1, sd: 1, ug: 1, yi: 1 };
  var cur = 'zh-TW', dict = {}, en = {};
  window.OSS_I18N = window.OSS_I18N || {};
  function langs() { return (window.OSS_LANGS || [{ code: 'zh-TW', name: '繁體中文' }, { code: 'en', name: 'English' }]); }
  function codes() { return langs().map(function (l) { return l.code; }); }
  function norm(v) { var p = String(v || '').trim().replace(/_/g, '-').split('-'); var al = { iw: 'he', 'in': 'id', tl: 'fil', nb: 'no', nn: 'no', ji: 'yi' }; p[0] = al[p[0].toLowerCase()] || p[0].toLowerCase(); return p.join('-'); }
  I.resolve = function (pref) {
    var cs = codes();
    var exact = function (c) { return cs.find(function (x) { return norm(x).toLowerCase() === c.toLowerCase(); }); };
    var match = function (v) {
      var c = norm(v); if (!c || c === 'auto') return null;
      var d = exact(c); if (d) return d;
      var bits = c.toLowerCase().split('-'), base = bits[0];
      if (base === 'zh') {
        var trad = bits.indexOf('hant') >= 0 || (bits.indexOf('hans') < 0 && bits.some(function (b) { return ['tw', 'hk', 'mo'].indexOf(b) >= 0; }));
        return trad ? exact('zh-TW') : exact('zh-CN') || exact('zh-TW');
      }
      if (base === 'pt' && bits[1] === 'br') return exact('pt-BR') || exact('pt');
      return exact(base) || cs.find(function (x) { return norm(x).toLowerCase().split('-')[0] === base; }) || null;
    };
    var m = pref && pref !== 'auto' ? match(pref) : null; if (m) return m;
    var nl = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < nl.length; i++) { var r = match(nl[i]); if (r) return r; }
    return 'en';
  };
  function load(code) { return OSS.loadScript('i18n/' + code + '.js').catch(function () { }); }
  I.init = async function () {
    var pref = I.pref();
    cur = I.resolve(pref);
    await load('en'); en = window.OSS_I18N.en || {};
    if (cur !== 'en') await load(cur);
    dict = window.OSS_I18N[cur] || {};
    setDocLang();
    return { code: cur, pref: pref };
  };
  function setDocLang() { document.documentElement.lang = cur === 'zh-TW' ? 'zh-Hant' : cur === 'zh-CN' ? 'zh-Hans' : cur; document.documentElement.dir = RTL[cur.split('-')[0]] ? 'rtl' : 'ltr'; }
  I.pref = function () { try { return localStorage.getItem(KEY) || 'auto'; } catch (e) { return 'auto'; } };
  I.set = async function (pref) {
    try { localStorage.setItem(KEY, pref); } catch (e) { }
    cur = I.resolve(pref); await load(cur); dict = window.OSS_I18N[cur] || {}; setDocLang(); I.apply(document);
    document.dispatchEvent(new CustomEvent('oss:lang', { detail: { code: cur } }));
    return cur;
  };
  I.lang = function () { return cur; };
  I.isZh = function () { return cur.indexOf('zh') === 0; };
  /** Content language bucket used by the data files: zh-TW, zh-CN or en (everything else reads en, then translates). */
  I.contentLang = function () { return cur === 'zh-TW' || cur === 'zh-HK' ? 'zh-TW' : cur === 'zh-CN' ? 'zh-CN' : 'en'; };
  I.needsTranslation = function () { return ['zh-TW', 'zh-CN', 'en', 'zh-HK'].indexOf(cur) < 0; };
  I.t = function (k, vars) {
    var s = dict[k]; if (s == null) s = en[k]; if (s == null) s = k;
    if (vars) Object.keys(vars).forEach(function (v) { s = s.split('{' + v + '}').join(String(vars[v])); });
    return s;
  };
  I.has = function (k) { return dict[k] != null || en[k] != null; };
  I.apply = function (root) {
    (root || document).querySelectorAll('[data-t]').forEach(function (el) { var k = el.getAttribute('data-t'); if (I.has(k)) el.textContent = I.t(k); });
    (root || document).querySelectorAll('[data-t-ph]').forEach(function (el) { el.placeholder = I.t(el.getAttribute('data-t-ph')); });
    (root || document).querySelectorAll('[data-t-title]').forEach(function (el) { el.title = I.t(el.getAttribute('data-t-title')); el.setAttribute('aria-label', el.title); });
  };
  I.fillSelect = function (sel) {
    var pref = I.pref(); sel.innerHTML = '';
    var o = document.createElement('option'); o.value = 'auto'; o.textContent = '◎ ' + I.t('lang.auto'); sel.appendChild(o);
    langs().forEach(function (l) { var x = document.createElement('option'); x.value = l.code; x.textContent = l.name; sel.appendChild(x); });
    sel.value = pref;
  };
  I.languages = langs;
  /* ---------------- on-device / AI translation of content ---------------- */
  var tcache = {}; try { tcache = JSON.parse(localStorage.getItem('oss-tcache') || '{}'); } catch (e) { }
  var tcount = Object.keys(tcache).length, translator = null, tstate = '';
  function save() { try { var ks = Object.keys(tcache); if (ks.length > 4000) ks.slice(0, ks.length - 3000).forEach(function (k) { delete tcache[k]; }); localStorage.setItem('oss-tcache', JSON.stringify(tcache)); } catch (e) { } }
  I.translatorState = function () { return tstate; };
  var translators = {}, tfail = {};
  async function getTranslator(userGesture, from) {
    from = from || 'en';
    var target = cur.split('-')[0] === 'zh' ? cur : cur.split('-')[0], key = from + '>' + target;
    if (translators[key]) return translators[key];
    if (tfail[key]) return null;
    var T = window.Translator;
    if (!T || !T.create) { tstate = 'unsupported'; return null; }
    try {
      var limit = function (pr, ms) { return Promise.race([pr, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]); };
      var av = await limit(T.availability({ sourceLanguage: from, targetLanguage: target }), 4000);
      if (from === 'en') tstate = av;
      if (av === 'unavailable') return null;
      if (av !== 'available' && !userGesture) return null;
      var t = await limit(T.create({ sourceLanguage: from, targetLanguage: target }), av === 'available' ? 8000 : 30000);
      translators[key] = t; if (from === 'en') tstate = 'available'; return t;
    } catch (e) { tstate = 'error'; tfail[key] = 1; return null; }
  }
  /** Translate English text into the interface language. Returns the original when no route is available. */
  I.translate = async function (text, opts) {
    var from = (opts && opts.from) || 'en';
    var same = from.split('-')[0] === cur.split('-')[0] && !(from === 'zh-Hant' && cur === 'zh-CN');
    if (!text || (from === 'en' && !I.needsTranslation()) || same) return text;
    var k = cur + '\u0001' + text; if (tcache[k]) return tcache[k];
    var t = await getTranslator(opts && opts.gesture, from);
    var out = null;
    if (t) { try { out = await t.translate(text); } catch (e) { out = null; } }
    if (!out && opts && opts.ai && OSS.tutor && OSS.tutor.complete) {
      try { out = await OSS.tutor.complete('Translate into the language with BCP-47 code ' + cur + '. Keep product names, commands and URLs unchanged. Output only the translation.\n\n' + text, { system: 'You are a precise translator.', short: true }); } catch (e) { out = null; }
    }
    if (out) { tcache[k] = out; if (++tcount % 20 === 0) save(); else setTimeout(save, 1500); return out; }
    return text;
  };
  /** Translate every [data-tr] element under root (their textContent is English source). */
  I.translateAll = async function (root, opts) {
    if (!I.needsTranslation()) return;
    var els = (root || document).querySelectorAll('[data-tr]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i], src = el.getAttribute('data-tr') || el.textContent;
      el.setAttribute('data-tr', src);
      var out = await I.translate(src, Object.assign({}, opts, el.getAttribute('data-tr-from') ? { from: el.getAttribute('data-tr-from') } : {})); if (out && out !== src) { el.textContent = out; el.classList.add('translated'); }
    }
  };
})();
