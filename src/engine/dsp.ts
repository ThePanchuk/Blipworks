// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Kleine DSP-Bausteine: Oszillatoren mit optionaler Kantenglättung (PolyBLEP),
 * Zustandsvariablen-Filter, Rauschquellen und ein Hall nach Freeverb-Art.
 * Alles in reinem TypeScript – läuft identisch im Browser, in Node (Tests) und später im Spiel.
 */
import type { Rng } from './rng';
import type { FilterType, Material, NoiseColor, Wave } from './recipe';

/** PolyBLEP-Korrektur gegen Aliasing an Sprungstellen (t = Phase 0…1, dt = Phasenschritt). */
function blep(t: number, dt: number): number {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
}

/**
 * Ein Sample einer Wellenform bei Phase 0…1.
 * retro = true: harte, ungeglättete Kanten und 16-stufiges Dreieck wie bei alten Konsolen.
 */
export function oscSample(wave: Wave, phase: number, dt: number, duty: number, retro: boolean): number {
  switch (wave) {
    case 'sine':
      return Math.sin(2 * Math.PI * phase);
    case 'triangle': {
      const tri = phase < 0.5 ? 4 * phase - 1 : 3 - 4 * phase;
      return retro ? Math.round(tri * 7.5) / 7.5 : tri;
    }
    case 'sawtooth': {
      const saw = 2 * phase - 1;
      return retro ? saw : saw - blep(phase, dt);
    }
    case 'square': {
      let sq = phase < duty ? 1 : -1;
      if (!retro) {
        sq += blep(phase, dt);
        sq -= blep((phase - duty + 1) % 1, dt);
      }
      // Gleichanteil bei schmalem Tastgrad entfernen, sonst wandert die Welle aus der Mitte
      return sq - (2 * duty - 1);
    }
  }
}

/**
 * Zustandsvariablen-Filter (stabil auch bei schnell wandernder Grenzfrequenz).
 * Liefert je nach Typ Tiefpass, Hochpass oder Bandpass aus derselben Rechnung.
 */
export class SVF {
  type: FilterType = 'lowpass';
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 1;
  private a2 = 0;
  private a3 = 0;
  private k = 2;

  constructor(private readonly sampleRate: number) {}

  set(cutoff: number, resonance: number): void {
    const fc = Math.min(cutoff, this.sampleRate * 0.45);
    const g = Math.tan((Math.PI * fc) / this.sampleRate);
    const q = 0.5 + resonance * 9.5;
    this.k = 1 / q;
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }

  process(x: number): number {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    if (this.type === 'lowpass') return v2;
    if (this.type === 'bandpass') return v1;
    return x - this.k * v1 - v2;
  }
}

/** Rauschquelle mit Sample & Hold. Die Rate kann sich pro Sample ändern. */
export class NoiseSource {
  private value = 0;
  private hold = 1;
  private lfsr = 1;
  private b0 = 0;
  private b1 = 0;
  private b2 = 0;

  constructor(
    private readonly color: NoiseColor,
    private readonly rng: Rng,
    private readonly sampleRate: number,
  ) {}

  /** rate in Hz; 0 = jedes Sample ein neuer Wert. */
  next(rate: number): number {
    if (rate <= 0 || rate >= this.sampleRate) {
      this.value = this.fresh();
      return this.value;
    }
    this.hold += rate / this.sampleRate;
    if (this.hold >= 1) {
      this.hold -= Math.floor(this.hold);
      this.value = this.fresh();
    }
    return this.value;
  }

  private fresh(): number {
    if (this.color === 'lfsr') {
      // 15-Bit-Schieberegister mit Rückkopplung aus Bit 0 und 1 – der „Rausch-Kanal“ alter Konsolen
      const bit = (this.lfsr ^ (this.lfsr >> 1)) & 1;
      this.lfsr = (this.lfsr >> 1) | (bit << 14);
      return this.lfsr & 1 ? 1 : -1;
    }
    const white = this.rng() * 2 - 1;
    if (this.color === 'white') return white;
    // Rosa Rauschen nach Paul Kellet (Sparversion)
    this.b0 = 0.99765 * this.b0 + white * 0.099046;
    this.b1 = 0.963 * this.b1 + white * 0.2965164;
    this.b2 = 0.57 * this.b2 + white * 1.0526913;
    return (this.b0 + this.b1 + this.b2 + white * 0.1848) * 0.3;
  }
}

