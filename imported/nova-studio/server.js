import { createReadStream, promises as fs } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, 'dist');
const port = Number(process.env.PORT || 10000);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json'
};

function setSharedHeaders(res) {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Origin-Agent-Cluster', '?1');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

async function resolveRequestPath(requestUrl) {
  const rawPath = String(requestUrl).split(/[?#]/, 1)[0];
  let decodedRawPath;
  try { decodedRawPath = decodeURIComponent(rawPath); } catch { return null; }
  if (decodedRawPath.split('/').includes('..')) return null;
  const pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  const relative = pathname.replace(/^\/+/, '');
  const target = path.resolve(root, relative || 'index.html');
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) return null;

  try {
    const stat = await fs.stat(target);
    if (stat.isFile()) return { target, stat, isIndex: path.basename(target) === 'index.html' };
  } catch { /* use the SPA fallback for extension-less routes */ }

  if (path.extname(pathname)) return null;
  const fallback = path.join(root, 'index.html');
  try {
    const stat = await fs.stat(fallback);
    if (stat.isFile()) return { target: fallback, stat, isIndex: true };
  } catch { /* handled as 404 below */ }
  return null;
}

const server = http.createServer(async (req, res) => {
  setSharedHeaders(res);

  if (req.url === '/healthz' || req.url?.startsWith('/healthz?')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'nova-studio' }));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
    return;
  }

  let file;
  try { file = await resolveRequestPath(req.url || '/'); }
  catch { res.writeHead(400); res.end('Bad request'); return; }
  if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found'); return; }

  const extension = path.extname(file.target).toLowerCase();
  const headers = {
    'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    'Content-Length': file.stat.size,
    'Cache-Control': file.isIndex ? 'no-store' : (file.target.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600')
  };
  res.writeHead(200, headers);
  if (req.method === 'HEAD') { res.end(); return; }
  const stream = createReadStream(file.target);
  stream.on('error', () => { if (!res.headersSent) res.writeHead(500); res.end(); });
  stream.pipe(res);
});

server.listen(port, '0.0.0.0', () => {
  console.log(`NOVA Studio listening on ${port}`);
});
