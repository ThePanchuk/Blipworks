// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Das Rezept ist die einzige Quelle der Wahrheit für einen Sound. Es wird gespeichert,
 * exportiert und später von der Player-Bibliothek im Spiel gelesen – deshalb versioniert.
 *
 * Version 2 (Etappe 3): beliebig viele Ebenen (Ton, Rauschen, FM, Modal), jede mit Lautstärke,
 * Stumm/Solo und optional eigener Hüllkurve und eigenem Tonhöhenverlauf. Ohne eigene Werte
 * folgt eine Ebene der Haupt-Hüllkurve (`length`, `attack`, `sustain`) und dem Haupt-`pitch`.
 * Version 3 (Etappe 4): Filtertyp und Filter-Hüllkurve, Abtastraten-Reduktion, Echo und
 * Konsolen-Grenzen (`limits`, nur im Retro-Modus wirksam).
 * Version 4 (Etappe 5): Streu-Ebene (`scatter`: Regen, Knistern, Blubbern, Kies), eigener
 * Tief-/Hochpass je Rauschebene, Bewegung (`motion`: Wind-Böen, Schwellen), nahtlose Schleifen
 * (`loop`) und Varianten einer Kategorie (`variant`, z. B. Untergrund bei Schritten).
 * Version 5 (Etappe 6): Sample-Ebene mit eigener Aufnahme (Ausschnitt, Stimmung, rückwärts,
 * Schleife). Das Rezept nennt nur die Kennung der Aufnahme; die Daten liegen in samples.ts.
 * Ältere Rezepte werden beim Einlesen automatisch umgewandelt – sie klingen danach wie vorher.
 */
export const RECIPE_VERSION = 5 as const;

export type Mode = 'retro' | 'realistic';
export type CategoryId =
  | 'coin' | 'jump' | 'laser' | 'explosion' | 'hit' | 'powerup' | 'ui' | 'magic'
  | 'footsteps' | 'door' | 'wind' | 'rain' | 'fire' | 'water' | 'engine' | 'gunshot' | 'glass';
export type Wave = 'square' | 'triangle' | 'sawtooth' | 'sine';
/** white = weißes Rauschen, pink = weicher (−3 dB/Oktave), lfsr = Schieberegister wie bei alten Konsolen. */
export type NoiseColor = 'white' | 'pink' | 'lfsr';
/** Material eines angeschlagenen Körpers (Modal-Ebene). */
export type Material = 'metal' | 'wood' | 'glass' | 'membrane';
export type LayerKind = 'tone' | 'noise' | 'fm' | 'modal' | 'scatter' | 'sample';
/** Art der Einzelereignisse einer Streu-Ebene: Knackser, Tropfen (steigend), Klingen. */
export type Grain = 'tick' | 'drop' | 'ping';
/** Form der Bewegung: gleichmäßige Welle oder zufällige Böen. */
export type MotionShape = 'wave' | 'gusts';
export type FilterType = 'lowpass' | 'highpass' | 'bandpass';

export interface PitchCurve {
  /** Starttonhöhe in Hz. */
  start: number;
  /** Endtonhöhe in Hz (exponentieller Verlauf). Ignoriert, wenn jumpRatio > 0. */
  end: number;
  /** Tonsprung (Faktor, z. B. 1.335 = Quarte) – 0 = kein Sprung. */
  jumpRatio: number;
  /** Zeitpunkt des Sprungs in Sekunden. */
  jumpAt: number;
  /** Vibrato-Tiefe in Halbtönen. */
  vibratoDepth: number;
  /** Vibrato-Geschwindigkeit in Hz. */
  vibratoRate: number;
}

export interface Envelope {
  /** Verzögerung bis zum Einsatz in Sekunden. */
  delay: number;
  /** Anstieg in Sekunden. */
  attack: number;
  /** Anteil der Länge, der nach dem Anstieg voll gehalten wird (0 … 0.9). */
  sustain: number;
  /** Länge ab Einsatz in Sekunden, bis die Hüllkurve verklungen ist. */
  length: number;
}

interface LayerBase {
  /** Eindeutige Kennung innerhalb des Rezepts (für Auswahl und Rückgängig). */
  id: string;
  level: number;
  mute: boolean;
  solo: boolean;
  /** Eigene Hüllkurve; null = Haupt-Hüllkurve. */
  env: Envelope | null;
  /** Eigener Tonhöhenverlauf; null = Haupt-Tonhöhe. */
  pitch: PitchCurve | null;
}

