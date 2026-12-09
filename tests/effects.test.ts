import { describe, expect, it } from 'vitest';
import { FILTER_PARAMS, setFilterType, SPACE_PARAMS } from '../src/app/params';
import {
  CONSOLE,
  echoTail,
  layerStatus,
  newLayer,
  normalizeRecipe,
  playingLayers,
  presetRecipe,
  render,
  rms,
  soundLength,
  tailLength,
  zeroCrossingRate,
  type Recipe,
} from '../src/engine';

const SR = 44100;
const same = (x: Float32Array, y: Float32Array) => x.length === y.length && x.every((v, i) => v === y[i]);

/** Realistische Explosion ohne Raum und Sättigung – breites Rauschen, gut zum Filtern. */
function noisy(): Recipe {
  return normalizeRecipe({ ...presetRecipe('explosion', 'realistic'), space: 0, drive: 0 });
}

describe('Filter', () => {
  it('Hochpass macht dünner, Tiefpass dunkler', () => {
    const r = noisy();
    r.filter = { ...r.filter, cutoff: 2000, cutoffEnd: 0, envAmount: 0 };
    const low = render({ ...r, filter: { ...r.filter, type: 'lowpass' } }).samples;
    const high = render({ ...r, filter: { ...r.filter, type: 'highpass' } }).samples;
    const band = render({ ...r, filter: { ...r.filter, type: 'bandpass', resonance: 0.5 } }).samples;
    expect(zeroCrossingRate(high, SR)).toBeGreaterThan(zeroCrossingRate(low, SR) * 2);
    expect(band.every(Number.isFinite)).toBe(true);
    expect(rms(band)).toBeGreaterThan(0.02);
  });

  it('Filter-Hüllkurve öffnet am Anfang und schließt danach wieder', () => {
    const r = noisy();
    r.layers = r.layers.filter((l) => l.kind === 'noise');
    r.filter = { ...r.filter, type: 'lowpass', cutoff: 200, cutoffEnd: 0, envAmount: 48, envAttack: 0.001, envDecay: 0.2 };
    const s = render(r, { normalize: false }).samples;
    const early = zeroCrossingRate(s, SR, 0, Math.floor(SR * 0.05));
    const late = zeroCrossingRate(s, SR, Math.floor(SR * 0.6), Math.floor(SR * 0.9));
    expect(early).toBeGreaterThan(late * 3);
  });
});

describe('Filtertyp wechseln', () => {
  it('offener Tiefpass → Hochpass bekommt eine hörbare Frequenz, sonst bleibt sie', () => {
    const r = noisy();
    r.filter.cutoff = 20000;
    setFilterType(r, 'highpass');
    expect(r.filter).toMatchObject({ type: 'highpass', cutoff: 400 });
    setFilterType(r, 'bandpass');
    expect(r.filter).toMatchObject({ type: 'bandpass', cutoff: 400 });
  });
});

describe('Lo-fi und Echo', () => {
  it('Abtastrate: Werte werden über mehrere Samples gehalten', () => {
    const r = noisy();
    r.downsample = 4000;
    const s = render(r, { normalize: false }).samples;
    let changes = 0;
    for (let i = 1; i < SR / 2; i++) if (s[i] !== s[i - 1]) changes++;
    // 4000 Hz → höchstens ~2000 Wechsel in einer halben Sekunde
    expect(changes).toBeLessThan(2100);
    expect(changes).toBeGreaterThan(1000);
  });

  it('Echo wiederholt den Klang und verlängert ihn', () => {
    const r = normalizeRecipe({ ...presetRecipe('ui', 'realistic'), space: 0 });
    const dry = render(r, { normalize: false });
    r.echo = { time: 0.2, feedback: 0.5, mix: 0.6 };
    const wet = render(r, { normalize: false });
    expect(echoTail(r)).toBeCloseTo(0.2 * Math.ceil(Math.log(0.01) / Math.log(0.5)), 5);
    expect(wet.duration).toBeCloseTo(soundLength(r) + tailLength(r), 2);
    expect(wet.duration).toBeGreaterThan(dry.duration + 1);
    // die erste Wiederholung liegt 200 ms später
    const at = (s: Float32Array, t: number) => rms(s, Math.floor(SR * t), Math.floor(SR * (t + 0.03)));
    expect(at(wet.samples, 0.2)).toBeGreaterThan(at(wet.samples, 0.12) * 5);
  });

  it('Effekt-Regler stellen die richtigen Felder', () => {
    const r = noisy();
    const def = (id: string) => [...FILTER_PARAMS, ...SPACE_PARAMS].find((d) => d.id === id)!;
    def('filterEnv').set(r, 24);
    def('echoMix').set(r, 0.5);
    expect(r.filter.envAmount).toBe(24);
    expect(def('filterDecay').disabled?.(r)).toBe(false);
    expect(def('echoTime').disabled?.(r)).toBe(false);
    expect(def('cutoff').format(20000, r)).toBe('open');
    r.filter.type = 'highpass';
    expect(def('cutoff').format(20, r)).toBe('open');
  });
});

