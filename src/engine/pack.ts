// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Klang-Paket für Spiele: viele Rezepte in einer JSON-Datei, dazu die benutzten Aufnahmen (jede nur einmal).
 * `{ blipworks: 1, sounds: { [Name]: Rezept }, samples?: { [Kennung]: … } }`
 * Geschrieben vom Programm („Save sounds for a web game“), gelesen von der Player-Bibliothek.
 */
import { usedSamples } from './blip';
import { normalizeRecipe, type Recipe } from './recipe';
import { decodeSample, encodeSample, getSample, registerSample, type EncodedSample } from './samples';

export const PACK_VERSION = 1;

/** Name im Spiel = Name des Sounds; doppelte Namen bekommen eine Nummer („Coin“, „Coin 2“). */
export function packNames(recipes: readonly Recipe[]): string[] {
  const taken = new Set(recipes.map((r) => r.name));
  const used = new Set<string>();
  return recipes.map(({ name }) => {
    let n = name;
    for (let i = 2; used.has(n); i++) if (!taken.has(`${name} ${i}`)) n = `${name} ${i}`;
    used.add(n);
    taken.add(n);
    return n;
  });
}

export function serializePack(recipes: readonly Recipe[]): string {
  const names = packNames(recipes);
  const samples: Record<string, EncodedSample> = {};
  for (const id of new Set(recipes.flatMap(usedSamples))) {
    const s = getSample(id);
    if (s) samples[id] = encodeSample(s);
  }
  // eine Zeile je Sound: klein, und in der Versionsverwaltung des Spiels trotzdem gut vergleichbar
  const block = (o: Record<string, unknown>) =>
    `{\n${Object.entries(o)
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(',\n')}\n}`;
  const sounds = block(Object.fromEntries(recipes.map((r, i) => [names[i], r])));
  const extra = Object.keys(samples).length ? `,\n"samples": ${block({ ...samples })}` : '';
  return `{\n"blipworks": ${PACK_VERSION},\n"sounds": ${sounds}${extra}\n}\n`;
}

export function isPack(data: unknown): data is { blipworks: number; sounds: Record<string, unknown>; samples?: unknown } {
  const o = data as { blipworks?: unknown; sounds?: unknown } | null;
  return typeof o === 'object' && o !== null && typeof o.blipworks === 'number' && typeof o.sounds === 'object' && o.sounds !== null;
}

/** Eingebettete Aufnahmen eines Rezepts oder Pakets in den Sample-Speicher legen. */
export function registerEmbedded(raw: unknown): void {
  if (!raw || typeof raw !== 'object') return;
  for (const [id, v] of Object.entries(raw)) {
    const s = decodeSample(id, v);
    if (s) registerSample(s);
  }
}

/** Paket lesen: Aufnahmen landen im Sample-Speicher, zurück kommen Name und Rezept. */
export function readPack(data: unknown): [string, Recipe][] {
  if (!isPack(data)) throw new Error('This is not a Blipworks sound pack.');
  if (data.blipworks > PACK_VERSION) throw new Error('This sound pack was made with a newer version of Blipworks.');
  registerEmbedded(data.samples);
  return Object.entries(data.sounds).map(([name, r]) => [name, normalizeRecipe(r)]);
}
