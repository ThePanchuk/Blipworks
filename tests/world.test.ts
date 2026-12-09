import { describe, expect, it } from 'vitest';
import { BASIC_PARAMS } from '../src/app/params';
import { SoundStore } from '../src/app/store';
import {
  CATEGORIES,
  createRng,
  generate,
  layerStatus,
  loopSnap,
  newLayer,
  normalizeRecipe,
  peak,
  presetRecipe,
  render,
  rms,
  scatterTimes,
  soundLength,
  zeroCrossingRate,
  type Recipe,
  type ScatterLayer,
} from '../src/engine';

const SR = 44100;

/** Größter Sprung zwischen zwei aufeinanderfolgenden Samples. */
function maxStep(s: Float32Array): number {
  let m = 0;
  for (let i = 1; i < s.length; i++) m = Math.max(m, Math.abs(s[i] - s[i - 1]));
  return m;
}

/** Effektivwert eines Ausschnitts. */
function rmsOf(s: Float32Array, from: number, to: number): number {
  return rms(s.subarray(Math.floor(from), Math.floor(to)));
}

function single(layer: Record<string, unknown>, extra: Partial<Recipe> = {}): Recipe {
  return normalizeRecipe({ mode: 'realistic', length: 1, attack: 0.001, sustain: 0.9, pitch: { start: 440 }, layers: [layer], ...extra });
}

describe('Varianten', () => {
  for (const c of CATEGORIES.filter((x) => x.variants)) {
    for (const mode of ['retro', 'realistic'] as const) {
      it(`${c.id} / ${mode}: jede Variante klingt sauber und anders`, () => {
        const seen = new Set<string>();
        for (const v of c.variants ?? []) {
          const r = presetRecipe(c.id, mode, 1, v.id);
          expect(r.variant).toBe(v.id);
          const s = render(r).samples;
          expect(s.every(Number.isFinite)).toBe(true);
          expect(peak(s)).toBeGreaterThan(0.85);
          expect(rms(s)).toBeGreaterThan(0.01);
          seen.add(JSON.stringify(r.layers));
        }
        expect(seen.size).toBe(c.variants?.length);
      });
    }
  }

  it('unbekannte Variante → erste; Kategorie ohne Varianten → leer', () => {
    expect(presetRecipe('footsteps', 'realistic', 1, 'lava').variant).toBe('concrete');
    expect(presetRecipe('wind', 'realistic', 1, 'gravel').variant).toBe('');
    expect(presetRecipe('coin', 'retro').variant).toBe('');
  });

  it('Retro-Geräusche kommen mit den Konsolen-Grenzen aus (alle Ebenen klingen)', () => {
    for (const c of CATEGORIES.filter((x) => x.group === 'world')) {
      for (const v of c.variants?.map((x) => x.id) ?? ['']) {
        const r = presetRecipe(c.id, 'retro', 1, v);
        expect(r.limits).toBe(true);
        const st = layerStatus(r);
        expect(r.layers.every((l) => st.get(l.id)?.plays), `${c.id}/${v}`).toBe(true);
      }
    }
  });

  it('Generate behält Variante und Schleife', () => {
    const a = generate('water', 'realistic', 77, 'stream');
    expect(a.variant).toBe('stream');
    expect(a.loop).toBe(true);
    expect(generate('water', 'realistic', 77, 'splash').loop).toBe(false);
  });
});