export interface ToneLayer extends LayerBase {
  kind: 'tone';
  wave: Wave;
  /** Tastgrad der Rechteckwelle (0.125, 0.25, 0.5 klingen nach Konsole). */
  duty: number;
  /** Verstimmung gegen den Tonhöhenverlauf in Halbtönen. */
  detune: number;
}

export interface NoiseLayer extends LayerBase {
  kind: 'noise';
  color: NoiseColor;
  /** Halte-Rate in Hz (Sample & Hold); 0 = jedes Sample neu. Kleiner = körniger, tiefer. */
  rate: number;
  /** Rate folgt dem Tonhöhenverlauf (fallende Explosion, steigender Zisch). */
  trackPitch: boolean;
  /** Eigener Tiefpass in Hz (20000 = offen). */
  lowpass: number;
  /** Eigener Hochpass in Hz (20 = offen). */
  highpass: number;
}

/** Frequenzmodulation: ein Modulator verbiegt die Phase des Trägers – Glocken, Metall, Zaps. */
export interface FmLayer extends LayerBase {
  kind: 'fm';
  /** Wellenform des Trägers. */
  wave: Wave;
  /** Frequenzverhältnis Modulator : Träger. */
  ratio: number;
  /** Modulationstiefe zu Beginn (Index in Radiant). */
  index: number;
  /** Modulationstiefe am Ende – kleiner = der Klang wird mit der Zeit weicher. */
  indexEnd: number;
  detune: number;
}

/** Angeschlagener Körper: Summe abklingender Eigenschwingungen (Moden). */
export interface ModalLayer extends LayerBase {
  kind: 'modal';
  material: Material;
  /** Abklingzeit der Grundschwingung (auf −60 dB) in Sekunden. */
  decay: number;
  /** 0 = dumpf (nur tiefe Moden), 1 = hell (hohe Moden laut). */
  brightness: number;
  detune: number;
}

/**
 * Viele kurze Einzelgeräusche zu zufälligen Zeitpunkten: Regentropfen, Feuerknistern, Blasen,
 * Kies, Scherben. Die Tonhöhe (Haupt- oder eigener Verlauf) bestimmt die mittlere Frequenz.
 */
export interface ScatterLayer extends LayerBase {
  kind: 'scatter';
  grain: Grain;
  /** Ereignisse pro Sekunde zu Beginn. */
  density: number;
  /** Ereignisse pro Sekunde am Ende der Hüllkurve. */
  densityEnd: number;
  /** Abklingzeit eines Ereignisses in Sekunden. */
  decay: number;
  /** Zufällige Tonhöhenstreuung in Oktaven (±). */
  spread: number;
  /** 0 = ganz zufällig verteilt, 1 = gleichmäßiger Takt (Knarren, Motor). */
  regular: number;
}

/** Eigene Aufnahme (WAV, OGG, MP3). */
export interface SampleLayer extends LayerBase {
  kind: 'sample';
  /** Kennung der Aufnahme im Sample-Speicher; leer = noch keine gewählt. */
  sample: string;
  /** Dateiname zur Anzeige (falls die Aufnahme fehlt). */
  name: string;
  /** Beginn des Ausschnitts, Anteil 0 … 1 der Aufnahme. */
  start: number;
  /** Ende des Ausschnitts, Anteil 0 … 1 (größer als start). */
  end: number;
  /** Rückwärts abspielen. */
  reverse: boolean;
  /** Ausschnitt wiederholen, solange die Hüllkurve offen ist. */
  loop: boolean;
  /** Abspielgeschwindigkeit folgt dem Tonhöhenverlauf (Sweep, Sprung, Vibrato). */
  trackPitch: boolean;
  /** Stimmung in Halbtönen (höher = schneller und kürzer). */
  detune: number;
}

export type Layer = ToneLayer | NoiseLayer | FmLayer | ModalLayer | ScatterLayer | SampleLayer;

