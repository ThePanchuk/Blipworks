/**
 * Regler-Definitionen: wie ein Schieberegler einen Wert im Rezept liest, schreibt und anzeigt.
 * Reines TypeScript, damit die Umrechnungen getestet werden können.
 */
import { consoleLimits, type FilterType, type Layer, type LayerKind, type Material, type NoiseColor, type PitchCurve, type Recipe, type Wave } from '../engine';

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

/** Zugriff auf einen Tonhöhenverlauf (Haupt-Tonhöhe oder die eigene einer Ebene). */
type CurveRef = (r: Recipe) => PitchCurve | null;
/** Länge, über die sich der Verlauf erstreckt (für den Zeitpunkt des Sprungs). */
type LenRef = (r: Recipe) => number;

/** Regler für einen Tonhöhenverlauf: Pitch, Sweep, Jump und – wenn gewünscht – Vibrato. */
function pitchParams(prefix: string, curve: CurveRef, len: LenRef, withVibrato: boolean): ParamDef[] {
  const c = (r: Recipe) => curve(r) ?? r.pitch;
  const defs: ParamDef[] = [
    {
      id: `${prefix}pitch`, label: 'Pitch', hint: 'How high the sound starts.', min: 30, max: 6000, log: true,
      get: (r) => c(r).start,
      set: (r, v) => {
        const p = c(r);
        const k = v / p.start;
        p.start = v;
        p.end = clamp(p.end * k, 20, 8000);
      },
      format: fmtHz,
    },
    {
      id: `${prefix}sweep`, label: 'Sweep', hint: 'Slides the pitch up or down over the sound (semitones).', min: -48, max: 48, step: 1,
      get: (r) => Math.round(st12(c(r).end / c(r).start)),
      set: (r, v) => {
        const p = c(r);
        p.end = clamp(p.start * Math.pow(2, v / 12), 20, 8000);
      },
      format: (v) => (Math.round(v) === 0 ? 'none' : fmtSt(v)),
      disabled: (r) => c(r).jumpRatio > 0,
    },
    {
      id: `${prefix}jump`, label: 'Jump', hint: 'One sudden step up, like a coin pickup. Turns the sweep off.', min: 0, max: 24, step: 1,
      get: (r) => (c(r).jumpRatio > 0 ? Math.round(st12(c(r).jumpRatio)) : 0),
      set: (r, v) => {
        const p = c(r);
        if (v <= 0) {
          p.jumpRatio = 0;
          return;
        }
        p.jumpRatio = Math.pow(2, v / 12);
        const L = len(r);
        if (p.jumpAt <= 0 || p.jumpAt >= L) p.jumpAt = L * 0.2;
      },
      format: (v) => (v <= 0 ? 'off' : fmtSt(v)),
    },
  ];
  if (!withVibrato) return defs;
  return [
    ...defs,
    {
      id: `${prefix}vibrato`, label: 'Vibrato', hint: 'Wobbles the pitch (depth in semitones).', min: 0, max: 12, step: 0.1,
      get: (r) => c(r).vibratoDepth,
      set: (r, v) => {
        const p = c(r);
        p.vibratoDepth = v;
        if (v > 0 && p.vibratoRate === 0) p.vibratoRate = 8;
      },
      format: (v) => (v <= 0 ? 'off' : `${v.toFixed(1)} st`),
    },
    {
      id: `${prefix}vibratoRate`, label: 'Wobble speed', hint: 'How fast the vibrato wobbles.', min: 0, max: 40, step: 0.5,
      get: (r) => c(r).vibratoRate,
      set: (r, v) => {
        c(r).vibratoRate = v;
      },
      format: (v) => `${v.toFixed(1)} Hz`,
      disabled: (r) => c(r).vibratoDepth <= 0,
    },
  ];
}

/** Zugriff auf eine Hüllkurve (Haupt-Hüllkurve oder die eigene einer Ebene). */
type EnvRef = (r: Recipe) => { attack: number; sustain: number; length: number; delay?: number };

