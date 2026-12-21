/** Player-Bibliothek mit nachgebautem AudioContext: Laden, Varianten, Stimmen, gesperrter Ton. */
// @ts-ignore -- tsconfig kennt bewusst nur Browser-Typen
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearSamples, getSample, hasSample, normalizeRecipe, packNames, parseBlip, prepareSample, presetRecipe, readPack, registerSample,
  render, serializeBlip, serializePack, type Recipe,
} from '../src/engine';
import { BlipPlayer } from '../src/player';
import { panGain } from '../src/player/pan';
import type * as PublicApi from '../player/blipworks-player.module';

class Param {
  value = 0;
  cancelScheduledValues() {}
  setValueAtTime(v: number) { this.value = v; }
  linearRampToValueAtTime(v: number) { this.value = v; }
  setTargetAtTime(v: number) { this.value = v; }
}
class Node {
  gain = new Param();
  pan = new Param();
  playbackRate = new Param();
  connect<T>(n: T): T { return n; }
  disconnect() {}
}
class Source extends Node {
  buffer: { data: Float32Array } | null = null;
  loop = false;
  started = false;
  stopAt: number | null = null;
  onended: (() => void) | null = null;
  start() { this.started = true; }
  stop(t: number) { this.stopAt = t; }
}
class Ctx {
  state = 'running';
  currentTime = 1;
  destination = new Node();
  sources: Source[] = [];
  private waiting: (() => void)[] = [];
  resume() { return this.state === 'running' ? Promise.resolve() : new Promise<void>((r) => this.waiting.push(r)); }
  release() { this.state = 'running'; this.waiting.forEach((r) => r()); }
  close() { this.state = 'closed'; return Promise.resolve(); }
  createGain() { return new Node(); }
  createStereoPanner() { return new Node(); }
  createBuffer(_c: number, n: number) { const data = new Float32Array(n); return { data, getChannelData: () => data }; }
  createBufferSource() { const s = new Source(); this.sources.push(s); return s; }
}

const setup = (opts = {}, state = 'running') => {
  const ctx = new Ctx();
  ctx.state = state;
  return { ctx, sfx: new BlipPlayer({ context: ctx as unknown as AudioContext, ...opts }) };
};
const coin = () => presetRecipe('coin', 'retro');
const named = (name: string, over: Partial<Recipe> = {}) => normalizeRecipe({ ...coin(), name, ...over });
const recording = () => prepareSample([Float32Array.from({ length: 400 }, (_, i) => Math.sin(i / 5))], 8000, 'Knock.wav').sample;
const withRecording = (id: string) => normalizeRecipe({ ...coin(), name: 'Knock', layers: [{ kind: 'sample', sample: id }] });

beforeEach(() => clearSamples());
afterEach(() => vi.restoreAllMocks());

/** Die handgeschriebenen Typen der Bibliothek müssen zum Code passen (prüft tsc). */
export const typesMatch: typeof PublicApi.BlipPlayer = BlipPlayer;

describe('Klang-Paket', () => {
  it('kommt unverändert zurück und nummeriert doppelte Namen', () => {
    const list = [named('Coin'), named('Coin', { length: 0.5 }), named('Coin 2')];
    expect(packNames(list)).toEqual(['Coin', 'Coin 3', 'Coin 2']);
    const back = readPack(JSON.parse(serializePack(list)));
    expect(back.map(([n]) => n)).toEqual(['Coin', 'Coin 3', 'Coin 2']);
    expect(back.map(([, r]) => r)).toEqual(list);
  });

  it('bettet jede Aufnahme einmal ein', () => {
    const s = recording();
    registerSample(s);
    const text = serializePack([withRecording(s.id), withRecording(s.id)]);
    expect(text.match(/pcm16/g)).toHaveLength(1);
    clearSamples();
    readPack(JSON.parse(text));
    expect(getSample(s.id)?.data.length).toBe(400);
  });

  it('lehnt Fremdes und Neueres ab, und Blipworks öffnet kein Paket als Rezept', () => {
    expect(() => readPack({ a: 1 })).toThrow(/not a Blipworks sound pack/);
    expect(() => readPack({ blipworks: 99, sounds: {} })).toThrow(/newer version/);
    expect(() => parseBlip(serializePack([coin()]))).toThrow(/sound pack for games/);
  });
});