export interface Recipe {
  v: typeof RECIPE_VERSION;
  name: string;
  category: CategoryId;
  mode: Mode;
  /** Seed für das Rauschen; gleiches Rezept + gleicher Seed = identischer Klang. */
  seed: number;
  /** Haupt-Hüllkurve: Länge in Sekunden, bis sie verklungen ist (ohne Hallfahne). */
  length: number;
  /** Haupt-Hüllkurve: Anstieg in Sekunden. */
  attack: number;
  /** Haupt-Hüllkurve: Anteil der Länge, der voll gehalten wird (0 … 0.9). */
  sustain: number;
  /** Haupt-Tonhöhenverlauf. */
  pitch: PitchCurve;
  layers: Layer[];
  filter: {
    /** Tiefpass (dunkler), Hochpass (dünner) oder Bandpass (nur ein Frequenzband). */
    type: FilterType;
    /** Grenzfrequenz zu Beginn in Hz. */
    cutoff: number;
    /** Grenzfrequenz am Ende in Hz – 0 = bleibt konstant. */
    cutoffEnd: number;
    /** Resonanz 0 … 1. */
    resonance: number;
    /** Filter-Hüllkurve: Auslenkung in Halbtönen (± = öffnet/schließt kurz); 0 = aus. */
    envAmount: number;
    /** Filter-Hüllkurve: Anstieg in Sekunden. */
    envAttack: number;
    /** Filter-Hüllkurve: Abklingen auf −60 dB in Sekunden. */
    envDecay: number;
  };
  /** Sättigung 0 … 1. */
  drive: number;
  /** Bittiefe 2 … 16; 0 = aus. */
  bitDepth: number;
  /** Abtastraten-Reduktion in Hz (Sample & Hold); 0 = aus. */
  downsample: number;
  echo: {
    /** Abstand der Wiederholungen in Sekunden. */
    time: number;
    /** Anteil, der jeweils zurückgeführt wird (0 = ein einziges Echo). */
    feedback: number;
    /** Lautstärke des Echos; 0 = aus. */
    mix: number;
  };
  /** Raumanteil (Hall) 0 … 1. */
  space: number;
  /** Konsolen-Grenzen: nur im Retro-Modus wirksam (siehe limits.ts). */
  limits: boolean;
  /** Variante der Kategorie (z. B. „gravel“ bei Schritten); leer = keine. */
  variant: string;
  /** Nahtlose Schleife: Ende geht ohne Knacks in den Anfang über (Wind, Regen, Motor). */
  loop: boolean;
  /** Langsame Bewegung von Filter und Lautstärke (Böen, Schwellen); 0 Tiefe = aus. */
  motion: {
    shape: MotionShape;
    /** Geschwindigkeit in Hz (bei Böen: neue Böen pro Sekunde). */
    rate: number;
    /** Bewegung der Filterfrequenz in Oktaven (±). */
    filter: number;
    /** Lautstärkeschwankung 0 … 1. */
    level: number;
  };
}

export const MAX_LAYERS = 8;

export const LIMITS = {
  length: [0.02, 6],
  attack: [0.0005, 2],
  sustain: [0, 0.9],
  delay: [0, 4],
  freq: [20, 8000],
  jumpRatio: [0, 4],
  vibratoDepth: [0, 12],
  vibratoRate: [0, 40],
  level: [0, 1],
  detune: [-24, 24],
  noiseRate: [0, 44100],
  fmRatio: [0.25, 16],
  fmIndex: [0, 30],
  modalDecay: [0.02, 6],
  brightness: [0, 1],
  cutoff: [40, 20000],
  resonance: [0, 1],
  filterEnv: [-48, 48],
  filterAttack: [0.0005, 2],
  filterDecay: [0.01, 4],
  drive: [0, 1],
  bitDepth: [0, 16],
  downsample: [0, 44100],
  echoTime: [0.02, 1],
  echoFeedback: [0, 0.9],
  echoMix: [0, 1],
  space: [0, 1],
  noiseFilter: [20, 20000],
  density: [0.2, 400],
  grainDecay: [0.001, 0.5],
  spread: [0, 3],
  regular: [0, 1],
  motionRate: [0.05, 20],
  motionFilter: [0, 4],
  motionLevel: [0, 1],
} as const;