function envParams(prefix: string, env: EnvRef, curve: CurveRef, withDelay: boolean): ParamDef[] {
  const defs: ParamDef[] = [
    {
      id: `${prefix}length`, label: 'Length', hint: 'How long the sound lasts (without the room echo).', min: 0.02, max: 4, log: true,
      get: (r) => env(r).length,
      set: (r, v) => {
        const e = env(r);
        const k = v / e.length;
        e.length = v;
        const p = curve(r);
        if (p) p.jumpAt *= k;
      },
      format: fmtTime,
    },
    {
      id: `${prefix}attack`, label: 'Attack', hint: 'Fade-in time: short is snappy, long is soft.', min: 0.0005, max: 1, log: true,
      get: (r) => env(r).attack,
      set: (r, v) => {
        env(r).attack = v;
      },
      format: fmtTime,
    },
    {
      id: `${prefix}hold`, label: 'Hold', hint: 'How much of the sound stays at full volume before it fades.', min: 0, max: 0.9, step: 0.01,
      get: (r) => env(r).sustain,
      set: (r, v) => {
        env(r).sustain = v;
      },
      format: fmtPct,
    },
  ];
  if (!withDelay) return defs;
  return [
    {
      id: `${prefix}delay`, label: 'Delay', hint: 'Waits this long before the layer starts.', min: 0, max: 2, step: 0.005,
      get: (r) => env(r).delay ?? 0,
      set: (r, v) => {
        const e = env(r);
        if (e.delay !== undefined) e.delay = v;
      },
      format: (v) => (v <= 0 ? 'none' : fmtTime(v)),
    },
    ...defs,
  ];
}

/** Basics-Reiter: Haupt-Tonhöhe und Haupt-Hüllkurve. Reihenfolge = Anzeige in zwei Spalten. */
export const BASIC_PARAMS: readonly ParamDef[] = (() => {
  const [pitch, sweep, jump, vibrato, vibratoRate] = pitchParams('', (r) => r.pitch, (r) => r.length, true);
  const [length, attack, hold] = envParams('', (r) => r, (r) => r.pitch, false);
  return [pitch, sweep, jump, length, attack, hold, vibrato, vibratoRate];
})();

/** Regler, die mit Konsolen-Grenzen keine Wirkung haben, werden ausgegraut. */
const noConsole = (r: Recipe) => consoleLimits(r);

export const FILTER_PARAMS: readonly ParamDef[] = [
  {
    id: 'cutoff', label: 'Cutoff', hint: 'Filter frequency. Low-pass: lower is darker. High-pass: higher is thinner.', min: 20, max: 20000, log: true,
    get: (r) => r.filter.cutoff,
    set: (r, v) => {
      const k = v / r.filter.cutoff;
      r.filter.cutoff = v;
      if (r.filter.cutoffEnd > 0) r.filter.cutoffEnd = clamp(r.filter.cutoffEnd * k, 40, 20000);
    },
    format: (v, r) => {
      if (r.filter.type === 'lowpass' && v >= 19000) return 'open';
      if (r.filter.type === 'highpass' && v <= 22) return 'open';
      return fmtHz(v);
    },
    disabled: noConsole,
  },
  {
    id: 'resonance', label: 'Resonance', hint: 'Adds a whistling peak at the filter frequency.', min: 0, max: 1, step: 0.01,
    get: (r) => r.filter.resonance,
    set: (r, v) => {
      r.filter.resonance = v;
    },
    format: fmtPct,
    disabled: noConsole,
  },
  {
    id: 'filterSweep', label: 'Sweep', hint: 'Opens or closes the filter slowly over the whole sound.', min: -60, max: 60, step: 1,
    get: (r) => (r.filter.cutoffEnd > 0 ? Math.round(st12(r.filter.cutoffEnd / r.filter.cutoff)) : 0),
    set: (r, v) => {
      r.filter.cutoffEnd = Math.round(v) === 0 ? 0 : clamp(r.filter.cutoff * Math.pow(2, v / 12), 40, 20000);
    },
    format: (v, r) => (Math.round(v) === 0 ? 'off' : `to ${fmtHz(clamp(r.filter.cutoff * Math.pow(2, v / 12), 40, 20000))}`),
    disabled: noConsole,
  },
  {
    id: 'filterEnv', label: 'Envelope', hint: 'A quick filter movement at the start: up gives a "wow" or pluck, down a "thud".', min: -48, max: 48, step: 1,
    get: (r) => r.filter.envAmount,
    set: (r, v) => {
      r.filter.envAmount = Math.round(v);
    },
    format: (v) => (Math.round(v) === 0 ? 'off' : fmtSt(v)),
    disabled: noConsole,
  },
  {
    id: 'filterAttack', label: 'Env attack', hint: 'How fast the filter envelope reaches its peak.', min: 0.0005, max: 1, log: true,
    get: (r) => r.filter.envAttack,
    set: (r, v) => {
      r.filter.envAttack = v;
    },
    format: fmtTime,
    disabled: (r) => noConsole(r) || r.filter.envAmount === 0,
  },
  {
    id: 'filterDecay', label: 'Env decay', hint: 'How long the filter envelope takes to settle back.', min: 0.01, max: 4, log: true,
    get: (r) => r.filter.envDecay,
    set: (r, v) => {
      r.filter.envDecay = v;
    },
    format: fmtTime,
    disabled: (r) => noConsole(r) || r.filter.envAmount === 0,
  },
];

