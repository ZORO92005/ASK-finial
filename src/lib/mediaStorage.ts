import { useEffect, useState } from 'react';

const DB_NAME = 'ask_studio_media_db';
const STORE_NAME = 'media_blobs';
const IDB_PREFIX = 'idb://';

const urlCache = new Map<string, string>();

// Build prefixes dynamically so Vite's build-time `/assets/` chunk rewriter never mutates these checks.
const STATIC_ROOT_PREFIXES = [
  ['', 'assets', ''].join('/'),
  ['', 'static-media', ''].join('/'),
  ['', 'static-data', ''].join('/'),
];

/** Prepends Vite BASE_URL (e.g. `/ASK-finial/`) to root-relative static paths so GitHub Pages subpath hosting works. */
export function withBasePath(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('idb://') ||
    trimmed.startsWith('//')
  ) {
    return trimmed;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normBase = base.endsWith('/') ? base : `${base}/`;
  if (normBase === '/') return trimmed;
  if (trimmed.startsWith(normBase)) return trimmed;
  if (STATIC_ROOT_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    return `${normBase}${trimmed.slice(1)}`;
  }
  return trimmed;
}

/** Recursively rewrites `/assets/`, `/static-media/`, and `/static-data/` string values with Vite BASE_URL. */
export function rewriteObjectAssetUrls<T>(value: T): T {
  if (typeof value === 'string') {
    return withBasePath(value) as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => rewriteObjectAssetUrls(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = rewriteObjectAssetUrls(v);
    }
    return out as T;
  }
  return value;
}

/** Fetches a live `/api/*` JSON endpoint, falling back cleanly to `public/static-data/<file>` on static hosts (GitHub Pages). */
export async function fetchJsonWithStaticFallback<T>(
  apiUrl: string,
  staticFileName: string
): Promise<{ data: T | null; fromServer: boolean }> {
  try {
    const res = await fetch(apiUrl, { credentials: 'same-origin' });
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ctype.includes('application/json')) {
      const data = (await res.json()) as T;
      return { data: rewriteObjectAssetUrls(data), fromServer: true };
    }
  } catch {
    // Offline or static-only host — fall through to static snapshot
  }

  try {
    const staticUrl = withBasePath(`/static-data/${staticFileName}`);
    const sRes = await fetch(staticUrl);
    const sType = (sRes.headers.get('content-type') || '').toLowerCase();
    if (sRes.ok && sType.includes('application/json')) {
      const data = (await sRes.json()) as T;
      return { data: rewriteObjectAssetUrls(data), fromServer: false };
    }
  } catch {
    // No static snapshot available
  }
  return { data: null, fromServer: false };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isIndexedDbUrl(url?: string): boolean {
  return Boolean(url && url.startsWith(IDB_PREFIX));
}

export async function saveMediaFile(file: File): Promise<string> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(file, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  const objectUrl = URL.createObjectURL(file);
  const key = `${IDB_PREFIX}${id}`;
  urlCache.set(key, objectUrl);
  return key;
}

export async function resolveMediaUrl(url?: string): Promise<string> {
  if (!url) return '';
  if (!isIndexedDbUrl(url)) return withBasePath(url);

  const cached = urlCache.get(url);
  if (cached) return cached;

  const key = url.slice(IDB_PREFIX.length);
  const db = await openDb();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () => reject(req.error);
  });

  if (!blob) return '';
  const objectUrl = URL.createObjectURL(blob);
  urlCache.set(url, objectUrl);
  return objectUrl;
}

export async function deleteMediaFile(url?: string): Promise<void> {
  if (!url || !isIndexedDbUrl(url)) return;
  const cached = urlCache.get(url);
  if (cached) {
    URL.revokeObjectURL(cached);
    urlCache.delete(url);
  }
  const key = url.slice(IDB_PREFIX.length);
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function useResolvedMediaUrl(url?: string): string {
  const [resolved, setResolved] = useState<string>(() => {
    if (!url) return '';
    if (!isIndexedDbUrl(url)) return withBasePath(url);
    return urlCache.get(url) || '';
  });

  useEffect(() => {
    let cancelled = false;
    if (!url) {
      setResolved('');
      return;
    }
    if (!isIndexedDbUrl(url)) {
      setResolved(withBasePath(url));
      return;
    }
    resolveMediaUrl(url)
      .then((next) => {
        if (!cancelled) setResolved(next);
      })
      .catch(() => {
        if (!cancelled) setResolved('');
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return resolved;
}
