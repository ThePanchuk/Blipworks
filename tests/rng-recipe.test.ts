import { describe, expect, it } from 'vitest';
import { createRng, jitter, nextSeed } from '../src/engine/rng';
import { normalizeRecipe, parseRecipe, RECIPE_VERSION, serializeRecipe } from '../src/engine/recipe';
import { presetRecipe } from '../src/engine/presets';

describe('Zufall mit Seed', () => {
  it('liefert bei gleichem Seed dieselbe Folge', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });

  it('liefert bei anderem Seed eine andere Folge', () => {
    const a = createRng(1);
    const b = createRng(2);
    const same = Array.from({ length: 20 }, () => a() === b()).filter(Boolean).length;
    expect(same).toBeLessThan(2);
  });

  it('bleibt in [0, 1) und ist halbwegs gleichverteilt', () => {
    const r = createRng(7);
    let low = 0;
    for (let i = 0; i < 10000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      if (v < 0.5) low++;
    }
    expect(low).toBeGreaterThan(4700);
    expect(low).toBeLessThan(5300);
  });

  it('jitter bleibt im Band, nextSeed ist nie 0', () => {
    const r = createRng(3);
    for (let i = 0; i < 1000; i++) {
      const j = jitter(r, 0.3);
      expect(j).toBeGreaterThanOrEqual(0.7);
      expect(j).toBeLessThanOrEqual(1.3);
      expect(nextSeed(r)).not.toBe(0);
    }
  });
});

describe('Rezept-Modell', () => {
  it('füllt ein leeres Objekt zu einem gültigen Rezept auf', () => {
    const r = normalizeRecipe({});
    expect(r.v).toBe(RECIPE_VERSION);
    expect(r.layers.length).toBeGreaterThan(0);
    expect(r.length).toBeGreaterThan(0);
    expect(r.seed).toBeGreaterThan(0);
  });

  it('zwingt Werte in ihre Grenzen und verwirft unbekannte Ebenen', () => {
    const r = normalizeRecipe({
      length: 999,
      attack: -5,
      pitch: { start: 1e9, end: 'x' },
      layers: [{ kind: 'laser-beam' }, { kind: 'noise', color: 'purple', level: 9 }],
      bitDepth: 1,
      space: 3,
      drive: Number.NaN,
    });
    expect(r.length).toBe(6);
    expect(r.attack).toBeGreaterThan(0);
    expect(r.pitch.start).toBe(8000);
    expect(r.layers).toHaveLength(1);
    expect(r.layers[0]).toMatchObject({ kind: 'noise', color: 'white', level: 1 });
    expect(r.bitDepth).toBe(0);
    expect(r.space).toBe(1);
    expect(r.drive).toBe(0);
  });

  it('übersteht den Weg über JSON unverändert', () => {
    const r = presetRecipe('explosion', 'realistic', 99);
    expect(parseRecipe(serializeRecipe(r))).toEqual(r);
  });

  it('meldet kaputtes JSON und zu neue Versionen verständlich', () => {
    expect(() => parseRecipe('{nope')).toThrow(/not a valid/);
    expect(() => normalizeRecipe({ v: RECIPE_VERSION + 1 })).toThrow(/newer/);
  });
});
