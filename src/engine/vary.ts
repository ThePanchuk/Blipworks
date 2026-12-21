// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Abwandlungen eines Rezepts: Mutate und die Varianten für Export und Player-Bibliothek.
 * Eigenes Modul ohne die Kategorien-Tabellen, damit der Player im Spiel klein bleibt.
 * Reine Funktionen: gleicher Seed → gleiches Ergebnis.
 */
import { createRng, jitter, type Rng } from './rng';
import { normalizeRecipe, type Recipe } from './recipe';

/** subtle = kaum merklich, clear = deutlich verschieden. */
export type Spread = 'subtle' | 'clear';

/** Verändert alle „klangformenden“ Zahlen eines Rezepts um bis zu ±amount. */
export function vary(r: Recipe, rng: Rng, amount: number): Recipe {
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
  q.motion.rate *= jitter(rng, amount);
  q.motion.filter *= jitter(rng, amount);
  q.motion.level *= jitter(rng, amount * 0.5);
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
    if (l.kind === 'noise') {
      if (l.lowpass < 20000) l.lowpass *= jitter(rng, amount);
      if (l.highpass > 20) l.highpass *= jitter(rng, amount);
    }
    if (l.kind === 'scatter') {
      l.density *= jitter(rng, amount);
      l.densityEnd *= jitter(rng, amount);
      l.decay *= jitter(rng, amount);
      l.spread *= jitter(rng, amount * 0.5);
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

/** Kleine Abwandlung eines vorhandenen Sounds; der Charakter bleibt erhalten. */
export function mutate(recipe: Recipe, seed: number, amount = 0.1): Recipe {
  const rng = createRng(seed);
  const r = vary(recipe, rng, amount);
  r.seed = seed;
  return normalizeRecipe(r);
}

const SPREAD_AMOUNT: Record<Spread, number> = { subtle: 0.06, clear: 0.16 };

/**
 * Varianten für den Export: die erste ist der Sound selbst, die übrigen leicht abgewandelt.
 * Gleiches Rezept → gleiche Varianten (Seeds hängen nur am Rezept-Seed).
 */
export function variationRecipes(r: Recipe, count: number, spread: Spread = 'subtle'): Recipe[] {
  const out = [r];
  for (let i = 1; i < count; i++) {
    const seed = (Math.imul(r.seed + 1, 0x9e3779b1) + i * 0x85ebca6b) >>> 0;
    out.push({ ...mutate(r, seed || i, SPREAD_AMOUNT[spread]), name: r.name });
  }
  return out;
}