export const WAVES: readonly Wave[] = ['square', 'triangle', 'sawtooth', 'sine'];
export const NOISES: readonly NoiseColor[] = ['white', 'pink', 'lfsr'];
export const MATERIALS: readonly Material[] = ['metal', 'wood', 'glass', 'membrane'];
export const LAYER_KINDS: readonly LayerKind[] = ['tone', 'noise', 'fm', 'modal', 'scatter', 'sample'];
export const GRAINS: readonly Grain[] = ['tick', 'drop', 'ping'];
export const MOTION_SHAPES: readonly MotionShape[] = ['wave', 'gusts'];
export const FILTER_TYPES: readonly FilterType[] = ['lowpass', 'highpass', 'bandpass'];
const MODES: readonly Mode[] = ['retro', 'realistic'];
export const CATEGORY_IDS: readonly CategoryId[] = [
  'coin', 'jump', 'laser', 'explosion', 'hit', 'powerup', 'ui', 'magic',
  'footsteps', 'door', 'gunshot', 'glass', 'water', 'wind', 'rain', 'fire', 'engine',
];

function num(v: unknown, fallback: number, [min, max]: readonly [number, number]): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  // 4 gültige Stellen reichen für jeden Klangparameter und halten das JSON lesbar
  return Number(Math.min(max, Math.max(min, n)).toPrecision(4));
}
function oneOf<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return list.includes(v as T) ? (v as T) : fallback;
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function normalizePitch(raw: unknown, length: number): PitchCurve {
  const p = obj(raw);
  const start = num(p.start, 440, LIMITS.freq);
  return {
    start,
    end: num(p.end, start, LIMITS.freq),
    jumpRatio: num(p.jumpRatio, 0, LIMITS.jumpRatio),
    jumpAt: num(p.jumpAt, 0, [0, length]),
    vibratoDepth: num(p.vibratoDepth, 0, LIMITS.vibratoDepth),
    vibratoRate: num(p.vibratoRate, 0, LIMITS.vibratoRate),
  };
}

function normalizeEnvelope(raw: unknown): Envelope {
  const e = obj(raw);
  const length = num(e.length, 0.3, LIMITS.length);
  return {
    delay: num(e.delay, 0, LIMITS.delay),
    attack: num(e.attack, 0.003, [LIMITS.attack[0], Math.min(LIMITS.attack[1], length * 0.9)]),
    sustain: num(e.sustain, 0, LIMITS.sustain),
    length,
  };
}

/** Für eine Ebene ohne gültige Kennung: erste freie „l<n>“. */
function freeId(used: Set<string>): string {
  let n = 1;
  while (used.has(`l${n}`)) n++;
  return `l${n}`;
}

function normalizeLayer(raw: unknown, used: Set<string>): Layer | null {
  const l = obj(raw);
  const kind = l.kind as LayerKind;
  if (!LAYER_KINDS.includes(kind)) return null;
  const rawId = typeof l.id === 'string' ? l.id.trim().slice(0, 24) : '';
  const id = rawId && !used.has(rawId) ? rawId : freeId(used);
  used.add(id);
  const env = l.env && typeof l.env === 'object' ? normalizeEnvelope(l.env) : null;
  const base = {
    id,
    level: num(l.level, 0.6, LIMITS.level),
    mute: l.mute === true,
    solo: l.solo === true,
    env,
    pitch: l.pitch && typeof l.pitch === 'object' ? normalizePitch(l.pitch, env?.length ?? LIMITS.length[1]) : null,
  };
  switch (kind) {
    case 'tone':
      return {
        ...base,
        kind,
        wave: oneOf(l.wave, WAVES, 'square'),
        duty: num(l.duty, 0.5, [0.05, 0.95]),
        detune: num(l.detune, 0, LIMITS.detune),
      };
    case 'noise':
      return {
        ...base,
        kind,
        color: oneOf(l.color, NOISES, 'white'),
        rate: num(l.rate, 0, LIMITS.noiseRate),
        trackPitch: l.trackPitch === true,
        lowpass: num(l.lowpass, 20000, LIMITS.noiseFilter),
        highpass: num(l.highpass, 20, LIMITS.noiseFilter),
      };
    case 'fm': {
      const index = num(l.index, 3, LIMITS.fmIndex);
      return {
        ...base,
        kind,
        wave: oneOf(l.wave, WAVES, 'sine'),
        ratio: num(l.ratio, 2, LIMITS.fmRatio),
        index,
        indexEnd: num(l.indexEnd, index, LIMITS.fmIndex),
        detune: num(l.detune, 0, LIMITS.detune),
      };
    }
    case 'modal':
      return {
        ...base,
        kind,
        material: oneOf(l.material, MATERIALS, 'metal'),
        decay: num(l.decay, 0.8, LIMITS.modalDecay),
        brightness: num(l.brightness, 0.5, LIMITS.brightness),
        detune: num(l.detune, 0, LIMITS.detune),
      };
    case 'scatter': {
      const density = num(l.density, 20, LIMITS.density);
      return {
        ...base,
        kind,
        grain: oneOf(l.grain, GRAINS, 'tick'),
        density,
        densityEnd: num(l.densityEnd, density, LIMITS.density),
        decay: num(l.decay, 0.01, LIMITS.grainDecay),
        spread: num(l.spread, 0.5, LIMITS.spread),
        regular: num(l.regular, 0, LIMITS.regular),
      };
    }
    case 'sample': {
      const start = num(l.start, 0, [0, 0.99]);
      return {
        ...base,
        kind,
        sample: typeof l.sample === 'string' ? l.sample.replace(/[^a-z0-9-]/g, '').slice(0, 24) : '',
        name: typeof l.name === 'string' ? l.name.trim().slice(0, 60) : '',
        start,
        end: num(l.end, 1, [Math.min(1, start + 0.005), 1]),
        reverse: l.reverse === true,
        loop: l.loop === true,
        trackPitch: l.trackPitch === true,
        detune: num(l.detune, 0, LIMITS.detune),
      };
    }
  }
}

