/**
 * Audio-Export: Rezept → Datei(en). OGG (Vorbis) und MP3 (LAME) kommen aus `wasm-media-encoders`
 * und werden erst beim ersten OGG/MP3-Export nachgeladen (eigener Chunk, läuft offline).
 * Lizenzen: Paket MIT, libvorbis BSD, LAME LGPL – siehe docs/PLAN.md.
 */
import {
  encodePcmWav,
  exportFileName,
  renderForExport,
  serializeBlip,
  variationRecipes,
  zipFiles,
  type AudioFormat,
  type ExportSettings,
  type Quality,
  type Recipe,
  type ZipEntry,
} from '../engine';

export const FORMAT_MIME: Record<AudioFormat, string> = { wav: 'audio/wav', ogg: 'audio/ogg', mp3: 'audio/mpeg' };

const OGG_QUALITY: Record<Quality, number> = { small: 2, standard: 5, high: 8 };
const MP3_QUALITY: Record<Quality, number> = { small: 7, standard: 4, high: 1 };

/** Kodiert fertige Samples (mono) im gewählten Format. */
export async function encodeAudio(data: Float32Array, s: Pick<ExportSettings, 'format' | 'bits' | 'rate' | 'quality'>): Promise<Uint8Array> {
  if (s.format === 'wav') return encodePcmWav(data, s.rate, s.bits);
  const lib = await import('wasm-media-encoders');
  const parts: Uint8Array[] = [];
  // in Häppchen kodieren, damit der Encoder-Puffer klein bleibt
  const CHUNK = 16384;
  if (s.format === 'ogg') {
    const enc = await lib.createOggEncoder();
    enc.configure({ channels: 1, sampleRate: s.rate, vbrQuality: OGG_QUALITY[s.quality] });
    for (let i = 0; i < data.length; i += CHUNK) parts.push(enc.encode([data.subarray(i, i + CHUNK)]).slice());
    parts.push(enc.finalize().slice());
  } else {
    const enc = await lib.createMp3Encoder();
    enc.configure({ channels: 1, sampleRate: s.rate, vbrQuality: MP3_QUALITY[s.quality] });
    for (let i = 0; i < data.length; i += CHUNK) parts.push(enc.encode([data.subarray(i, i + CHUNK)]).slice());
    parts.push(enc.finalize().slice());
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export interface ExportFile {
  name: string;
  data: Uint8Array;
  type: string;
}

/** Bekommt (fertig, gesamt) für die Statusleiste. */
export type ExportProgress = (done: number, total: number) => void;

/** Alle Dateien eines Exports einzeln: der Sound bzw. seine Varianten, auf Wunsch mit Rezept. */
export async function exportFiles(r: Recipe, s: ExportSettings, onProgress?: ExportProgress): Promise<ZipEntry[]> {
  const recipes = variationRecipes(r, s.variations, s.spread);
  const files: ZipEntry[] = [];
  for (let i = 0; i < recipes.length; i++) {
    onProgress?.(i, recipes.length);
    const data = await encodeAudio(renderForExport(recipes[i], s), s);
    files.push({ name: exportFileName(r.name, s.format, i, recipes.length), data });
    // der Oberfläche Luft lassen, damit der Fortschritt sichtbar wird
    await new Promise((res) => setTimeout(res, 0));
  }
  onProgress?.(recipes.length, recipes.length);
  if (s.recipe && recipes.length > 1) {
    files.push({ name: exportFileName(r.name, 'blip'), data: new TextEncoder().encode(serializeBlip(r)) });
  }
  return files;
}

/** Ein Sound → eine Audiodatei; mit Varianten → eine ZIP-Datei mit allen. */
export async function exportSound(r: Recipe, s: ExportSettings, onProgress?: ExportProgress): Promise<ExportFile> {
  const files = await exportFiles(r, s, onProgress);
  if (files.length === 1) return { ...files[0], type: FORMAT_MIME[s.format] };
  return { name: exportFileName(r.name, 'zip'), data: zipFiles(files, new Date()), type: 'application/zip' };
}
