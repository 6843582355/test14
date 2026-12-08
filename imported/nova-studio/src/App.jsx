import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, ArrowRight, Box, Boxes, Braces, Check, ChevronRight, Code2, Cpu,
  Download, File, FileCode2, FileImage, FileText, Film, Folder, FolderOpen, Gauge,
  Globe2, HardDrive, Image as ImageIcon, Info, Layers3, LoaderCircle, Lock,
  MessageSquare, Monitor, PanelLeftClose, PanelLeftOpen, Paperclip, Play, Plus,
  RefreshCw, Search, Send, ShieldCheck, Sparkles, Trash2, Upload, WandSparkles, X, Zap
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import {
  classifyModel, generateWithEngine, hasLlamaEngine,
  listWebLLMModels, loadGGUFFile, loadPresetGGUF, loadWebLLM
} from './llm.js';
import { deleteAsset, downloadBlob, formatBytes, getAsset, getSetting, isTextLike, listAssets, putAsset, putSetting } from './db.js';

const NAV_ITEMS = [
  { id: 'chat', label: 'Chat', icon: MessageSquare, group: 'Workspace' },
  { id: 'code', label: 'Code', icon: Code2, group: 'Workspace' },
  { id: 'image', label: 'Image', icon: ImageIcon, group: 'Create' },
  { id: 'video', label: 'Video', icon: Film, group: 'Create' },
  { id: 'three', label: '3D Studio', icon: Box, group: 'Create' },
  { id: 'files', label: 'Files', icon: Folder, group: 'Workspace' },
  { id: 'models', label: 'Model library', icon: Layers3, group: 'System' },
  { id: 'cloud', label: 'Cloud', icon: Globe2, group: 'System' }
];

const GGUF_PRESETS = [
  {
    id: 'smollm2-360m', label: 'SmolLM2 360M Instruct · Q4_K_M', family: 'Ultra-light', size: '≈271 MB',
    note: 'Tiny general assistant candidate for very limited RAM. Quality and reasoning are correspondingly limited.',
    repo: 'tensorblock/SmolLM2-360M-Instruct-GGUF', file: 'SmolLM2-360M-Instruct-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tensorblock/SmolLM2-360M-Instruct-GGUF'
  },
  {
    id: 'qwen-05b-abliterated', label: 'Qwen2.5 0.5B Abliterated · Q4_K_M', family: 'Abliterated', size: '≈491 MB',
    note: 'Small instruction model with reduced refusal tuning. A lightweight experimental choice, not a quality frontier model.',
    repo: 'tinyopsec/Qwen2.5-0.5B-abliterated-GGUF', file: 'model-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tinyopsec/Qwen2.5-0.5B-abliterated-GGUF'
  },
  {
    id: 'qwen-coder-05b', label: 'Qwen2.5 Coder 0.5B · Q4_K_M', family: 'Coding', size: '≈398 MB',
    note: 'Small code-oriented model for simple edits, snippets, and explanations. Not a substitute for larger coding models.',
    repo: 'second-state/Qwen2.5-Coder-0.5B-Instruct-GGUF', file: 'Qwen2.5-Coder-0.5B-Instruct-Q4_K_M.gguf',
    hub: 'https://huggingface.co/second-state/Qwen2.5-Coder-0.5B-Instruct-GGUF'
  },
  {
    id: 'tinyllama-11b', label: 'TinyLlama 1.1B Chat · Q4_K_M', family: 'General', size: '≈622 MB',
    note: 'Compact general chat model. Older and weaker than newer instruction models, but modest in size.',
    repo: 'tensorblock/TinyLlama-1.1B-Chat-v1.0-GGUF', file: 'TinyLlama-1.1B-Chat-v1.0-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tensorblock/TinyLlama-1.1B-Chat-v1.0-GGUF'
  },
  {
    id: 'llama32-1b', label: 'Llama 3.2 1B Instruct · Q4_K_M', family: 'General', size: '≈808 MB',
    note: 'Compact general-purpose instruction model. Requires a browser/device with enough available memory.',
    repo: 'tensorblock/Llama-3.2-1B-Instruct-GGUF', file: 'Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tensorblock/Llama-3.2-1B-Instruct-GGUF'
  },
  {
    id: 'qwen-15b', label: 'Qwen2.5 1.5B Instruct · Q4_K_M', family: 'General', size: '≈986 MB',
    note: 'A more capable small assistant than sub-1B options; still limited for complex software engineering.',
    repo: 'tensorblock/Qwen2.5-1.5B-Instruct-GGUF', file: 'Qwen2.5-1.5B-Instruct-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tensorblock/Qwen2.5-1.5B-Instruct-GGUF'
  },
  {
    id: 'qwen-coder-15b', label: 'Qwen2.5 Coder 1.5B · Q4_K_M', family: 'Coding', size: '≈986 MB',
    note: 'Small dedicated coding model. Better suited to code tasks than tiny general models, but still has a small capacity.',
    repo: 'tensorblock/Qwen2.5-Coder-1.5B-Instruct-GGUF', file: 'Qwen2.5-Coder-1.5B-Instruct-Q4_K_M.gguf',
    hub: 'https://huggingface.co/tensorblock/Qwen2.5-Coder-1.5B-Instruct-GGUF'
  },
  {
    id: 'qwen-15b-abliterated', label: 'Qwen2.5 1.5B Abliterated · Q4_K_M', family: 'Abliterated', size: '≈986 MB',
    note: 'A larger instruction model with reduced refusal tuning. Expect slower CPU inference and higher memory use.',
    repo: 'EEU/EEU-Qwen2.5-1.5B-Instruct-abliterated', file: 'Qwen2.5-1.5B-Instruct-abliterated-Q4_K_M.gguf',
    hub: 'https://huggingface.co/EEU/EEU-Qwen2.5-1.5B-Instruct-abliterated'
  }
];

const IMAGE_MODELS = [
  { id: 'sd-turbo', name: 'SD-Turbo', type: 'Fast diffusion', details: '512×512 · WebGPU required · distilled Stable Diffusion 2.1', vram: 'GPU memory required', badge: 'Fastest' },
  { id: 'janus-pro-1b', name: 'Janus-Pro-1B', type: 'Autoregressive multimodal', details: 'Prompt-only image generation · WebGPU only · about 1B parameters', vram: 'Heavier' }
];

const VIDEO_MODEL = {
  name: 'Text-to-Video Zero (WebGPU)',
  url: 'https://webgpu-video-diffusion.github.io/',
  details: 'Research implementation · eight frames · browser WebGPU · upstream demo opens separately'
};

const DEFAULT_CHAT = [
  { role: 'assistant', content: 'Welcome to NOVA. Choose a local model, load it into your browser, and start working. Your conversations and files stay in this browser profile.' }
];

function readJson(key, fallback) {
  try { const parsed = JSON.parse(localStorage.getItem(key)); return parsed ?? fallback; }
  catch { return fallback; }
}

function useLocalState(key, initial) {
  const [value, setValue] = useState(() => readJson(key, initial));
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* browser storage may be full */ } }, [key, value]);
  return [value, setValue];
}

