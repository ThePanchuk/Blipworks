// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Zufall mit Startwert (Seed). Gleicher Seed → gleiche Zahlenfolge, auf jedem Rechner.
 * Grundlage für reproduzierbares Generate/Mutate und für das Rauschen in der Engine.
 * Verfahren: mulberry32 (32-Bit-Zustand, schnell, für Klangzwecke völlig ausreichend).
 */
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Gleichverteilte Zahl in [min, max). */
export function range(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min);
}

/** Faktor um 1 herum: 1 ± amount (z. B. 0.3 → 0.7 … 1.3). */
export function jitter(rng: Rng, amount: number): number {
  return 1 + (rng() * 2 - 1) * amount;
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length) % items.length];
}

/** Neuer Seed aus einem vorhandenen Zufallsgenerator (32 Bit, nie 0). */
export function nextSeed(rng: Rng): number {
  return (Math.floor(rng() * 0xffffffff) >>> 0) || 1;
}

/** Seed aus der Uhr – nur für „echten“ Zufall in der Oberfläche, nie in Tests. */
export function freshSeed(): number {
  return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
}
