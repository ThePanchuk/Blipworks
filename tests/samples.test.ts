import { beforeEach, describe, expect, it } from 'vitest';
import { layerParams } from '../src/app/params';
import { SoundStore } from '../src/app/store';
import {
  clearSamples,
  decodeSample,
  encodeSample,
  encodeWav,
  layerStatus,
  newLayer,
  normalizeRecipe,
  parseBlip,
  prepareSample,
  presetRecipe,
  registerSample,
  render,
  rms,
  sampleId,
  sampleRegion,
  sampleVersion,
  serializeBlip,
  zeroCrossingRate,
  type Recipe,
  type SampleData,
  type SampleLayer,
} from '../src/engine';

const SR = 44100;

/** Testaufnahme: 0,5 s Rampe von −1 nach +1 (Richtung gut prüfbar), dann 0,5 s 440-Hz-Sinus. */
function testSample(): SampleData {
  const n = SR;
  const data = new Float32Array(n);
  for (let i = 0; i < n / 2; i++) data[i] = -1 + (2 * i) / (n / 2);
  for (let i = n / 2; i < n; i++) data[i] = Math.sin((2 * Math.PI * 440 * i) / SR);
  return { id: sampleId(data, SR), name: 'test', rate: SR, data };
}

function withSample(s: SampleData, o: Partial<SampleLayer> = {}): Recipe {
  const l = { ...newLayer('sample', 'realistic'), sample: s.id, name: s.name, env: { delay: 0, attack: 0.0005, sustain: 0.9, length: 1.2 }, ...o };
  return normalizeRecipe({ mode: 'realistic', length: 1.2, layers: [l] });
}

beforeEach(() => clearSamples());

describe('Sample-Speicher', () => {
  it('Kennung hängt nur vom Inhalt ab', () => {
    const a = testSample();
    expect(a.id).toMatch(/^s-[0-9a-f]{8}$/);
    expect(sampleId(a.data.slice(), SR)).toBe(a.id);
    const b = a.data.slice();
    b[100] += 0.01;
    expect(sampleId(b, SR)).not.toBe(a.id);
    expect(sampleId(a.data, 48000)).not.toBe(a.id);
  });

  it('Einbetten und Auslesen: 16 Bit, verlustarm', () => {
    const s = testSample();
    const back = decodeSample(s.id, JSON.parse(JSON.stringify(encodeSample(s))));
    expect(back?.rate).toBe(SR);
    expect(back?.data.length).toBe(s.data.length);
    let err = 0;
    for (let i = 0; i < s.data.length; i++) err = Math.max(err, Math.abs((back as SampleData).data[i] - s.data[i]));
    expect(err).toBeLessThan(1 / 16000);
    expect(decodeSample('s-x', { rate: 5, pcm16: '' })).toBeNull();
  });

  it('Aufbereiten: Mono, gekürzt, auf Spitzenpegel 1', () => {
    const long = new Float32Array(SR * 12).fill(0.25);
    const right = new Float32Array(SR * 12).fill(-0.05);
    const { sample, truncated } = prepareSample([long, right], SR, 'Door slam.WAV');
    expect(truncated).toBe(true);
    expect(sample.data.length).toBe(SR * 10);
    expect(sample.data[0]).toBeCloseTo(1, 5);
    expect(sample.name).toBe('Door slam');
  });

  it('WAV-Kopf ist gültig', () => {
    const wav = encodeWav(new Float32Array([0, 0.5, -0.5]), 22050);
    const v = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(v.getUint32(24, true)).toBe(22050);
    expect(v.getUint32(40, true)).toBe(6);
    expect(v.getInt16(46, true)).toBe(16384);
  });
});

