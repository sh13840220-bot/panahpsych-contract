// Draft fields persist across tabs/redirects in localStorage (7-day TTL).
// Encrypted file attachments stay in IndexedDB with tab key fallback.
const DRAFT_TTL_MS = 7 * 86400000;

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {}
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage;
  } catch {}
  return null;
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('panah-temporary-docs', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('docs');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
}

async function access(id: string, value?: object | null): Promise<any> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('docs', 'readwrite'),
        store = tx.objectStore('docs');
      const scan = store.openCursor();
      scan.onsuccess = () => {
        const c = scan.result;
        if (c) {
          if (c.value.until < Date.now()) c.delete();
          c.continue();
        }
      };
      const req: IDBRequest =
        value === undefined ? store.get(id) : value === null ? store.delete(id) : store.put(value, id);
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function clearDraft(key: string) {
  try {
    const store = getStorage();
    const id = store?.getItem(key + '.id') || sessionStorage.getItem(key + '.id');
    for (const suffix of ['', '.id', '.key']) {
      store?.removeItem(key + suffix);
      try {
        sessionStorage.removeItem(key + suffix);
      } catch {}
    }
    if (id) void access(id, null).catch(() => {});
  } catch {}
}

export function readDraft(key: string) {
  try {
    const store = getStorage();
    const raw = store?.getItem(key) || sessionStorage.getItem(key);
    const data = JSON.parse(raw || 'null');
    if (data?.until > Date.now()) return data;
    clearDraft(key);
  } catch {}
  return null;
}

export function saveDraft(key: string, data: object) {
  const store = getStorage();
  if (!store) return;
  store.setItem(key, JSON.stringify({ ...data, until: Date.now() + DRAFT_TTL_MS }));
}

async function secret(key: string, create: boolean) {
  const store = getStorage();
  let raw = store?.getItem(key + '.key') || null;
  if (!raw && create && store) {
    raw = JSON.stringify(Array.from(crypto.getRandomValues(new Uint8Array(32))));
    store.setItem(key + '.key', raw);
    store.setItem(key + '.id', crypto.randomUUID());
  }
  if (!raw) throw Error();
  return crypto.subtle.importKey('raw', new Uint8Array(JSON.parse(raw)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function saveFiles(key: string, files: Record<string, File>, current: () => boolean) {
  const store = getStorage();
  const token = await secret(key, true),
    id = store?.getItem(key + '.id');
  if (!id) return;
  const rows = await Promise.all(
    Object.entries(files).map(async ([label, file]) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const meta = new TextEncoder().encode(JSON.stringify([label, file.name, file.type]));
      const bytes = await new Blob([new Uint8Array([meta.length >> 8, meta.length & 255]), meta, file]).arrayBuffer();
      return { iv, cipher: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, token, bytes) };
    }),
  );
  if (current() && id === store?.getItem(key + '.id')) {
    await access(id, { rows, until: Date.now() + DRAFT_TTL_MS });
  }
}

export async function loadFiles(key: string): Promise<Record<string, File>> {
  const store = getStorage();
  const id = store?.getItem(key + '.id');
  if (!id) return {};
  const token = await secret(key, false),
    record = await access(id);
  const files: Record<string, File> = {};
  if (record?.until > Date.now()) {
    for (const { iv, cipher } of record.rows) {
      const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, token, cipher);
      const offset = 2 + new DataView(bytes).getUint16(0);
      const [label, name, type] = JSON.parse(new TextDecoder().decode(bytes.slice(2, offset)));
      files[label] = new File([bytes.slice(offset)], name, { type });
    }
  }
  return files;
}