export const GRIT_PARAMS: readonly ParamDef[] = [
  {
    id: 'drive', label: 'Drive', hint: 'Saturation: makes the sound louder, rougher and dirtier.', min: 0, max: 1, step: 0.01,
    get: (r) => r.drive,
    set: (r, v) => {
      r.drive = v;
    },
    format: fmtPct,
    disabled: noConsole,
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
    id: 'downsample', label: 'Sample rate', hint: 'Lower sample rates sound grainy and metallic, like old hardware.', min: 500, max: 44100, log: true,
    get: (r) => (r.downsample > 0 ? r.downsample : 44100),
    set: (r, v) => {
      r.downsample = v >= 43000 ? 0 : v;
    },
    format: (v) => (v >= 43000 ? 'off' : fmtHz(v)),
  },
];

export const SPACE_PARAMS: readonly ParamDef[] = [
  {
    id: 'echoMix', label: 'Echo', hint: 'Volume of the echo repeats.', min: 0, max: 1, step: 0.01,
    get: (r) => r.echo.mix,
    set: (r, v) => {
      r.echo.mix = v;
    },
    format: (v) => (v <= 0 ? 'off' : fmtPct(v)),
  },
  {
    id: 'echoTime', label: 'Echo delay', hint: 'Time between the repeats.', min: 0.02, max: 1, log: true,
    get: (r) => r.echo.time,
    set: (r, v) => {
      r.echo.time = v;
    },
    format: fmtTime,
    disabled: (r) => r.echo.mix <= 0,
  },
  {
    id: 'echoFeedback', label: 'Repeats', hint: 'How many repeats you hear before the echo fades.', min: 0, max: 0.9, step: 0.01,
    get: (r) => r.echo.feedback,
    set: (r, v) => {
      r.echo.feedback = v;
    },
    format: (v) => (v < 0.01 ? 'one' : fmtPct(v)),
    disabled: (r) => r.echo.mix <= 0,
  },
  {
    id: 'space', label: 'Room', hint: 'Reverb: puts the sound into a room or hall.', min: 0, max: 1, step: 0.01,
    get: (r) => r.space,
    set: (r, v) => {
      r.space = v;
    },
    format: (v) => (v <= 0 ? 'dry' : fmtPct(v)),
    disabled: noConsole,
  },
];

export const EFFECT_PARAMS: readonly ParamDef[] = [...FILTER_PARAMS, ...GRIT_PARAMS, ...SPACE_PARAMS];

/**
 * Filtertyp wechseln. Steht die Grenzfrequenz am „offenen“ Ende des alten Typs, wäre der neue
 * Typ sofort fast stumm (Hochpass bei 20 kHz) – dann gibt es eine hörbare Startfrequenz.
 */
export function setFilterType(r: Recipe, type: FilterType): void {
  const f = r.filter;
  if (type === f.type) return;
  const open = (f.type === 'lowpass' && f.cutoff >= 19000) || (f.type === 'highpass' && f.cutoff <= 22);
  f.type = type;
  if (!open) return;
  f.cutoff = type === 'lowpass' ? 20000 : type === 'highpass' ? 400 : 1200;
  f.cutoffEnd = 0;
}

export const FILTER_OPTIONS: readonly { value: FilterType; label: string }[] = [
  { value: 'lowpass', label: 'Low-pass (darker)' },
  { value: 'highpass', label: 'High-pass (thinner)' },
  { value: 'bandpass', label: 'Band-pass (narrow)' },
];