describe('Sample-Ebene', () => {
  it('spielt die Aufnahme, rückwärts umgedreht', () => {
    const s = testSample();
    registerSample(s);
    const fwd = render(withSample(s), { normalize: false }).samples;
    // Rampe vorwärts: steigt am Anfang
    expect(fwd[2000]).toBeLessThan(fwd[12000]);
    const rev = sampleRegion({ ...(withSample(s, { reverse: true }).layers[0] as SampleLayer) }, s);
    expect(rev[0]).toBeCloseTo(s.data[s.data.length - 1], 6);
    // rückwärts beginnt mit dem Sinus, die Rampe kommt danach
    const back = render(withSample(s, { reverse: true }), { normalize: false }).samples;
    expect(zeroCrossingRate(back, SR, 0, SR * 0.4)).toBeGreaterThan(zeroCrossingRate(fwd, SR, 0, SR * 0.4) * 10);
  });

  it('Ausschnitt: nur der gewählte Teil klingt', () => {
    const s = testSample();
    registerSample(s);
    const out = render(withSample(s, { start: 0.5, end: 0.75 }), { normalize: false }).samples;
    expect(rms(out, 0, SR * 0.24)).toBeGreaterThan(0.5);
    expect(rms(out, SR * 0.26, SR * 1)).toBeLessThan(1e-6);
    // Sinus mit 440 Hz
    expect(Math.abs(zeroCrossingRate(out, SR, 0, SR * 0.2) - 880)).toBeLessThan(15);
  });

  it('Stimmung +12: doppelt so schnell, eine Oktave höher', () => {
    const s = testSample();
    registerSample(s);
    const out = render(withSample(s, { start: 0.5, detune: 12 }), { normalize: false }).samples;
    expect(Math.abs(zeroCrossingRate(out, SR, 0, SR * 0.2) - 1760)).toBeLessThan(25);
    expect(rms(out, SR * 0.26, SR * 1)).toBeLessThan(1e-6);
  });

  it('Schleife: der Ausschnitt wiederholt sich ohne Knacks', () => {
    const s = testSample();
    registerSample(s);
    const out = render(withSample(s, { start: 0.5, end: 0.6, loop: true }), { normalize: false }).samples;
    expect(rms(out, SR * 0.5, SR * 1)).toBeGreaterThan(0.5);
    let jump = 0;
    for (let i = 1; i < SR; i++) jump = Math.max(jump, Math.abs(out[i] - out[i - 1]));
    // ein 440-Hz-Sinus ändert sich pro Sample höchstens um ~0,063
    expect(jump).toBeLessThan(0.08);
  });

  it('folgt auf Wunsch der Tonhöhenkurve', () => {
    const s = testSample();
    registerSample(s);
    const r = withSample(s, { start: 0.5, trackPitch: true, loop: true });
    r.pitch = { ...r.pitch, start: 440, end: 880 };
    const out = render(r, { normalize: false }).samples;
    expect(zeroCrossingRate(out, SR, SR * 0.9, SR * 1.1)).toBeGreaterThan(zeroCrossingRate(out, SR, 0, SR * 0.1) * 1.6);
  });

  it('fehlende Aufnahme: stumm, mit Hinweis; ohne Datei: Aufforderung', () => {
    const r = withSample(testSample());
    expect(layerStatus(r).get(r.layers[0].id)).toEqual({ plays: false, note: expect.stringMatching(/missing/) });
    const empty = normalizeRecipe({ layers: [newLayer('sample', 'retro')] });
    expect(layerStatus(empty).get(empty.layers[0].id)?.note).toMatch(/No recording yet/);
  });

  it('schweigt unter Konsolen-Grenzen', () => {
    const s = testSample();
    registerSample(s);
    const r = normalizeRecipe({ ...presetRecipe('coin', 'retro'), layers: [...presetRecipe('coin', 'retro').layers, { ...withSample(s).layers[0], id: 'x' }] });
    expect(layerStatus(r).get('x')?.note).toMatch(/can't play recordings/);
  });

  it('Regler: Start/End als Zeit, Tune', () => {
    const s = testSample();
    registerSample(s);
    const r = withSample(s);
    const defs = layerParams(r, 0);
    expect(defs.map((d) => d.label)).toEqual(['Level', 'Start', 'End', 'Tune']);
    defs[1].set(r, 0.5);
    expect(defs[1].format(0.5, r)).toBe('500 ms');
    defs[2].set(r, 0.3); // Ende vor dem Start schiebt den Start mit
    expect((r.layers[0] as SampleLayer).start).toBeLessThan(0.3);
  });
});

describe('.blip mit Aufnahmen', () => {
  it('bettet benutzte Aufnahmen ein und liest sie wieder', () => {
    const s = testSample();
    registerSample(s);
    const text = serializeBlip(withSample(s));
    expect(JSON.parse(text).samples[s.id].rate).toBe(SR);
    clearSamples();
    const v = sampleVersion();
    const { recipe, samples } = parseBlip(text);
    expect(samples.map((x) => x.id)).toEqual([s.id]);
    expect(sampleVersion()).toBeGreaterThan(v);
    expect(rms(render(recipe).samples)).toBeGreaterThan(0.1);
  });

  it('Rezepte ohne Aufnahmen bleiben unverändert', () => {
    const r = presetRecipe('coin', 'retro');
    expect(JSON.parse(serializeBlip(r)).samples).toBeUndefined();
  });
});

describe('Store', () => {
  it('neue Sample-Ebene: ganze Aufnahme, Hüllkurve so lang wie die Aufnahme', () => {
    const s = testSample();
    registerSample(s);
    const st = new SoundStore({ recipe: presetRecipe('hit', 'realistic') });
    st.addSampleLayer(s);
    const l = st.getState().recipe.layers.at(-1) as SampleLayer;
    expect(l).toMatchObject({ kind: 'sample', sample: s.id, name: 'test', start: 0, end: 1 });
    expect(l.env?.length).toBeCloseTo(1.02, 2);
    expect(st.getState().tab).toBe('layers');
    expect(st.selectedLayer).toBe(l.id);
    st.undo();
    expect(st.getState().recipe.layers.some((x) => x.kind === 'sample')).toBe(false);
  });
});
