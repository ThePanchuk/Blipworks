import { describe, expect, it } from 'vitest';
import { SoundStore } from '../src/app/store';
import { layerEnvParams, layerName, layerParams, layerPitchParams } from '../src/app/params';
import {
  audibleLayers,
  LAYER_KINDS,
  MAX_LAYERS,
  newLayer,
  normalizeRecipe,
  parseRecipe,
  presetRecipe,
  RECIPE_VERSION,
  render,
  rms,
  soundLength,
  tailLength,
  type Recipe,
} from '../src/engine';

const SR = 44100;

function makeStore() {
  let s = 500;
  return new SoundStore({}, () => ++s);
}

/** Rezept mit genau einer Ebene der gewünschten Art, ohne Effekte. */
function single(kind: (typeof LAYER_KINDS)[number]): Recipe {
  const r = presetRecipe('coin', 'realistic');
  return normalizeRecipe({ ...r, space: 0, drive: 0, bitDepth: 0, pitch: { ...r.pitch, jumpRatio: 0 }, layers: [newLayer(kind, 'realistic')] });
}

describe('Rezept Version 2', () => {
  it('wandelt ein Version-1-Rezept um', () => {
    const v1 = {
      v: 1,
      name: 'Old Laser',
      category: 'laser',
      mode: 'retro',
      seed: 7,
      length: 0.3,
      attack: 0.002,
      sustain: 0,
      pitch: { start: 1500, end: 160, jumpRatio: 0, jumpAt: 0, vibratoDepth: 0, vibratoRate: 0 },
      layers: [
        { kind: 'tone', wave: 'square', duty: 0.125, level: 0.6, detune: 0 },
        { kind: 'noise', color: 'lfsr', level: 0.3, rate: 9000, trackPitch: true },
      ],
      filter: { cutoff: 20000, cutoffEnd: 0, resonance: 0 },
      drive: 0,
      bitDepth: 5,
      space: 0,
    };
    const r = parseRecipe(JSON.stringify(v1));
    expect(r.v).toBe(RECIPE_VERSION);
    expect(r.limits).toBe(false);
    expect(r.layers.map((l) => l.id)).toEqual(['l1', 'l2']);
    expect(r.layers[0]).toMatchObject({ kind: 'tone', duty: 0.125, mute: false, solo: false, env: null, pitch: null });
    expect(r.layers[1]).toMatchObject({ kind: 'noise', color: 'lfsr', trackPitch: true });
    expect(render(r).samples.length).toBeGreaterThan(0);
  });

  it('vergibt doppelte Kennungen neu und begrenzt die Zahl der Ebenen', () => {
    const r = normalizeRecipe({ layers: Array.from({ length: 12 }, () => ({ kind: 'tone', id: 'x' })) });
    expect(r.layers).toHaveLength(MAX_LAYERS);
    expect(new Set(r.layers.map((l) => l.id)).size).toBe(MAX_LAYERS);
  });

  it('jede Ebenenart klingt, ohne Übersteuerung', () => {
    // Sample braucht eine Aufnahme – eigene Tests in samples.test.ts
    for (const kind of LAYER_KINDS.filter((k) => k !== 'sample')) {
      const s = render(single(kind)).samples;
      expect(s.every(Number.isFinite), kind).toBe(true);
      expect(rms(s), kind).toBeGreaterThan(0.02);
    }
  });

  it('Modal klingt von selbst aus', () => {
    const r = single('modal');
    const s = render(r, { normalize: false }).samples;
    const early = rms(s, 0, SR / 10);
    const late = rms(s, Math.floor(SR * 0.6), Math.floor(SR * 0.7));
    expect(late).toBeLessThan(early * 0.25);
  });

  it('FM: mehr Modulationstiefe = heller', () => {
    const soft = single('fm');
    const l = soft.layers[0];
    if (l.kind !== 'fm') throw new Error('fm erwartet');
    l.index = 0;
    l.indexEnd = 0;
    const hard = structuredClone(soft);
    const h = hard.layers[0];
    if (h.kind === 'fm') {
      h.index = 12;
      h.indexEnd = 12;
    }
    const zc = (r: Recipe) => {
      const s = render(r).samples;
      let n = 0;
      for (let i = 1; i < s.length; i++) if ((s[i - 1] < 0) !== (s[i] < 0)) n++;
      return n;
    };
    expect(zc(hard)).toBeGreaterThan(zc(soft) * 1.5);
  });
});