describe('Nahtlose Schleifen', () => {
  const loops = CATEGORIES.flatMap((c) =>
    (['retro', 'realistic'] as const).flatMap((mode) =>
      (c.variants?.map((v) => v.id) ?? ['']).map((v) => presetRecipe(c.id, mode, 1, v)).filter((r) => r.loop),
    ),
  );

  it('es gibt Schleifen-Vorlagen (Wind, Regen, Feuer, Motor, Wasser)', () => {
    expect(new Set(loops.map((r) => r.category))).toEqual(new Set(['wind', 'rain', 'fire', 'engine', 'water']));
  });

  for (const r of loops) {
    it(`${r.category}/${r.variant || '-'} / ${r.mode}: kein Sprung an der Nahtstelle`, () => {
      const res = render(r);
      const s = res.samples;
      expect(res.loop).toBe(true);
      expect(s.length).toBe(Math.ceil(r.length * SR));
      // der Übergang Ende → Anfang ist nicht größer als der größte Sprung innerhalb des Klangs
      const seam = Math.abs(s[0] - s[s.length - 1]);
      expect(seam).toBeLessThanOrEqual(maxStep(s) + 1e-6);
    });
  }

  it('Frequenzen werden auf ganze Durchgänge pro Schleife gerundet', () => {
    expect(loopSnap(46.2, 2)).toBe(46);
    expect(loopSnap(0.3, 2)).toBe(0.5);
    expect(loopSnap(1.26, 4)).toBe(1.25);
  });

  it('gleichmäßiger Ton: lückenlos periodisch, keine Lautstärkebeule an der Naht', () => {
    const r = single({ kind: 'tone', wave: 'sine', level: 0.8 }, { loop: true, pitch: { start: 100.3 } } as Partial<Recipe>);
    const s = render(r, { normalize: false }).samples;
    // 100.3 Hz wird zu 100 Hz gerundet: genau 100 Schwingungen pro Sekunde
    const seam = Math.abs(s[0] - s[s.length - 1]);
    expect(seam).toBeLessThan(0.02);
    expect(rmsOf(s, 0, SR * 0.1) / rmsOf(s, SR * 0.4, SR * 0.6)).toBeCloseTo(1, 1);
  });

  it('Rauschen: Überblendung hält die Lautstärke (gleiche Leistung)', () => {
    const r = single({ kind: 'noise', color: 'white', level: 0.8 }, { loop: true } as Partial<Recipe>);
    const s = render(r, { normalize: false }).samples;
    const ratio = rmsOf(s, SR * 0.03, SR * 0.12) / rmsOf(s, SR * 0.4, SR * 0.8);
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1.15);
  });

  it('Hall läuft in den Anfang hinein (kein trockener Beginn)', () => {
    const dry = single({ kind: 'tone', wave: 'sine', level: 0.8, env: { delay: 0.5, attack: 0.001, sustain: 0, length: 0.2 } }, {
      loop: true,
    } as Partial<Recipe>);
    const wet = normalizeRecipe({ ...dry, space: 0.8 });
    // der Ton sitzt in der Mitte; am Anfang hört man nur den Nachhall des vorigen Durchgangs
    expect(rmsOf(render(dry, { normalize: false }).samples, 0, SR * 0.3)).toBeLessThan(1e-6);
    expect(rmsOf(render(wet, { normalize: false }).samples, 0, SR * 0.3)).toBeGreaterThan(1e-4);
  });

  it('Ebene mit eigener Hüllkurve über das Ende hinaus wird nach vorne gelegt', () => {
    const r = single({ kind: 'tone', wave: 'sine', level: 0.8, env: { delay: 0.9, attack: 0.001, sustain: 0.9, length: 0.3 } }, {
      loop: true,
    } as Partial<Recipe>);
    const s = render(r, { normalize: false }).samples;
    expect(rmsOf(s, 0, SR * 0.15)).toBeGreaterThan(0.1);
    expect(rmsOf(s, SR * 0.4, SR * 0.8)).toBeLessThan(1e-6);
  });
});

