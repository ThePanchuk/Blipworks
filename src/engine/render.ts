/**
 * Rezept → Samples. Die Engine rechnet komplett selbst (kein Web Audio), damit Vorschau,
 * Export, Tests und die spätere Spiel-Bibliothek bitgenau denselben Klang liefern.
 * Soundeffekte sind kurz: selbst eine 2-Sekunden-Explosion sind nur ~90 000 Samples.
 */
import { LowpassSVF, NoiseSource, oscSample, quantize, reverb, saturate } from './dsp';
import { createRng } from './rng';
import type { Recipe } from './recipe';

export interface RenderOptions {
  sampleRate?: number;
  /** Spitzenpegel auf −1 dBFS bringen (Standard: an). */
  normalize?: boolean;
}

export interface RenderResult {
  samples: Float32Array;
  sampleRate: number;
  /** Gesamtdauer inklusive Hallfahne in Sekunden. */
  duration: number;
  /** Spitzenpegel vor der Normalisierung (zur Diagnose). */
  rawPeak: number;
}

export const DEFAULT_SAMPLE_RATE = 44100;
const TARGET_PEAK = 0.891; // −1 dBFS
const FADE = 0.004; // weiches Ende gegen Knackser

/** Lautstärkehüllkurve: Anstieg, Halten, exponentielles Abklingen auf −60 dB, kurzer Ausklang. */
export function envelopeAt(r: Recipe, t: number): number {
  const { length, attack } = r;
  if (t < 0 || t >= length) return 0;
  if (t < attack) return t / attack;
  const holdEnd = attack + (length - attack) * r.sustain;
  let a = 1;
  if (t > holdEnd) {
    const span = Math.max(1e-6, length - holdEnd);
    a = Math.exp((Math.log(0.001) * (t - holdEnd)) / span);
  }
  const fadeStart = length - FADE;
  if (t > fadeStart) a *= (length - t) / FADE;
  return a;
}

/** Grundtonhöhe ohne Vibrato. */
export function pitchAt(r: Recipe, t: number): number {
  const p = r.pitch;
  if (p.jumpRatio > 0) return t >= p.jumpAt ? p.start * p.jumpRatio : p.start;
  if (p.end === p.start) return p.start;
  return p.start * Math.pow(p.end / p.start, Math.min(1, t / r.length));
}

function cutoffAt(r: Recipe, t: number): number {
  const f = r.filter;
  if (f.cutoffEnd <= 0) return f.cutoff;
  return f.cutoff * Math.pow(f.cutoffEnd / f.cutoff, Math.min(1, t / r.length));
}

/** Länge der Hallfahne in Sekunden. */
export function tailLength(r: Recipe): number {
  return r.space > 0 ? 0.3 + 1.7 * r.space : 0;
}

export function render(r: Recipe, opts: RenderOptions = {}): RenderResult {
  const sr = opts.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const retro = r.mode === 'retro';
  const mainN = Math.max(1, Math.ceil(r.length * sr));
  const total = mainN + Math.ceil(tailLength(r) * sr);
  const out = new Float32Array(total);

  const rng = createRng(r.seed ^ 0x5bd1e995);
  const tones = r.layers.filter((l) => l.kind === 'tone');
  const noises = r.layers
    .filter((l) => l.kind === 'noise')
    .map((l) => ({ layer: l, src: new NoiseSource(l.color, rng, sr) }));
  const phases = new Float64Array(tones.length);
  const detunes = tones.map((l) => Math.pow(2, l.detune / 12));

  const filter = new LowpassSVF(sr);
  const filterOn = r.filter.cutoff < 19000 || (r.filter.cutoffEnd > 0 && r.filter.cutoffEnd < 19000);
  const vib = r.pitch.vibratoDepth > 0 && r.pitch.vibratoRate > 0;

  for (let i = 0; i < mainN; i++) {
    const t = i / sr;
    let f = pitchAt(r, t);
    if (vib) f *= Math.pow(2, (r.pitch.vibratoDepth / 12) * Math.sin(2 * Math.PI * r.pitch.vibratoRate * t));
    const pitchRatio = f / r.pitch.start;

    let x = 0;
    for (let k = 0; k < tones.length; k++) {
      const l = tones[k];
      const dt = Math.min(0.5, (f * detunes[k]) / sr);
      phases[k] += dt;
      if (phases[k] >= 1) phases[k] -= Math.floor(phases[k]);
      x += l.level * oscSample(l.wave, phases[k], dt, l.duty, retro);
    }
    for (const { layer, src } of noises) {
      const rate = layer.rate > 0 && layer.trackPitch ? layer.rate * pitchRatio : layer.rate;
      x += layer.level * src.next(rate);
    }

    if (filterOn) {
      if ((i & 15) === 0) filter.set(cutoffAt(r, t), r.filter.resonance);
      x = filter.process(x);
    }
    x = saturate(x, r.drive);
    // Bittiefe nach der Hüllkurve: auch das Abklingen wird stufig – wie bei echten Konsolen
    out[i] = quantize(x * envelopeAt(r, t), r.bitDepth);
  }

  if (r.space > 0) {
    const wet = reverb(out, sr, r.space);
    const mix = r.space * 1.5;
    for (let i = 0; i < total; i++) out[i] += wet[i] * mix;
  }

  let peak = 0;
  for (let i = 0; i < total; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (opts.normalize !== false && peak > 1e-9) {
    const g = TARGET_PEAK / peak;
    for (let i = 0; i < total; i++) out[i] *= g;
  }
  return { samples: out, sampleRate: sr, duration: total / sr, rawPeak: peak };
}
