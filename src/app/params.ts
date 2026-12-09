/**
 * Regler-Definitionen: wie ein Schieberegler einen Wert im Rezept liest, schreibt und anzeigt.
 * Reines TypeScript, damit die Umrechnungen getestet werden können.
 */
import type { NoiseColor, Recipe, Wave } from '../engine';

export interface ParamDef {
  id: string;
  label: string;
  /** Kurzer Hilfetext für die Statusleiste. */
  hint: string;
  min: number;
  max: number;
  /** Schrittweite bei linearen Reglern. */
  step?: number;
  /** Logarithmische Skala (Frequenzen, Zeiten). */
  log?: boolean;
  get(r: Recipe): number;
  set(r: Recipe, v: number): void;
  format(v: number, r: Recipe): string;
  disabled?(r: Recipe): boolean;
}

/** Auflösung logarithmischer Regler. */
export const LOG_STEPS = 1000;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const st12 = (ratio: number) => 12 * Math.log2(ratio);

/** Attribute für das <input type="range">. */
export function sliderAttrs(d: ParamDef): { min: number; max: number; step: number } {
  return d.log ? { min: 0, max: LOG_STEPS, step: 1 } : { min: d.min, max: d.max, step: d.step ?? (d.max - d.min) / 1000 };
}

/** Wert → Reglerstellung. */
export function toSlider(d: ParamDef, v: number): number {
  const x = clamp(v, d.min, d.max);
  if (!d.log) return x;
  return Math.round((Math.log(x / d.min) / Math.log(d.max / d.min)) * LOG_STEPS);
}

/** Reglerstellung → Wert. */
export function fromSlider(d: ParamDef, pos: number): number {
  if (!d.log) return clamp(pos, d.min, d.max);
  return d.min * Math.pow(d.max / d.min, clamp(pos, 0, LOG_STEPS) / LOG_STEPS);
}

