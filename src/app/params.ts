/**
 * Regler-Definitionen: wie ein Schieberegler einen Wert im Rezept liest, schreibt und anzeigt.
 * Reines TypeScript, damit die Umrechnungen getestet werden können.
 */
import {
  consoleLimits,
  getSample,
  type FilterType,
  type Grain,
  type Layer,
  type LayerKind,
  type Material,
  type MotionShape,
  type NoiseColor,
  type PitchCurve,
  type Recipe,
  type Wave,
} from '../engine';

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

function envParams(prefix: string, env: EnvRef, curve: CurveRef, withDelay: boolean, steady?: (r: Recipe) => boolean): ParamDef[] {
  const defs: ParamDef[] = [
    {
      id: `${prefix}length`, label: 'Length', hint: 'How long the sound lasts (without the room echo). For loops: one pass of the loop.', min: 0.02, max: 6, log: true,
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
      format: (v, r) => (steady?.(r) ? 'steady' : fmtTime(v)),
      disabled: steady,
    },
    {
      id: `${prefix}hold`, label: 'Hold', hint: 'How much of the sound stays at full volume before it fades.', min: 0, max: 0.9, step: 0.01,
      get: (r) => env(r).sustain,
      set: (r, v) => {
        env(r).sustain = v;
      },
      format: (v, r) => (steady?.(r) ? 'steady' : fmtPct(v)),
      disabled: steady,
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

/**
 * Haupt-Regler, die den ganzen Sound betreffen: Ändert sich der Wert um den Faktor k, ziehen
 * Ebenen mit eigenen Einstellungen mit – sonst hätten Pitch und Length bei mehrschichtigen
 * Vorlagen (Schritte, Tür, Glas …) kaum eine Wirkung.
 */
function scalesLayers(def: ParamDef, hint: string, apply: (r: Recipe, k: number) => void): ParamDef {
  return {
    ...def,
    hint,
    set: (r, v) => {
      const before = def.get(r);
      def.set(r, v);
      if (before > 0 && v !== before) apply(r, v / before);
    },
  };
}

/** Basics-Reiter: Haupt-Tonhöhe und Haupt-Hüllkurve. Reihenfolge = Anzeige in zwei Spalten. */
export const BASIC_PARAMS: readonly ParamDef[] = (() => {
  const [pitch0, sweep, jump, vibrato, vibratoRate] = pitchParams('', (r) => r.pitch, (r) => r.length, true);
  // eine Schleife klingt gleichmäßig: Anstieg und Halten der Haupt-Hüllkurve gelten dort nicht
  const [length0, attack, hold] = envParams('', (r) => r, (r) => r.pitch, false, (r) => r.loop);
  const pitch = scalesLayers(pitch0, 'How high the sound is. Layers with their own pitch move along.', (r, k) => {
    for (const l of r.layers) {
      if (!l.pitch) continue;
      l.pitch.start = clamp(l.pitch.start * k, 20, 8000);
      l.pitch.end = clamp(l.pitch.end * k, 20, 8000);
    }
  });
  const length = scalesLayers(
    length0,
    'How long the sound lasts (without the room echo). Layers with their own envelope stretch along. For loops: one pass.',
    (r, k) => {
      for (const l of r.layers) {
        if (l.env) {
          l.env.delay *= k;
          l.env.length *= k;
          l.env.attack *= k;
          if (l.pitch) l.pitch.jumpAt *= k;
        }
        if (l.kind === 'modal') l.decay *= k;
      }
    },
  );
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

const motionOff = (r: Recipe) => noConsole(r);

export const MOTION_PARAMS: readonly ParamDef[] = [
  {
    id: 'motionRate', label: 'Speed', hint: 'How fast the movement goes (gusts per second).', min: 0.05, max: 20, log: true,
    get: (r) => r.motion.rate,
    set: (r, v) => {
      r.motion.rate = v;
    },
    format: (v) => `${v < 1 ? v.toFixed(2) : v.toFixed(1)} Hz`,
    disabled: (r) => motionOff(r) || (r.motion.filter <= 0 && r.motion.level <= 0),
  },
  {
    id: 'motionLevel', label: 'Swell', hint: 'Lets the volume rise and fall – like gusts of wind.', min: 0, max: 1, step: 0.01,
    get: (r) => r.motion.level,
    set: (r, v) => {
      r.motion.level = v;
    },
    format: (v) => (v <= 0 ? 'off' : fmtPct(v)),
    disabled: motionOff,
  },
  {
    id: 'motionFilter', label: 'Filter move', hint: 'Moves the filter frequency up and down (in octaves).', min: 0, max: 4, step: 0.05,
    get: (r) => r.motion.filter,
    set: (r, v) => {
      r.motion.filter = v;
    },
    format: (v) => (v <= 0 ? 'off' : `±${v.toFixed(1)} oct`),
    disabled: motionOff,
  },
];

export const MOTION_OPTIONS: readonly { value: MotionShape; label: string }[] = [
  { value: 'gusts', label: 'Random gusts' },
  { value: 'wave', label: 'Smooth wave' },
];

export const EFFECT_PARAMS: readonly ParamDef[] = [...FILTER_PARAMS, ...GRIT_PARAMS, ...SPACE_PARAMS, ...MOTION_PARAMS];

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
        {
          id: `layer${i}-lowpass`, label: 'Low-pass', hint: 'Takes away the highs of this noise only – lower is darker.', min: 40, max: 20000, log: true,
          get: (x) => at(x, 'noise')?.lowpass ?? 20000,
          set: (x, v) => {
            const n = at(x, 'noise');
            if (n) n.lowpass = v >= 19500 ? 20000 : v;
          },
          format: (v) => (v >= 19500 ? 'open' : fmtHz(v)),
          disabled: noConsole,
        },
        {
          id: `layer${i}-highpass`, label: 'High-pass', hint: 'Takes away the lows of this noise only – higher is thinner.', min: 20, max: 12000, log: true,
          get: (x) => at(x, 'noise')?.highpass ?? 20,
          set: (x, v) => {
            const n = at(x, 'noise');
            if (n) n.highpass = v <= 21 ? 20 : v;
          },
          format: (v) => (v <= 21 ? 'open' : fmtHz(v)),
          disabled: noConsole,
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
    case 'scatter':
      return [
        level,
        {
          id: `layer${i}-density`, label: 'Density', hint: 'How many small sounds per second at the start.', min: 0.2, max: 400, log: true,
          get: (x) => at(x, 'scatter')?.density ?? 20,
          set: (x, v) => {
            const g = at(x, 'scatter');
            if (!g) return;
            const k = v / g.density;
            g.density = v;
            g.densityEnd = clamp(g.densityEnd * k, 0.2, 400);
          },
          format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} / s`,
        },
        {
          id: `layer${i}-densityEnd`, label: 'Density at end', hint: 'How many per second at the end – lower lets the sound thin out.', min: 0.2, max: 400, log: true,
          get: (x) => at(x, 'scatter')?.densityEnd ?? 20,
          set: (x, v) => {
            const g = at(x, 'scatter');
            if (g) g.densityEnd = v;
          },
          format: (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} / s`,
          disabled: (x) => x.loop && x.layers[i]?.env === null,
        },
        {
          id: `layer${i}-decay`, label: 'Grain length', hint: 'How long each small sound rings.', min: 0.001, max: 0.5, log: true,
          get: (x) => at(x, 'scatter')?.decay ?? 0.01,
          set: (x, v) => {
            const g = at(x, 'scatter');
            if (g) g.decay = v;
          },
          format: fmtTime,
        },
        {
          id: `layer${i}-spread`, label: 'Pitch spread', hint: 'How much the pitch of the small sounds varies (octaves).', min: 0, max: 3, step: 0.05,
          get: (x) => at(x, 'scatter')?.spread ?? 0,
          set: (x, v) => {
            const g = at(x, 'scatter');
            if (g) g.spread = v;
          },
          format: (v) => (v <= 0 ? 'none' : `±${v.toFixed(2)} oct`),
        },
        {
          id: `layer${i}-regular`, label: 'Rhythm', hint: 'Random like rain, or an even beat like a creaking hinge or an engine.', min: 0, max: 1, step: 0.01,
          get: (x) => at(x, 'scatter')?.regular ?? 0,
          set: (x, v) => {
            const g = at(x, 'scatter');
            if (g) g.regular = v;
          },
          format: (v) => (v <= 0.02 ? 'random' : v >= 0.98 ? 'even' : fmtPct(v)),
        },
      ];
    case 'sample': {
      /** Stelle in der Aufnahme als Zeit anzeigen (wenn die Aufnahme da ist). */
      const at = (x: Recipe, v: number) => {
        const y = x.layers[i];
        const smp = y?.kind === 'sample' ? getSample(y.sample) : undefined;
        return smp ? fmtTime((v * smp.data.length) / smp.rate) : fmtPct(v);
      };
      const sl = (x: Recipe) => {
        const y = x.layers[i];
        return y?.kind === 'sample' ? y : null;
      };
      return [
        level,
        {
          id: `layer${i}-start`, label: 'Start', hint: 'Where in the recording the layer starts.', min: 0, max: 0.99, step: 0.001,
          get: (x) => sl(x)?.start ?? 0,
          set: (x, v) => {
            const y = sl(x);
            if (!y) return;
            y.start = v;
            if (y.end < v + 0.005) y.end = Math.min(1, v + 0.005);
          },
          format: (v, x) => at(x, v),
        },
        {
          id: `layer${i}-end`, label: 'End', hint: 'Where in the recording the layer stops.', min: 0.005, max: 1, step: 0.001,
          get: (x) => sl(x)?.end ?? 1,
          set: (x, v) => {
            const y = sl(x);
            if (!y) return;
            y.end = v;
            if (y.start > v - 0.005) y.start = Math.max(0, v - 0.005);
          },
          format: (v, x) => at(x, v),
        },
        {
          id: `layer${i}-tune`, label: 'Tune', hint: 'Higher plays faster and shorter, lower plays slower and deeper (semitones).', min: -24, max: 24, step: 1,
          get: (x) => sl(x)?.detune ?? 0,
          set: (x, v) => {
            const y = sl(x);
            if (y) y.detune = v;
          },
          format: (v) => (Math.round(v) === 0 ? 'original' : fmtSt(v)),
        },
      ];
    }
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

export const LAYER_KIND_LABEL: Record<LayerKind, string> = {
  tone: 'Tone',
  noise: 'Noise',
  fm: 'FM',
  modal: 'Modal',
  scatter: 'Scatter',
  sample: 'Sample',
};
export const LAYER_KIND_HINT: Record<LayerKind, string> = {
  tone: 'A plain wave: beeps, blips, chiptune voices.',
  noise: 'Hiss and rumble: explosions, wind, steam, hits.',
  fm: 'Frequency modulation: bells, metal, zaps and growls.',
  modal: 'A struck object that rings out: metal, wood, glass or drum skin.',
  scatter: 'Many tiny sounds at random times: rain, crackling fire, bubbles, gravel, shards.',
  sample: 'Your own recording (WAV, OGG or MP3): cut it, tune it, play it backwards or loop it.',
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

export const GRAIN_OPTIONS: readonly { value: Grain; label: string }[] = [
  { value: 'tick', label: 'Ticks (crackle, rain)' },
  { value: 'drop', label: 'Drops (bubbles)' },
  { value: 'ping', label: 'Pings (shards, chimes)' },
];

export const MATERIAL_OPTIONS: readonly { value: Material; label: string }[] = [
  { value: 'metal', label: 'Metal' },
  { value: 'wood', label: 'Wood' },
  { value: 'glass', label: 'Glass' },
  { value: 'membrane', label: 'Drum skin' },
];