/** Sättigung: weich begrenzende tanh-Kurve, Pegel bleibt bei drive = 0 unverändert. */
export function saturate(x: number, drive: number): number {
  if (drive <= 0) return x;
  const k = 1 + drive * 12;
  return Math.tanh(x * k) / Math.tanh(k);
}

/** Bittiefe reduzieren (bits = 0 → aus). */
export function quantize(x: number, bits: number): number {
  if (bits <= 0) return x;
  const steps = 2 ** (bits - 1);
  return Math.round(x * steps) / steps;
}

const COMBS = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const ALLPASSES = [556, 441, 341, 225];

/**
 * Hall nach Freeverb-Art (8 Kammfilter parallel, 4 Allpässe in Reihe), mono.
 * Gibt nur das Hallsignal zurück; die Mischung macht der Aufrufer.
 */
export function reverb(input: Float32Array, sampleRate: number, size: number): Float32Array {
  const scale = sampleRate / 44100;
  const feedback = 0.7 + 0.28 * size;
  const damp = 0.3;
  const out = new Float32Array(input.length);
  const combs = COMBS.map((d) => ({ buf: new Float32Array(Math.max(1, Math.round(d * scale))), i: 0, store: 0 }));
  const aps = ALLPASSES.map((d) => ({ buf: new Float32Array(Math.max(1, Math.round(d * scale))), i: 0 }));
  for (let n = 0; n < input.length; n++) {
    const x = input[n] * 0.015;
    let acc = 0;
    for (const c of combs) {
      const y = c.buf[c.i];
      c.store = y * (1 - damp) + c.store * damp;
      c.buf[c.i] = x + c.store * feedback;
      if (++c.i >= c.buf.length) c.i = 0;
      acc += y;
    }
    for (const a of aps) {
      const b = a.buf[a.i];
      a.buf[a.i] = acc + b * 0.5;
      acc = b - acc;
      if (++a.i >= a.buf.length) a.i = 0;
    }
    out[n] = acc;
  }
  return out;
}

/**
 * Eigenschwingungen angeschlagener Körper: Frequenzverhältnisse zur Grundschwingung und
 * relative Abklingzeiten. Werte angelehnt an Lehrbuchwerte (frei schwingender Stab,
 * Marimba-Holz, Glas, Kesselpauke/Membran), für Spielzwecke gerundet.
 */
export const MODAL_TABLES: Record<Material, { ratios: readonly number[]; decays: readonly number[] }> = {
  metal: { ratios: [1, 2.756, 5.404, 8.933, 13.345], decays: [1, 0.75, 0.55, 0.4, 0.3] },
  wood: { ratios: [1, 3.984, 9.0, 14.2], decays: [1, 0.35, 0.18, 0.1] },
  glass: { ratios: [1, 2.32, 4.25, 6.63, 9.38], decays: [1, 0.85, 0.7, 0.55, 0.45] },
  membrane: { ratios: [1, 1.594, 2.136, 2.296, 2.653, 2.918], decays: [1, 0.7, 0.55, 0.5, 0.45, 0.4] },
};

/**
 * Echo mit Rückkopplung, auf den Puffer angewendet: jede Wiederholung kommt `time` Sekunden
 * später und um `feedback` leiser. Der Puffer muss Platz für die Wiederholungen haben.
 */
export function applyEcho(buf: Float32Array, sampleRate: number, time: number, feedback: number, mix: number): void {
  const d = Math.max(1, Math.round(time * sampleRate));
  const dry = buf.slice();
  const line = new Float32Array(buf.length);
  for (let i = d; i < buf.length; i++) {
    line[i] = dry[i - d] + feedback * line[i - d];
    buf[i] += mix * line[i];
  }
}
