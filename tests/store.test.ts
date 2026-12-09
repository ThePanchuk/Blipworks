import { describe, expect, it } from 'vitest';
import { SoundStore } from '../src/app/store';
import { BASIC_PARAMS, EFFECT_PARAMS, fromSlider, layerParams, sliderAttrs, toSlider } from '../src/app/params';
import { CATEGORY_IDS, normalizeRecipe, presetRecipe, type Mode } from '../src/engine';

/** Store mit festen Seeds, damit Tests reproduzierbar sind. */
function makeStore() {
  let s = 100;
  return new SoundStore({}, () => ++s);
}

describe('Store: Sounds und Namen', () => {
  it('startet mit Coin 01 im Retro-Modus', () => {
    const st = makeStore();
    expect(st.getState().recipe.name).toBe('Coin 01');
    expect(st.getState().recipe.mode).toBe('retro');
    expect(st.canUndo).toBe(false);
  });

  it('Kategorie, Modus und Generate zählen den Namen hoch, Mutate nicht', () => {
    const st = makeStore();
    st.pickCategory('laser');
    expect(st.getState().recipe.name).toBe('Laser 02');
    st.setMode('realistic');
    expect(st.getState().recipe).toMatchObject({ name: 'Laser 03', mode: 'realistic', category: 'laser' });
    st.generate();
    expect(st.getState().recipe.name).toBe('Laser 04');
    st.mutate();
    expect(st.getState().recipe.name).toBe('Laser 04');
  });

  it('gleicher Modus erzeugt keinen neuen Sound', () => {
    const st = makeStore();
    st.setMode('retro');
    expect(st.canUndo).toBe(false);
  });

  it('benachrichtigt Abonnenten', () => {
    const st = makeStore();
    let calls = 0;
    const off = st.subscribe(() => calls++);
    st.generate();
    st.setTab('effects');
    off();
    st.generate();
    expect(calls).toBe(2);
    expect(st.getState().tab).toBe('effects');
  });
});

describe('Store: Rückgängig und Wiederholen', () => {
  it('geht Schritt für Schritt zurück und wieder vor', () => {
    const st = makeStore();
    const a = st.getState().recipe;
    st.pickCategory('jump');
    const b = st.getState().recipe;
    st.generate();
    const c = st.getState().recipe;
    st.undo();
    expect(st.getState().recipe).toBe(b);
    st.undo();
    expect(st.getState().recipe).toBe(a);
    expect(st.canUndo).toBe(false);
    st.redo();
    st.redo();
    expect(st.getState().recipe).toBe(c);
    expect(st.canRedo).toBe(false);
  });

  it('eine neue Änderung verwirft die Wiederholen-Liste', () => {
    const st = makeStore();
    st.generate();
    st.undo();
    expect(st.canRedo).toBe(true);
    st.mutate();
    expect(st.canRedo).toBe(false);
  });

  it('Ziehen am selben Regler ist ein einziger Schritt', () => {
    const st = makeStore();
    const start = st.getState().recipe;
    for (const v of [0.4, 0.5, 0.6]) st.edit((d) => void (d.length = v), 'param:length');
    expect(st.getState().past).toHaveLength(1);
    st.endGesture();
    st.edit((d) => void (d.length = 0.7), 'param:length');
    expect(st.getState().past).toHaveLength(2);
    st.undo();
    st.undo();
    expect(st.getState().recipe).toBe(start);
  });

  it('Änderungen ohne Wirkung erzeugen keinen Schritt', () => {
    const st = makeStore();
    st.edit((d) => void (d.length = 999)); // wird auf 6 begrenzt …
    st.edit((d) => void (d.length = 1000)); // … und bleibt 6
    expect(st.getState().past).toHaveLength(1);
  });

  it('Umbenennen und Laden', () => {
    const st = makeStore();
    st.rename('  Big Boom  ');
    expect(st.getState().recipe.name).toBe('Big Boom');
    st.load(presetRecipe('magic', 'realistic'));
    expect(st.getState().recipe.category).toBe('magic');
    st.undo();
    expect(st.getState().recipe.name).toBe('Big Boom');
  });
});

describe('Regler', () => {
  const all = [...BASIC_PARAMS, ...EFFECT_PARAMS];
  const modes: Mode[] = ['retro', 'realistic'];

  it('Reglerstellung ↔ Wert passt in beide Richtungen', () => {
    for (const d of all) {
      const { min, max } = sliderAttrs(d);
      for (const pos of [min, (min + max) / 2, max]) {
        const v = fromSlider(d, pos);
        expect(v).toBeGreaterThanOrEqual(d.min - 1e-9);
        expect(v).toBeLessThanOrEqual(d.max + 1e-9);
        expect(toSlider(d, v)).toBeCloseTo(pos, 0);
      }
    }
  });

  it('Setzen und Lesen stimmen nach dem Normalisieren überein', () => {
    for (const mode of modes) {
      for (const cat of CATEGORY_IDS) {
        for (const d of all) {
          const r = presetRecipe(cat, mode);
          // ein Sweep nach oben ist bei ganz offenem Filter wirkungslos – mit 1 kHz prüfen
          if (d.id === 'filterSweep') r.filter.cutoff = 1000;
          const target = fromSlider(d, toSlider(d, d.get(r)) * 0.5 + sliderAttrs(d).max * 0.25);
          d.set(r, target);
          const n = normalizeRecipe(r);
          const back = d.get(n);
          // 4 gültige Stellen im Rezept → höchstens kleine Rundungsabweichung
          expect(Math.abs(back - target)).toBeLessThanOrEqual(Math.max(1, Math.abs(target)) * 0.01 + (d.step ?? 0));
          expect(d.format(back, n)).toBeTruthy();
        }
      }
    }
  });

  it('Jump schaltet den Sweep ab und setzt einen sinnvollen Zeitpunkt', () => {
    const jump = BASIC_PARAMS.find((d) => d.id === 'jump')!;
    const sweep = BASIC_PARAMS.find((d) => d.id === 'sweep')!;
    const r = presetRecipe('laser', 'retro');
    expect(sweep.disabled!(r)).toBe(false);
    jump.set(r, 7);
    expect(sweep.disabled!(r)).toBe(true);
    expect(r.pitch.jumpAt).toBeGreaterThan(0);
    expect(r.pitch.jumpAt).toBeLessThan(r.length);
    expect(jump.format(jump.get(r), r)).toBe('+7 st');
  });

  it('Bitcrush: 0 = aus, sonst weniger Bits', () => {
    const crush = EFFECT_PARAMS.find((d) => d.id === 'crush')!;
    const r = presetRecipe('coin', 'realistic');
    expect(crush.format(crush.get(r), r)).toBe('off');
    crush.set(r, 11);
    expect(r.bitDepth).toBe(5);
    expect(crush.format(crush.get(r), r)).toBe('5 bit');
  });

  it('Ebenen-Regler passen zum Ebenentyp', () => {
    const r = presetRecipe('hit', 'retro');
    expect(layerParams(r, 0).map((d) => d.label)).toEqual(['Level', 'Detune']);
    expect(layerParams(r, 1).map((d) => d.label)).toEqual(['Level', 'Grain', 'Low-pass', 'High-pass']);
  });
});
