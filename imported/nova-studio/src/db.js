const DB_NAME = 'nova-studio-local';
const DB_VERSION = 2;
const STORE = 'assets';
const SETTINGS_STORE = 'settings';

let dbPromise;
function openDb() {
  if (!('indexedDB' in window)) throw new Error('IndexedDB is unavailable in this browser.');
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
        if (!db.objectStoreNames.contains(SETTINGS_STORE)) db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Could not open browser storage.'));
    });
  }
  return dbPromise;
}


export async function getSetting(key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(SETTINGS_STORE, 'readonly').objectStore(SETTINGS_STORE).get(key);
    request.onsuccess = () => resolve(request.result?.value ?? null);
    request.onerror = () => reject(request.error);
  });
}

export async function putSetting(key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(SETTINGS_STORE, 'readwrite').objectStore(SETTINGS_STORE).put({ key, value });
    request.onsuccess = () => resolve(value);
    request.onerror = () => reject(request.error);
  });
}

export async function listAssets() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result.sort((a, b) => b.createdAt - a.createdAt));
    request.onerror = () => reject(request.error);
  });
}

export async function putAsset(asset) {
  const db = await openDb();
  const record = {
    id: asset.id || crypto.randomUUID(),
    name: asset.name || 'untitled.bin',
    type: asset.type || asset.blob?.type || 'application/octet-stream',
    size: asset.size ?? asset.blob?.size ?? 0,
    blob: asset.blob,
    createdAt: asset.createdAt || Date.now(),
    source: asset.source || 'upload'
  };
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).put(record);
    request.onsuccess = () => resolve(record);
    request.onerror = () => reject(request.error);
  });
}

export async function getAsset(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function deleteAsset(id) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename || 'download.bin';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function formatBytes(bytes = 0) {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

export function isTextLike(file) {
  return /^(text\/|application\/(json|xml|javascript|x-javascript|yaml|toml|sql|markdown))/.test(file.type || '') || /\.(txt|md|mdx|json|js|jsx|ts|tsx|css|html|xml|py|rs|go|java|c|cpp|h|sh|yaml|yml|toml|sql|csv|log|ini|env)$/i.test(file.name || '');
}
