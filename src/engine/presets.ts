/**
 * Kategorien, Grundrezepte je Modus und Generate (Mutate: siehe vary.ts).
 * Generate ist eine reine Funktion: gleicher Seed → gleiches Ergebnis.
 */
import { type Base, type LayerSeed } from './kit';
import { createRng, pick, range } from './rng';
import { normalizeRecipe, RECIPE_VERSION, type CategoryId, type Mode, type Recipe, type Wave } from './recipe';
import { vary } from './vary';
import { WORLD_REAL, WORLD_RETRO } from './world';

export interface Variant {
  id: string;
  label: string;
}

export interface Category {
  id: CategoryId;
  label: string;
  hint: string;
  /** arcade = klassische Spiele-Sounds, world = Geräusche aus der Umgebung. */
  group: 'arcade' | 'world';
  /** Varianten (z. B. Untergrund bei Schritten); die erste ist der Standard. */
  variants?: readonly Variant[];
}

export const CATEGORIES: readonly Category[] = [
  { id: 'coin', label: 'Coin', hint: 'Pickup, reward', group: 'arcade' },
  { id: 'jump', label: 'Jump', hint: 'Hop, bounce', group: 'arcade' },
  { id: 'laser', label: 'Laser', hint: 'Shot, zap', group: 'arcade' },
  { id: 'explosion', label: 'Explosion', hint: 'Blast, impact', group: 'arcade' },
  { id: 'hit', label: 'Hit', hint: 'Hurt, punch', group: 'arcade' },
  { id: 'powerup', label: 'Power-up', hint: 'Level up, heal', group: 'arcade' },
  { id: 'ui', label: 'UI Click', hint: 'Menu, button', group: 'arcade' },
  { id: 'magic', label: 'Magic', hint: 'Spell, sparkle', group: 'arcade' },
  {
    id: 'footsteps', label: 'Footsteps', hint: 'Walk on 6 surfaces', group: 'world',
    variants: [
      { id: 'concrete', label: 'Concrete' },
      { id: 'wood', label: 'Wood' },
      { id: 'gravel', label: 'Gravel' },
      { id: 'grass', label: 'Grass' },
      { id: 'metal', label: 'Metal' },
      { id: 'snow', label: 'Snow' },
    ],
  },
  {
    id: 'door', label: 'Door', hint: 'Knock, slam, creak', group: 'world',
    variants: [
      { id: 'knock', label: 'Knock' },
      { id: 'slam', label: 'Slam' },
      { id: 'creak', label: 'Creak' },
    ],
  },
  { id: 'gunshot', label: 'Gunshot', hint: 'Shot with echo', group: 'world' },
  {
    id: 'glass', label: 'Glass', hint: 'Break, clink', group: 'world',
    variants: [
      { id: 'break', label: 'Break' },
      { id: 'clink', label: 'Clink' },
    ],
  },
  {
    id: 'water', label: 'Water', hint: 'Bubbles, splash, stream', group: 'world',
    variants: [
      { id: 'bubbles', label: 'Bubbles (loop)' },
      { id: 'splash', label: 'Splash' },
      { id: 'stream', label: 'Stream (loop)' },
    ],
  },
  { id: 'wind', label: 'Wind', hint: 'Gusts (loop)', group: 'world' },
  { id: 'rain', label: 'Rain', hint: 'Steady rain (loop)', group: 'world' },
  { id: 'fire', label: 'Fire', hint: 'Crackling fire (loop)', group: 'world' },
  { id: 'engine', label: 'Engine', hint: 'Running motor (loop)', group: 'world' },
];

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function categoryLabel(id: CategoryId): string {
  return categoryOf(id).label;
}

/** Gültige Variante einer Kategorie: die gewünschte, sonst die erste ('' ohne Varianten). */
export function variantOf(category: CategoryId, variant?: string): string {
  const vs = categoryOf(category).variants;
  if (!vs) return '';
  return vs.some((v) => v.id === variant) ? (variant as string) : vs[0].id;
}

export function variantLabel(category: CategoryId, variant: string): string {
  return categoryOf(category).variants?.find((v) => v.id === variant)?.label ?? '';
}

const tone = (wave: Wave, level = 0.6, duty = 0.5, detune = 0): LayerSeed => ({ kind: 'tone', wave, level, duty, detune });
const noise = (color: 'white' | 'pink' | 'lfsr', level: number, rate = 0, trackPitch = false): LayerSeed => ({
  kind: 'noise', color, level, rate, trackPitch,
});

