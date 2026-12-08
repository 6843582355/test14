# NOVA Studio — Render deployment

A browser-first AI workbench. Render hosts the static app; inference is performed on the visitor's device. No AI API keys or paid inference providers are used.

## Deploy to Render (recommended: free static site)

1. Upload this folder to a Git repository.
2. In Render choose **New → Blueprint** and connect the repository containing `render.yaml`.
3. Render will create a static site, run `npm install --no-audit --no-fund && npm run build`, and publish `dist`.
4. The Blueprint configures the cross-origin isolation headers needed by the browser-side model runtimes and an SPA fallback route.

You can also create a **Static Site** manually with build command `npm install --no-audit --no-fund && npm run build` and publish directory `dist`. Add the headers from `render.yaml` in the Render dashboard if deploying manually.

A `Dockerfile` and lightweight Node static server are included as an optional alternative for a Docker Web Service. The default Blueprint uses Render Static Sites because this app is a static browser app and does not need a continuously running server process.

## Run locally

- Node.js 22+
- `npm install`
- `npm run dev`
- Open the displayed localhost URL in a recent Chrome or Edge browser.

## Storage and hosting limits

The default Render static-site deployment is served from Render's CDN and has no server-side AI inference process. Browser storage (IndexedDB and Cache Storage) belongs to each visitor's browser profile and does not sync across devices. The app does not set an arbitrary per-file upload cap, but browser storage quotas and available RAM still apply. If you choose the optional Docker Web Service instead, Render's free web instances can spin down after inactivity and have ephemeral filesystems; paid persistent disks are not available on the free web-service plan.

## Included capabilities

- **Chat / Code:** browser WebGPU inference through WebLLM's built-in model catalog, plus GGUF inference through Wllama. The curated GGUF list includes ultra-small SmolLM2, TinyLlama, Llama 3.2 1B, Qwen2.5 1.5B, Qwen2.5 Coder 0.5B / 1.5B, and two abliterated Qwen variants. GGUF files may also be selected from disk. Code generation uses the same local engines, can read selected text files, and can save the result as a downloadable workspace file. HTML previews run in a sandboxed iframe.
- **Files:** browser IndexedDB storage, multi-file import, text context selection, generated file saving, and download. No app-imposed file-size cap is coded; practical limits come from browser memory / storage quotas and available disk.
- **Image:** real in-browser WebGPU text-to-image support via `web-txt2img` (SD-Turbo and Janus-Pro-1B). SD-Turbo is designed for 512×512 and WebGPU is required for reliable use. Model weights are downloaded on first use and cached by the runtime. These are the only image models exposed because the app only lists model IDs implemented by the installed browser runtime.
- **Video:** a real local image-motion editor that exports WebM via MediaRecorder, plus a link to the independent experimental WebGPU Text-to-Video-Zero research demo. The research demo is external and is not embedded as an in-app model; NOVA does not claim to have an integrated text-to-video diffusion model.
- **3D:** prompt-driven procedural Three.js primitives, drag/zoom 3D preview, GLB export, and scene JSON export. OBJ / GLB / GLTF import is supported. This is a procedural geometry tool, not a learned text-to-3D diffusion model.
- **Cloud:** no paid APIs are configured. The cloud panel explains that no provider is advertised as both reliably unlimited and free.

## Model / device notes

- WebLLM's built-in list is loaded directly from the installed package at runtime so only models bundled by that exact WebLLM version are shown as selectable.
- Wllama can load compatible GGUF models chosen by the user; abliterated models are available as optional model files. Quantized Q4/Q5 files are the best starting point for memory-constrained devices, but even a sub-1B model can be slow on Chromebook CPUs.
- Browser model runs use the user's local GPU/CPU. Hosting on Render does not supply GPU compute to the browser. A low-end Chromebook may run small quantized text models but is not a realistic target for image or video diffusion.
- No software can remove intrinsic model context windows, GPU memory limits, browser storage quotas, or device-specific file picker restrictions. The UI imposes no arbitrary prompt length, conversation-history, or upload-size cap. The current Wllama preset runtime is configured with a 4,096-token context to reduce memory use; larger-context GGUFs require a code/config change and more RAM.

## Privacy

Uploaded files, chats, and generated content stay in the current browser profile using IndexedDB. GGUF files are selected from the device and loaded directly into the local inference runtime. Public model weights are fetched from upstream open model repositories and cached by the browser runtime. There is no application upload endpoint and no shared cloud library.

## Troubleshooting

- Use Chrome or Edge with WebGPU enabled for image generation and WebLLM. GGUF inference can use Wllama's CPU/WebAssembly path where WebGPU is unavailable, though it may be slow.
- The first model load can download hundreds of MB or several GB. Keep the tab open until the runtime reports that loading is complete.
- If a model fails due to memory, select a smaller quantized model, close GPU-heavy tabs, or reload the page to release resources.
- WebGPU model availability varies by GPU driver and browser. The app detects support before attempting image generation.

## Curated model sources

The GGUF presets are downloaded on demand from public Hugging Face model repositories. The curated files include:

- [SmolLM2 360M Instruct GGUF](https://huggingface.co/tensorblock/SmolLM2-360M-Instruct-GGUF)
- [Qwen2.5 0.5B Abliterated GGUF](https://huggingface.co/tinyopsec/Qwen2.5-0.5B-abliterated-GGUF)
- [Qwen2.5 Coder 0.5B GGUF](https://huggingface.co/second-state/Qwen2.5-Coder-0.5B-Instruct-GGUF)
- [TinyLlama 1.1B Chat GGUF](https://huggingface.co/tensorblock/TinyLlama-1.1B-Chat-v1.0-GGUF)
- [Llama 3.2 1B Instruct GGUF](https://huggingface.co/tensorblock/Llama-3.2-1B-Instruct-GGUF)
- [Qwen2.5 1.5B Instruct GGUF](https://huggingface.co/tensorblock/Qwen2.5-1.5B-Instruct-GGUF)
- [Qwen2.5 Coder 1.5B GGUF](https://huggingface.co/tensorblock/Qwen2.5-Coder-1.5B-Instruct-GGUF)
- [Qwen2.5 1.5B Abliterated GGUF](https://huggingface.co/EEU/EEU-Qwen2.5-1.5B-Instruct-abliterated)

These are upstream model artifacts, not bundled weights. Check each repository's current model card and license before use. Model quality, response speed, and compatibility vary by device and runtime.