describe('BlipPlayer laden', () => {
  it('rechnet Rezepte genau wie das Programm', async () => {
    const { ctx, sfx } = setup();
    expect(await sfx.load({ pick: coin() })).toEqual(['pick']);
    sfx.play('pick');
    expect(ctx.sources[0].buffer?.data).toEqual(render(coin()).samples);
  });

  it('lädt Pakete und .blip-Dateien per Adresse, auch mit Aufnahmen', async () => {
    const s = recording();
    registerSample(s);
    const files: Record<string, string> = { 'sounds.json': serializePack([named('A'), named('B')]), 'k.blip': serializeBlip(withRecording(s.id)) };
    clearSamples();
    vi.stubGlobal('fetch', async (u: string) => (files[u] ? { ok: true, json: async () => JSON.parse(files[u]) } : { ok: false, status: 404 }));
    const { sfx } = setup();
    await sfx.load('sounds.json');
    await sfx.load({ knock: 'k.blip' });
    expect(sfx.names).toEqual(['A', 'B', 'knock']);
    expect(hasSample(s.id)).toBe(true);
    await expect(sfx.load('weg.json')).rejects.toThrow('Could not load weg.json (404)');
    await expect(sfx.load('k.blip')).rejects.toThrow(/single recipes/);
    await expect(sfx.load({ x: {} })).rejects.toThrow('“x” is not a Blipworks recipe');
    vi.unstubAllGlobals();
  });

  it('meldet den Fortschritt über alle Varianten', async () => {
    const { sfx } = setup();
    const steps: string[] = [];
    await sfx.load({ a: coin(), b: coin() }, { variations: { a: 3 }, onProgress: (d, t) => steps.push(`${d}/${t}`) });
    expect(steps).toEqual(['1/4', '2/4', '3/4', '4/4']);
  });

  it('spielt nie zweimal dieselbe Variante hintereinander, aber jede', async () => {
    const { ctx, sfx } = setup({ maxVoices: 500 });
    await sfx.load({ a: coin() }, { variations: 4 });
    for (let i = 0; i < 200; i++) sfx.play('a');
    const seen = ctx.sources.map((s) => s.buffer);
    expect(new Set(seen).size).toBe(4);
    expect(seen.some((b, i) => i > 0 && b === seen[i - 1])).toBe(false);
  });
});

describe('BlipPlayer abspielen', () => {
  it('übernimmt Lautstärke, Tempo, Richtung und Schleife', async () => {
    const { ctx, sfx } = setup();
    await sfx.load({ a: coin(), l: named('l', { loop: true }) });
    sfx.play('a', { rate: 2 });
    sfx.play('l');
    sfx.play('l', { loop: false });
    expect(ctx.sources[0].playbackRate.value).toBe(2);
    expect(ctx.sources.map((s) => s.loop)).toEqual([false, true, false]);
  });

  it('bleibt bei unbekannten Namen still und warnt nur einmal', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { sfx } = setup();
    const v = sfx.play('Tippfehler');
    sfx.play('Tippfehler');
    v.stop();
    v.setRate(2);
    expect(v.playing).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('blendet beim Stoppen aus und meldet das Ende', async () => {
    const { ctx, sfx } = setup();
    await sfx.load({ a: coin() });
    const v = sfx.play('a');
    v.stop(0.5);
    expect(ctx.sources[0].stopAt).toBeCloseTo(1.5);
    expect(v.playing).toBe(true);
    ctx.sources[0].onended?.();
    await v.ended;
    expect(v.playing).toBe(false);
  });

  it('lässt bei zu vielen Stimmen die älteste weichen, Schleifen zuletzt', async () => {
    const { ctx, sfx } = setup({ maxVoices: 2 });
    await sfx.load({ a: coin(), l: named('l', { loop: true }) });
    sfx.play('l');
    sfx.play('a');
    sfx.play('a');
    expect(ctx.sources.map((s) => s.stopAt !== null)).toEqual([false, true, false]);
  });

  it('gesperrter Ton: Kurze Sounds verfallen, Schleifen starten nach der ersten Eingabe', async () => {
    const { ctx, sfx } = setup({}, 'suspended');
    await sfx.load({ a: coin(), l: named('l', { loop: true }) });
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const old = sfx.play('a');
    sfx.play('l');
    sfx.play('l').stop();
    now = 5000;
    sfx.play('a');
    ctx.release();
    await old.ended;
    await Promise.resolve();
    expect(ctx.sources.map((s) => s.started)).toEqual([false, true, false, true]);
  });

  it('gleicht die Mitte des Panners aus, ohne außen zu übersteuern', () => {
    expect(panGain(0) * Math.SQRT1_2).toBeCloseTo(1);
    for (const p of [-1, -0.4, 0.3, 1]) {
      const a = ((p + 1) * Math.PI) / 4;
      expect(panGain(p) * Math.max(Math.cos(a), Math.sin(a))).toBeCloseTo(1);
    }
  });
});

it('das Beispielspiel hat alle Sounds, die es abspielt', () => {
  const js = readFileSync('player/example/sounds.js', 'utf8');
  const pack = readPack(JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1)));
  const used = [...readFileSync('player/example/index.html', 'utf8').matchAll(/play\('([^']+)'/g)].map((m) => m[1]);
  expect(new Set(pack.map(([n]) => n))).toEqual(new Set(used));
  expect(pack.find(([n]) => n === 'Engine')?.[1].loop).toBe(true);
});
