/* Public, non-secret settings. NEVER put API keys here — this file is public on GitHub Pages.
 * Learners can paste their own key in 設定 → AI 師傅 (stored only in their browser), or the site owner can deploy
 * tools/cloudflare-worker/ai-proxy.js and set aiProxyUrl so everyone gets answers without seeing the key. */
window.OSS_CONFIG = {
  siteName: '開源應用學院 · Open-Source Apps Academy',
  version: '2.1.0',
  // Optional: Cloudflare Worker AI proxy (see docs/AI_TUTOR_ZH.md). Example: 'https://oss-academy-ai.<you>.workers.dev'
  aiProxyUrl: '',
  // Optional: the Python backend (server/server.py) if you run one somewhere (RAG over documents + key on server).
  backendUrl: '',
  // GitHub repository of this site (used by the "edit / report" links and the publish guide)
  siteRepo: 'https://github.com/kuonanhong/OpenSource-Apps-Academy',
  // AI providers callable directly from the browser with the learner's own key (all support CORS).
  providers: {
    gemini: { label: 'Google Gemini', model: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey', free: true },
    openai: { label: 'OpenAI', model: 'gpt-4o-mini', base: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys' },
    anthropic: { label: 'Anthropic Claude', model: 'claude-sonnet-4-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
    openrouter: { label: 'OpenRouter (many free models)', model: 'meta-llama/llama-3.3-70b-instruct:free', base: 'https://openrouter.ai/api/v1', keyUrl: 'https://openrouter.ai/keys', free: true },
    groq: { label: 'Groq', model: 'llama-3.3-70b-versatile', base: 'https://api.groq.com/openai/v1', keyUrl: 'https://console.groq.com/keys', free: true },
    deepseek: { label: 'DeepSeek', model: 'deepseek-chat', base: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys' },
    mistral: { label: 'Mistral', model: 'mistral-small-latest', base: 'https://api.mistral.ai/v1', keyUrl: 'https://console.mistral.ai/api-keys' },
    ollama: { label: 'Ollama (this computer, free)', model: 'qwen3:4b', base: 'http://localhost:11434/v1', noKey: true },
    custom: { label: 'Custom OpenAI-compatible', model: '', base: '' }
  },
  webllmModels: [
    { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 1.5B · WebGPU (~1 GB)' },
    { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', label: 'Qwen2.5 0.5B · WebGPU (~400 MB)' },
    { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 1B · WebGPU (~700 MB)' }
  ],
  ggufModels: [
    { id: 'qwen25-05b', label: 'Qwen2.5 0.5B Instruct · Q4_K_M (491 MB, CPU)', url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf', local: 'models/qwen2.5-0.5b-instruct-q4_k_m.gguf' },
    { id: 'qwen3-06b', label: 'Qwen3 0.6B · Q8_0 (639 MB, CPU)', url: 'https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q8_0.gguf', local: 'models/Qwen3-0.6B-Q8_0.gguf' }
  ],
  // Optional: where you uploaded your own weights (bash academy.sh models-upload) — e.g. 'https://huggingface.co/<you>/oss-academy-models/resolve/main/'
  modelMirror: '',
  cdn: {
    webllm: 'https://esm.run/@mlc-ai/web-llm@0.2.79',
    transformers: 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2',
    kokoro: 'https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/+esm',
    tesseract: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js',
    ffmpeg: 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/index.js/+esm',
    ffmpegWorker: 'https://cdn.jsdelivr.net/npm/@ffmpeg/ffmpeg@0.12.15/dist/esm/worker.js/+esm',
    ffmpegUtil: 'https://cdn.jsdelivr.net/npm/@ffmpeg/util@0.12.2/dist/esm/index.js/+esm',
    ffmpegCore: 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm',
    pyodide: 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/',
    sqljs: 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/',
    pdfjs: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs',
    pdfjsWorker: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs',
    mermaid: 'https://cdn.jsdelivr.net/npm/mermaid@11.6.0/dist/mermaid.esm.min.mjs',
    three: 'https://cdn.jsdelivr.net/npm/three@0.176.0/build/three.module.js',
    threeAddons: 'https://cdn.jsdelivr.net/npm/three@0.176.0/examples/jsm/',
    marked: 'https://cdn.jsdelivr.net/npm/marked@15.0.11/lib/marked.umd.js',
    dompurify: 'https://cdn.jsdelivr.net/npm/dompurify@3.2.5/dist/purify.min.js',
    katex: 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js',
    katexCss: 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css',
    echarts: 'https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js',
    leaflet: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    leafletCss: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    hls: 'https://cdn.jsdelivr.net/npm/hls.js@1.6.2/dist/hls.min.js',
    pptxgen: 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js',
    monaco: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs',
    univerBase: 'https://unpkg.com',
    shaders: 'https://esm.sh/@paper-design/shaders@0.0.72',
    excalidraw: 'https://esm.sh/@excalidraw/excalidraw@0.18.0?deps=react@18.3.1,react-dom@18.3.1',
    excalidrawCss: 'https://esm.sh/@excalidraw/excalidraw@0.18.0/index.css',
    react: 'https://esm.sh/react@18.3.1',
    reactDom: 'https://esm.sh/react-dom@18.3.1/client',
    tldraw: 'https://esm.sh/tldraw@3.13.1?deps=react@18.3.1,react-dom@18.3.1',
    tldrawCss: 'https://esm.sh/tldraw@3.13.1/tldraw.css',
    mediapipe: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/vision_bundle.mjs',
    mediapipeWasm: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21/wasm',
    opencv: 'https://docs.opencv.org/4.10.0/opencv.js',
    jspdf: 'https://cdn.jsdelivr.net/npm/jspdf@3.0.1/dist/jspdf.umd.min.js',
    jszip: 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
  }
};