describe('Streu-Ebene', () => {
  const layer = (o: Partial<ScatterLayer>) => normalizeRecipe({ layers: [{ ...newLayer('scatter', 'realistic'), ...o }] }).layers[0] as ScatterLayer;

  it('Anzahl der Ereignisse passt zur Dichte', () => {
    const t = scatterTimes(layer({ density: 50, densityEnd: 50 }), createRng(3), 4, null);
    expect(t.length).toBeGreaterThan(160);
    expect(t.length).toBeLessThan(240);
    expect(t.every((x, i) => i === 0 || x > t[i - 1])).toBe(true);
  });

  it('„Rhythm“ ganz gleichmäßig: fester Takt, in Schleifen genau aufgehend', () => {
    // 46,3 pro Sekunde × 2 s = 92,6 → 93 Schläge, also 46,5 pro Sekunde
    const t = scatterTimes(layer({ density: 46.3, densityEnd: 46.3, regular: 1 }), createRng(1), 2, 2);
    expect(t.length).toBe(93);
    const gaps = t.slice(1).map((x, i) => x - t[i]);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThan(1e-9);
  });

  it('fallende Dichte: hinten weniger Ereignisse als vorne', () => {
    const t = scatterTimes(layer({ density: 200, densityEnd: 5 }), createRng(9), 1, null);
    expect(t.filter((x) => x < 0.5).length).toBeGreaterThan(3 * t.filter((x) => x >= 0.5).length);
  });

  it('Ticks, Tropfen und Pings klingen verschieden, und alles bleibt reproduzierbar', () => {
    const base = { ...newLayer('scatter', 'realistic'), density: 30, decay: 0.03 };
    const out = (['tick', 'drop', 'ping'] as const).map((grain) => render(single({ ...base, grain })).samples);
    expect(out.every((s) => rms(s) > 0.01 && s.every(Number.isFinite))).toBe(true);
    const z = out.map((x) => zeroCrossingRate(x, SR));
    expect(Math.max(...z) / Math.min(...z)).toBeGreaterThan(1.3);
    const again = render(single({ ...base, grain: 'drop' })).samples;
    expect(again.every((v, i) => v === out[1][i])).toBe(true);
  });

  it('eine neue Streu-Ebene verändert das Rauschen der anderen Ebenen nicht', () => {
    const a = single({ kind: 'noise', color: 'white', level: 0.5 });
    const b = normalizeRecipe({ ...a, layers: [...a.layers, { ...newLayer('scatter', 'realistic', new Set(['l1'])), level: 0 }] });
    const sa = render(a, { normalize: false }).samples;
    const sb = render(b, { normalize: false }).samples;
    expect(sb.every((v, i) => v === sa[i])).toBe(true);
  });

  it('schweigt unter Konsolen-Grenzen, mit Hinweis', () => {
    const r = normalizeRecipe({ ...presetRecipe('coin', 'retro'), layers: [newLayer('tone', 'retro'), newLayer('scatter', 'retro', new Set(['l1']))] });
    const st = layerStatus(r).get(r.layers[1].id);
    expect(st?.plays).toBe(false);
    expect(st?.note).toMatch(/silent with console limits/);
  });
});

describe('Filter je Rauschebene', () => {
  it('Tiefpass macht dunkler, Hochpass heller', () => {
    const n = (o: Record<string, unknown>) => render(single({ kind: 'noise', color: 'white', level: 0.6, ...o })).samples;
    const zcr = (s: Float32Array) => zeroCrossingRate(s, SR);
    const open = zcr(n({}));
    expect(zcr(n({ lowpass: 800 }))).toBeLessThan(open * 0.3);
    expect(zcr(n({ color: 'pink', highpass: 4000 }))).toBeGreaterThan(zcr(n({ color: 'pink' })) * 1.5);
  });

  it('wirkungslos unter Konsolen-Grenzen', () => {
    const r = normalizeRecipe({ ...presetRecipe('explosion', 'retro'), layers: [{ ...newLayer('noise', 'retro'), level: 0.8 }] });
    const f = normalizeRecipe({ ...r, layers: [{ ...r.layers[0], lowpass: 500 }] });
    const a = render(r).samples;
    expect(render(f).samples.every((v, i) => v === a[i])).toBe(true);
    expect(layerStatus(f).get(f.layers[0].id)?.note).toMatch(/no filter/);
  });
});

