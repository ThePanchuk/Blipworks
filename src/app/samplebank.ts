/**
 * Aufnahmen im Programm: Import aus Audiodateien (Datei-Dialog, Drag & Drop) und dauerhafte
 * Ablage im Browser-Speicher (IndexedDB – Aufnahmen sind zu groß für localStorage).
 * Dekodiert wird mit dem Audio-Decoder des Browsers bzw. der Desktop-App, also offline.
 */
import { getSample, prepareSample, registerSample, type SampleData } from '../engine';

const DB = 'blipworks';
const STORE = 'samples';
/** Größere Dateien lehnen wir ab, bevor der Decoder lange rechnet. */
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const AUDIO_ACCEPT = '.wav,.ogg,.mp3,.oga,.flac,.m4a,audio/*';

function openDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

/** Aufnahme dauerhaft ablegen (Fehler werden still geschluckt – dann fehlt sie nach dem Neustart). */
export async function storeSample(s: SampleData): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put({ id: s.id, name: s.name, rate: s.rate, data: s.data });
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

/**
 * Beim Start: die benötigten Aufnahmen laden, alle anderen löschen.
 * (Solange es keine Bibliothek gibt, braucht nur der aktuelle Sound seine Aufnahmen –
 * Etappe 8 ändert das.)
 */
export async function restoreSamples(keep: string[]): Promise<void> {
  const db = await openDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    const st = tx.objectStore(STORE);
    const req = st.openCursor();
    req.onsuccess = () => {
      const c = req.result;
      if (!c) return;
      const v = c.value as SampleData;
      if (keep.includes(v.id)) registerSample({ id: v.id, name: v.name, rate: v.rate, data: v.data });
      else c.delete();
      c.continue();
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}

export interface ImportResult {
  sample: SampleData;
  /** Die Datei war länger als erlaubt und wurde gekürzt. */
  truncated: boolean;
}

/** Audiodatei dekodieren, aufbereiten, registrieren und ablegen. Wirft verständliche Meldungen. */
export async function importAudioFile(file: File): Promise<ImportResult> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`“${file.name}” is too large (more than 60 MB).`);
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) throw new Error('This browser cannot read audio files.');
  const ctx = new C();
  let decoded: AudioBuffer;
  try {
    decoded = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error(`“${file.name}” could not be read. Try a WAV, OGG or MP3 file.`);
  } finally {
    void ctx.close();
  }
  if (decoded.length < 16) throw new Error(`“${file.name}” is empty.`);
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, i) => decoded.getChannelData(i));
  const { sample, truncated } = prepareSample(channels, decoded.sampleRate, file.name);
  const known = getSample(sample.id);
  registerSample(known ?? sample);
  if (!known) await storeSample(sample);
  return { sample: known ?? sample, truncated };
}

/** Datei-Dialog für Audiodateien. */
export function pickAudioFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = AUDIO_ACCEPT;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

/** Sieht die Datei nach Audio aus (für Drag & Drop)? */
export function isAudioFile(f: File): boolean {
  return f.type.startsWith('audio/') || /\.(wav|ogg|oga|mp3|flac|m4a)$/i.test(f.name);
}
