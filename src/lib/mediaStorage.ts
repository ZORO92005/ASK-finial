import { useEffect, useState } from 'react';

const DB_NAME = 'ask_studio_media_db';
const STORE_NAME = 'media_blobs';
const IDB_PREFIX = 'idb://';

const urlCache = new Map<string, string>();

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
  if (!isIndexedDbUrl(url)) return url;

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
    if (!isIndexedDbUrl(url)) return url;
    return urlCache.get(url) || '';
  });

  useEffect(() => {
    let cancelled = false;
    if (!url) {
      setResolved('');
      return;
    }
    if (!isIndexedDbUrl(url)) {
      setResolved(url);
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