describe('Bewegung', () => {
  /** Schwankung der Lautstärke: Spannweite der RMS-Werte in 50-ms-Fenstern. */
  function swing(s: Float32Array, len: number): number {
    const w = SR * 0.05;
    const v: number[] = [];
    for (let i = 0; i + w <= len * SR; i += w) v.push(rmsOf(s, i, i + w));
    return Math.max(...v) / Math.max(1e-9, Math.min(...v));
  }

  const steadyNoise = (motion: Partial<Recipe['motion']>, extra: Partial<Recipe> = {}) =>
    single({ kind: 'noise', color: 'white', level: 0.6 }, { length: 3, loop: true, motion, ...extra } as Partial<Recipe>);

  it('Böen lassen die Lautstärke schwanken', () => {
    const calm = swing(render(steadyNoise({})).samples, 3);
    const gusty = swing(render(steadyNoise({ shape: 'gusts', rate: 2, level: 0.9 })).samples, 3);
    expect(calm).toBeLessThan(1.3);
    expect(gusty).toBeGreaterThan(3);
  });

  it('Filterbewegung ändert die Klangfarbe über die Zeit', () => {
    const r = steadyNoise({ shape: 'wave', rate: 1, filter: 3 }, { filter: { type: 'lowpass', cutoff: 1500 } } as Partial<Recipe>);
    const s = render(r).samples;
    const zcr = (a: number, b: number) => zeroCrossingRate(s, SR, Math.floor(a * SR), Math.floor(b * SR));
    // Sinus mit 1 Hz: bei 0,25 s offen (hell), bei 0,75 s geschlossen (dunkel)
    expect(zcr(0.2, 0.3)).toBeGreaterThan(zcr(0.7, 0.8) * 2);
  });

  it('wirkt nicht unter Konsolen-Grenzen', () => {
    const base = normalizeRecipe({ ...presetRecipe('wind', 'retro') });
    const moved = normalizeRecipe({ ...base, motion: { shape: 'gusts', rate: 2, filter: 2, level: 1 } });
    const a = render(base).samples;
    expect(render(moved).samples.every((v, i) => v === a[i])).toBe(true);
  });
});

describe('Haupt-Regler bei mehrschichtigen Vorlagen', () => {
  const param = (id: string) => BASIC_PARAMS.find((d) => d.id === id)!;

  it('Pitch verschiebt auch Ebenen mit eigener Tonhöhe', () => {
    const r = presetRecipe('glass', 'realistic', 1, 'break');
    const modalStart = r.layers[1].pitch!.start;
    param('pitch').set(r, r.pitch.start * 2);
    expect(r.layers[1].pitch!.start).toBeCloseTo(modalStart * 2, 6);
  });

  it('Length dehnt eigene Hüllkurven und die Ringzeit mit', () => {
    const r = presetRecipe('door', 'realistic', 1, 'knock');
    const before = soundLength(r);
    const delay = r.layers[2].env!.delay;
    param('length').set(r, r.length * 1.5);
    const n = normalizeRecipe(r);
    expect(n.layers[2].env!.delay).toBeCloseTo(delay * 1.5, 3);
    expect(soundLength(n)).toBeCloseTo(before * 1.5, 2);
  });
});

describe('Rezept v4 und Store', () => {
  it('ältere Rezepte bekommen neutrale Werte (klingen wie vorher)', () => {
    const r = normalizeRecipe({ v: 3, mode: 'realistic', layers: [{ kind: 'noise', color: 'pink', level: 0.5 }] });
    expect(r.v).toBeGreaterThanOrEqual(4);
    expect(r.loop).toBe(false);
    expect(r.variant).toBe('');
    expect(r.motion.level).toBe(0);
    expect(r.motion.filter).toBe(0);
    expect(r.layers[0]).toMatchObject({ lowpass: 20000, highpass: 20 });
  });

  it('Variante wählen, Schleife schalten, Stil wechseln behält die Variante', () => {
    const s = new SoundStore({ recipe: presetRecipe('footsteps', 'realistic') });
    s.pickVariant('gravel');
    expect(s.getState().recipe.variant).toBe('gravel');
    s.setMode('retro');
    expect(s.getState().recipe).toMatchObject({ variant: 'gravel', mode: 'retro' });
    s.generate();
    expect(s.getState().recipe.variant).toBe('gravel');
    s.setLoop(true);
    expect(s.getState().recipe.loop).toBe(true);
    s.undo();
    expect(s.getState().recipe.loop).toBe(false);
  });
});
