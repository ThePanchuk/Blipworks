/**
 * Das Rezept ist die einzige Quelle der Wahrheit für einen Sound. Es wird gespeichert,
 * exportiert und später von der Player-Bibliothek im Spiel gelesen – deshalb versioniert.
 *
 * Version 1 (Etappe 1): gemeinsame Hüllkurve und gemeinsamer Tonhöhenverlauf für alle
 * Ebenen, Ebenentypen Ton und Rauschen, globaler Filter, Drive, Bittiefe, Raum.
 * Eigene Hüllkurven je Ebene und weitere Ebenentypen folgen in Etappe 3 (→ Version 2 mit Migration).
 */
export const RECIPE_VERSION = 1 as const;

export type Mode = 'retro' | 'realistic';
export type CategoryId = 'coin' | 'jump' | 'laser' | 'explosion' | 'hit' | 'powerup' | 'ui' | 'magic';
export type Wave = 'square' | 'triangle' | 'sawtooth' | 'sine';
/** white = weißes Rauschen, pink = weicher (−3 dB/Oktave), lfsr = Schieberegister wie bei alten Konsolen. */
export type NoiseColor = 'white' | 'pink' | 'lfsr';

export interface ToneLayer {
  kind: 'tone';
  wave: Wave;
  /** Tastgrad der Rechteckwelle (0.125, 0.25, 0.5 klingen nach Konsole). */
  duty: number;
  level: number;
  /** Verstimmung gegen den gemeinsamen Tonhöhenverlauf in Halbtönen. */
  detune: number;
}

export interface NoiseLayer {
  kind: 'noise';
  color: NoiseColor;
  level: number;
  /** Halte-Rate in Hz (Sample & Hold); 0 = jedes Sample neu. Kleiner = körniger, tiefer. */
  rate: number;
  /** Rate folgt dem Tonhöhenverlauf (fallende Explosion, steigender Zisch). */
  trackPitch: boolean;
}

export type Layer = ToneLayer | NoiseLayer;

export interface Recipe {
  v: typeof RECIPE_VERSION;
  name: string;
  category: CategoryId;
  mode: Mode;
  /** Seed für das Rauschen; gleiches Rezept + gleicher Seed = identischer Klang. */
  seed: number;
  /** Länge in Sekunden, bis die Hüllkurve verklungen ist (ohne Hallfahne). */
  length: number;
  /** Anstieg in Sekunden. */
  attack: number;
  /** Anteil der Länge, der nach dem Anstieg voll gehalten wird (0 … 0.9). */
  sustain: number;
  pitch: {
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
  };
  layers: Layer[];
  filter: {
    /** Tiefpass-Grenzfrequenz zu Beginn in Hz. */
    cutoff: number;
    /** Grenzfrequenz am Ende in Hz – 0 = bleibt konstant. */
    cutoffEnd: number;
    /** Resonanz 0 … 1. */
    resonance: number;
  };
  /** Sättigung 0 … 1. */
  drive: number;
  /** Bittiefe 2 … 16; 0 = aus. */
  bitDepth: number;
  /** Raumanteil (Hall) 0 … 1. */
  space: number;
}

export const LIMITS = {
  length: [0.02, 6],
  attack: [0.0005, 2],
  sustain: [0, 0.9],
  freq: [20, 8000],
  jumpRatio: [0, 4],
  vibratoDepth: [0, 12],
  vibratoRate: [0, 40],
  level: [0, 1],
  detune: [-24, 24],
  noiseRate: [0, 44100],
  cutoff: [40, 20000],
  resonance: [0, 1],
  drive: [0, 1],
  bitDepth: [0, 16],
  space: [0, 1],
} as const;

const WAVES: readonly Wave[] = ['square', 'triangle', 'sawtooth', 'sine'];
const NOISES: readonly NoiseColor[] = ['white', 'pink', 'lfsr'];
const MODES: readonly Mode[] = ['retro', 'realistic'];
export const CATEGORY_IDS: readonly CategoryId[] = ['coin', 'jump', 'laser', 'explosion', 'hit', 'powerup', 'ui', 'magic'];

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

function normalizeLayer(raw: unknown): Layer | null {
  const l = obj(raw);
  if (l.kind === 'tone') {
    return {
      kind: 'tone',
      wave: oneOf(l.wave, WAVES, 'square'),
      duty: num(l.duty, 0.5, [0.05, 0.95]),
      level: num(l.level, 0.6, LIMITS.level),
      detune: num(l.detune, 0, LIMITS.detune),
    };
  }
  if (l.kind === 'noise') {
    return {
      kind: 'noise',
      color: oneOf(l.color, NOISES, 'white'),
      level: num(l.level, 0.6, LIMITS.level),
      rate: num(l.rate, 0, LIMITS.noiseRate),
      trackPitch: l.trackPitch === true,
    };
  }
  return null;
}

/**
 * Macht aus beliebigen Daten ein gültiges Rezept: fehlende Felder bekommen Standardwerte,
 * Zahlen werden in ihre Grenzen gezwungen. Wirft nur, wenn eine unbekannte, neuere Version kommt.
 */
export function normalizeRecipe(raw: unknown): Recipe {
  const r = obj(raw);
  if (typeof r.v === 'number' && r.v > RECIPE_VERSION) {
    throw new Error(`Recipe version ${r.v} is newer than this Blipworks version supports (${RECIPE_VERSION}).`);
  }
  const p = obj(r.pitch);
  const f = obj(r.filter);
  const length = num(r.length, 0.3, LIMITS.length);
  const layers = (Array.isArray(r.layers) ? r.layers : []).map(normalizeLayer).filter((l): l is Layer => l !== null);
  return {
    v: RECIPE_VERSION,
    name: typeof r.name === 'string' && r.name.trim() ? r.name.trim().slice(0, 80) : 'Untitled',
    category: oneOf(r.category, CATEGORY_IDS, 'coin'),
    mode: oneOf(r.mode, MODES, 'retro'),
    seed: (typeof r.seed === 'number' && Number.isFinite(r.seed) ? Math.floor(Math.abs(r.seed)) >>> 0 : 1) || 1,
    length,
    attack: num(r.attack, 0.003, [LIMITS.attack[0], Math.min(LIMITS.attack[1], length * 0.9)]),
    sustain: num(r.sustain, 0, LIMITS.sustain),
    pitch: {
      start: num(p.start, 440, LIMITS.freq),
      end: num(p.end, num(p.start, 440, LIMITS.freq), LIMITS.freq),
      jumpRatio: num(p.jumpRatio, 0, LIMITS.jumpRatio),
      jumpAt: num(p.jumpAt, 0, [0, length]),
      vibratoDepth: num(p.vibratoDepth, 0, LIMITS.vibratoDepth),
      vibratoRate: num(p.vibratoRate, 0, LIMITS.vibratoRate),
    },
    layers: layers.length ? layers : [{ kind: 'tone', wave: 'square', duty: 0.5, level: 0.6, detune: 0 }],
    filter: {
      cutoff: num(f.cutoff, 20000, LIMITS.cutoff),
      cutoffEnd: f.cutoffEnd === 0 ? 0 : num(f.cutoffEnd, 0, [0, LIMITS.cutoff[1]]),
      resonance: num(f.resonance, 0, LIMITS.resonance),
    },
    drive: num(r.drive, 0, LIMITS.drive),
    bitDepth: Math.round(num(r.bitDepth, 0, LIMITS.bitDepth)) < 2 ? 0 : Math.round(num(r.bitDepth, 0, LIMITS.bitDepth)),
    space: num(r.space, 0, LIMITS.space),
  };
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
