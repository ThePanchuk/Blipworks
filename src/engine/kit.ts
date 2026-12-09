/**
 * Baukasten für Grundrezepte: kurze Schreibweisen für Ebenen, Hüllkurven und Tonhöhen.
 * Ein Grundrezept nennt nur, was vom Standard abweicht; den Rest ergänzt normalizeRecipe.
 */
import type { Envelope, Grain, Layer, Material, NoiseColor, PitchCurve, Recipe, Wave } from './recipe';

type Partial2<T> = { [K in keyof T]?: T[K] extends object ? T[K] extends unknown[] ? T[K] : Partial<T[K]> : T[K] };
/** Ebene im Grundrezept: nur die nötigen Felder. */
export type LayerSeed = Partial<Layer> & { kind: Layer['kind'] } & Record<string, unknown>;
/** Grundrezept einer Kategorie (ohne Kopfdaten). */
export type Base = Partial2<Omit<Recipe, 'v' | 'name' | 'category' | 'mode' | 'seed' | 'layers' | 'variant' | 'limits'>> & {
  layers?: LayerSeed[];
};

/** Eigene Hüllkurve: Länge in Sekunden, dazu optional Verzögerung, Anstieg, Halten. */
export function env(length: number, o: Partial<Envelope> = {}): Envelope {
  return { delay: 0, attack: 0.001, sustain: 0, ...o, length };
}

/** Eigene Tonhöhe: Start, Ende (Standard = Start) und weitere Felder. */
export function pitch(start: number, end = start, o: Partial<PitchCurve> = {}): PitchCurve {
  return { start, end, jumpRatio: 0, jumpAt: 0, vibratoDepth: 0, vibratoRate: 0, ...o };
}

/** Zusätzliche Felder jeder Ebene: eigene Hüllkurve oder Tonhöhe. */
type Own = { env?: Envelope; pitch?: PitchCurve };

export const tone = (wave: Wave, level = 0.6, duty = 0.5, detune = 0, own: Own = {}): LayerSeed => ({
  kind: 'tone', wave, level, duty, detune, ...own,
});

export const noise = (
  color: NoiseColor,
  level: number,
  o: { rate?: number; track?: boolean; lp?: number; hp?: number } & Own = {},
): LayerSeed => ({
  kind: 'noise',
  color,
  level,
  rate: o.rate ?? 0,
  trackPitch: o.track ?? false,
  lowpass: o.lp ?? 20000,
  highpass: o.hp ?? 20,
  ...(o.env ? { env: o.env } : {}),
  ...(o.pitch ? { pitch: o.pitch } : {}),
});

/** Angeschlagener Körper; ohne eigene Hüllkurve klingt er bis zu seiner Abklingzeit aus. */
export const modal = (material: Material, level: number, freq: number, decay: number, brightness: number, o: Own = {}): LayerSeed => ({
  kind: 'modal',
  material,
  level,
  decay,
  brightness,
  detune: 0,
  pitch: pitch(freq),
  env: o.env ?? env(decay + 0.05, { attack: 0.0005, sustain: 0.9 }),
});

/** Streu-Ebene: Art, Lautstärke, mittlere Frequenz, Ereignisse pro Sekunde. */
export const scatter = (
  grain: Grain,
  level: number,
  freq: number | PitchCurve,
  density: number,
  o: { densityEnd?: number; decay?: number; spread?: number; regular?: number; env?: Envelope } = {},
): LayerSeed => ({
  kind: 'scatter',
  grain,
  level,
  density,
  densityEnd: o.densityEnd ?? density,
  decay: o.decay ?? 0.008,
  spread: o.spread ?? 0.8,
  regular: o.regular ?? 0,
  pitch: typeof freq === 'number' ? pitch(freq) : freq,
  ...(o.env ? { env: o.env } : {}),
});
