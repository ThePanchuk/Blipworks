/**
 * Kategorien, Grundrezepte je Modus sowie Generate und Mutate.
 * Generate und Mutate sind reine Funktionen: gleicher Seed → gleiches Ergebnis.
 */
import { createRng, jitter, pick, range, type Rng } from './rng';
import {
  normalizeRecipe,
  RECIPE_VERSION,
  type CategoryId,
  type Layer,
  type Mode,
  type Recipe,
  type Wave,
} from './recipe';

export interface Category {
  id: CategoryId;
  label: string;
  hint: string;
}

export const CATEGORIES: readonly Category[] = [
  { id: 'coin', label: 'Coin', hint: 'Pickup, reward' },
  { id: 'jump', label: 'Jump', hint: 'Hop, bounce' },
  { id: 'laser', label: 'Laser', hint: 'Shot, zap' },
  { id: 'explosion', label: 'Explosion', hint: 'Blast, impact' },
  { id: 'hit', label: 'Hit', hint: 'Hurt, punch' },
  { id: 'powerup', label: 'Power-up', hint: 'Level up, heal' },
  { id: 'ui', label: 'UI Click', hint: 'Menu, button' },
  { id: 'magic', label: 'Magic', hint: 'Spell, sparkle' },
];

export function categoryLabel(id: CategoryId): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? id;
}

type Partial2<T> = { [K in keyof T]?: T[K] extends object ? T[K] extends unknown[] ? T[K] : Partial<T[K]> : T[K] };
/** Ebenen im Grundrezept: nur die nötigen Felder, den Rest ergänzt normalizeRecipe. */
type LayerSeed = Partial<Layer> & { kind: Layer['kind'] } & Record<string, unknown>;
type Base = Partial2<Omit<Recipe, 'v' | 'name' | 'category' | 'mode' | 'seed' | 'layers'>> & { layers?: LayerSeed[] };

const tone = (wave: Wave, level = 0.6, duty = 0.5, detune = 0): LayerSeed => ({ kind: 'tone', wave, level, duty, detune });
const noise = (color: 'white' | 'pink' | 'lfsr', level: number, rate = 0, trackPitch = false): LayerSeed => ({
  kind: 'noise', color, level, rate, trackPitch,
});

/** Retro: Rechteck/Dreieck, Schieberegister-Rauschen, niedrige Bittiefe, kein Hall. */
const RETRO: Record<CategoryId, Base> = {
  coin: { length: 0.38, sustain: 0.25, pitch: { start: 988, jumpRatio: 1.335, jumpAt: 0.07 }, layers: [tone('square', 0.6, 0.5)], bitDepth: 5 },
  jump: { length: 0.26, pitch: { start: 260, end: 640 }, layers: [tone('square', 0.6, 0.25)], bitDepth: 5 },
  laser: { length: 0.22, pitch: { start: 1500, end: 160 }, layers: [tone('square', 0.6, 0.125)], bitDepth: 5 },
  explosion: { length: 0.9, pitch: { start: 400, end: 60 }, layers: [noise('lfsr', 0.9, 9000, true)], bitDepth: 4 },
  hit: { length: 0.16, pitch: { start: 320, end: 70 }, layers: [tone('square', 0.5, 0.5), noise('lfsr', 0.5, 12000, true)], bitDepth: 4 },
  powerup: { length: 0.6, sustain: 0.3, pitch: { start: 220, end: 900, vibratoDepth: 2, vibratoRate: 14 }, layers: [tone('square', 0.6, 0.25)], bitDepth: 5 },
  ui: { length: 0.05, pitch: { start: 1500 }, layers: [tone('square', 0.45, 0.5)], bitDepth: 5 },
  magic: { length: 0.75, sustain: 0.2, pitch: { start: 600, end: 1600, vibratoDepth: 3, vibratoRate: 16 }, layers: [tone('triangle', 0.7)], bitDepth: 6 },
};

/** Realistisch: weiche Wellen, gefiltertes Rauschen, Sättigung und Raum. */
const REAL: Record<CategoryId, Base> = {
  coin: { length: 0.7, attack: 0.001, pitch: { start: 2093, jumpRatio: 1.5, jumpAt: 0.06 }, layers: [tone('sine', 0.5), tone('sine', 0.18, 0.5, 19.02)], space: 0.35 },
  jump: { length: 0.3, attack: 0.01, pitch: { start: 180, end: 420 }, layers: [tone('sine', 0.25), noise('pink', 0.6)], filter: { cutoff: 700, cutoffEnd: 3200 }, space: 0.1 },
  laser: { length: 0.35, pitch: { start: 1800, end: 140 }, layers: [tone('sawtooth', 0.6)], filter: { cutoff: 4000, cutoffEnd: 800, resonance: 0.3 }, drive: 0.25, space: 0.3 },
  explosion: { length: 1.8, attack: 0.004, pitch: { start: 70, end: 28 }, layers: [tone('sine', 0.7), noise('white', 1)], filter: { cutoff: 1400, cutoffEnd: 90 }, drive: 0.45, space: 0.35 },
  hit: { length: 0.2, attack: 0.001, pitch: { start: 150, end: 55 }, layers: [tone('sine', 0.8), noise('white', 0.6)], filter: { cutoff: 2600, cutoffEnd: 300 }, drive: 0.3, space: 0.1 },
  powerup: { length: 0.8, attack: 0.01, sustain: 0.2, pitch: { start: 300, end: 1200, vibratoDepth: 0.4, vibratoRate: 6 }, layers: [tone('triangle', 0.6), tone('sine', 0.3, 0.5, 12)], space: 0.45 },
  ui: { length: 0.045, attack: 0.001, pitch: { start: 1900, end: 1300 }, layers: [tone('sine', 0.6), noise('white', 0.15)], filter: { cutoff: 7000 } },
  magic: { length: 1.1, attack: 0.02, sustain: 0.2, pitch: { start: 900, end: 1800, vibratoDepth: 1.2, vibratoRate: 9 }, layers: [tone('triangle', 0.45), tone('sine', 0.25, 0.5, 7.02)], space: 0.6 },
};