/**
 * Macht aus beliebigen Daten ein gültiges Rezept: fehlende Felder bekommen Standardwerte,
 * Zahlen werden in ihre Grenzen gezwungen, Version 1 wird zu Version 2.
 * Wirft nur, wenn eine unbekannte, neuere Version kommt.
 */
export function normalizeRecipe(raw: unknown): Recipe {
  const r = obj(raw);
  if (typeof r.v === 'number' && r.v > RECIPE_VERSION) {
    throw new Error(`Recipe version ${r.v} is newer than this Blipworks version supports (${RECIPE_VERSION}).`);
  }
  const f = obj(r.filter);
  const e = obj(r.echo);
  const m = obj(r.motion);
  const length = num(r.length, 0.3, LIMITS.length);
  const used = new Set<string>();
  const layers = (Array.isArray(r.layers) ? r.layers : [])
    .slice(0, MAX_LAYERS)
    .map((l) => normalizeLayer(l, used))
    .filter((l): l is Layer => l !== null);
  const bits = Math.round(num(r.bitDepth, 0, LIMITS.bitDepth));
  return {
    v: RECIPE_VERSION,
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : 'Untitled',
    category: oneOf(r.category, CATEGORY_IDS, 'coin'),
    mode: oneOf(r.mode, MODES, 'retro'),
    seed: (typeof r.seed === 'number' && Number.isFinite(r.seed) ? Math.floor(Math.abs(r.seed)) >>> 0 : 1) || 1,
    length,
    attack: num(r.attack, 0.003, [LIMITS.attack[0], Math.min(LIMITS.attack[1], length * 0.9)]),
    sustain: num(r.sustain, 0, LIMITS.sustain),
    pitch: normalizePitch(r.pitch, length),
    layers: layers.length ? layers : [newLayer('tone', 'retro', used)],
    filter: {
      type: oneOf(f.type, FILTER_TYPES, 'lowpass'),
      cutoff: num(f.cutoff, 20000, LIMITS.cutoff),
      cutoffEnd: f.cutoffEnd === 0 ? 0 : num(f.cutoffEnd, 0, [0, LIMITS.cutoff[1]]),
      resonance: num(f.resonance, 0, LIMITS.resonance),
      envAmount: num(f.envAmount, 0, LIMITS.filterEnv),
      envAttack: num(f.envAttack, 0.002, LIMITS.filterAttack),
      envDecay: num(f.envDecay, 0.2, LIMITS.filterDecay),
    },
    drive: num(r.drive, 0, LIMITS.drive),
    bitDepth: bits < 2 ? 0 : bits,
    // unter 200 Hz bleibt vom Klang nichts übrig – das zählt als „aus“
    downsample: ((d) => (d < 200 ? 0 : d))(num(r.downsample, 0, LIMITS.downsample)),
    echo: {
      time: num(e.time, 0.15, LIMITS.echoTime),
      feedback: num(e.feedback, 0.35, LIMITS.echoFeedback),
      mix: num(e.mix, 0, LIMITS.echoMix),
    },
    space: num(r.space, 0, LIMITS.space),
    // alte Rezepte ohne das Feld klingen weiter wie vorher (Grenzen aus)
    limits: r.limits === true,
    variant: typeof r.variant === 'string' ? r.variant.replace(/[^a-z0-9-]/g, '').slice(0, 24) : '',
    loop: r.loop === true,
    motion: {
      shape: oneOf(m.shape, MOTION_SHAPES, 'gusts'),
      rate: num(m.rate, 0.5, LIMITS.motionRate),
      filter: num(m.filter, 0, LIMITS.motionFilter),
      level: num(m.level, 0, LIMITS.motionLevel),
    },
  };
}