/** Regler einer einzelnen Ebene (Index i): Lautstärke und die Klangquelle. */
export function layerParams(r: Recipe, i: number): ParamDef[] {
  const l = r.layers[i];
  const at = <K extends Layer['kind']>(x: Recipe, kind: K) => {
    const y = x.layers[i];
    return y && y.kind === kind ? (y as Extract<Layer, { kind: K }>) : null;
  };
  const level: ParamDef = {
    id: `layer${i}-level`, label: 'Level', hint: 'Volume of this layer.', min: 0, max: 1, step: 0.01,
    get: (x) => x.layers[i]?.level ?? 0,
    set: (x, v) => {
      if (x.layers[i]) x.layers[i].level = v;
    },
    format: fmtPct,
  };
  const detune: ParamDef = {
    id: `layer${i}-detune`, label: 'Detune', hint: 'Shifts this layer against the pitch (semitones).', min: -24, max: 24, step: 1,
    get: (x) => {
      const y = x.layers[i];
      return y && 'detune' in y ? y.detune : 0;
    },
    set: (x, v) => {
      const y = x.layers[i];
      if (y && 'detune' in y) y.detune = v;
    },
    format: (v) => (Math.round(v) === 0 ? 'none' : fmtSt(v)),
  };
  if (!l) return [level];
  switch (l.kind) {
    case 'tone':
      return [level, detune];
    case 'noise':
      return [
        level,
        {
          id: `layer${i}-grain`, label: 'Grain', hint: 'Lower values make the noise coarser and deeper.', min: 200, max: 44100, log: true,
          get: (x) => {
            const n = at(x, 'noise');
            return n && n.rate > 0 ? n.rate : 44100;
          },
          set: (x, v) => {
            const n = at(x, 'noise');
            if (n) n.rate = v >= 44000 ? 0 : v;
          },
          format: (v) => (v >= 44000 ? 'fine' : fmtHz(v)),
        },
      ];
    case 'fm':
      return [
        level,
        detune,
        {
          id: `layer${i}-ratio`, label: 'Ratio', hint: 'Modulator speed against the tone. Whole numbers sound musical, odd values metallic.', min: 0.25, max: 16, log: true,
          get: (x) => at(x, 'fm')?.ratio ?? 1,
          set: (x, v) => {
            const f = at(x, 'fm');
            if (f) f.ratio = v;
          },
          format: (v) => `${v.toFixed(2)} : 1`,
        },
        {
          id: `layer${i}-index`, label: 'Depth', hint: 'How strongly the tone is bent at the start – more is brighter and harsher.', min: 0, max: 30, step: 0.1,
          get: (x) => at(x, 'fm')?.index ?? 0,
          set: (x, v) => {
            const f = at(x, 'fm');
            if (f) f.index = v;
          },
          format: (v) => v.toFixed(1),
        },
        {
          id: `layer${i}-indexEnd`, label: 'Depth at end', hint: 'Depth at the end of the layer – lower makes the sound mellow out.', min: 0, max: 30, step: 0.1,
          get: (x) => at(x, 'fm')?.indexEnd ?? 0,
          set: (x, v) => {
            const f = at(x, 'fm');
            if (f) f.indexEnd = v;
          },
          format: (v) => v.toFixed(1),
        },
      ];
    case 'modal':
      return [
        level,
        detune,
        {
          id: `layer${i}-decay`, label: 'Ring time', hint: 'How long the struck object rings.', min: 0.02, max: 6, log: true,
          get: (x) => at(x, 'modal')?.decay ?? 1,
          set: (x, v) => {
            const m = at(x, 'modal');
            if (m) m.decay = v;
          },
          format: fmtTime,
        },
        {
          id: `layer${i}-bright`, label: 'Brightness', hint: 'Dull or bright: how loud the high overtones ring.', min: 0, max: 1, step: 0.01,
          get: (x) => at(x, 'modal')?.brightness ?? 0.5,
          set: (x, v) => {
            const m = at(x, 'modal');
            if (m) m.brightness = v;
          },
          format: fmtPct,
        },
      ];
  }
}

/** Regler für die eigene Hüllkurve einer Ebene (nur sinnvoll, wenn sie eine hat). */
export function layerEnvParams(i: number): ParamDef[] {
  const fallback = { delay: 0, attack: 0.003, sustain: 0, length: 0.3 };
  return envParams(
    `layer${i}-env-`,
    (r) => r.layers[i]?.env ?? fallback,
    (r) => r.layers[i]?.pitch ?? null,
    true,
  );
}

/** Regler für den eigenen Tonhöhenverlauf einer Ebene. */
export function layerPitchParams(i: number): ParamDef[] {
  return pitchParams(
    `layer${i}-pitch-`,
    (r) => r.layers[i]?.pitch ?? null,
    (r) => r.layers[i]?.env?.length ?? r.length,
    true,
  );
}

export const LAYER_KIND_LABEL: Record<LayerKind, string> = { tone: 'Tone', noise: 'Noise', fm: 'FM', modal: 'Modal' };
export const LAYER_KIND_HINT: Record<LayerKind, string> = {
  tone: 'A plain wave: beeps, blips, chiptune voices.',
  noise: 'Hiss and rumble: explosions, wind, steam, hits.',
  fm: 'Frequency modulation: bells, metal, zaps and growls.',
  modal: 'A struck object that rings out: metal, wood, glass or drum skin.',
};

/** Anzeigename einer Ebene, z. B. „Noise 2“ (gezählt je Art). */
export function layerName(r: Recipe, i: number): string {
  const kind = r.layers[i].kind;
  const n = r.layers.slice(0, i + 1).filter((l) => l.kind === kind).length;
  return `${LAYER_KIND_LABEL[kind]} ${n}`;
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

export const MATERIAL_OPTIONS: readonly { value: Material; label: string }[] = [
  { value: 'metal', label: 'Metal' },
  { value: 'wood', label: 'Wood' },
  { value: 'glass', label: 'Glass' },
  { value: 'membrane', label: 'Drum skin' },
];