/** Grundrezept einer Kategorie – das, was ein Klick auf die Kategorie ohne Zufall liefert. */
export function presetRecipe(category: CategoryId, mode: Mode, seed = 1): Recipe {
  const base = (mode === 'retro' ? RETRO : REAL)[category];
  return normalizeRecipe({
    v: RECIPE_VERSION,
    name: categoryLabel(category),
    category,
    mode,
    seed,
    ...base,
    pitch: { start: 440, end: base.pitch?.start ?? 440, ...base.pitch },
    filter: { cutoff: 20000, cutoffEnd: 0, resonance: 0, ...base.filter },
    // neue Retro-Sounds klingen wie ein echter 8-Bit-Chip (abschaltbar)
    limits: mode === 'retro',
  });
}

const RETRO_DUTIES = [0.125, 0.25, 0.5] as const;
/** Sägezahn fehlt bewusst: den kann der 8-Bit-Chip der Konsolen-Grenzen nicht. */
const RETRO_WAVES: readonly Wave[] = ['square', 'square', 'triangle'];

/** Verändert alle „klangformenden“ Zahlen eines Rezepts um bis zu ±amount. */
function vary(r: Recipe, rng: Rng, amount: number): Recipe {
  const q = structuredClone(r);
  q.length *= jitter(rng, amount);
  q.attack *= jitter(rng, amount);
  q.pitch.start *= jitter(rng, amount);
  q.pitch.end *= jitter(rng, amount);
  if (q.pitch.jumpRatio > 0) {
    q.pitch.jumpAt *= jitter(rng, amount);
  }
  q.pitch.vibratoDepth *= jitter(rng, amount);
  q.pitch.vibratoRate *= jitter(rng, amount);
  q.filter.cutoff *= jitter(rng, amount);
  if (q.filter.cutoffEnd > 0) q.filter.cutoffEnd *= jitter(rng, amount);
  if (q.filter.envAmount !== 0) q.filter.envAmount *= jitter(rng, amount);
  q.filter.envDecay *= jitter(rng, amount);
  q.drive *= jitter(rng, amount);
  if (q.echo.mix > 0) q.echo.time *= jitter(rng, amount * 0.5);
  if (q.downsample > 0) q.downsample *= jitter(rng, amount * 0.5);
  q.space *= jitter(rng, amount);
  for (const l of q.layers) {
    l.level *= jitter(rng, amount * 0.5);
    if (l.kind === 'noise' && l.rate > 0) l.rate *= jitter(rng, amount);
    if (l.kind === 'fm') {
      l.ratio *= jitter(rng, amount * 0.5);
      l.index *= jitter(rng, amount);
      l.indexEnd *= jitter(rng, amount);
    }
    if (l.kind === 'modal') {
      l.decay *= jitter(rng, amount);
      l.brightness *= jitter(rng, amount);
    }
    if (l.env) {
      l.env.length *= jitter(rng, amount);
      l.env.attack *= jitter(rng, amount);
      l.env.delay *= jitter(rng, amount);
    }
    if (l.pitch) {
      l.pitch.start *= jitter(rng, amount);
      l.pitch.end *= jitter(rng, amount);
    }
  }
  return q;
}

/**
 * Neuer Sound aus einer Kategorie: Grundrezept, kräftig variiert. Im Retro-Modus werden
 * gelegentlich Wellenform und Tastgrad getauscht – das macht den typischen sfxr-Charme aus.
 */
export function generate(category: CategoryId, mode: Mode, seed: number): Recipe {
  const rng = createRng(seed);
  let r = vary(presetRecipe(category, mode, seed), rng, 0.35);
  if (mode === 'retro') {
    for (const l of r.layers) {
      if (l.kind !== 'tone') continue;
      if (rng() < 0.3) l.wave = pick(rng, RETRO_WAVES);
      if (l.wave === 'square') l.duty = pick(rng, RETRO_DUTIES);
    }
    if (rng() < 0.2 && r.pitch.jumpRatio === 0 && r.length > 0.15) {
      // gelegentlich ein Arpeggio-Sprung, wie bei Münzen und Power-ups
      r.pitch.jumpRatio = pick(rng, [1.25, 1.335, 1.5, 2] as const);
      r.pitch.jumpAt = r.length * range(rng, 0.15, 0.4);
    }
  }
  r.seed = seed;
  r = normalizeRecipe(r);
  return r;
}

/** Kleine Abwandlung eines vorhandenen Sounds; der Charakter bleibt erhalten. */
export function mutate(recipe: Recipe, seed: number, amount = 0.1): Recipe {
  const rng = createRng(seed);
  const r = vary(recipe, rng, amount);
  r.seed = seed;
  return normalizeRecipe(r);
}
