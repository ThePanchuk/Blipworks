/**
 * Export ohne DOM: Einstellungen, Pegel, WAV 16/24 Bit, Varianten, Dateinamen und ein kleiner
 * ZIP-Schreiber (ungepackt) für den Stapel-Export. OGG/MP3 kodiert `src/app/encoders.ts`.
 */
import { mutate } from './presets';
import { type Recipe } from './recipe';
import { render } from './render';

export type AudioFormat = 'wav' | 'ogg' | 'mp3';
export type Quality = 'small' | 'standard' | 'high';
export type Spread = 'subtle' | 'clear';

export interface ExportSettings {
  format: AudioFormat;
  /** Nur WAV. */
  bits: 16 | 24;
  rate: 22050 | 44100 | 48000;
  /** Nur OGG/MP3. */
  quality: Quality;
  /** Spitzenpegel in dBFS; null = Pegel unverändert lassen (nur über 0 dBFS wird begrenzt). */
  peak: number | null;
  variations: 1 | 3 | 5 | 10;
  /** Wie stark sich die Varianten unterscheiden. */
  spread: Spread;
  /** Beim Stapel-Export das Rezept (.blip) mit in die ZIP-Datei legen. */
  recipe: boolean;
}

export const AUDIO_FORMATS: readonly AudioFormat[] = ['wav', 'ogg', 'mp3'];
export const EXPORT_RATES = [22050, 44100, 48000] as const;
export const VARIATION_COUNTS = [1, 3, 5, 10] as const;
export const PEAK_LEVELS = [-0.1, -1, -3, -6] as const;

export const DEFAULT_EXPORT: ExportSettings = {
  format: 'wav',
  bits: 16,
  rate: 44100,
  quality: 'standard',
  peak: -1,
  variations: 1,
  spread: 'subtle',
  recipe: true,
};

const pick = <T>(list: readonly T[], v: unknown, fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

/** Gespeicherte oder fremde Einstellungen in gültige verwandeln. */
export function normalizeExportSettings(raw: unknown): ExportSettings {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_EXPORT;
  return {
    format: pick(AUDIO_FORMATS, o.format, d.format),
    bits: pick([16, 24] as const, o.bits, d.bits),
    rate: pick(EXPORT_RATES, o.rate, d.rate),
    quality: pick(['small', 'standard', 'high'] as const, o.quality, d.quality),
    peak: o.peak === null ? null : pick(PEAK_LEVELS, o.peak, -1),
    variations: pick(VARIATION_COUNTS, o.variations, d.variations),
    spread: pick(['subtle', 'clear'] as const, o.spread, d.spread),
    recipe: typeof o.recipe === 'boolean' ? o.recipe : d.recipe,
  };
}

/** Rendern in der Export-Abtastrate und auf den gewünschten Spitzenpegel bringen. */
export function renderForExport(r: Recipe, s: Pick<ExportSettings, 'rate' | 'peak'>): Float32Array {
  const out = render(r, { sampleRate: s.rate, normalize: false }).samples;
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const target = s.peak === null ? 1 : 10 ** (s.peak / 20);
  // „aus“: nur leiser machen, wenn es sonst übersteuern würde
  const g = peak < 1e-9 ? 1 : s.peak === null ? Math.min(1, target / peak) : target / peak;
  if (g !== 1) for (let i = 0; i < out.length; i++) out[i] *= g;
  return out;
}

/** WAV (PCM, mono) mit 16 oder 24 Bit. */
export function encodePcmWav(data: Float32Array, rate: number, bits: 16 | 24 = 16): Uint8Array {
  const bytes = bits / 8;
  const size = data.length * bytes;
  const out = new Uint8Array(44 + size);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + size, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * bytes, true);
  v.setUint16(32, bytes, true);
  v.setUint16(34, bits, true);
  text(36, 'data');
  v.setUint32(40, size, true);
  const max = bits === 16 ? 32767 : 8388607;
  for (let i = 0; i < data.length; i++) {
    const x = Math.round(Math.max(-1, Math.min(1, data[i])) * max);
    const at = 44 + i * bytes;
    if (bits === 16) v.setInt16(at, x, true);
    else {
      out[at] = x & 0xff;
      out[at + 1] = (x >> 8) & 0xff;
      out[at + 2] = (x >> 16) & 0xff;
    }
  }
  return out;
}

const SPREAD_AMOUNT: Record<Spread, number> = { subtle: 0.06, clear: 0.16 };

/**
 * Varianten für den Export: die erste ist der Sound selbst, die übrigen leicht abgewandelt.
 * Gleiches Rezept → gleiche Varianten (Seeds hängen nur am Rezept-Seed).
 */
export function variationRecipes(r: Recipe, count: number, spread: Spread = 'subtle'): Recipe[] {
  const out = [r];
  for (let i = 1; i < count; i++) {
    const seed = (Math.imul(r.seed + 1, 0x9e3779b1) + i * 0x85ebca6b) >>> 0;
    out.push({ ...mutate(r, seed || i, SPREAD_AMOUNT[spread]), name: r.name });
  }
  return out;
}

/** Dateiname ohne Zeichen, die Windows nicht mag. */
export function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/[. ]+$/, '').trim() || 'Untitled';
}

/** „Coin 3.wav“ oder bei Varianten „Coin 3_02.wav“. */
export function exportFileName(name: string, ext: string, index = 0, count = 1): string {
  const base = safeFileName(name);
  if (count <= 1) return `${base}.${ext}`;
  return `${base}_${String(index + 1).padStart(2, '0')}.${ext}`;
}

/** Ungefähre Bitrate in kbit/s (mono, VBR; gemessen an Münze und Explosion) – für die Größenschätzung. */
const LOSSY_KBPS: Record<Exclude<AudioFormat, 'wav'>, Record<Quality, number>> = {
  ogg: { small: 40, standard: 56, high: 80 },
  mp3: { small: 40, standard: 56, high: 80 },
};

export function estimateBytes(seconds: number, s: ExportSettings): number {
  if (s.format === 'wav') return 44 + Math.ceil(seconds * s.rate) * (s.bits / 8);
  return Math.ceil(((LOSSY_KBPS[s.format][s.quality] * 1000) / 8) * seconds) + 1000;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} bytes`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------------------------
// ZIP (Methode „stored“, ohne Kompression – Audio lässt sich ohnehin kaum packen)

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

/** Packt Dateien in ein ZIP-Archiv. `date` bestimmt den Zeitstempel (Standard: 1.1.1980). */
export function zipFiles(files: readonly ZipEntry[], date = new Date(1980, 0, 1)): Uint8Array {
  const enc = new TextEncoder();
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // Namen in UTF-8
    lv.setUint16(8, 0, true); // stored
    lv.setUint16(10, time, true);
    lv.setUint16(12, day, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, f.data.length, true);
    lv.setUint32(22, f.data.length, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const head = new Uint8Array(46 + name.length);
    const cv = new DataView(head.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, day, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, f.data.length, true);
    cv.setUint32(24, f.data.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    head.set(name, 46);
    parts.push(local, f.data);
    central.push(head);
    offset += local.length + f.data.length;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of all) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