/** Retro: Rechteck/Dreieck, Schieberegister-Rauschen, niedrige Bittiefe, kein Hall. */
const RETRO: Partial<Record<CategoryId, Base>> = {
  coin: { length: 0.38, sustain: 0.25, pitch: { start: 988, jumpRatio: 1.335, jumpAt: 0.07 }, layers: [tone('square', 0.6, 0.5)], bitDepth: 5 },
  jump: { length: 0.26, pitch: { start: 260, end: 640 }, layers: [tone('square', 0.6, 0.25)], bitDepth: 5 },
  laser: { length: 0.22, pitch: { start: 1500, end: 160 }, layers: [tone('square', 0.6, 0.125)], bitDepth: 5 },
  explosion: { length: 0.9, pitch: { start: 400, end: 60 }, layers: [noise('lfsr', 0.9, 9000, true)], bitDepth: 4 },
  hit: { length: 0.16, pitch: { start: 320, end: 70 }, layers: [tone('square', 0.5, 0.5), noise('lfsr', 0.5, 12000, true)], bitDepth: 4 },
  powerup: { length: 0.6, sustain: 0.3, pitch: { start: 220, end: 900, vibratoDepth: 2, vibratoRate: 14 }, layers: [tone('square', 0.6, 0.25)], bitDepth: 5 },
  ui: { length: 0.05, pitch: { start: 1500 }, layers: [tone('square', 0.45, 0.5)], bitDepth: 5 },
  magic: { length: 0.75, sustain: 0.2, pitch: { start: 600, end: 1600, vibratoDepth: 3, vibratoRate: 16 }, layers: [tone('triangle', 0.7)], bitDepth: 6 },
};

/**
 * Realistisch: weiche Wellen, gefiltertes Rauschen, Sättigung und Raum.
 * Explosion und Einschlag sind seit Etappe 5 mehrschichtig (world.ts).
 */
const REAL: Partial<Record<CategoryId, Base>> = {
  coin: { length: 0.7, attack: 0.001, pitch: { start: 2093, jumpRatio: 1.5, jumpAt: 0.06 }, layers: [tone('sine', 0.5), tone('sine', 0.18, 0.5, 19.02)], space: 0.35 },
  jump: { length: 0.3, attack: 0.01, pitch: { start: 180, end: 420 }, layers: [tone('sine', 0.25), noise('pink', 0.6)], filter: { cutoff: 700, cutoffEnd: 3200 }, space: 0.1 },
  laser: { length: 0.35, pitch: { start: 1800, end: 140 }, layers: [tone('sawtooth', 0.6)], filter: { cutoff: 4000, cutoffEnd: 800, resonance: 0.3 }, drive: 0.25, space: 0.3 },
  powerup: { length: 0.8, attack: 0.01, sustain: 0.2, pitch: { start: 300, end: 1200, vibratoDepth: 0.4, vibratoRate: 6 }, layers: [tone('triangle', 0.6), tone('sine', 0.3, 0.5, 12)], space: 0.45 },
  ui: { length: 0.045, attack: 0.001, pitch: { start: 1900, end: 1300 }, layers: [tone('sine', 0.6), noise('white', 0.15)], filter: { cutoff: 7000 } },
  magic: { length: 1.1, attack: 0.02, sustain: 0.2, pitch: { start: 900, end: 1800, vibratoDepth: 1.2, vibratoRate: 9 }, layers: [tone('triangle', 0.45), tone('sine', 0.25, 0.5, 7.02)], space: 0.6 },
};

function baseOf(category: CategoryId, mode: Mode, variant: string): Base {
  const world = (mode === 'retro' ? WORLD_RETRO : WORLD_REAL)[category];
  const base = world?.[variant] ?? (mode === 'retro' ? RETRO : REAL)[category];
  if (!base) throw new Error(`No preset for ${category}/${variant} (${mode})`);
  return base;
}

/** Grundrezept einer Kategorie – das, was ein Klick auf die Kategorie ohne Zufall liefert. */
export function presetRecipe(category: CategoryId, mode: Mode, seed = 1, variant?: string): Recipe {
  const v = variantOf(category, variant);
  const base = baseOf(category, mode, v);
  return normalizeRecipe({
    v: RECIPE_VERSION,
    name: categoryLabel(category),
    category,
    variant: v,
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

/**
 * Neuer Sound aus einer Kategorie: Grundrezept, kräftig variiert. Im Retro-Modus werden
 * gelegentlich Wellenform und Tastgrad getauscht – das macht den typischen sfxr-Charme aus.
 */
export function generate(category: CategoryId, mode: Mode, seed: number, variant?: string): Recipe {
  const rng = createRng(seed);
  let r = vary(presetRecipe(category, mode, seed, variant), rng, 0.35);
  // Wellentausch und Arpeggio nur bei Spiele-Sounds – eine Tür soll nicht plötzlich piepsen
  if (mode === 'retro' && categoryOf(category).group === 'arcade') {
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
