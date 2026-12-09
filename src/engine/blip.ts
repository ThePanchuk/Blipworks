/**
 * .blip-Datei: das Rezept als JSON, dazu die verwendeten Aufnahmen eingebettet
 * (`samples: { [Kennung]: { name, rate, pcm16 } }`). So bleibt eine Datei vollständig,
 * auch auf einem anderen Rechner. Rezepte ohne Aufnahmen sehen aus wie bisher.
 */
import { normalizeRecipe, parseRecipe, type Recipe } from './recipe';
import { decodeSample, encodeSample, getSample, registerSample, type EncodedSample, type SampleData } from './samples';

/** Kennungen der Aufnahmen, die ein Rezept benutzt. */
export function usedSamples(r: Recipe): string[] {
  const ids = new Set<string>();
  for (const l of r.layers) if (l.kind === 'sample' && l.sample) ids.add(l.sample);
  return [...ids];
}

export function serializeBlip(r: Recipe): string {
  const samples: Record<string, EncodedSample> = {};
  for (const id of usedSamples(r)) {
    const s = getSample(id);
    if (s) samples[id] = encodeSample(s);
  }
  const data = Object.keys(samples).length ? { ...r, samples } : r;
  return JSON.stringify(data, null, 2);
}

/**
 * .blip-Text lesen: eingebettete Aufnahmen kommen in den Sample-Speicher (und werden
 * zurückgegeben, damit das Programm sie dauerhaft ablegen kann).
 */
export function parseBlip(text: string): { recipe: Recipe; samples: SampleData[] } {
  const recipe = parseRecipe(text);
  const raw = (JSON.parse(text) as { samples?: Record<string, unknown> }).samples;
  const samples: SampleData[] = [];
  if (raw && typeof raw === 'object') {
    for (const id of usedSamples(recipe)) {
      const s = decodeSample(id, raw[id]);
      if (s) {
        registerSample(s);
        samples.push(s);
      }
    }
  }
  return { recipe: normalizeRecipe(recipe), samples };
}