function useIndexedState(key, initial) {
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getSetting(key)
      .then((saved) => { if (!cancelled && saved !== null) setValue(saved); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [key]);
  useEffect(() => {
    if (!ready) return undefined;
    const timer = window.setTimeout(() => { putSetting(key, value).catch(() => {}); }, 300);
    return () => window.clearTimeout(timer);
  }, [key, value, ready]);
  return [value, setValue];
}

function safeText(value) {
  return String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
}

function extFromName(name = '') {
  return name.includes('.') ? name.split('.').pop().toLowerCase() : '';
}

function TabHeading({ eyebrow, title, description, right }) {
  return <div className="page-heading">
    <div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>
    {right && <div className="heading-right">{right}</div>}
  </div>;
}

function EmptyPanel({ icon: Icon = Sparkles, title, text, action }) {
  return <div className="empty-panel"><div className="empty-icon"><Icon size={22} /></div><h3>{title}</h3><p>{text}</p>{action}</div>;
}

function StatusDot({ tone = 'muted' }) { return <span className={`status-dot ${tone}`} />; }

export default function App() {
  const [activeView, setActiveView] = useState('chat');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [assets, setAssets] = useState([]);
  const [assetError, setAssetError] = useState('');
  const [deviceInfo, setDeviceInfo] = useState({ webgpu: false, isolated: false, cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || null, storage: null });
  const [engineType, setEngineType] = useLocalState('nova-engine-type', 'webllm');
  const [selectedModel, setSelectedModel] = useLocalState('nova-selected-model', '');
  const [selectedPreset, setSelectedPreset] = useState(GGUF_PRESETS[0].id);
  const [modelSearch, setModelSearch] = useState('');
  const [engineStatus, setEngineStatus] = useState('No model loaded');
  const [engineTone, setEngineTone] = useState('muted');
  const [modelLoading, setModelLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState('');
  const [globalError, setGlobalError] = useState('');
  const [modelNotice, setModelNotice] = useState('');
  const [chatMessages, setChatMessages] = useIndexedState('chat-messages', DEFAULT_CHAT);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatContext, setChatContext] = useState([]);
  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const ggufInputRef = useRef(null);

  const webModels = useMemo(() => listWebLLMModels(), []);
  const filteredModels = useMemo(() => webModels.filter((model) => {
    const tags = classifyModel(model).join(' ');
    return `${model.title} ${tags}`.toLowerCase().includes(modelSearch.toLowerCase());
  }), [webModels, modelSearch]);

  const refreshAssets = useCallback(async () => {
    try { setAssets(await listAssets()); setAssetError(''); }
    catch (error) { setAssetError(error?.message || 'Browser file storage is unavailable.'); }
  }, []);

  useEffect(() => {
    refreshAssets();
    setDeviceInfo((old) => ({ ...old, webgpu: Boolean(navigator.gpu), isolated: Boolean(window.crossOriginIsolated) }));
    if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((result) => setDeviceInfo((old) => ({ ...old, storage: result }))).catch(() => {});
    }
  }, [refreshAssets]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [chatMessages, activeView]);

  useEffect(() => {
    if (!selectedModel && webModels.length) {
      const small = webModels.find((model) => model.lowResource && /1B|1\.5B|0\.5B/i.test(model.id)) || webModels[0];
      setSelectedModel(small.id);
    }
  }, [selectedModel, webModels, setSelectedModel]);

  const saveAsset = useCallback(async (asset) => {
    const saved = await putAsset(asset);
    await refreshAssets();
    return saved;
  }, [refreshAssets]);

  const handleFiles = useCallback(async (fileList, source = 'upload') => {
    const list = Array.from(fileList || []);
    if (!list.length) return [];
    try {
      const saved = [];
      for (const file of list) {
        saved.push(await putAsset({ name: file.name || 'upload.bin', type: file.type || 'application/octet-stream', size: file.size, blob: file, source }));
      }
      await refreshAssets();
      setModelNotice(`${saved.length} file${saved.length === 1 ? '' : 's'} saved in this browser.`);
      return saved;
    } catch (error) {
      setAssetError(`${error?.message || 'Storage failed.'} Your browser may have reached its local storage quota.`);
      return [];
    }
  }, [refreshAssets]);

  const loadCurrentModel = async () => {
    setGlobalError(''); setModelNotice(''); setModelLoading(true);
    try {
      if (engineType === 'webllm') {
        if (!selectedModel) throw new Error('Choose a WebLLM model first.');
        setEngineStatus('Loading browser model'); setEngineTone('loading');
        await loadWebLLM(selectedModel, (message) => setLoadProgress(String(message)));
        setEngineStatus('WebLLM ready'); setEngineTone('ready'); setLoadProgress('Model loaded into browser memory.');
      } else {
        if (hasLlamaEngine()) setEngineStatus('Replacing GGUF model');
        const preset = GGUF_PRESETS.find((entry) => entry.id === selectedPreset);
        if (preset) {
          setEngineStatus('Downloading GGUF model'); setEngineTone('loading');
          await loadPresetGGUF(preset, setLoadProgress);
        } else {
          throw new Error('Choose a listed GGUF model or import your own .gguf file.');
        }
        setEngineStatus('GGUF ready'); setEngineTone('ready'); setLoadProgress('GGUF model loaded in browser memory.');
      }
    } catch (error) {
      setEngineStatus('Model load failed'); setEngineTone('error');
      setGlobalError(error?.message || 'Could not load the selected model.');
      return false;
    } finally { setModelLoading(false); }
    return true;
  };

  const handleGGUFFile = async (file) => {
    if (!file) return;
    setEngineType('gguf'); setGlobalError(''); setModelLoading(true); setEngineTone('loading');
    try {
      setEngineStatus(`Loading ${file.name}`);
      await loadGGUFFile(file, setLoadProgress);
      setEngineStatus('GGUF ready'); setEngineTone('ready'); setModelNotice(`Loaded ${file.name} from this device. The model file was not uploaded to Render.`);
    } catch (error) {
      setEngineStatus('GGUF load failed'); setEngineTone('error'); setGlobalError(error?.message || 'Could not load this GGUF file.');
    } finally { setModelLoading(false); }
  };

  const readContextText = async (ids) => {
    const sections = [];
    for (const id of ids) {
      const asset = await getAsset(id);
      if (!asset || !isTextLike(asset)) continue;
      try {
        const content = await asset.blob.text();
        sections.push(`\n--- BEGIN FILE: ${asset.name} ---\n${content}\n--- END FILE: ${asset.name} ---`);
      } catch { /* skip unreadable text file */ }
    }
    return sections.join('\n');
  };

  const sendChat = async (event) => {
    event?.preventDefault();
    if (!chatInput.trim() || chatBusy) return;
    if (engineType === 'gguf' && !hasLlamaEngine()) { setGlobalError('Load a GGUF model first.'); return; }
    if (engineType === 'webllm') {
      try {
        if (!selectedModel) throw new Error('Choose a model first.');
        if (engineStatus !== 'WebLLM ready') {
          const loaded = await loadCurrentModel();
          if (!loaded) return;
        }
      } catch { return; }
    }
    const userText = chatInput;
    const contextText = await readContextText(chatContext);
    const userMessage = { role: 'user', content: userText, files: chatContext.map((id) => assets.find((item) => item.id === id)?.name).filter(Boolean) };
    const updated = [...chatMessages, userMessage];
    setChatMessages(updated);
    setChatInput(''); setChatBusy(true); setGlobalError('');
    const assistantIndex = updated.length;
    setChatMessages([...updated, { role: 'assistant', content: '' }]);
    const messages = [
      { role: 'system', content: 'You are NOVA, a capable helpful assistant. Be clear, accurate, and practical. When writing code, provide complete working code, explain assumptions, and avoid inventing libraries or APIs. User-provided file context follows in the user message when available.' },
      ...updated.slice(1, -1).map((message) => ({ role: message.role, content: safeText(message.content) + (message.role === 'user' && message.files?.length ? `\nAttached files: ${message.files.join(', ')}` : '') })),
      { role: 'user', content: `${userText}${contextText ? `\n\nUse the following attached file content as reference:\n${contextText}` : ''}` }
    ];
    try {
      await generateWithEngine({
        engineType, modelId: selectedModel, messages, maxTokens: 4096,
        onToken: (token) => setChatMessages((current) => current.map((message, index) => index === assistantIndex ? { ...message, content: message.content + token } : message))
      });
    } catch (error) {
      setChatMessages((current) => current.map((message, index) => index === assistantIndex ? { ...message, content: `Model error: ${error?.message || 'Generation failed.'}` } : message));
    } finally { setChatBusy(false); }
  };

  const sendCodePrompt = async ({ prompt, sourceText = '', sourceName = 'source file', outputCallback }) => {
    if (engineType === 'gguf' && !hasLlamaEngine()) throw new Error('Load a GGUF model first.');
    if (engineType === 'webllm' && engineStatus !== 'WebLLM ready') {
      const loaded = await loadCurrentModel();
      if (!loaded) throw new Error('The selected browser model could not be loaded. See the status message above.');
    }
    const system = 'You are an expert senior software engineer. Write correct, complete code. Follow the requested language and project constraints. Do not invent dependencies. If asked to edit an existing file, return the full replacement file, not fragments. Avoid explanations outside code unless they are necessary. Never omit code with ellipses.';
    const user = sourceText
      ? `${prompt}\n\nEdit this file (${sourceName}) and return the complete updated file:\n\n${sourceText}`
      : prompt;
    let output = '';
    await generateWithEngine({
      engineType, modelId: selectedModel,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      maxTokens: 4096,
      onToken: (token) => { output += token; outputCallback?.(output); }
    });
    return output;
  };

  const deleteFile = async (id) => {
    try { await deleteAsset(id); await refreshAssets(); }
    catch (error) { setAssetError(error?.message || 'Could not delete the file.'); }
  };

  const clearChat = () => {
    setChatMessages(DEFAULT_CHAT);
    setChatContext([]);
  };

  const nav = (id) => { setActiveView(id); setGlobalError(''); };

  return <div className={`app-shell ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="sidebar">
      <div className="brand-row">
        <div className="brand-mark"><Sparkles size={19} strokeWidth={2.2} /></div>
        {!sidebarCollapsed && <div className="brand-name">NOVA<span>STUDIO</span></div>}
        <button className="icon-button collapse-button" title="Collapse sidebar" onClick={() => setSidebarCollapsed((value) => !value)}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
      </div>
      <button className="new-workspace" onClick={() => { clearChat(); nav('chat'); }}>
        <Plus size={16} /><span>{!sidebarCollapsed && 'New conversation'}</span>
      </button>
      <div className="nav-stack">
        {['Workspace', 'Create', 'System'].map((group) => <div className="nav-group" key={group}>
          {!sidebarCollapsed && <div className="nav-label">{group}</div>}
          {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={`nav-item ${activeView === item.id ? 'active' : ''}`} onClick={() => nav(item.id)} title={sidebarCollapsed ? item.label : undefined}>
              <Icon size={17} strokeWidth={1.8} /><span>{!sidebarCollapsed && item.label}</span>{!sidebarCollapsed && item.id === 'files' && assets.length > 0 && <span className="nav-count">{assets.length}</span>}
            </button>;
          })}
        </div>)}
      </div>
      <div className="sidebar-bottom">
        <div className="local-card">
          <div className="local-card-icon"><ShieldCheck size={17} /></div>
          {!sidebarCollapsed && <div><strong>Local-first</strong><small>Models run on your device</small></div>}
        </div>
        {!sidebarCollapsed && <div className="sidebar-foot">NOVA Studio <span>v1.0</span></div>}
      </div>
    </aside>

    <main className="main-shell">
      <header className="topbar">
        <div className="topbar-left">
          <span className="breadcrumb-root">NOVA</span><ChevronRight size={14} /><span className="breadcrumb-current">{NAV_ITEMS.find((item) => item.id === activeView)?.label || 'Workspace'}</span>
        </div>
        <div className="topbar-right">
          <div className="top-status"><StatusDot tone={engineTone} /><span>{engineStatus}</span></div>
          <button className="topbar-device" onClick={() => nav('models')}><Monitor size={15} /><span>{deviceInfo.webgpu ? 'WebGPU ready' : 'WebGPU unavailable'}</span></button>
        </div>
      </header>

      {(globalError || modelNotice || assetError) && <div className={`global-banner ${globalError || assetError ? 'error' : 'notice'}`}>
        {globalError || assetError ? <AlertCircle size={16} /> : <Info size={16} />}
        <span>{globalError || assetError || modelNotice}</span>
        <button onClick={() => { setGlobalError(''); setAssetError(''); setModelNotice(''); }}><X size={15} /></button>
      </div>}

      <section className="view-area">
        {activeView === 'chat' && <ChatView
          messages={chatMessages} input={chatInput} setInput={setChatInput} onSend={sendChat} busy={chatBusy}
          assets={assets} contextIds={chatContext} setContextIds={setChatContext} onUpload={() => fileInputRef.current?.click()}
          modelControls={<ModelControls engineType={engineType} setEngineType={setEngineType} selectedModel={selectedModel} setSelectedModel={setSelectedModel} models={webModels} selectedPreset={selectedPreset} setSelectedPreset={setSelectedPreset} onLoad={loadCurrentModel} loading={modelLoading} progress={loadProgress} ggufInputRef={ggufInputRef} onGGUFFile={handleGGUFFile} engineStatus={engineStatus} />}
          onClear={clearChat} chatEndRef={chatEndRef}
        />}
        {activeView === 'code' && <CodeView
          assets={assets} modelControls={<ModelControls engineType={engineType} setEngineType={setEngineType} selectedModel={selectedModel} setSelectedModel={setSelectedModel} models={webModels} selectedPreset={selectedPreset} setSelectedPreset={setSelectedPreset} onLoad={loadCurrentModel} loading={modelLoading} progress={loadProgress} ggufInputRef={ggufInputRef} onGGUFFile={handleGGUFFile} engineStatus={engineStatus} />}
          onGenerate={sendCodePrompt} onSave={saveAsset} onRefresh={refreshAssets} />}
        {activeView === 'image' && <ImageView onSave={saveAsset} />}
        {activeView === 'video' && <VideoView assets={assets} onSave={saveAsset} onRefresh={refreshAssets} />}
        {activeView === 'three' && <ThreeView onSave={saveAsset} assets={assets} />}
        {activeView === 'files' && <FilesView assets={assets} onUpload={() => fileInputRef.current?.click()} onDelete={deleteFile} onDownload={async (asset) => { const full = await getAsset(asset.id); if (full) downloadBlob(full.blob, full.name); }} />}
        {activeView === 'models' && <ModelsView models={webModels} filteredModels={filteredModels} search={modelSearch} setSearch={setModelSearch} engineType={engineType} setEngineType={setEngineType} selectedModel={selectedModel} setSelectedModel={setSelectedModel} selectedPreset={selectedPreset} setSelectedPreset={setSelectedPreset} onLoad={loadCurrentModel} loading={modelLoading} progress={loadProgress} ggufInputRef={ggufInputRef} onGGUFFile={handleGGUFFile} deviceInfo={deviceInfo} />}
        {activeView === 'cloud' && <CloudView />}
      </section>
    </main>

    <input ref={fileInputRef} className="hidden-input" type="file" multiple onChange={async (event) => { const saved = await handleFiles(event.target.files); if (activeView === 'chat') setChatContext((old) => [...new Set([...old, ...saved.filter((file) => isTextLike(file)).map((file) => file.id)])]); event.target.value = ''; }} />
    <input ref={ggufInputRef} className="hidden-input" type="file" accept=".gguf,.gguf2,.ggml" onChange={(event) => { handleGGUFFile(event.target.files?.[0]); event.target.value = ''; }} />
  </div>;
}

function ModelControls({ engineType, setEngineType, selectedModel, setSelectedModel, models, selectedPreset, setSelectedPreset, onLoad, loading, progress, ggufInputRef, onGGUFFile, engineStatus }) {
  return <div className="model-controls">
    <div className="model-control-top">
      <div className="engine-switch">
        <button className={engineType === 'webllm' ? 'selected' : ''} onClick={() => setEngineType('webllm')}>WebLLM</button>
        <button className={engineType === 'gguf' ? 'selected' : ''} onClick={() => setEngineType('gguf')}>GGUF</button>
      </div>
      {engineType === 'webllm' ? <select aria-label="Choose local model" value={selectedModel} onChange={(event) => setSelectedModel(event.target.value)}>
        <option value="">Select a browser model</option>
        {models.map((model) => <option value={model.id} key={model.id}>{model.id} {model.lowResource ? '· Low memory' : ''}{model.vram ? ` · ${Math.round(model.vram)} MB VRAM` : ''}</option>)}
      </select> : <select aria-label="Choose GGUF model" value={selectedPreset} onChange={(event) => setSelectedPreset(event.target.value)}>
        {GGUF_PRESETS.map((preset) => <option value={preset.id} key={preset.id}>{preset.label}</option>)}
      </select>}
      <button className="btn btn-primary btn-small" onClick={onLoad} disabled={loading}>{loading ? <LoaderCircle className="spin" size={14} /> : <Zap size={14} />}{loading ? 'Loading' : 'Load model'}</button>
    </div>
    <div className="model-control-foot">
      <span>{engineType === 'webllm' ? `${models.length} precompiled local models` : 'GGUF / abliterated / custom local'}</span>
      {engineType === 'gguf' && <button className="text-action" onClick={() => ggufInputRef.current?.click()}><Upload size={13} /> Import .gguf</button>}
      {progress && <span className="progress-text">{progress}</span>}
    </div>
  </div>;
}

function ChatView({ messages, input, setInput, onSend, busy, assets, contextIds, setContextIds, onUpload, modelControls, onClear, chatEndRef }) {
  const [showFiles, setShowFiles] = useState(false);
  const textAssets = assets.filter(isTextLike);
  return <div className="chat-layout">
    <div className="chat-topline">
      <div><div className="eyebrow">PRIVATE WORKSPACE</div><h1>Chat</h1></div>
      <div className="chat-top-actions"><button className="btn btn-ghost btn-small" onClick={() => setShowFiles((value) => !value)}><Paperclip size={14} /> Files {contextIds.length ? `(${contextIds.length})` : ''}</button><button className="icon-button" title="Clear conversation" onClick={onClear}><RefreshCw size={16} /></button></div>
    </div>
    {modelControls}
    {showFiles && <div className="file-context-panel">
      <div className="file-context-head"><div><strong>Text context</strong><small>Selected text/code files are appended to your next prompt.</small></div><button className="text-action" onClick={onUpload}><Upload size={14} /> Upload files</button></div>
      {textAssets.length ? <div className="context-file-list">{textAssets.map((asset) => <label key={asset.id} className="context-file"><input type="checkbox" checked={contextIds.includes(asset.id)} onChange={(event) => setContextIds((current) => event.target.checked ? [...current, asset.id] : current.filter((id) => id !== asset.id))} /><FileText size={14} /><span>{asset.name}</span><small>{formatBytes(asset.size)}</small></label>)}</div> : <div className="small-muted">No text files saved yet. Upload files to add them to the local workspace.</div>}
      {assets.some((asset) => !isTextLike(asset)) && <div className="small-muted file-type-note">Other file types are stored and downloadable, but are not automatically parsed into text context.</div>}
    </div>}
    <div className="chat-scroll">
      <div className="conversation-column">
        {messages.length === 1 && <div className="chat-welcome">
          <div className="welcome-symbol"><Sparkles size={23} /></div>
          <h2>What would you like to create?</h2>
          <p>Chat, reason, draft code, explore ideas, and work with files using models that run locally in this tab.</p>
          <div className="suggestion-grid">
            {[['Build a small website','Create a responsive landing page with modern styling.'],['Explain a concept','Explain WebGPU and how local AI models use it.'],['Work with a file','Help me review or transform a text file in my workspace.']].map(([title, text]) => <button key={title} className="suggestion-card" onClick={() => setInput(text)}><span>{title}</span><ArrowRight size={14} /></button>)}
          </div>
        </div>}
        {messages.slice(messages.length === 1 ? 1 : 0).map((message, index) => <div className={`message-row ${message.role}`} key={`${index}-${message.role}`}>
          <div className={`message-avatar ${message.role}`}>{message.role === 'assistant' ? <Sparkles size={15} /> : <span>Y</span>}</div>
          <div className="message-content"><div className="message-author">{message.role === 'assistant' ? 'NOVA' : 'You'}</div><div className="message-text">{message.content ? <pre>{message.content}</pre> : <span className="typing"><i /><i /><i /></span>}</div>{message.files?.length > 0 && <div className="message-files">{message.files.map((file) => <span key={file}><FileText size={12} />{file}</span>)}</div>}</div>
        </div>)}
        {chatBusy && <div className="model-working"><LoaderCircle size={13} className="spin" /> Model is generating on this device</div>}
        <div ref={chatEndRef} />
      </div>
    </div>
    <form className="chat-composer" onSubmit={onSend}>
      <textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="Message NOVA…" rows={2} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); onSend(event); } }} />
      <div className="composer-bottom"><div className="composer-tools"><button type="button" className="composer-tool" title="Attach files" onClick={onUpload}><Paperclip size={15} /> Attach</button><span className="composer-note">No app-level prompt length cap · model context still applies</span></div><button type="submit" className="send-button" disabled={busy || !input.trim()}>{busy ? <LoaderCircle className="spin" size={16} /> : <Send size={16} />}</button></div>
    </form>
    <div className="privacy-line"><Lock size={11} /> Your prompt is sent to the model running in this browser, not to an AI API.</div>
  </div>;
}

function CodeView({ assets, modelControls, onGenerate, onSave, onRefresh }) {
  const codeFiles = assets.filter((asset) => isTextLike(asset));
  const [sourceId, setSourceId] = useState('');
  const [filename, setFilename] = useState('generated.js');
  const [prompt, setPrompt] = useState('Create a clean, responsive web page with a navigation bar, a hero section, and a modern card layout. Return a complete HTML document with embedded CSS and JavaScript.');
  const [output, setOutput] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('code');
  const [error, setError] = useState('');
  const [sourceText, setSourceText] = useState('');

  const loadSource = async (id) => {
    setSourceId(id);
    if (!id) { setSourceText(''); return; }
    const asset = await getAsset(id);
    if (!asset) { setSourceText(''); return; }
    try { setSourceText(await asset.blob.text()); setFilename(asset.name); }
    catch { setError('This file cannot be read as text.'); }
  };

  const generate = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError(''); setOutput(''); setTab('code');
    try {
      await onGenerate({ prompt, sourceText, sourceName: codeFiles.find((file) => file.id === sourceId)?.name || 'source file', outputCallback: setOutput });
    } catch (err) { setError(err?.message || 'Code generation failed.'); }
    finally { setBusy(false); }
  };

  const saveOutput = async () => {
    const name = filename.trim() || 'generated.txt';
    const type = /\.html?$/i.test(name) ? 'text/html' : /\.css$/i.test(name) ? 'text/css' : /\.json$/i.test(name) ? 'application/json' : /\.js$/i.test(name) ? 'text/javascript' : 'text/plain';
    try { await onSave({ name, type, blob: new Blob([output], { type }), source: 'generated' }); await onRefresh(); }
    catch (err) { setError(err?.message || 'Could not save output.'); }
  };

  const isHtml = /\.html?$/i.test(filename) || /^\s*<!doctype html|^\s*<html[\s>]/i.test(output);
  return <div className="standard-view">
    <TabHeading eyebrow="DEVELOPER WORKSPACE" title="Code" description="Generate, edit, preview, and export complete files with your selected local model." right={<div className="inline-meta"><StatusDot tone="ready" /> Browser-side inference</div>} />
    {modelControls}
    <div className="code-layout">
      <section className="code-prompt-panel panel">
        <div className="panel-heading"><div><Braces size={16} /><strong>Build instructions</strong></div><span className="micro-pill">LOCAL MODEL</span></div>
        <label className="field-label">What should the code do?</label>
        <textarea className="prompt-area" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Describe the feature, bug, or project…" rows={8} />
        <label className="field-label">Source file <span className="optional">optional</span></label>
        <select className="select-field" value={sourceId} onChange={(event) => loadSource(event.target.value)}>
          <option value="">No source file</option>
          {codeFiles.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}
        </select>
        {sourceText && <div className="source-summary"><FileCode2 size={14} /><span>{sourceText.length.toLocaleString()} characters loaded from the selected file</span></div>}
        <button className="btn btn-primary full-width" onClick={generate} disabled={busy || !prompt.trim()}>{busy ? <LoaderCircle className="spin" size={15} /> : <WandSparkles size={15} />}{busy ? 'Generating code…' : 'Generate code'}</button>
        <div className="code-tip"><ShieldCheck size={14} /><span>Generated previews run in a sandboxed frame. Review generated code before using it.</span></div>
        {error && <div className="inline-error"><AlertCircle size={14} />{error}</div>}
      </section>
      <section className="code-editor-panel panel">
        <div className="editor-toolbar">
          <div className="editor-tabs"><button className={tab === 'code' ? 'active' : ''} onClick={() => setTab('code')}><Code2 size={14} /> Code</button><button className={tab === 'preview' ? 'active' : ''} onClick={() => setTab('preview')} disabled={!isHtml || !output}><Play size={13} /> Preview</button></div>
          <div className="editor-actions"><input aria-label="Output filename" value={filename} onChange={(event) => setFilename(event.target.value)} /><button className="icon-button" title="Save to files" disabled={!output} onClick={saveOutput}><FolderOpen size={15} /></button><button className="icon-button" title="Download file" disabled={!output} onClick={() => downloadBlob(new Blob([output], { type: 'text/plain' }), filename || 'generated.txt')}><Download size={15} /></button></div>
        </div>
        {tab === 'preview' && isHtml && output ? <iframe className="code-preview" title="Sandboxed HTML preview" sandbox="allow-scripts" srcDoc={output} /> : <div className="code-editor-wrap"><div className="line-numbers">{(output || '// Your generated code will appear here.').split('\n').map((_, index) => <span key={index}>{index + 1}</span>)}</div><textarea className="code-output" spellCheck="false" value={output} onChange={(event) => setOutput(event.target.value)} placeholder="// Generated code will appear here…" /></div>}
        <div className="editor-status"><span>{output ? `${output.split('\n').length} lines` : 'No code generated yet'}</span><span>{output.length.toLocaleString()} chars</span></div>
      </section>
    </div>
  </div>;
}

function ImageView({ onSave }) {
  const [modelId, setModelId] = useState('sd-turbo');
  const [prompt, setPrompt] = useState('A quiet futuristic city at blue hour, cinematic lighting, detailed architecture, soft atmospheric haze');
  const [negative, setNegative] = useState('');
  const [seed, setSeed] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const clientRef = useRef(null);
  const loadedImageModel = useRef('');
  const [webgpu, setWebgpu] = useState(Boolean(navigator.gpu));

  useEffect(() => () => { if (result?.url) URL.revokeObjectURL(result.url); }, [result]);
  useEffect(() => () => { if (clientRef.current) clientRef.current.unload().catch(() => {}); }, []);

  const generate = async () => {
    if (!prompt.trim() || loading) return;
    setLoading(true); setError(''); setProgress('Preparing image runtime…');
    try {
      if (!navigator.gpu) throw new Error('WebGPU is not available in this browser. Use a current Chrome or Edge browser with compatible graphics drivers.');
      if (!clientRef.current) {
        const { Txt2ImgWorkerClient } = await import('web-txt2img');
        clientRef.current = Txt2ImgWorkerClient.createDefault();
      }
      const client = clientRef.current;
      const capabilities = await client.detect();
      setWebgpu(Boolean(capabilities.webgpu));
      if (!capabilities.webgpu) throw new Error('This image model requires WebGPU. The runtime did not detect a working WebGPU device.');
      if (loadedImageModel.current !== modelId) {
        if (loadedImageModel.current) await client.unload();
        setProgress(`Loading ${modelId} weights…`);
        const loaded = await client.load(modelId, { backendPreference: ['webgpu'] }, (event) => setProgress(event.message || `Loading model ${event.pct ?? ''}%`));
        if (!loaded?.ok) throw new Error(loaded?.message || 'The image model could not be loaded.');
        loadedImageModel.current = modelId;
      }
      setProgress('Generating image on this device…');
      const { promise } = client.generate({ prompt: negative.trim() ? `${prompt}. Avoid: ${negative}` : prompt, ...(seed.trim() ? { seed: Number(seed) || 0 } : {}) }, (event) => setProgress(`Generating · ${event.phase || 'working'}`));
      const generated = await promise;
      if (!generated?.ok || !generated.blob) throw new Error(generated?.message || generated?.reason || 'Image generation did not return an image.');
      const url = URL.createObjectURL(generated.blob);
      setResult({ blob: generated.blob, url, timeMs: generated.timeMs, prompt });
      setProgress(`Finished in ${(generated.timeMs / 1000).toFixed(1)} seconds.`);
    } catch (err) { setError(err?.message || 'Image generation failed.'); }
    finally { setLoading(false); }
  };

  const saveImage = async () => {
    if (!result?.blob) return;
    await onSave({ name: `nova-image-${Date.now()}.png`, type: result.blob.type || 'image/png', blob: result.blob, source: 'generated' });
  };

  return <div className="standard-view">
    <TabHeading eyebrow="GENERATIVE WORKSPACE" title="Image studio" description="Generate images with open-weight models running directly in the browser." right={<div className="inline-meta"><StatusDot tone={webgpu ? 'ready' : 'warning'} />{webgpu ? 'WebGPU detected' : 'WebGPU required'}</div>} />
    <div className="image-workspace">
      <section className="panel image-settings">
        <div className="panel-heading"><div><WandSparkles size={16} /><strong>Generation settings</strong></div><span className="micro-pill">ON-DEVICE</span></div>
        <label className="field-label">Image model</label>
        <div className="image-model-list">{IMAGE_MODELS.map((model) => <button key={model.id} className={`image-model-option ${modelId === model.id ? 'selected' : ''}`} onClick={() => setModelId(model.id)}>
          <span className="image-model-icon"><ImageIcon size={17} /></span><span className="image-model-info"><strong>{model.name}</strong><small>{model.details}</small></span>{modelId === model.id && <Check size={16} className="model-check" />}
        </button>)}</div>
        <label className="field-label">Prompt</label>
        <textarea className="prompt-area" rows={5} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Describe the image you want…" />
        <label className="field-label">Things to avoid <span className="optional">added as prompt guidance</span></label>
        <input className="text-field" value={negative} onChange={(event) => setNegative(event.target.value)} placeholder="Things to avoid" />
        {modelId === 'sd-turbo' && <><label className="field-label">Seed <span className="optional">optional</span></label><input className="text-field" value={seed} onChange={(event) => setSeed(event.target.value)} inputMode="numeric" placeholder="Random" /></>}
        <button className="btn btn-primary full-width" onClick={generate} disabled={loading || !prompt.trim()}>{loading ? <LoaderCircle size={15} className="spin" /> : <Sparkles size={15} />}{loading ? 'Generating…' : 'Generate image'}</button>
        <div className="progress-line"><span>{progress || 'Models download on first use and are cached in your browser.'}</span>{loading && <LoaderCircle size={13} className="spin" />}</div>
        {error && <div className="inline-error"><AlertCircle size={14} />{error}</div>}
        <div className="fine-print"><Info size={13} /> Both listed models require a compatible WebGPU device. SD-Turbo is designed for 512×512 output; performance depends on your graphics hardware.</div>
      </section>
      <section className="panel image-output-panel">
        <div className="panel-heading"><div><ImageIcon size={16} /><strong>Output</strong></div>{result && <div className="output-actions"><button className="text-action" onClick={saveImage}><FolderOpen size={14} /> Save to files</button><button className="text-action" onClick={() => downloadBlob(result.blob, 'nova-generated.png')}><Download size={14} /> Download</button></div>}</div>
        {result ? <div className="image-result-wrap"><img src={result.url} alt="Generated result" /><div className="image-result-meta"><span>{result.prompt}</span><small>{(result.timeMs / 1000).toFixed(1)}s · {modelId === 'sd-turbo' ? '512×512' : 'model-defined size'}</small></div></div> : <EmptyPanel icon={ImageIcon} title="Your image will appear here" text="Choose a model, enter a prompt, and run generation. Large weights are downloaded only when you load a model." />}
      </section>
    </div>
  </div>;
}

function FilesView({ assets, onUpload, onDelete, onDownload }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const filtered = assets.filter((asset) => {
    const matchesText = asset.name.toLowerCase().includes(search.toLowerCase());
    const matchesType = filter === 'all' || (filter === 'images' && asset.type.startsWith('image/')) || (filter === 'code' && isTextLike(asset)) || (filter === 'generated' && asset.source === 'generated');
    return matchesText && matchesType;
  });
  const totalSize = assets.reduce((sum, asset) => sum + (asset.size || 0), 0);
  return <div className="standard-view">
    <TabHeading eyebrow="LOCAL ASSET LIBRARY" title="Files" description="A private workspace stored in this browser profile. Import source files or keep generated assets here." right={<button className="btn btn-primary" onClick={onUpload}><Upload size={15} /> Upload files</button>} />
    <div className="file-summary-grid"><div className="file-summary-card"><FolderOpen size={17} /><div><strong>{assets.length}</strong><small>Stored files</small></div></div><div className="file-summary-card"><HardDrive size={17} /><div><strong>{formatBytes(totalSize)}</strong><small>Browser storage used by NOVA</small></div></div><div className="file-summary-card"><Lock size={17} /><div><strong>Local only</strong><small>Not uploaded to Render</small></div></div></div>
    <div className="panel file-table-panel">
      <div className="file-toolbar"><div className="search-box"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files…" /></div><div className="filter-tabs">{[['all','All files'],['images','Images'],['code','Text & code'],['generated','Generated']].map(([value,label]) => <button key={value} className={filter === value ? 'active' : ''} onClick={() => setFilter(value)}>{label}</button>)}</div></div>
      {filtered.length ? <div className="asset-list">{filtered.map((asset) => {
        const Icon = asset.type.startsWith('image/') ? FileImage : isTextLike(asset) ? FileCode2 : File;
        return <div key={asset.id} className="asset-row"><div className="asset-icon"><Icon size={17} /></div><div className="asset-info"><strong>{asset.name}</strong><small>{asset.type || 'Unknown type'} · {new Date(asset.createdAt).toLocaleString()}</small></div><span className={`source-tag ${asset.source}`}>{asset.source === 'generated' ? 'Generated' : 'Imported'}</span><span className="asset-size">{formatBytes(asset.size)}</span><button className="icon-button" title="Download" onClick={() => onDownload(asset)}><Download size={15} /></button><button className="icon-button danger-hover" title="Delete" onClick={() => onDelete(asset.id)}><Trash2 size={15} /></button></div>;
      })}</div> : <EmptyPanel icon={FolderOpen} title={assets.length ? 'No matching files' : 'Your workspace is empty'} text={assets.length ? 'Try another search or filter.' : 'Upload any file type or generate an asset in one of the studio tabs. No app-imposed file-size limit is set; browser storage quotas still apply.'} action={!assets.length && <button className="btn btn-secondary" onClick={onUpload}><Plus size={14} /> Add your first file</button>} />}
    </div>
  </div>;
}

function ModelsView({ models, filteredModels, search, setSearch, engineType, setEngineType, selectedModel, setSelectedModel, selectedPreset, setSelectedPreset, onLoad, loading, progress, ggufInputRef, onGGUFFile, deviceInfo }) {
  const [category, setCategory] = useState('all');
  const shown = filteredModels.filter((model) => {
    if (category === 'all') return true;
    if (category === 'low') return classifyModel(model).includes('Low memory');
    if (category === 'code') return classifyModel(model).includes('Code');
    if (category === 'reasoning') return classifyModel(model).includes('Reasoning');
    if (category === 'tuned') return classifyModel(model).includes('Unfiltered-tuned');
    return true;
  });
  return <div className="standard-view">
    <TabHeading eyebrow="LOCAL MODEL CATALOG" title="Model library" description="Select compatible models packaged for in-browser inference or bring your own GGUF weights." right={<div className="model-count"><strong>{models.length}</strong><span>available WebLLM builds</span></div>} />
    <div className="hardware-strip">
      <div className="hardware-item"><Cpu size={16} /><span>{deviceInfo.cores || '—'} logical CPU cores</span></div>
      <div className="hardware-item"><Gauge size={16} /><span>{deviceInfo.memory ? `${deviceInfo.memory} GB device memory hint` : 'Memory hint unavailable'}</span></div>
      <div className="hardware-item"><Zap size={16} /><span>{deviceInfo.webgpu ? 'WebGPU available' : 'WebGPU not detected'}</span></div>
      <div className="hardware-item"><ShieldCheck size={16} /><span>{deviceInfo.isolated ? 'Cross-origin isolated' : 'Single-thread fallback possible'}</span></div>
    </div>
    <div className="panel model-catalog-panel">
      <div className="catalog-toolbar"><div className="engine-switch large"><button className={engineType === 'webllm' ? 'selected' : ''} onClick={() => setEngineType('webllm')}>WebLLM catalog</button><button className={engineType === 'gguf' ? 'selected' : ''} onClick={() => setEngineType('gguf')}>GGUF models</button></div><div className="search-box model-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search models or tags…" /></div></div>
      {engineType === 'webllm' ? <>
        <div className="model-filter-tabs">{[['all','All'],['low','Low memory'],['code','Code'],['reasoning','Reasoning'],['tuned','Tuned variants']].map(([value,label]) => <button key={value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{label}</button>)}</div>
        <div className="model-grid">{shown.map((model) => <div className={`model-card ${selectedModel === model.id ? 'chosen' : ''}`} key={model.id}>
          <div className="model-card-top"><div className="model-logo"><Cpu size={16} /></div><span className="micro-pill">PRECOMPILED</span></div>
          <strong>{model.id}</strong><div className="model-tags">{classifyModel(model).map((tag) => <span key={tag}>{tag}</span>)}</div>
          <div className="model-card-meta"><span>{model.vram ? `~${Math.round(model.vram)} MB VRAM estimate` : 'VRAM estimate unavailable'}</span>{model.lowResource && <span className="good-label"><Check size={12} /> Low resource</span>}</div>
          <button className={`btn ${selectedModel === model.id ? 'btn-primary' : 'btn-secondary'} btn-small full-width`} onClick={() => setSelectedModel(model.id)}>{selectedModel === model.id ? <Check size={14} /> : <Plus size={14} />}{selectedModel === model.id ? 'Selected' : 'Select model'}</button>
        </div>)}</div>
        {!shown.length && <div className="small-muted centered">No matching model in this package's built-in catalog.</div>}
      </> : <>
        <div className="gguf-feature-row"><div className="gguf-badge"><Boxes size={20} /></div><div className="gguf-feature-text"><strong>GGUF compatibility through Wllama / llama.cpp WebAssembly</strong><p>Import a compatible quantized model from your device. This is the route for community fine-tunes, uncensored and abliterated models, and model variants not precompiled for WebLLM.</p></div><button className="btn btn-secondary btn-small" onClick={() => ggufInputRef.current?.click()}><Upload size={14} /> Import GGUF</button></div>
        <div className="gguf-preset-grid">{GGUF_PRESETS.filter((preset) => `${preset.label} ${preset.family}`.toLowerCase().includes(search.toLowerCase())).map((preset) => <div className={`gguf-card ${selectedPreset === preset.id ? 'chosen' : ''}`} key={preset.id}>
          <div className="model-card-top"><span className="family-pill purple">{preset.family}</span><span className="micro-pill">Q4_K_M</span></div>
          <strong>{preset.label}</strong><p>{preset.note}</p><div className="model-card-meta"><span>{preset.size}</span><a href={preset.hub} target="_blank" rel="noreferrer">Model card <ArrowRight size={12} /></a></div>
          <button className={`btn ${selectedPreset === preset.id ? 'btn-primary' : 'btn-secondary'} btn-small full-width`} onClick={() => setSelectedPreset(preset.id)}>{selectedPreset === preset.id ? <Check size={14} /> : <Plus size={14} />}{selectedPreset === preset.id ? 'Selected' : 'Select preset'}</button>
        </div>)}</div>
      </>}
      <div className="catalog-footer"><div><StatusDot tone={loading ? 'loading' : 'muted'} />{progress || 'Models are downloaded only when you select Load model.'}</div><button className="btn btn-primary btn-small" onClick={onLoad} disabled={loading}>{loading ? <LoaderCircle size={14} className="spin" /> : <Zap size={14} />}{loading ? 'Loading…' : 'Load selected model'}</button></div>
    </div>
    <div className="model-notes"><Info size={14} /><span>WebLLM entries are taken from the installed package's actual precompiled registry. GGUF mode accepts compatible files beyond this short curated list. A model's VRAM estimate is not a promise that it will fit: runtime overhead, context length, browser, and GPU driver matter.</span></div>
  </div>;
}

function CloudView() {
  return <div className="standard-view cloud-view">
    <TabHeading eyebrow="OPTIONAL HOSTED MODELS" title="Cloud" description="A separate area for services that run inference remotely, without mixing them into local models." />
    <div className="cloud-empty panel"><div className="cloud-icon"><Globe2 size={24} /></div><div className="micro-pill">NO PAID APIS CONFIGURED</div><h2>No verified unlimited-free providers</h2><p>I have not added any cloud model provider because I cannot verify a dependable option that is simultaneously 100% free, unlimited, and available without an API key or payment. This area stays empty rather than presenting credits or trial tiers as unlimited.</p><div className="cloud-divider" /><div className="cloud-points"><div><ShieldCheck size={16} /><span>No API keys stored</span></div><div><Lock size={16} /><span>Local inference remains the default</span></div><div><Plus size={16} /><span>You can add a provider later by editing the project, if its terms genuinely meet your requirements</span></div></div></div>
  </div>;
}

function VideoView({ assets, onSave, onRefresh }) {
  const imageAssets = assets.filter((asset) => asset.type.startsWith('image/'));
  const [selectedId, setSelectedId] = useState('');
  const [title, setTitle] = useState('A little motion study');
  const [duration, setDuration] = useState(6);
  const [motion, setMotion] = useState('slow-zoom');
  const [recording, setRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [video, setVideo] = useState(null);
  const [sourcePreviewUrl, setSourcePreviewUrl] = useState('');
  const canvasRef = useRef(null);
  const selected = imageAssets.find((asset) => asset.id === selectedId) || imageAssets[0];

  useEffect(() => { if (!selectedId && imageAssets.length) setSelectedId(imageAssets[0].id); }, [selectedId, assets.length]);
  useEffect(() => {
    if (!selected) { setSourcePreviewUrl(''); return; }
    const url = URL.createObjectURL(selected.blob); setSourcePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected?.id]);
  useEffect(() => () => { if (video?.url) URL.revokeObjectURL(video.url); }, [video]);

  const createMotionVideo = async () => {
    if (!selected || recording) return;
    let activeStream = null;
    let activeRecorder = null;
    let activeBitmap = null;
    let animationFrame = null;
    setError(''); setRecording(true); setProgress(0);
    try {
      if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('This browser does not support canvas video recording. Try a current Chrome or Edge browser.');
      const recordCanvas = canvasRef.current;
      const ctx = recordCanvas.getContext('2d');
      if (!ctx) throw new Error('Could not create a 2D canvas context for video rendering.');
      const bitmap = await createImageBitmap(selected.blob);
      activeBitmap = bitmap;
      const width = recordCanvas.width; const height = recordCanvas.height;
      const stream = recordCanvas.captureStream(24);
      activeStream = stream;
      const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((type) => MediaRecorder.isTypeSupported(type)) || '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      activeRecorder = recorder;
      const chunks = [];
      recorder.ondataavailable = (event) => { if (event.data?.size) chunks.push(event.data); };
      const done = new Promise((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = (event) => reject(event.error || new Error('Video recording failed.'));
      });
      recorder.start(250);
      const start = performance.now();
      const totalMs = Math.max(2, Math.min(20, Number(duration) || 6)) * 1000;
      const draw = (now) => {
        const p = Math.min(1, (now - start) / totalMs);
        ctx.fillStyle = '#090b11'; ctx.fillRect(0, 0, width, height);
        const baseScale = Math.max(width / bitmap.width, height / bitmap.height);
        let zoom = 1;
        let shiftX = 0;
        if (motion === 'slow-zoom') zoom = 1 + p * 0.13;
        if (motion === 'pan-left') shiftX = -p * width * 0.12;
        if (motion === 'pan-right') shiftX = p * width * 0.12;
        if (motion === 'drift') { zoom = 1 + p * 0.07; shiftX = Math.sin(p * Math.PI * 2) * width * 0.045; }
        const drawW = bitmap.width * baseScale * zoom;
        const drawH = bitmap.height * baseScale * zoom;
        ctx.drawImage(bitmap, (width - drawW) / 2 + shiftX, (height - drawH) / 2, drawW, drawH);
        const gradient = ctx.createLinearGradient(0, height * .64, 0, height);
        gradient.addColorStop(0, 'rgba(0,0,0,0)'); gradient.addColorStop(1, 'rgba(0,0,0,.62)');
        ctx.fillStyle = gradient; ctx.fillRect(0, 0, width, height);
        if (title.trim()) { ctx.fillStyle = '#ffffff'; ctx.font = '500 29px Inter, Arial, sans-serif'; ctx.fillText(title.slice(0, 90), 54, height - 58); }
        setProgress(p);
        if (p < 1) animationFrame = requestAnimationFrame(draw); else recorder.stop();
      };
      animationFrame = requestAnimationFrame(draw);
      await done;
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      setVideo({ blob, url, duration: totalMs / 1000 });
    } catch (err) { setError(err?.message || 'Could not create the video.'); }
    finally {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      if (activeRecorder && activeRecorder.state !== 'inactive') { try { activeRecorder.stop(); } catch { /* already stopped */ } }
      activeStream?.getTracks().forEach((track) => track.stop());
      activeBitmap?.close();
      setRecording(false);
    }
  };

  const saveVideo = async () => {
    if (!video?.blob) return;
    await onSave({ name: `nova-motion-${Date.now()}.webm`, type: 'video/webm', blob: video.blob, source: 'generated' });
    await onRefresh();
  };

  return <div className="standard-view">
    <TabHeading eyebrow="MOTION & VIDEO WORKSPACE" title="Video studio" description="Create a locally rendered motion clip from an image, or launch an experimental browser text-to-video model." />
    <div className="video-layout">
      <section className="panel video-editor-panel">
        <div className="panel-heading"><div><Film size={16} /><strong>Image motion editor</strong></div><span className="micro-pill">NO SERVER RENDERING</span></div>
        {imageAssets.length ? <>
          <label className="field-label">Source image</label><select className="select-field" value={selected?.id || ''} onChange={(event) => setSelectedId(event.target.value)}>{imageAssets.map((asset) => <option value={asset.id} key={asset.id}>{asset.name}</option>)}</select>
          <label className="field-label">Motion style</label><div className="motion-options">{[['slow-zoom','Slow zoom'],['pan-left','Pan left'],['pan-right','Pan right'],['drift','Soft drift']].map(([id,label]) => <button key={id} onClick={() => setMotion(id)} className={motion === id ? 'selected' : ''}>{label}</button>)}</div>
          <label className="field-label">Clip title</label><input className="text-field" value={title} onChange={(event) => setTitle(event.target.value)} />
          <label className="field-label">Duration · {duration} seconds</label><input className="range-field" type="range" min="2" max="20" step="1" value={duration} onChange={(event) => setDuration(Number(event.target.value))} />
          <button className="btn btn-primary full-width" onClick={createMotionVideo} disabled={recording}>{recording ? <LoaderCircle size={15} className="spin" /> : <Play size={15} />}{recording ? `Rendering ${Math.round(progress * 100)}%` : 'Create motion video'}</button>
          {recording && <div className="progress-track"><span style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
        </> : <EmptyPanel icon={FileImage} title="Add a source image" text="Upload an image in Files or generate one in Image Studio. The video editor will use it as the first frame." />}
        {error && <div className="inline-error"><AlertCircle size={14} />{error}</div>}
        <div className="fine-print"><Info size={13} /> This editor makes an animated WebM from a still image; it is not an AI video diffusion model.</div>
      </section>
      <section className="panel video-output-panel">
        <div className="panel-heading"><div><Film size={16} /><strong>Preview</strong></div>{video && <div className="output-actions"><button className="text-action" onClick={saveVideo}><FolderOpen size={14} /> Save</button><button className="text-action" onClick={() => downloadBlob(video.blob, 'nova-motion-video.webm')}><Download size={14} /> Download</button></div>}</div>
        {video ? <video className="video-preview" src={video.url} controls loop /> : selected ? <div className="video-placeholder"><div className="preview-window"><img src={sourcePreviewUrl} alt="Source preview" /><div className="play-overlay"><Play size={24} /></div></div><span>Preview output appears after rendering</span></div> : <EmptyPanel icon={Film} title="No preview yet" text="Create a motion clip to see it here." />}
      </section>
    </div>
    <section className="panel research-video-panel"><div className="research-icon"><Zap size={19} /></div><div className="research-info"><div className="micro-pill purple">EXPERIMENTAL OPEN-SOURCE DEMO</div><h3>{VIDEO_MODEL.name}</h3><p>{VIDEO_MODEL.details}. The upstream demo was tested on a desktop-class GPU and can take several minutes; it is not suitable for every Chromebook.</p></div><a className="btn btn-secondary" href={VIDEO_MODEL.url} target="_blank" rel="noreferrer">Open model demo <ArrowRight size={14} /></a></section>
    <canvas ref={canvasRef} width="1280" height="720" className="offscreen-canvas" />
  </div>;
}

function makeColor(prompt) {
  const text = prompt.toLowerCase();
  const colors = [['red', '#e86d73'],['blue', '#6f8ee8'],['green', '#61b98c'],['yellow', '#eac46d'],['purple', '#9c80d5'],['pink', '#db8db6'],['orange', '#e99a61'],['white', '#dce2ed'],['black', '#333944'],['cyan', '#67c7d2']];
  return colors.find(([name]) => text.includes(name))?.[1] || '#8e8bf2';
}

function createPromptScene(prompt) {
  const text = prompt.toLowerCase();
  const color = makeColor(prompt);
  const material = (hex = color, roughness = 0.6) => new THREE.MeshStandardMaterial({ color: hex, roughness, metalness: 0.12 });
  const group = new THREE.Group();
  const add = (geometry, x, y, z, scale = [1,1,1], mat = material()) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); return mesh;
  };
  if (text.includes('house') || text.includes('cottage') || text.includes('cabin')) {
    add(new THREE.BoxGeometry(2.4, 1.5, 1.8), 0, .75, 0, [1,1,1], material('#c7a27b'));
    const roof = add(new THREE.ConeGeometry(1.75, 1.15, 4), 0, 2.05, 0, [1,1,0.78], material('#bd6f64'));
    roof.rotation.y = Math.PI / 4;
    add(new THREE.BoxGeometry(.52, .9, .12), 0, .45, .92, [1,1,1], material('#765449'));
    add(new THREE.BoxGeometry(.45, .42, .08), -.72, .9, .94, [1,1,1], material('#8cc7d3'));
    add(new THREE.BoxGeometry(.45, .42, .08), .72, .9, .94, [1,1,1], material('#8cc7d3'));
  } else if (text.includes('tree') || text.includes('pine') || text.includes('forest')) {
    add(new THREE.CylinderGeometry(.17,.24,1.35,12), 0,.67,0,[1,1,1],material('#8d624e'));
    add(new THREE.ConeGeometry(.9,1.55,9),0,1.9,0,[1,1,1],material('#4d9b78'));
    add(new THREE.ConeGeometry(.68,1.3,9),0,2.55,0,[1,1,1],material('#65b08a'));
  } else if (text.includes('robot') || text.includes('android') || text.includes('character')) {
    add(new THREE.BoxGeometry(.95,1.15,.55),0,1.2,0,[1,1,1],material('#8e98b5'));
    add(new THREE.BoxGeometry(.8,.72,.72),0,2.15,0,[1,1,1],material('#a9b5d3'));
    add(new THREE.SphereGeometry(.09,16,12),-.2,2.2,.37,[1,1,1],material('#6fd1e8'));
    add(new THREE.SphereGeometry(.09,16,12),.2,2.2,.37,[1,1,1],material('#6fd1e8'));
    add(new THREE.CylinderGeometry(.1,.12,.95,12),-.65,1.15,0,[1,1,1],material('#7e89a6')).rotation.z = -.35;
    add(new THREE.CylinderGeometry(.1,.12,.95,12),.65,1.15,0,[1,1,1],material('#7e89a6')).rotation.z = .35;
    add(new THREE.BoxGeometry(.2,.8,.25),-.24,.25,0,[1,1,1],material('#7e89a6'));
    add(new THREE.BoxGeometry(.2,.8,.25),.24,.25,0,[1,1,1],material('#7e89a6'));
  } else if (text.includes('car') || text.includes('vehicle')) {
    add(new THREE.BoxGeometry(2.6,.65,1.15),0,.8,0,[1,1,1],material('#dd766e'));
    add(new THREE.BoxGeometry(1.3,.55,1),-.1,1.36,0,[1,1,1],material('#8cb2c9'));
    for (const x of [-.85,.85]) add(new THREE.CylinderGeometry(.32,.32,.18,24),x,.37,.62,[1,1,1],material('#282f39')).rotation.x=Math.PI/2;
    for (const x of [-.85,.85]) add(new THREE.CylinderGeometry(.32,.32,.18,24),x,.37,-.62,[1,1,1],material('#282f39')).rotation.x=Math.PI/2;
  } else {
    const specs = [];
    const patterns = [
      ['sphere', /\b(sphere|ball|orb|planet)\b/, () => new THREE.SphereGeometry(.8,32,24)],
      ['cube', /\b(cube|box|block)\b/, () => new THREE.BoxGeometry(1.3,1.3,1.3)],
      ['cylinder', /\b(cylinder|column|pillar)\b/, () => new THREE.CylinderGeometry(.6,.6,1.5,24)],
      ['cone', /\b(cone|pyramid|spire)\b/, () => new THREE.ConeGeometry(.8,1.5,24)],
      ['torus', /\b(torus|donut|ring)\b/, () => new THREE.TorusGeometry(.7,.23,18,64)],
      ['knot', /\b(knot|twist)\b/, () => new THREE.TorusKnotGeometry(.55,.18,120,18)],
      ['diamond', /\b(diamond|gem|crystal)\b/, () => new THREE.OctahedronGeometry(.9,0)],
      ['capsule', /\bcapsule\b/, () => new THREE.CapsuleGeometry(.42,.9,8,16)]
    ];
    patterns.forEach(([name, regex, geometry]) => { if (regex.test(text)) specs.push({ name, geometry }); });
    if (!specs.length) specs.push({ name: 'sphere', geometry: () => new THREE.IcosahedronGeometry(.85,1) });
    const positions = [[0,0,0],[-1.45,0,0],[1.45,0,0],[0,0,-1.45],[0,0,1.45],[-1.1,0,1.1],[1.1,0,-1.1]];
    const count = Math.min(specs.length, positions.length);
    for (let i=0;i<count;i++) {
      const [x,y,z] = positions[i];
      const mesh = add(specs[i].geometry(),x,y,z,[1,1,1],material(i === 0 ? color : new THREE.Color(color).offsetHSL(i*.045,0,.04).getStyle()));
      if (specs[i].name === 'torus' || specs[i].name === 'knot') mesh.rotation.x = .55;
    }
  }
  group.position.y = -0.08;
  return group;
}

function ThreeView({ onSave, assets }) {
  const canvasRef = useRef(null);
  const rendererRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const groupRef = useRef(null);
  const [prompt, setPrompt] = useState('A small blue robot character');
  const [generated, setGenerated] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [selectedImport, setSelectedImport] = useState('');
  const modelFiles = assets.filter((asset) => ['glb','gltf','obj'].includes(extFromName(asset.name)));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch (error) {
      setError(`WebGL is unavailable in this browser: ${error?.message || 'graphics initialization failed'}`);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(canvas.clientWidth || 700, canvas.clientHeight || 520, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x141720, 1);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141720);
    const camera = new THREE.PerspectiveCamera(42, (canvas.clientWidth || 700) / (canvas.clientHeight || 520), 0.1, 100);
    camera.position.set(5,4,6);
    scene.add(new THREE.HemisphereLight(0xdce5ff,0x44404b,2.1));
    const key = new THREE.DirectionalLight(0xffffff,2.2); key.position.set(4,6,5); scene.add(key);
    const fill = new THREE.DirectionalLight(0x7d8cff,0.9); fill.position.set(-5,2,-4); scene.add(fill);
    const grid = new THREE.GridHelper(12,24,0x42475c,0x2d3242); grid.position.y=-.12; scene.add(grid);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.target.set(0,1,0);
    sceneRef.current = scene; rendererRef.current = renderer; cameraRef.current = camera; controlsRef.current = controls;
    let frame;
    const draw = () => { frame = requestAnimationFrame(draw); controls.update(); renderer.render(scene,camera); };
    draw();
    const resize = new ResizeObserver(() => {
      const w = canvas.clientWidth || 700; const h = canvas.clientHeight || 520;
      renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix();
    });
    resize.observe(canvas);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); controls.dispose(); renderer.dispose(); scene.clear(); };
  }, []);

  const build = () => {
    if (!sceneRef.current) return;
    if (groupRef.current) sceneRef.current.remove(groupRef.current);
    const group = createPromptScene(prompt);
    sceneRef.current.add(group); groupRef.current = group;
    setGenerated(true); setError('');
    if (controlsRef.current) controlsRef.current.target.set(0,1,0);
    if (cameraRef.current) cameraRef.current.position.set(5,4,6);
  };

  const exportGlb = () => {
    if (!groupRef.current) { setError('Create or import a 3D object first.'); return; }
    setBusy(true); setError('');
    const exporter = new GLTFExporter();
    exporter.parse(groupRef.current, async (result) => {
      try {
        const blob = new Blob([result], { type: 'model/gltf-binary' });
        await onSave({ name: `nova-3d-${Date.now()}.glb`, type: 'model/gltf-binary', blob, source: 'generated' });
      } catch (err) { setError(err?.message || 'Could not save the GLB.'); }
      finally { setBusy(false); }
    }, (err) => { setError(err?.message || 'GLB export failed.'); setBusy(false); }, { binary: true });
  };

  const exportCode = async () => {
    const spec = { prompt, generator: 'NOVA prompt geometry rules', note: 'Procedural primitives generated in Three.js', transforms: groupRef.current?.children.map((mesh) => ({ name: mesh.name || mesh.geometry?.type || 'mesh', position: mesh.position.toArray(), rotation: mesh.rotation.toArray(), scale: mesh.scale.toArray() })) || [] };
    await onSave({ name: `nova-scene-${Date.now()}.json`, type: 'application/json', blob: new Blob([JSON.stringify(spec,null,2)], { type: 'application/json' }), source: 'generated' });
  };

  const importModel = async () => {
    if (!selectedImport) return;
    setBusy(true); setError('');
    try {
      const asset = await getAsset(selectedImport);
      if (!asset) throw new Error('The selected model was not found in Files.');
      const extension = extFromName(asset.name);
      let object;
      if (extension === 'obj') {
        object = new OBJLoader().parse(await asset.blob.text());
      } else {
        const objectUrls = [];
        const sidecarUrls = new Map();
        try {
          if (extension === 'gltf') {
            const descriptor = JSON.parse(await asset.blob.text());
            const resourceUris = [
              ...(descriptor.buffers || []).map((entry) => entry.uri),
              ...(descriptor.images || []).map((entry) => entry.uri)
            ].filter((uri) => uri && !uri.startsWith('data:') && !/^https?:/i.test(uri));
            for (const uri of resourceUris) {
              const filename = decodeURIComponent(uri.split('/').pop().split('?')[0]);
              if (sidecarUrls.has(filename)) continue;
              const sidecarMeta = assets.find((entry) => entry.id !== selectedImport && entry.name === filename);
              if (!sidecarMeta) throw new Error(`Missing GLTF sidecar file: ${filename}. Add it to Files first.`);
              const sidecar = await getAsset(sidecarMeta.id);
              if (!sidecar) throw new Error(`Could not read GLTF sidecar file: ${filename}.`);
              const url = URL.createObjectURL(sidecar.blob);
              objectUrls.push(url);
              sidecarUrls.set(filename, url);
            }
          }
          const manager = new THREE.LoadingManager();
          manager.setURLModifier((url) => {
            let filename = url;
            try { filename = decodeURIComponent(url.split('/').pop().split('?')[0]); } catch { /* preserve original URL */ }
            return sidecarUrls.get(filename) || url;
          });
          const buffer = await asset.blob.arrayBuffer();
          object = await new Promise((resolve, reject) => new GLTFLoader(manager).parse(buffer, '', (gltf) => resolve(gltf.scene), reject));
        } finally {
          objectUrls.forEach((url) => URL.revokeObjectURL(url));
        }
      }
      if (groupRef.current) sceneRef.current.remove(groupRef.current);
      const wrapper = new THREE.Group(); wrapper.add(object); sceneRef.current.add(wrapper); groupRef.current = wrapper; setGenerated(true);
    } catch (err) { setError(err?.message || 'Could not import this model.'); }
    finally { setBusy(false); }
  };

  return <div className="standard-view">
    <TabHeading eyebrow="PROCEDURAL ASSET WORKSPACE" title="3D Studio" description="Create editable geometry from object prompts, inspect it in a real-time Three.js viewport, and export a GLB." right={<span className="micro-pill">THREE.JS · WEBGL</span>} />
    <div className="three-layout">
      <section className="panel three-settings">
        <div className="panel-heading"><div><Box size={16} /><strong>Prompt to geometry</strong></div><span className="micro-pill">RULE-BASED</span></div>
        <label className="field-label">Describe an object or shape</label>
        <textarea className="prompt-area" rows={5} value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="e.g. a red house with a door and windows, a green tree…" />
        <div className="shape-chips">{['sphere','cube','cylinder','cone','torus','crystal','robot','house','tree','car'].map((shape) => <button key={shape} onClick={() => setPrompt((value) => `${value}${value ? ', ' : ''}${shape}`)}>{shape}</button>)}</div>
        <button className="btn btn-primary full-width" onClick={build} disabled={!prompt.trim()}><Boxes size={15} /> Generate geometry</button>
        <div className="divider-text">OR IMPORT</div>
        <label className="field-label">Existing 3D file</label>
        <select className="select-field" value={selectedImport} onChange={(event) => setSelectedImport(event.target.value)}><option value="">Choose .glb / .gltf / .obj from Files</option>{modelFiles.map((file) => <option key={file.id} value={file.id}>{file.name}</option>)}</select>
        <button className="btn btn-secondary full-width" onClick={importModel} disabled={!selectedImport || busy}><Upload size={14} /> Import model</button>
        <div className="export-row"><button className="btn btn-secondary" onClick={exportGlb} disabled={!generated || busy}>{busy ? <LoaderCircle size={14} className="spin" /> : <Download size={14} />} Export GLB</button><button className="btn btn-ghost" onClick={exportCode} disabled={!generated}><Braces size={14} /> Scene JSON</button></div>
        {error && <div className="inline-error"><AlertCircle size={14} />{error}</div>}
        <div className="fine-print"><Info size={13} /> This is a procedural geometry builder, not a trained text-to-3D generator. Prompts are interpreted into supported primitive arrangements.</div>
      </section>
      <section className="panel three-viewport-panel">
        <div className="viewport-toolbar"><span><StatusDot tone="ready" /> Live viewport</span><span>Drag to orbit · Scroll to zoom</span></div>
        <canvas ref={canvasRef} className="three-canvas" />
        {!generated && <div className="viewport-hint"><Box size={21} /><span>Generate or import a model to begin</span></div>}
      </section>
    </div>
  </div>;
}