export function fmtHz(v: number): string {
  if (v >= 1000) return `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)} kHz`;
  return `${Math.round(v)} Hz`;
}
export function fmtTime(s: number): string {
  if (s < 0.01) return `${(s * 1000).toFixed(1)} ms`;
  if (s < 1) return `${Math.round(s * 1000)} ms`;
  return `${s.toFixed(2)} s`;
}
const fmtPct = (v: number) => `${Math.round(v * 100)}%`;
const fmtSt = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v)} st`;

export const BASIC_PARAMS: readonly ParamDef[] = [
  {
    id: 'pitch', label: 'Pitch', hint: 'How high the sound starts.', min: 30, max: 6000, log: true,
    get: (r) => r.pitch.start,
    set: (r, v) => {
      const k = v / r.pitch.start;
      r.pitch.start = v;
      r.pitch.end = clamp(r.pitch.end * k, 20, 8000);
    },
    format: fmtHz,
  },
  {
    id: 'sweep', label: 'Sweep', hint: 'Slides the pitch up or down over the sound (semitones).', min: -48, max: 48, step: 1,
    get: (r) => Math.round(st12(r.pitch.end / r.pitch.start)),
    set: (r, v) => {
      r.pitch.end = clamp(r.pitch.start * Math.pow(2, v / 12), 20, 8000);
    },
    format: (v) => (Math.round(v) === 0 ? 'none' : fmtSt(v)),
    disabled: (r) => r.pitch.jumpRatio > 0,
  },
  {
    id: 'jump', label: 'Jump', hint: 'One sudden step up, like a coin pickup. Turns the sweep off.', min: 0, max: 24, step: 1,
    get: (r) => (r.pitch.jumpRatio > 0 ? Math.round(st12(r.pitch.jumpRatio)) : 0),
    set: (r, v) => {
      if (v <= 0) {
        r.pitch.jumpRatio = 0;
        return;
      }
      r.pitch.jumpRatio = Math.pow(2, v / 12);
      if (r.pitch.jumpAt <= 0 || r.pitch.jumpAt >= r.length) r.pitch.jumpAt = r.length * 0.2;
    },
    format: (v) => (v <= 0 ? 'off' : fmtSt(v)),
  },
  {
    id: 'length', label: 'Length', hint: 'How long the sound lasts (without the room echo).', min: 0.02, max: 4, log: true,
    get: (r) => r.length,
    set: (r, v) => {
      const k = v / r.length;
      r.length = v;
      r.pitch.jumpAt *= k;
    },
    format: fmtTime,
  },
  {
    id: 'attack', label: 'Attack', hint: 'Fade-in time: short is snappy, long is soft.', min: 0.0005, max: 1, log: true,
    get: (r) => r.attack,
    set: (r, v) => {
      r.attack = v;
    },
    format: fmtTime,
  },
  {
    id: 'hold', label: 'Hold', hint: 'How much of the sound stays at full volume before it fades.', min: 0, max: 0.9, step: 0.01,
    get: (r) => r.sustain,
    set: (r, v) => {
      r.sustain = v;
    },
    format: fmtPct,
  },
  {
    id: 'vibrato', label: 'Vibrato', hint: 'Wobbles the pitch (depth in semitones).', min: 0, max: 12, step: 0.1,
    get: (r) => r.pitch.vibratoDepth,
    set: (r, v) => {
      r.pitch.vibratoDepth = v;
      if (v > 0 && r.pitch.vibratoRate === 0) r.pitch.vibratoRate = 8;
    },
    format: (v) => (v <= 0 ? 'off' : `${v.toFixed(1)} st`),
  },
  {
    id: 'vibratoRate', label: 'Wobble speed', hint: 'How fast the vibrato wobbles.', min: 0, max: 40, step: 0.5,
    get: (r) => r.pitch.vibratoRate,
    set: (r, v) => {
      r.pitch.vibratoRate = v;
    },
    format: (v) => `${v.toFixed(1)} Hz`,
    disabled: (r) => r.pitch.vibratoDepth <= 0,
  },
];

export const EFFECT_PARAMS: readonly ParamDef[] = [
  {
    id: 'cutoff', label: 'Brightness', hint: 'Low-pass filter: lower values make the sound darker and duller.', min: 100, max: 20000, log: true,
    get: (r) => r.filter.cutoff,
    set: (r, v) => {
      const k = v / r.filter.cutoff;
      r.filter.cutoff = v;
      if (r.filter.cutoffEnd > 0) r.filter.cutoffEnd = clamp(r.filter.cutoffEnd * k, 40, 20000);
    },
    format: (v) => (v >= 19000 ? 'open' : fmtHz(v)),
  },
  {
    id: 'filterSweep', label: 'Filter sweep', hint: 'Opens or closes the filter over the sound.', min: -60, max: 60, step: 1,
    get: (r) => (r.filter.cutoffEnd > 0 ? Math.round(st12(r.filter.cutoffEnd / r.filter.cutoff)) : 0),
    set: (r, v) => {
      r.filter.cutoffEnd = Math.round(v) === 0 ? 0 : clamp(r.filter.cutoff * Math.pow(2, v / 12), 40, 20000);
    },
    format: (v, r) => (Math.round(v) === 0 ? 'off' : `to ${fmtHz(clamp(r.filter.cutoff * Math.pow(2, v / 12), 40, 20000))}`),
  },
  {
    id: 'resonance', label: 'Resonance', hint: 'Adds a whistling peak at the filter frequency.', min: 0, max: 1, step: 0.01,
    get: (r) => r.filter.resonance,
    set: (r, v) => {
      r.filter.resonance = v;
    },
    format: fmtPct,
  },
  {
    id: 'drive', label: 'Drive', hint: 'Saturation: makes the sound louder, rougher and dirtier.', min: 0, max: 1, step: 0.01,
    get: (r) => r.drive,
    set: (r, v) => {
      r.drive = v;
    },
    format: fmtPct,
  },
  {
    id: 'crush', label: 'Bitcrush', hint: 'Fewer bits = the crunchy sound of old game consoles.', min: 0, max: 14, step: 1,
    get: (r) => (r.bitDepth === 0 ? 0 : 16 - r.bitDepth),
    set: (r, v) => {
      r.bitDepth = Math.round(v) <= 0 ? 0 : 16 - Math.round(v);
    },
    format: (v) => (Math.round(v) <= 0 ? 'off' : `${16 - Math.round(v)} bit`),
  },
  {
    id: 'space', label: 'Room', hint: 'Reverb: puts the sound into a room or hall.', min: 0, max: 1, step: 0.01,
    get: (r) => r.space,
    set: (r, v) => {
      r.space = v;
    },
    format: (v) => (v <= 0 ? 'dry' : fmtPct(v)),
  },
];

/** Regler einer einzelnen Ebene (Index i). */
export function layerParams(r: Recipe, i: number): ParamDef[] {
  const l = r.layers[i];
  const level: ParamDef = {
    id: `layer${i}-level`, label: 'Level', hint: 'Volume of this layer.', min: 0, max: 1, step: 0.01,
    get: (x) => x.layers[i]?.level ?? 0,
    set: (x, v) => {
      if (x.layers[i]) x.layers[i].level = v;
    },
    format: fmtPct,
  };
  if (!l || l.kind === 'tone') {
    return [
      level,
      {
        id: `layer${i}-detune`, label: 'Detune', hint: 'Shifts this layer against the main pitch (semitones).', min: -24, max: 24, step: 1,
        get: (x) => {
          const t = x.layers[i];
          return t && t.kind === 'tone' ? t.detune : 0;
        },
        set: (x, v) => {
          const t = x.layers[i];
          if (t && t.kind === 'tone') t.detune = v;
        },
        format: (v) => (Math.round(v) === 0 ? 'none' : fmtSt(v)),
      },
    ];
  }
  return [
    level,
    {
      id: `layer${i}-grain`, label: 'Grain', hint: 'Lower values make the noise coarser and deeper.', min: 200, max: 44100, log: true,
      get: (x) => {
        const n = x.layers[i];
        return n && n.kind === 'noise' && n.rate > 0 ? n.rate : 44100;
      },
      set: (x, v) => {
        const n = x.layers[i];
        if (n && n.kind === 'noise') n.rate = v >= 44000 ? 0 : v;
      },
      format: (v) => (v >= 44000 ? 'fine' : fmtHz(v)),
    },
  ];
}

export const WAVE_OPTIONS: readonly { value: Wave; label: string }[] = [
  { value: 'square', label: 'Square' },
  { value: 'triangle', label: 'Triangle' },
  { value: 'sawtooth', label: 'Saw' },
  { value: 'sine', label: 'Sine' },
];

export const DUTY_OPTIONS: readonly { value: number; label: string }[] = [
  { value: 0.125, label: '12.5%' },
  { value: 0.25, label: '25%' },
  { value: 0.5, label: '50%' },
];

export const NOISE_OPTIONS: readonly { value: NoiseColor; label: string }[] = [
  { value: 'white', label: 'White' },
  { value: 'pink', label: 'Pink' },
  { value: 'lfsr', label: '8-bit' },
];
