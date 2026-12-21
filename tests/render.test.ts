import { describe, expect, it } from 'vitest';
import { CATEGORIES, generate, presetRecipe } from '../src/engine/presets';
import { mutate } from '../src/engine/vary';
import { DEFAULT_SAMPLE_RATE, envelopeAt, render, tailLength } from '../src/engine/render';
import { countDistinct, peak, rms, waveformPath, zeroCrossingRate } from '../src/engine/analysis';
import { CATEGORY_IDS, type Mode, type Recipe } from '../src/engine/recipe';
import { soundLength } from '../src/engine/limits';

const MODES: Mode[] = ['retro', 'realistic'];
const SR = DEFAULT_SAMPLE_RATE;

function sameSamples(a: Float32Array, b: Float32Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

describe('Alle Kategorien in beiden Modi', () => {
  it('Kategorienliste passt zu den Rezept-Kennungen', () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual([...CATEGORY_IDS]);
  });

  for (const mode of MODES) {
    for (const cat of CATEGORY_IDS) {
      it(`${cat} / ${mode}: hörbar, sauber, richtige Länge`, () => {
        const r = presetRecipe(cat, mode);
        const res = render(r);
        const s = res.samples;
        expect(s.every(Number.isFinite)).toBe(true);
        // normalisiert auf −1 dBFS, nie übersteuert
        expect(peak(s)).toBeGreaterThan(0.85);
        expect(peak(s)).toBeLessThanOrEqual(0.892);
        expect(rms(s)).toBeGreaterThan(0.01);
        // Schleifen sind genau so lang wie eingestellt, sonst kommt die Hall-/Echofahne dazu
        expect(res.duration).toBeCloseTo(r.loop ? r.length : soundLength(r) + tailLength(r), 2);
        expect(res.loop).toBe(r.loop);
        // kein Knacks am Ende des Hauptteils (ohne Hall; Schleifen laufen in den Anfang weiter)
        if (r.space === 0 && !r.loop) expect(Math.abs(s[s.length - 1])).toBeLessThan(0.02);
      });

      it(`${cat} / ${mode}: Generate liefert Varianten, reproduzierbar`, () => {
        const a = generate(cat, mode, 1234);
        const b = generate(cat, mode, 1234);
        const c = generate(cat, mode, 4321);
        expect(a).toEqual(b);
        expect(a).not.toEqual(c);
        expect(sameSamples(render(a).samples, render(b).samples)).toBe(true);
        expect(rms(render(c).samples)).toBeGreaterThan(0.005);
      });
    }
  }
});

describe('Klangeigenschaften', () => {
  it('Retro-Münze springt hörbar nach oben', () => {
    const r: Recipe = { ...presetRecipe('coin', 'retro'), bitDepth: 0 };
    const s = render(r, { normalize: false }).samples;
    const jump = Math.round(r.pitch.jumpAt * SR);
    const before = zeroCrossingRate(s, SR, 200, jump - 50);
    const after = zeroCrossingRate(s, SR, jump + 50, jump + 3000);
    // Rechteckwelle: 2 Nulldurchgänge pro Periode
    expect(before / 2).toBeGreaterThan(r.pitch.start * 0.95);
    expect(before / 2).toBeLessThan(r.pitch.start * 1.05);
    expect(after / before).toBeCloseTo(r.pitch.jumpRatio, 1);
  });

  it('Laser fällt in der Tonhöhe', () => {
    const r = { ...presetRecipe('laser', 'retro'), bitDepth: 0 };
    const s = render(r, { normalize: false }).samples;
    const n = s.length;
    expect(zeroCrossingRate(s, SR, 0, n / 4)).toBeGreaterThan(zeroCrossingRate(s, SR, (3 * n) / 4, n) * 2);
  });

  it('der Tiefpass macht den Klang dunkler', () => {
    const base: Recipe = { ...presetRecipe('explosion', 'realistic'), space: 0, drive: 0 };
    const bright = render({ ...base, filter: { ...base.filter, cutoff: 12000, cutoffEnd: 0, resonance: 0 } }).samples;
    const dark = render({ ...base, filter: { ...base.filter, cutoff: 300, cutoffEnd: 0, resonance: 0 } }).samples;
    expect(zeroCrossingRate(dark, SR)).toBeLessThan(zeroCrossingRate(bright, SR) * 0.5);
  });

  it('Bittiefe reduziert die Zahl der Pegelstufen', () => {
    // ohne Konsolen-Grenzen, sonst begrenzen schon die 16 Lautstärkestufen die Pegel
    const base = { ...presetRecipe('jump', 'retro'), limits: false };
    const crushed = render({ ...base, bitDepth: 3 }, { normalize: false }).samples;
    const clean = render({ ...base, bitDepth: 0 }, { normalize: false }).samples;
    expect(countDistinct(crushed)).toBeLessThanOrEqual(9);
    expect(countDistinct(clean)).toBeGreaterThan(100);
  });

  it('Hall verlängert den Klang und füllt die Fahne', () => {
    const r = presetRecipe('magic', 'realistic');
    const res = render(r);
    const mainEnd = Math.ceil(r.length * SR);
    expect(rms(res.samples, mainEnd, mainEnd + SR / 4)).toBeGreaterThan(0.001);
  });

  it('Hüllkurve: Anstieg, Halten, Abklingen, Stille danach', () => {
    const r = { ...presetRecipe('powerup', 'retro'), attack: 0.01, sustain: 0.5, length: 1 };
    expect(envelopeAt(r, 0)).toBe(0);
    expect(envelopeAt(r, 0.005)).toBeCloseTo(0.5, 5);
    expect(envelopeAt(r, 0.3)).toBe(1);
    expect(envelopeAt(r, 0.8)).toBeLessThan(0.2);
    expect(envelopeAt(r, 1.2)).toBe(0);
  });

  it('Mutate verändert wenig, Generate viel', () => {
    const base = generate('laser', 'retro', 5);
    const m = mutate(base, 6, 0.1);
    expect(m.pitch.start / base.pitch.start).toBeGreaterThan(0.89);
    expect(m.pitch.start / base.pitch.start).toBeLessThan(1.11);
    expect(m.category).toBe(base.category);
    expect(m.layers.map((l) => l.kind)).toEqual(base.layers.map((l) => l.kind));
  });

  it('Wellenform-Pfad hat die erwartete Form', () => {
    const d = waveformPath(render(presetRecipe('hit', 'retro')).samples, 600, 100, 50);
    expect(d.startsWith('M0 50')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(d.split(' L')).toHaveLength(101);
  });

  it('ist schnell genug für sofortiges Vorhören', () => {
    const r = presetRecipe('explosion', 'realistic');
    const t0 = performance.now();
    render(r);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});
