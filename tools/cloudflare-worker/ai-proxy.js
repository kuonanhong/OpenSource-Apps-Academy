/* 開源應用學院 · AI 師傅 proxy — Cloudflare Worker (free plan is enough).
 * The site owner's API key lives here as a Worker *secret*; the website (GitHub Pages or a double-clicked
 * index.html) only knows the Worker URL (config.js → aiProxyUrl), so every visitor can ask the AI tutor
 * without setup and without ever seeing the key.
 *
 * Deploy:  bash academy.sh ai-proxy        (or: npx wrangler deploy  &&  npx wrangler secret put GEMINI_API_KEY)
 * Secrets (one is enough):  GEMINI_API_KEY | ANTHROPIC_API_KEY | OPENAI_API_KEY
 * Vars (wrangler.toml):     PROVIDER = gemini | anthropic | openai     (default: the first secret found)
 *                           MODEL, OPENAI_BASE (any OpenAI-compatible endpoint: OpenRouter, Groq, DeepSeek …)
 *                           ALLOWED_ORIGINS = "https://you.github.io,null"   (null = pages opened by double-click)
 * Contract: POST /chat {system, messages:[{role, content: string | [{type:'text',text},{type:'image',mime,b64}]}], lang}
 *           → text/event-stream of  data: {"delta":"…"}   (header x-model names the model)          GET /health → JSON
 * Tip: add a Cloudflare rate-limiting rule (Security → WAF) for /chat to protect your quota. */
export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '*').split(',').map((s) => s.trim()).filter(Boolean);
    const okOrigin = allowed.includes('*') || allowed.includes(origin) || (origin === 'null' && allowed.includes('null'));
    const cors = {
      'access-control-allow-origin': okOrigin ? (origin || '*') : (allowed[0] || '*'),
      'access-control-allow-methods': 'POST, GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'access-control-expose-headers': 'x-model',
      'access-control-max-age': '86400',
      vary: 'origin',
    };
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    const provider = env.PROVIDER || (env.GEMINI_API_KEY ? 'gemini' : env.ANTHROPIC_API_KEY ? 'anthropic' : env.OPENAI_API_KEY ? 'openai' : '');
    const model = env.MODEL || { gemini: 'gemini-2.5-flash', anthropic: 'claude-sonnet-4-5', openai: 'gpt-4o-mini' }[provider] || '';
    if (url.pathname.endsWith('/health')) return json({ ok: !!provider, provider, model }, 200, cors);
    if (req.method !== 'POST' || !url.pathname.endsWith('/chat')) return json({ error: 'not found' }, 404, cors);
    if (!okOrigin) return json({ error: 'origin not allowed' }, 403, cors);
    if (!provider) return json({ error: 'no API key configured on the worker' }, 500, cors);
    const raw = await req.text();
    if (raw.length > 400000) return json({ error: 'request too large' }, 413, cors);
    let body;
    try { body = JSON.parse(raw); } catch (e) { return json({ error: 'invalid JSON' }, 400, cors); }
    const system = String(body.system || '').slice(0, 24000);
    const messages = (Array.isArray(body.messages) ? body.messages : []).slice(-12).map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
    if (!messages.length) return json({ error: 'no messages' }, 400, cors);
    let upstream, pick;
    try {
      if (provider === 'gemini') {
        upstream = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':streamGenerateContent?alt=sse', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: parts(m.content).map((p) => p.type === 'image' ? { inline_data: { mime_type: p.mime, data: p.b64 } } : { text: p.text }) })), generationConfig: { temperature: 0.4, maxOutputTokens: 4096 } }),
        });
        pick = (j) => ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || '').join('');
      } else if (provider === 'anthropic') {
        upstream = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
          body: JSON.stringify({ model, max_tokens: 4096, system, stream: true, messages: messages.map((m) => ({ role: m.role, content: parts(m.content).map((p) => p.type === 'image' ? { type: 'image', source: { type: 'base64', media_type: p.mime, data: p.b64 } } : { type: 'text', text: p.text }) })) }),
        });
        pick = (j) => (j.type === 'content_block_delta' && j.delta && j.delta.text) || '';
      } else {
        const base = String(env.OPENAI_BASE || 'https://api.openai.com/v1').replace(/\/$/, '');
        upstream = await fetch(base + '/chat/completions', {
          method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + env.OPENAI_API_KEY },
          body: JSON.stringify({ model, stream: true, temperature: 0.4, messages: [{ role: 'system', content: system }].concat(messages.map((m) => ({ role: m.role, content: typeof m.content === 'string' ? m.content : parts(m.content).map((p) => p.type === 'image' ? { type: 'image_url', image_url: { url: 'data:' + p.mime + ';base64,' + p.b64 } } : { type: 'text', text: p.text }) }))) }),
        });
        pick = (j) => (((j.choices || [])[0] || {}).delta || {}).content || '';
      }
    } catch (e) { return json({ error: 'upstream unreachable: ' + e.message }, 502, cors); }
    if (!upstream.ok) return json({ error: provider + ' ' + upstream.status + ': ' + (await upstream.text()).slice(0, 400) }, 502, cors);
    const enc = new TextEncoder(), dec = new TextDecoder();
    let buf = '';
    const ts = new TransformStream({
      transform(chunk, ctl) {
        buf += dec.decode(chunk, { stream: true });
        const lines = buf.split(/\r?\n/); buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
          try { const text = pick(JSON.parse(d)); if (text) ctl.enqueue(enc.encode('data: ' + JSON.stringify({ delta: text }) + '\n\n')); } catch (e) { /* ignore keep-alives */ }
        }
      },
      flush(ctl) { ctl.enqueue(enc.encode('data: [DONE]\n\n')); },
    });
    return new Response(upstream.body.pipeThrough(ts), { headers: Object.assign({ 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-model': provider + ' · ' + model }, cors) });
  },
};
function parts(c) {
  if (typeof c === 'string') return [{ type: 'text', text: c.slice(0, 30000) }];
  return (Array.isArray(c) ? c : []).filter((p) => p && (p.type === 'text' || (p.type === 'image' && /^image\/(png|jpeg|webp|gif)$/.test(p.mime || '') && String(p.b64 || '').length < 300000)))
    .map((p) => p.type === 'text' ? { type: 'text', text: String(p.text || '').slice(0, 30000) } : p);
}
function json(o, status, headers) { return new Response(JSON.stringify(o), { status, headers: Object.assign({ 'content-type': 'application/json' }, headers) }); }
