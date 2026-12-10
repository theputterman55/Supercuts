// IndexedDB storage. Everything stays on this phone.
// Stores: media (videos, photos, audio, with the file blob) and projects.
const DB_NAME = 'supercuts';
const DB_VERSION = 1;
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('media')) {
        const s = db.createObjectStore('media', { keyPath: 'id' });
        s.createIndex('kind', 'kind');
        s.createIndex('created', 'created');
      }
      if (!db.objectStoreNames.contains('projects')) {
        const s = db.createObjectStore('projects', { keyPath: 'id' });
        s.createIndex('updated', 'updated');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

function reqP(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const db = {
  put: (store, value) => tx(store, 'readwrite', (s) => reqP(s.put(value))),
  get: (store, id) => tx(store, 'readonly', (s) => reqP(s.get(id))),
  del: (store, id) => tx(store, 'readwrite', (s) => reqP(s.delete(id))),
  all: (store) => tx(store, 'readonly', (s) => reqP(s.getAll())),
};

// Newest first
export async function listMedia(kind) {
  const all = await db.all('media');
  return all.filter((m) => !kind || m.kind === kind).sort((a, b) => b.created - a.created);
}
export async function listProjects() {
  const all = await db.all('projects');
  return all.sort((a, b) => b.updated - a.updated);
}
export async function saveProject(p) {
  p.updated = Date.now();
  await db.put('projects', p);
  return p;
}
