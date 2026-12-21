// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Aufnahmen (Samples) für die Sample-Ebene. Das Rezept speichert nur die Kennung einer Aufnahme;
 * die Samples selbst liegen in diesem Speicher – im Programm (IndexedDB), in .blip-Dateien
 * (eingebettet, siehe encodeSample) und später in der Spiel-Bibliothek.
 *
 * Kennung = Prüfsumme über die 16-Bit-Daten: dieselbe Aufnahme bekommt immer dieselbe Kennung,
 * egal wie oft sie importiert wird.
 */

export interface SampleData {
  /** Kennung „s-…“ (Prüfsumme über Inhalt und Abtastrate). */
  id: string;
  /** Dateiname zur Anzeige. */
  name: string;
  /** Abtastrate der Daten in Hz. */
  rate: number;
  /** Mono, −1 … 1. */
  data: Float32Array;
}

/** Längere Aufnahmen werden beim Import auf diese Länge gekürzt (Sekunden). */
export const MAX_SAMPLE_SECONDS = 10;

const bank = new Map<string, SampleData>();
let version = 0;

/** Zählt bei jeder Änderung hoch – der Render-Zwischenspeicher erkennt daran neue Aufnahmen. */
export function sampleVersion(): number {
  return version;
}

export function registerSample(s: SampleData): void {
  bank.set(s.id, s);
  version++;
}

export function getSample(id: string): SampleData | undefined {
  return bank.get(id);
}

export function hasSample(id: string): boolean {
  return bank.has(id);
}

/** Nur für Tests: Speicher leeren. */
export function clearSamples(): void {
  bank.clear();
  version++;
}

/** Float → 16 Bit (so werden Aufnahmen gespeichert und eingebettet). */
export function toInt16(data: Float32Array): Int16Array {
  const out = new Int16Array(data.length);
  for (let i = 0; i < data.length; i++) {
    const x = Math.max(-1, Math.min(1, data[i]));
    out[i] = Math.round(x * 32767);
  }
  return out;
}

export function fromInt16(data: Int16Array): Float32Array {
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = data[i] / 32767;
  return out;
}

/** Kennung einer Aufnahme: FNV-1a über Abtastrate und 16-Bit-Werte. */
export function sampleId(data: Float32Array, rate: number): string {
  const pcm = toInt16(data);
  let h = 0x811c9dc5 ^ rate;
  for (let i = 0; i < pcm.length; i++) {
    h ^= pcm[i] & 0xff;
    h = Math.imul(h, 0x01000193);
    h ^= (pcm[i] >> 8) & 0xff;
    h = Math.imul(h, 0x01000193);
  }
  h ^= pcm.length;
  h = Math.imul(h, 0x01000193);
  return `s-${(h >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Aufbereiten nach dem Dekodieren: Kanäle zu Mono mischen, auf MAX_SAMPLE_SECONDS kürzen,
 * Spitzenpegel auf 1 bringen (die Lautstärke regelt die Ebene). truncated = wurde gekürzt.
 */
export function prepareSample(channels: Float32Array[], rate: number, name: string): { sample: SampleData; truncated: boolean } {
  const full = channels[0]?.length ?? 0;
  const n = Math.min(full, Math.round(MAX_SAMPLE_SECONDS * rate));
  const data = new Float32Array(n);
  for (const ch of channels) for (let i = 0; i < n; i++) data[i] += ch[i] / channels.length;
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(data[i]));
  if (peak > 1e-6) for (let i = 0; i < n; i++) data[i] /= peak;
  const clean = name.replace(/\.[a-z0-9]+$/i, '').trim().slice(0, 60) || 'Recording';
  return { sample: { id: sampleId(data, rate), name: clean, rate, data }, truncated: full > n };
}

// ------------------------------------------------------------------ Einbetten in .blip-Dateien

function bytesToBase64(bytes: Uint8Array): string {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

function base64ToBytes(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Aufnahme als JSON-taugliches Objekt (16 Bit, Little Endian, Base64). */
export interface EncodedSample {
  name: string;
  rate: number;
  pcm16: string;
}

export function encodeSample(s: SampleData): EncodedSample {
  const pcm = toInt16(s.data);
  const bytes = new Uint8Array(pcm.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < pcm.length; i++) view.setInt16(i * 2, pcm[i], true);
  return { name: s.name, rate: s.rate, pcm16: bytesToBase64(bytes) };
}

/** Eingebettete Aufnahme lesen; liefert null bei kaputten Daten. */
export function decodeSample(id: string, raw: unknown): SampleData | null {
  const e = raw as Partial<EncodedSample> | null;
  if (!e || typeof e.pcm16 !== 'string' || typeof e.rate !== 'number' || !(e.rate >= 4000 && e.rate <= 192000)) return null;
  try {
    const bytes = base64ToBytes(e.pcm16);
    const view = new DataView(bytes.buffer);
    const pcm = new Int16Array(Math.floor(bytes.length / 2));
    for (let i = 0; i < pcm.length; i++) pcm[i] = view.getInt16(i * 2, true);
    const name = typeof e.name === 'string' && e.name.trim() ? e.name.trim().slice(0, 60) : 'Recording';
    return { id, name, rate: e.rate, data: fromInt16(pcm) };
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ WAV

/** 16-Bit-Mono-WAV (für Tests und den Export in Etappe 7). */
export function encodeWav(data: Float32Array, rate: number): Uint8Array {
  const pcm = toInt16(data);
  const out = new Uint8Array(44 + pcm.length * 2);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + pcm.length * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
  return out;
}
