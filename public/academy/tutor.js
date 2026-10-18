/* AI 師傅 — answers learner questions with generative AI, without any local server:
 *   proxy    site owner's Cloudflare Worker (config.aiProxyUrl) — key stays secret on the worker
 *   byok     the learner's own key, called directly from the browser (Gemini / OpenAI / Claude / OpenRouter / Groq /
 *            DeepSeek / Mistral / Ollama on this computer / any OpenAI-compatible endpoint)
 *   chrome   Chrome built-in AI (Gemini Nano, window.LanguageModel) when the browser offers it
 *   webgpu   WebLLM in the browser (downloads weights after consent)
 *   cpu      wllama (llama.cpp WebAssembly) + GGUF in the browser
 *   server   optional Python backend (server/server.py) if the owner runs one
 *   extract  quotes the lesson text (always works, offline)
 * Retrieval: owner documents (data/knowledge.js, built by academy.sh), learner documents (IndexedDB, 我的教材) and
 * the current app's live README are searched with BM25 and passed to the model with file names. */
(function () {
  'use strict';
  var OSS = window.OSS, I = OSS.i18n, U = OSS.u, CFG = window.OSS_CONFIG || {};
  var T = OSS.tutor = {};
  /* ---------------- settings ---------------- */
  T.settings = function () { return Object.assign({ route: 'auto', provider: 'gemini', model: '', base: '', remember: false }, U.ls.json('oss-ai', {})); };
  T.save = function (s) { U.ls.set('oss-ai', JSON.stringify(s)); };
  T.key = function (provider) { var k = 'oss-key-' + provider; try { return sessionStorage.getItem(k) || localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  T.setKey = function (provider, key, remember) { var k = 'oss-key-' + provider; try { sessionStorage.removeItem(k); localStorage.removeItem(k); if (key) (remember ? localStorage : sessionStorage).setItem(k, key); } catch (e) { } };
  T.providerCfg = function (s) { s = s || T.settings(); var p = (CFG.providers || {})[s.provider] || {}; return { id: s.provider, model: s.model || p.model, base: (s.base || p.base || '').replace(/\/$/, ''), label: p.label || s.provider, noKey: !!p.noKey }; };
  T.available = async function () {
    var out = [];
    if (CFG.aiProxyUrl) out.push('proxy');
    if (CFG.backendUrl || U.ls.get('oss-backend', '')) out.push('server');
    var p = T.providerCfg(); if (T.key(p.id) || p.noKey) out.push('byok');
    if (window.LanguageModel) out.push('chrome');
    if (navigator.gpu) out.push('webgpu');
    out.push('cpu', 'extract');
    return out;
  };
  /* ---------------- retrieval (BM25) ---------------- */
  var RAG = OSS.rag = {}, idx = null;
  function tok(s) { s = String(s || '').toLowerCase(); var out = [], m = s.match(/[a-z0-9_+#.-]+|[぀-ヿ㐀-鿿가-힯]/g) || []; for (var i = 0; i < m.length; i++) { out.push(m[i]); if (/[㐀-鿿]/.test(m[i]) && m[i + 1] && /[㐀-鿿]/.test(m[i + 1])) out.push(m[i] + m[i + 1]); } return out; }
  RAG.tokenize = tok;
  async function build() {
    var docs = [];
    try { await OSS.loadScript('data/knowledge.js'); } catch (e) { }
    (window.OSS_KNOWLEDGE && window.OSS_KNOWLEDGE.docs || []).forEach(function (d) { docs.push({ file: d.f, title: d.t, chunk: d.c, text: d.x, owner: true }); });
    try { (await U.idb.all()).forEach(function (d) { (d.chunks || []).forEach(function (c, i) { docs.push({ file: d.name, title: d.name, chunk: i, text: c, mine: true }); }); }); } catch (e) { }
    var df = {}, total = 0;
    docs.forEach(function (d) { var tf = {}; tok(d.text).forEach(function (t) { tf[t] = (tf[t] || 0) + 1; }); d.tf = tf; d.dl = Object.keys(tf).reduce(function (a, k) { return a + tf[k]; }, 0); total += d.dl; Object.keys(tf).forEach(function (k) { df[k] = (df[k] || 0) + 1; }); });
    idx = { docs: docs, df: df, avg: total / Math.max(docs.length, 1) };
    return idx;
  }
  RAG.reset = function () { idx = null; };
  RAG.count = async function () { if (!idx) await build(); return { owner: idx.docs.filter(function (d) { return d.owner; }).length, mine: idx.docs.filter(function (d) { return d.mine; }).length }; };
  RAG.search = async function (q, k) {
    if (!idx) await build(); var n = idx.docs.length; if (!n) return [];
    var qs = tok(q), res = [];
    idx.docs.forEach(function (d) { var s = 0; qs.forEach(function (t) { var f = d.tf[t]; if (!f) return; var dfv = idx.df[t] || 0; var idf = Math.log(1 + (n - dfv + .5) / (dfv + .5)); s += idf * f * 2.5 / (f + 1.5 * (.25 + .75 * d.dl / Math.max(idx.avg, 1))); }); if (s > 0) res.push([s, d]); });
    res.sort(function (a, b) { return b[0] - a[0]; });
    return res.slice(0, k || 5).map(function (r) { return { file: r[1].file, chunk: r[1].chunk, text: r[1].text, mine: !!r[1].mine, score: r[0] }; });
  };
  RAG.chunk = function (text) { var out = [], buf = ''; String(text).split(/\n\s*\n/).forEach(function (p) { p = p.trim(); if (!p) return; if ((buf + p).length > 900 && buf) { out.push(buf); buf = ''; } if (p.length > 900) { for (var i = 0; i < p.length; i += 900) out.push(p.slice(i, i + 900)); } else buf = (buf ? buf + '\n' : '') + p; }); if (buf) out.push(buf); return out; };
  /* ---------------- streaming helpers ---------------- */
  async function sse(res, onData) {
    var reader = res.body.getReader(), dec = new TextDecoder(), buf = '';
    for (; ;) { var r = await reader.read(); if (r.done) break; buf += dec.decode(r.value, { stream: true }); var i; while ((i = buf.indexOf('\n')) >= 0) { var line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (line.indexOf('data:') === 0) { var d = line.slice(5).trim(); if (d && d !== '[DONE]') { try { onData(JSON.parse(d)); } catch (e) { } } } } }
  }
  function parts(content) { if (typeof content === 'string') return [{ type: 'text', text: content }]; return content || []; }
  function textOf(content) { return parts(content).filter(function (p) { return p.type === 'text'; }).map(function (p) { return p.text; }).join('\n'); }
  async function errText(r) { var t = ''; try { t = await r.text(); } catch (e) { } try { var j = JSON.parse(t); t = (j.error && (j.error.message || j.error)) || j.message || t; } catch (e) { } return 'HTTP ' + r.status + ' ' + String(t).slice(0, 300); }
  /* ---------------- providers ---------------- */
  async function byok(system, messages, onDelta, signal) {
    var p = T.providerCfg(), key = T.key(p.id);
    if (!key && !p.noKey) throw new Error(I.t('tutor.nokey'));
    if (p.id === 'gemini') {
      var contents = messages.map(function (m) { return { role: m.role === 'user' ? 'user' : 'model', parts: parts(m.content).map(function (x) { return x.type === 'image' ? { inline_data: { mime_type: x.mime, data: x.b64 } } : { text: x.text }; }) }; });
      var r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(p.model) + ':streamGenerateContent?alt=sse', { method: 'POST', signal: signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify({ contents: contents, systemInstruction: { parts: [{ text: system }] }, generationConfig: { temperature: 0.4 } }) });
      if (!r.ok) throw new Error(await errText(r));
      await sse(r, function (j) { (j.candidates || []).forEach(function (c) { ((c.content || {}).parts || []).forEach(function (x) { if (x.text) onDelta(x.text); }); }); });
      return p.label + ' · ' + p.model;
    }
    if (p.id === 'anthropic') {
      var msgs = messages.map(function (m) { return { role: m.role, content: parts(m.content).map(function (x) { return x.type === 'image' ? { type: 'image', source: { type: 'base64', media_type: x.mime, data: x.b64 } } : { type: 'text', text: x.text }; }) }; });
      var ra = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: signal, headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: p.model, max_tokens: 1500, system: system, messages: msgs, stream: true }) });
      if (!ra.ok) throw new Error(await errText(ra));
      await sse(ra, function (j) { if (j.type === 'content_block_delta' && j.delta && j.delta.text) onDelta(j.delta.text); });
      return p.label + ' · ' + p.model;
    }
    return openaiCompat(p.base, key, p.model, system, messages, onDelta, signal, p.label);
  }
  async function openaiCompat(base, key, model, system, messages, onDelta, signal, label) {
    if (!base) throw new Error('No endpoint URL');
    var msgs = [{ role: 'system', content: system }].concat(messages.map(function (m) { var ps = parts(m.content); return ps.some(function (x) { return x.type === 'image'; }) ? { role: m.role, content: ps.map(function (x) { return x.type === 'image' ? { type: 'image_url', image_url: { url: 'data:' + x.mime + ';base64,' + x.b64 } } : { type: 'text', text: x.text }; }) } : { role: m.role, content: textOf(ps) }; }));
    var headers = { 'content-type': 'application/json' }; if (key) headers.authorization = 'Bearer ' + key;
    if (/openrouter\.ai/.test(base)) { headers['HTTP-Referer'] = location.href.slice(0, 200); headers['X-Title'] = 'OSS Apps Academy'; }
    var r = await fetch(base + '/chat/completions', { method: 'POST', signal: signal, headers: headers, body: JSON.stringify({ model: model, messages: msgs, stream: true, temperature: 0.4 }) });
    if (!r.ok) throw new Error(await errText(r));
    await sse(r, function (j) { var d = j.choices && j.choices[0] && j.choices[0].delta; if (d && d.content) onDelta(d.content); });
    return (label || base) + ' · ' + model;
  }
  async function viaProxy(url, system, messages, onDelta, signal) {
    var r = await fetch(url.replace(/\/$/, '') + '/chat', { method: 'POST', signal: signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system: system, messages: messages, lang: I.lang() }) });
    if (!r.ok) throw new Error(await errText(r));
    var model = r.headers.get('x-model') || 'proxy';
    if ((r.headers.get('content-type') || '').indexOf('event-stream') >= 0) await sse(r, function (j) { if (j.delta) onDelta(j.delta); var d = j.choices && j.choices[0] && j.choices[0].delta; if (d && d.content) onDelta(d.content); if (j.model) model = j.model; });
    else { var j = await r.json(); onDelta(j.text || ''); model = j.model || model; }
    return model;
  }
  async function chromeAI(system, messages, onDelta) {
    var LM = window.LanguageModel; if (!LM) throw new Error('Chrome built-in AI not available');
    var av = await LM.availability(); if (av === 'unavailable') throw new Error('Chrome built-in AI unavailable on this device');
    var s = await LM.create({ initialPrompts: [{ role: 'system', content: system.slice(0, 6000) }].concat(messages.slice(0, -1).map(function (m) { return { role: m.role, content: textOf(m.content) }; })) });
    var stream = s.promptStreaming(textOf(messages[messages.length - 1].content)), prev = '';
    for await (var chunk of stream) { var c = String(chunk); if (c.indexOf(prev) === 0 && prev) { onDelta(c.slice(prev.length)); prev = c; } else { onDelta(c); prev += c; } }
    return 'Chrome built-in AI (Gemini Nano)';
  }
  var engines = {};
  async function webllm(system, messages, onDelta, model, status) {
    if (!navigator.gpu) throw new Error(I.t('tutor.nowebgpu'));
    model = model || CFG.webllmModels[0].id;
    if (!engines.webllm || engines.webllmId !== model) {
      if (!confirm(I.t('tutor.download') + ': ' + model + '?')) throw new Error(I.t('tutor.cancelled'));
      var mod = await import(CFG.cdn.webllm);
      engines.webllm = await mod.CreateMLCEngine(model, { initProgressCallback: function (p) { status && status(Math.round((p.progress || 0) * 100) + '% ' + (p.text || '').slice(0, 60)); } }); engines.webllmId = model;
    }
    var chunks = await engines.webllm.chat.completions.create({ messages: [{ role: 'system', content: system.slice(0, 4000) }].concat(messages.map(function (m) { return { role: m.role, content: textOf(m.content) }; })), stream: true, max_tokens: 700, temperature: 0.4 });
    for await (var ch of chunks) { var d = ch.choices[0] && ch.choices[0].delta && ch.choices[0].delta.content; if (d) onDelta(d); }
    return 'WebLLM · ' + model;
  }
  async function wllama(system, messages, onDelta, id, status) {
    var m = CFG.ggufModels.find(function (x) { return x.id === id; }) || CFG.ggufModels[0];
    if (!engines.wl || engines.wlId !== m.id) {
      if (!confirm(I.t('tutor.download') + ': ' + m.label + '?')) throw new Error(I.t('tutor.cancelled'));
      var mod = await import(OSS.BASE + 'vendor/wllama/index.js');
      var w = new mod.Wllama({ 'single-thread/wllama.wasm': OSS.BASE + 'vendor/wllama/wllama.wasm', 'multi-thread/wllama.wasm': OSS.BASE + 'vendor/wllama/wllama.wasm' });
      var url = CFG.modelMirror ? CFG.modelMirror + m.local.split('/').pop() : m.url;
      await w.loadModelFromUrl(url, { n_ctx: 2048, progressCallback: function (p) { status && status(Math.round(p.loaded / Math.max(p.total, 1) * 100) + '%'); } });
      engines.wl = w; engines.wlId = m.id;
    }
    var last = '';
    var msgs = [{ role: 'system', content: system.slice(0, 2500) }].concat(messages.slice(-4).map(function (x) { return { role: x.role, content: textOf(x.content) }; }));
    if (m.id.indexOf('qwen3') === 0) msgs[msgs.length - 1].content += ' /no_think';
    await engines.wl.createChatCompletion(msgs, { nPredict: 450, sampling: { temp: 0.4 }, onNewToken: function (t, p, cur) { var c = String(cur).replace(/<think>[\s\S]*?<\/think>/g, ''); if (c.indexOf(last) === 0) onDelta(c.slice(last.length)); last = c; } });
    return 'wllama · ' + m.label;
  }
  async function server(system, messages, onDelta, signal) {
    var url = (CFG.backendUrl || U.ls.get('oss-backend', '')).replace(/\/$/, ''); if (!url) throw new Error(I.t('tutor.noserver'));
    var r = await fetch(url + '/api/chat', { method: 'POST', signal: signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ system: system, messages: messages, stream: true, context: { lang: I.lang() } }) });
    if (!r.ok) throw new Error(await errText(r));
    var model = r.headers.get('x-model') || 'server';
    await sse(r, function (j) { if (j.delta) onDelta(j.delta); if (j.model) model = j.model; if (j.error) throw new Error(j.error); });
    return model;
  }
  /** Generic chat entry point used by the panel and by demos. */
  T.chat = async function (opts) {
    var route = opts.route || T.settings().route, system = opts.system, messages = opts.messages, onDelta = opts.onDelta || function () { };
    var order = route === 'auto' ? (await T.available()).filter(function (r) { return r !== 'webgpu' && r !== 'cpu'; }) : [route];
    var errs = [];
    for (var i = 0; i < order.length; i++) {
      var r = order[i];
      if (r === 'extract') break;
      try {
        if (r === 'proxy') return await viaProxy(CFG.aiProxyUrl, system, messages, onDelta, opts.signal);
        if (r === 'byok') return await byok(system, messages, onDelta, opts.signal);
        if (r === 'chrome') return await chromeAI(system, messages, onDelta);
        if (r === 'server') return await server(system, messages, onDelta, opts.signal);
        if (r === 'webgpu') return await webllm(system, messages, onDelta, opts.model, opts.status);
        if (r === 'cpu') return await wllama(system, messages, onDelta, opts.model, opts.status);
      } catch (e) { errs.push(r + ': ' + (e.message || e)); if (route !== 'auto') throw e; }
    }
    var err = new Error(errs.length ? errs.join(' · ') : I.t('tutor.noroute')); err.noRoute = true; throw err;
  };
  T.complete = async function (prompt, o) { o = o || {}; var out = ''; await T.chat({ system: o.system || 'You are a helpful expert. Answer in the language with BCP-47 code ' + I.lang() + '.', messages: [{ role: 'user', content: o.image ? [{ type: 'text', text: prompt }, o.image] : prompt }], onDelta: function (d) { out += d; } }); return out; };
  /* ---------------- panel ---------------- */
  OSS.tutorPanel = (function () {
    var el, open = false, busy = false, entries = [], ctl = null;
    var getCtx = function () { return {}; };
    function key() { var c = getCtx(); return 'oss-tutor-' + (c.app ? c.app.id : 'home'); }
    function load() { entries = U.ls.json(key(), []).slice(-30); }
    function save() { U.ls.set(key(), JSON.stringify(entries.slice(-30))); }
    function q(s) { return el.querySelector(s); }
    function system() {
      var c = getCtx(), a = c.app, L = I.lang();
      var s = 'You are 「AI 師傅」, the master tutor of 開源應用學院 (Open-Source Apps Academy), a site that teaches thousands of free open-source applications. Answer in the learner\'s language (BCP-47 ' + L + '). Be concrete and step by step; give exact commands for macOS, Windows and Linux when installation is involved; mention phones/tablets when relevant. If something depends on the project\'s README, say so. Never invent features, versions or prices; when unsure say so and point to the repository.';
      if (a) s += '\n\nCurrent application: ' + a.name + '\nRepository: ' + a.repo + (a.homepage ? '\nWebsite: ' + a.homepage : '') + '\nCategory: ' + a.cat + (a.sub ? ' / ' + a.sub : '') + '\nPlatforms: ' + (a.platforms || []).join(', ') + '\nSummary: ' + ((a.s && (a.s.en || a.s.zh)) || '') + (a.how ? '\nKnown steps:\n' + a.how.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') : '');
      if (c.readme) s += '\n\nREADME excerpt (fetched live from the real repository):\n' + String(c.readme).slice(0, 7000);
      if (c.extra) s += '\n\n' + c.extra;
      return s;
    }
    function render() {
      var rs = T.settings();
      el.innerHTML = '<div class="tutor-head"><span class="tutor-mark">✳</span><h2>' + U.esc(I.t('tutor.title')) + '</h2><button class="icon-btn" data-clear title="' + U.esc(I.t('btn.clear')) + '">🗑</button><button class="icon-btn" data-close aria-label="Close">×</button></div>' +
        '<div class="tutor-body" data-log></div>' +
        '<div class="tutor-foot"><div class="row"><select data-route aria-label="route">' + ['auto', 'proxy', 'byok', 'chrome', 'webgpu', 'cpu', 'server', 'extract'].filter(function (r) { return r !== 'proxy' || CFG.aiProxyUrl; }).map(function (r) { return '<option value="' + r + '"' + (rs.route === r ? ' selected' : '') + '>' + U.esc(I.t('tutor.route.' + r)) + '</option>'; }).join('') + '</select><a class="button small light" href="' + OSS.BASE + 'index.html#ai">⚙ ' + U.esc(I.t('tutor.setup')) + '</a></div>' +
        '<label class="attach" style="display:none"><input type="file" accept="image/*" data-img hidden><span>🖼 ' + U.esc(I.t('tutor.image')) + '</span></label>' +
        '<textarea data-input placeholder="' + U.esc(I.t('tutor.placeholder')) + '"></textarea>' +
        '<div class="row"><span class="tutor-status" data-status></span><button class="button light small" data-img-btn>🖼</button><button class="button light small" data-stop hidden>■</button><button class="button" data-send>' + U.esc(I.t('btn.send')) + '</button></div>' +
        '<div class="consent">' + U.esc(I.t('tutor.consent')) + '</div></div>';
      q('[data-close]').onclick = function () { toggle(false); };
      q('[data-clear]').onclick = function () { entries = []; save(); log(); };
      q('[data-send]').onclick = send;
      q('[data-stop]').onclick = function () { ctl && ctl.abort(); };
      q('[data-input]').onkeydown = function (e) { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') send(); };
      q('[data-route]').onchange = function (e) { var s = T.settings(); s.route = e.target.value; T.save(s); };
      q('[data-img-btn]').onclick = function () { q('[data-img]').click(); };
      q('[data-img]').onchange = function (e) { var f = e.target.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { var m = /^data:([^;]+);base64,(.+)$/.exec(r.result); el._image = m ? { type: 'image', mime: m[1], b64: m[2] } : null; status('🖼 ' + f.name); }; r.readAsDataURL(f); };
      log();
    }
    function status(s) { var x = q('[data-status]'); if (x) x.textContent = s || ''; }
    function log() {
      var lg = q('[data-log]'); if (!lg) return;
      lg.innerHTML = entries.length ? entries.map(function (e) { return '<div class="msg ' + (e.role === 'user' ? 'user' : e.kind === 'error' ? 'err' : 'ai') + '"><small>' + U.esc(e.role === 'user' ? I.t('tutor.you') : (e.kind === 'extract' ? I.t('tutor.kind.extract') : e.kind === 'error' ? I.t('tutor.failed') : I.t('tutor.kind.generated')) + (e.model ? ' · ' + e.model : '')) + '</small><div class="msg-text">' + U.esc(e.text) + '</div>' + (e.sources && e.sources.length ? '<details><summary>' + U.esc(I.t('page.sources')) + '</summary>' + e.sources.map(function (s) { return '<div class="src">' + (s.url ? '<a href="' + U.esc(s.url) + '" target="_blank" rel="noopener">' + U.esc(s.title || s.url) + '</a>' : U.esc(s.title)) + '</div>'; }).join('') + '</details>' : '') + '</div>'; }).join('') : '<p class="note">' + U.esc(I.t('tutor.empty')) + '</p>';
      lg.scrollTop = lg.scrollHeight;
    }
    function extract(question) {
      var c = getCtx(), a = c.app;
      if (!a) return { role: 'assistant', kind: 'extract', text: I.t('tutor.extract.home') };
      var cl = I.contentLang(), steps = (cl === 'en' && a.howEn) || (cl === 'zh-CN' && a.howCn) || a.how || (a.howT || []).map(function (x) { return I.t('how.' + x[0], x[1] || {}); });
      return { role: 'assistant', kind: 'extract', text: a.name + '\n' + ((a.s && (a.s[I.contentLang() === 'zh-TW' ? 'zh' : I.contentLang() === 'zh-CN' ? 'cn' : 'en'] || a.s.en)) || '') + '\n\n' + I.t('page.how') + ':\n' + steps.map(function (s, i) { return (i + 1) + '. ' + s; }).join('\n') + '\n\n' + I.t('tutor.extract.note'), sources: [{ title: a.repo, url: a.repo }] };
    }
    async function send(prefill) {
      var input = q('[data-input]'); var text = typeof prefill === 'string' ? prefill : input.value.trim(); if (!text || busy) return;
      input.value = ''; var content = el._image ? [{ type: 'text', text: text }, el._image] : text; el._image = null;
      entries.push({ role: 'user', text: text }); save(); log(); busy = true; q('[data-send]').disabled = true; q('[data-stop]').hidden = false; status(I.t('tutor.thinking'));
      var sys = system(), sources = [];
      try {
        var hits = await RAG.search((getCtx().app ? getCtx().app.name + ' ' : '') + text, 4);
        if (hits.length) { sys += '\n\nRelevant passages from the academy\'s documents (cite file names when used):\n' + hits.map(function (h, i) { return '[' + (i + 1) + '] (' + h.file + '#' + h.chunk + ') ' + h.text.slice(0, 1100); }).join('\n'); sources = hits.map(function (h) { return { title: (h.mine ? '📎 ' : '📚 ') + h.file + ' #' + h.chunk }; }); }
      } catch (e) { }
      var c = getCtx(); if (c.app) sources.unshift({ title: c.app.repo, url: c.app.repo });
      var hist = entries.filter(function (e) { return e.role === 'user' || e.kind === 'generated'; }).slice(-9, -1).map(function (e) { return { role: e.role === 'user' ? 'user' : 'assistant', content: e.text }; });
      var entry = { role: 'assistant', kind: 'generated', text: '', sources: sources };
      entries.push(entry); ctl = window.AbortController ? new AbortController() : null;
      try {
        var s = T.settings();
        entry.model = await T.chat({ route: s.route, system: sys, messages: hist.concat([{ role: 'user', content: content }]), signal: ctl && ctl.signal, model: s.localModel, status: status, onDelta: function (d) { entry.text += d; var last = el.querySelector('.msg:last-child .msg-text'); if (last) { last.textContent = entry.text; q('[data-log]').scrollTop = 1e9; } else log(); } });
        if (!entry.text) entry.text = '…';
      } catch (e) {
        entries.pop(); var x = extract(text);
        if (!e.noRoute) { x.kind = 'error'; x.text = (e.message || e) + '\n\n' + x.text; } else { x.text = I.t('tutor.setupHint') + '\n\n' + x.text; }
        entries.push(x);
      } finally { busy = false; q('[data-send]').disabled = false; q('[data-stop]').hidden = true; status(''); save(); log(); }
    }
    function toggle(v) { open = v == null ? !open : v; el.classList.toggle('open', open); if (open) { load(); render(); setTimeout(function () { var i = q('[data-input]'); i && i.focus(); }, 150); } }
    function init(opts) { getCtx = opts && opts.getContext || getCtx; el = document.createElement('aside'); el.className = 'tutor'; el.setAttribute('aria-label', 'AI tutor'); (document.getElementById('tutorHost') || document.body).appendChild(el); document.addEventListener('oss:lang', function () { if (open) render(); }); }
    return { init: init, toggle: toggle, ask: function (text) { toggle(true); setTimeout(function () { send(text); }, 50); } };
  })();
})();