describe('Konsolen-Grenzen', () => {
  it('neue Retro-Sounds haben Grenzen, realistische nicht', () => {
    expect(presetRecipe('coin', 'retro').limits).toBe(true);
    expect(presetRecipe('coin', 'realistic').limits).toBe(false);
  });

  it('nur vier Kanäle; FM und Modal schweigen', () => {
    const r = presetRecipe('coin', 'retro');
    const used = new Set(r.layers.map((l) => l.id));
    r.layers.push(newLayer('fm', 'retro', used), newLayer('modal', 'retro', used));
    for (let k = 0; k < 4; k++) r.layers.push(newLayer('tone', 'retro', used));
    const st = layerStatus(r);
    const playing = playingLayers(r);
    expect(playing).toHaveLength(CONSOLE.channels);
    expect(playing.every((l) => l.kind === 'tone' || l.kind === 'noise')).toBe(true);
    expect(st.get(r.layers[1].id)?.note).toMatch(/FM/);
    expect(st.get(r.layers[6].id)?.note).toMatch(/channels/);
    r.limits = false;
    expect(playingLayers(r)).toHaveLength(7);
  });

  it('FM-Ebene und Filter ändern unter Grenzen nichts am Klang', () => {
    const r = presetRecipe('laser', 'retro');
    const a = render(r).samples;
    r.layers.push(newLayer('fm', 'retro', new Set(r.layers.map((l) => l.id))));
    r.filter.cutoff = 300;
    r.space = 0.8;
    r.drive = 1;
    const b = render(r).samples;
    expect(same(a, b)).toBe(true);
  });

  it('Lautstärke ändert sich nur einmal pro Bild (60 Hz) und in 16 Stufen', () => {
    const r = presetRecipe('powerup', 'retro');
    r.bitDepth = 0;
    r.pitch.vibratoDepth = 0;
    const l = r.layers[0];
    if (l.kind !== 'tone') throw new Error('tone erwartet');
    l.wave = 'square';
    l.duty = 0.5;
    l.level = 1;
    const s = render(r, { normalize: false }).samples;
    const frame = SR / CONSOLE.frameRate;
    const levels = new Set<number>();
    for (let k = 0; k < 30; k++) {
      const from = Math.ceil(k * frame) + 1;
      const to = Math.floor((k + 1) * frame) - 1;
      const a = Math.abs(s[from]);
      for (let i = from; i < to; i++) expect(Math.abs(s[i])).toBeCloseTo(a, 6);
      levels.add(Math.round(a * 15));
    }
    for (const v of levels) expect(v).toBeLessThanOrEqual(15);
  });

  it('Sinus klingt unter Grenzen wie Dreieck', () => {
    const r = presetRecipe('magic', 'retro');
    const l = r.layers[0];
    if (l.kind !== 'tone') throw new Error('tone erwartet');
    l.wave = 'triangle';
    const tri = render(r).samples;
    l.wave = 'sine';
    expect(layerStatus(r).get(l.id)?.note).toMatch(/triangle/);
    expect(same(render(r).samples, tri)).toBe(true);
  });
});
