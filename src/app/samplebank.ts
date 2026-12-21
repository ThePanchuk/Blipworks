/**
 * Aufnahmen im Programm: Import aus Audiodateien (Datei-Dialog, Drag & Drop) und dauerhafte
 * Ablage im Browser-Speicher (IndexedDB – Aufnahmen sind zu groß für localStorage).
 * Dekodiert wird mit dem Audio-Decoder des Browsers bzw. der Desktop-App, also offline.
 */
import { getSample, hasSample, prepareSample, registerSample, type SampleData } from '../engine';
import { withStore } from './db';

/** Größere Dateien lehnen wir ab, bevor der Decoder lange rechnet. */
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const AUDIO_ACCEPT = '.wav,.ogg,.mp3,.oga,.flac,.m4a,audio/*';

/** Aufnahme dauerhaft ablegen (Fehler werden still geschluckt – dann fehlt sie nach dem Neustart). */
export async function storeSample(s: SampleData): Promise<void> {
  await withStore('samples', 'readwrite', (st) => void st.put({ id: s.id, name: s.name, rate: s.rate, data: s.data }));
}

/** Holt Aufnahmen in den Arbeitsspeicher, die ein Sound braucht (schon geladene kosten nichts). */
export async function loadSamples(ids: readonly string[]): Promise<void> {
  const missing = ids.filter((id) => !hasSample(id));
  if (!missing.length) return;
  await withStore('samples', 'readonly', (st) => {
    for (const id of missing) {
      const req = st.get(id);
      req.onsuccess = () => {
        const v = req.result as SampleData | undefined;
        if (v) registerSample({ id: v.id, name: v.name, rate: v.rate, data: v.data });
      };
    }
  });
}

/**
 * Löscht Aufnahmen, die weder ein gespeicherter Sound noch die laufende Sitzung braucht.
 * Nur aufrufen, wenn die Bibliothek vollständig gelesen wurde – sonst gingen Aufnahmen verloren.
 */
export async function cleanSamples(keep: readonly string[]): Promise<void> {
  const wanted = new Set(keep);
  await withStore('samples', 'readwrite', (st) => {
    const req = st.getAllKeys();
    req.onsuccess = () => {
      for (const id of req.result as string[]) if (!wanted.has(id) && !hasSample(id)) st.delete(id);
    };
  });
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
