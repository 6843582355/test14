import { CreateMLCEngine, prebuiltAppConfig } from '@mlc-ai/web-llm';
import { Wllama } from '@wllama/wllama';
import WasmFromCDN from '@wllama/wllama/esm/wasm-from-cdn.js';

let mlcEngine = null;
let mlcModelId = null;
let llamaEngine = null;
let llamaModelName = null;

export function listWebLLMModels() {
  return (prebuiltAppConfig?.model_list || []).map((item) => ({
    id: item.model_id,
    title: item.model_id,
    vram: item.vram_required_MB,
    lowResource: Boolean(item.low_resource_required),
    type: item.model_type,
    source: item.model
  })).sort((a, b) => (a.vram || 999999) - (b.vram || 999999));
}

export function classifyModel(model) {
  const id = (model.id || '').toLowerCase();
  const tags = [];
  if (model.lowResource || (model.vram && model.vram < 1800)) tags.push('Low memory');
  if (/coder|code|starcoder|deepseek/.test(id)) tags.push('Code');
  if (/reason|r1|qwq/.test(id)) tags.push('Reasoning');
  if (/vision|llava|vl|gemma3|qwen.*vl/.test(id)) tags.push('Vision');
  if (/hermes|neural|abliterated|dolphin|uncensored/.test(id)) tags.push('Unfiltered-tuned');
  if (!tags.length) tags.push('General');
  return tags;
}

export async function loadWebLLM(modelId, onProgress = () => {}) {
  if (mlcEngine && mlcModelId === modelId) return mlcEngine;
  // Avoid keeping two heavyweight model runtimes resident on low-memory devices.
  if (llamaEngine) {
    try { await llamaEngine.exit(); } catch { /* release best-effort */ }
    llamaEngine = null;
    llamaModelName = null;
  }
  if (mlcEngine) {
    await mlcEngine.unload();
    mlcEngine = null;
    mlcModelId = null;
  }
  mlcEngine = await CreateMLCEngine(modelId, {
    initProgressCallback: (report) => onProgress(report?.text || report?.progress || 'Loading model…'),
    logLevel: 'WARN'
  });
  mlcModelId = modelId;
  return mlcEngine;
}

export function isWebLLMLoaded(modelId) {
  return Boolean(mlcEngine && mlcModelId === modelId);
}

export async function loadGGUFFile(file, onProgress = () => {}) {
  if (mlcEngine) {
    await mlcEngine.unload();
    mlcEngine = null;
    mlcModelId = null;
  }
  if (llamaEngine) {
    try { await llamaEngine.exit(); } catch { /* release best-effort */ }
    llamaEngine = null;
  }
  const engine = new Wllama(WasmFromCDN, { logger: { debug() {}, log() {}, warn: console.warn, error: console.error } });
  await engine.loadModel([file], {
    n_ctx: 4096,
    n_batch: 256,
    n_threads: Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2))),
    progressCallback: ({ loaded, total }) => onProgress(total ? `Loading GGUF ${Math.round(loaded / total * 100)}%` : 'Loading GGUF…')
  });
  llamaEngine = engine;
  llamaModelName = file.name;
  return engine;
}

export async function loadPresetGGUF({ repo, file, label }, onProgress = () => {}) {
  if (mlcEngine) {
    await mlcEngine.unload();
    mlcEngine = null;
    mlcModelId = null;
  }
  if (llamaEngine) {
    try { await llamaEngine.exit(); } catch { /* release best-effort */ }
    llamaEngine = null;
  }
  const engine = new Wllama(WasmFromCDN, { logger: { debug() {}, log() {}, warn: console.warn, error: console.error } });
  await engine.loadModelFromHF({ repo, file }, {
    n_ctx: 4096,
    n_batch: 256,
    n_threads: Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2))),
    progressCallback: ({ loaded, total }) => onProgress(total ? `Downloading ${Math.round(loaded / total * 100)}%` : 'Downloading GGUF…')
  });
  llamaEngine = engine;
  llamaModelName = label;
  return engine;
}

export function getLoadedLlamaName() { return llamaModelName; }
export function hasLlamaEngine() { return Boolean(llamaEngine); }

export async function generateWithEngine({ engineType, modelId, messages, onToken, maxTokens = 1024, temperature = 0.7 }) {
  if (engineType === 'gguf') {
    if (!llamaEngine) throw new Error('Load a GGUF model first.');
    const response = await llamaEngine.createChatCompletion({
      messages,
      max_tokens: maxTokens,
      temperature,
      top_p: 0.9
    });
    const text = response?.choices?.[0]?.message?.content || '';
    onToken?.(text);
    return text;
  }
  const engine = await loadWebLLM(modelId);
  const stream = await engine.chat.completions.create({
    messages,
    stream: true,
    temperature,
    max_tokens: maxTokens
  });
  let finalText = '';
  for await (const chunk of stream) {
    const token = chunk?.choices?.[0]?.delta?.content || '';
    if (token) {
      finalText += token;
      onToken?.(token);
    }
  }
  return finalText;
}

export async function unloadAllEngines() {
  if (mlcEngine) { await mlcEngine.unload(); mlcEngine = null; mlcModelId = null; }
  if (llamaEngine) { await llamaEngine.exit(); llamaEngine = null; llamaModelName = null; }
}
