/**
 * Browser-Speicher (IndexedDB „blipworks“): Aufnahmen, gespeicherte Sounds und Projekte.
 * Version 1 hatte nur `samples`; Version 2 (Etappe 8) ergänzt `sounds` und `projects`.
 */
const DB = 'blipworks';
const VERSION = 2;
export type StoreName = 'samples' | 'sounds' | 'projects';
const STORES: readonly StoreName[] = ['samples', 'sounds', 'projects'];

/** null = kein Speicher verfügbar (z. B. gesperrt im privaten Modus). */
export function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(DB, VERSION);
    } catch {
      return resolve(null);
    }
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

/** Führt `work` in einer Transaktion aus; true, wenn sie wirklich abgeschlossen wurde. */
export async function withStore(name: StoreName, mode: IDBTransactionMode, work: (st: IDBObjectStore) => void): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  try {
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(name, mode);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
      work(tx.objectStore(name));
    });
  } catch {
    return false;
  } finally {
    db.close();
  }
}

/** Alle Einträge eines Speichers; null bei Fehlern (nicht mit „leer“ verwechseln!). */
export async function readAll(name: StoreName): Promise<unknown[] | null> {
  let rows: unknown[] = [];
  const ok = await withStore(name, 'readonly', (st) => {
    const req = st.getAll();
    req.onsuccess = () => (rows = req.result);
  });
  return ok ? rows : null;
}