describe('Stumm, Solo, eigene Hüllkurve', () => {
  const twoLayers = (): Recipe => {
    const r = single('tone');
    r.layers.push(newLayer('noise', 'realistic', new Set(r.layers.map((l) => l.id))));
    return r;
  };

  it('stumme Ebenen fehlen, Solo blendet die anderen aus', () => {
    const r = twoLayers();
    expect(audibleLayers(r)).toHaveLength(2);
    r.layers[1].mute = true;
    expect(audibleLayers(r).map((l) => l.kind)).toEqual(['tone']);
    r.layers[1].mute = false;
    r.layers[1].solo = true;
    expect(audibleLayers(r).map((l) => l.kind)).toEqual(['noise']);
    // eine stumme Solo-Ebene zählt nicht als Solo
    r.layers[1].mute = true;
    expect(audibleLayers(r).map((l) => l.kind)).toEqual(['tone']);
  });

  it('alles stumm = Stille, aber kein Fehler', () => {
    const r = twoLayers();
    r.layers.forEach((l) => (l.mute = true));
    const res = render(r);
    expect(res.samples.every((x) => x === 0)).toBe(true);
  });

  it('Verzögerung: Stille vor dem Einsatz, der Klang wird länger', () => {
    const r = twoLayers();
    r.layers[1].env = { delay: 0.5, attack: 0.001, sustain: 0.5, length: 0.3 };
    r.layers[0].mute = true;
    expect(soundLength(r)).toBeCloseTo(0.8, 5);
    const res = render(r);
    expect(res.duration).toBeCloseTo(0.8 + tailLength(r), 2);
    expect(rms(res.samples, 0, Math.floor(SR * 0.49))).toBe(0);
    expect(rms(res.samples, Math.floor(SR * 0.52), Math.floor(SR * 0.6))).toBeGreaterThan(0.05);
  });

  it('eigene Tonhöhe einer Ebene ist unabhängig von der Haupt-Tonhöhe', () => {
    const r = single('tone');
    const original = structuredClone(r.pitch);
    const a = render(r).samples;
    r.pitch.start = 220;
    r.pitch.end = 220;
    const b = render(r).samples;
    r.layers[0].pitch = original;
    const c = render(r).samples;
    // Float32Array direkt vergleichen (toEqual wäre bei so vielen Samples sehr langsam)
    const same = (x: Float32Array, y: Float32Array) => x.length === y.length && x.every((v, i) => v === y[i]);
    expect(same(a, b)).toBe(false);
    expect(same(a, c)).toBe(true);
  });
});

describe('Store: Ebenen bearbeiten', () => {
  it('hinzufügen, duplizieren, verschieben, löschen – mit Auswahl und Rückgängig', () => {
    const st = makeStore();
    const first = st.getState().recipe.layers[0].id;
    expect(st.selectedLayer).toBe(first);
    st.addLayer('modal');
    const r1 = st.getState().recipe;
    expect(r1.layers.map((l) => l.kind)).toEqual(['tone', 'modal']);
    const modal = r1.layers[1].id;
    expect(st.selectedLayer).toBe(modal);
    st.duplicateLayer(modal);
    const r2 = st.getState().recipe;
    expect(r2.layers.map((l) => l.kind)).toEqual(['tone', 'modal', 'modal']);
    expect(new Set(r2.layers.map((l) => l.id)).size).toBe(3);
    expect(st.selectedLayer).toBe(r2.layers[2].id);
    st.moveLayer(r2.layers[2].id, -1);
    st.moveLayer(st.getState().recipe.layers[1].id, -1);
    expect(st.getState().recipe.layers[0].kind).toBe('modal');
    st.removeLayer(st.getState().recipe.layers[0].id);
    expect(st.getState().recipe.layers).toHaveLength(2);
    st.undo();
    expect(st.getState().recipe.layers).toHaveLength(3);
  });

  it('die letzte Ebene bleibt, mehr als 8 gehen nicht', () => {
    const st = makeStore();
    st.removeLayer(st.getState().recipe.layers[0].id);
    expect(st.getState().recipe.layers).toHaveLength(1);
    for (let k = 0; k < 12; k++) st.addLayer('tone');
    expect(st.getState().recipe.layers).toHaveLength(MAX_LAYERS);
    expect(st.canAddLayer).toBe(false);
  });

  it('Stumm und Solo sind rückgängig machbar', () => {
    const st = makeStore();
    const id = st.getState().recipe.layers[0].id;
    st.toggleMute(id);
    expect(st.getState().recipe.layers[0].mute).toBe(true);
    st.toggleSolo(id);
    expect(st.getState().recipe.layers[0].solo).toBe(true);
    st.undo();
    st.undo();
    expect(st.getState().recipe.layers[0]).toMatchObject({ mute: false, solo: false });
  });
});

describe('Ebenen-Regler', () => {
  it('passende Regler je Ebenenart', () => {
    const r = normalizeRecipe({ layers: LAYER_KINDS.map((k) => newLayer(k, 'realistic', new Set())) });
    expect(r.layers.map((_, i) => layerParams(r, i).map((d) => d.label))).toEqual([
      ['Level', 'Detune'],
      ['Level', 'Grain', 'Low-pass', 'High-pass'],
      ['Level', 'Detune', 'Ratio', 'Depth', 'Depth at end'],
      ['Level', 'Detune', 'Ring time', 'Brightness'],
      ['Level', 'Density', 'Density at end', 'Grain length', 'Pitch spread', 'Rhythm'],
      ['Level', 'Start', 'End', 'Tune'],
    ]);
    expect(r.layers.map((_, i) => layerName(r, i))).toEqual(['Tone 1', 'Noise 1', 'FM 1', 'Modal 1', 'Scatter 1', 'Sample 1']);
  });

  it('Hüllkurven- und Tonhöhen-Regler wirken auf die eigene Ebene', () => {
    const r = single('tone');
    r.layers[0].env = { delay: 0, attack: 0.01, sustain: 0, length: 0.5 };
    r.layers[0].pitch = structuredClone(r.pitch);
    const [delay, length] = layerEnvParams(0);
    delay.set(r, 0.25);
    length.set(r, 1);
    const [pitch] = layerPitchParams(0);
    pitch.set(r, 300);
    const n = normalizeRecipe(r);
    expect(n.layers[0].env).toMatchObject({ delay: 0.25, length: 1 });
    expect(n.layers[0].pitch?.start).toBe(300);
    expect(n.pitch.start).not.toBe(300);
    expect(delay.format(delay.get(n), n)).toBe('250 ms');
  });
});