/**
 * Neue Ebene mit sinnvollen Startwerten für den Modus.
 * `used` sind die schon vergebenen Kennungen (die neue wird dort eingetragen).
 */
export function newLayer(kind: LayerKind, mode: Mode, used: Set<string> = new Set()): Layer {
  const id = freeId(used);
  used.add(id);
  const base = { id, mute: false, solo: false, env: null, pitch: null };
  const retro = mode === 'retro';
  switch (kind) {
    case 'tone':
      return { ...base, kind, level: 0.5, wave: retro ? 'square' : 'sine', duty: 0.5, detune: 0 };
    case 'noise':
      return {
        ...base,
        kind,
        level: 0.4,
        color: retro ? 'lfsr' : 'white',
        rate: retro ? 8000 : 0,
        trackPitch: false,
        lowpass: 20000,
        highpass: 20,
      };
    case 'fm':
      return { ...base, kind, level: 0.5, wave: 'sine', ratio: 2, index: 4, indexEnd: 0.5, detune: 0 };
    case 'modal':
      return {
        ...base,
        kind,
        level: 0.6,
        material: 'metal',
        decay: 0.9,
        brightness: 0.5,
        detune: 0,
        // ein angeschlagener Körper klingt von selbst aus – die Hüllkurve hält nur offen
        env: { delay: 0, attack: 0.0005, sustain: 0.9, length: 1 },
      };
    case 'scatter':
      return {
        ...base,
        kind,
        level: 0.5,
        grain: 'tick',
        density: 25,
        densityEnd: 25,
        decay: 0.008,
        spread: 0.8,
        regular: 0,
        pitch: { start: 2500, end: 2500, jumpRatio: 0, jumpAt: 0, vibratoDepth: 0, vibratoRate: 0 },
      };
    case 'sample':
      return {
        ...base,
        kind,
        level: 0.8,
        sample: '',
        name: '',
        start: 0,
        end: 1,
        reverse: false,
        loop: false,
        trackPitch: false,
        detune: 0,
        // eine Aufnahme spielt mit eigener Hüllkurve – die Länge setzt der Import passend
        env: { delay: 0, attack: 0.0005, sustain: 0.9, length: 1 },
      };
  }
}

/** Eine Ebene ist hörbar, wenn sie nicht stumm ist und – falls irgendeine Solo hat – selbst Solo hat. */
export function audibleLayers(r: Recipe): Layer[] {
  const anySolo = r.layers.some((l) => l.solo && !l.mute);
  return r.layers.filter((l) => !l.mute && (!anySolo || l.solo));
}

/** Hüllkurve, die für eine Ebene gilt. */
export function layerEnvelope(r: Recipe, l: Layer): Envelope {
  return l.env ?? { delay: 0, attack: r.attack, sustain: r.sustain, length: r.length };
}

/** Tonhöhenverlauf, der für eine Ebene gilt. */
export function layerPitch(r: Recipe, l: Layer): PitchCurve {
  return l.pitch ?? r.pitch;
}

/** JSON-Text → Rezept. Wirft bei kaputtem JSON eine verständliche Meldung. */
export function parseRecipe(json: string): Recipe {
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('This is not a valid Blipworks recipe (broken JSON).');
  }
  return normalizeRecipe(data);
}

export function serializeRecipe(r: Recipe): string {
  return JSON.stringify(r, null, 2);
}

export function cloneRecipe(r: Recipe): Recipe {
  return structuredClone(r);
}
