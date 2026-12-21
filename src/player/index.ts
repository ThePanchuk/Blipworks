// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Player-Bibliothek: spielt Blipworks-Rezepte direkt im Spiel ab, ohne Audiodateien.
 * Sie nutzt dieselbe Engine wie das Programm – ein Rezept klingt im Spiel also genau wie dort.
 * Gerechnet wird einmal beim Laden, danach ist jedes Abspielen nur noch ein fertiger Puffer.
 *
 * Öffentliche Typen und Anleitung (englisch): player/blipworks-player.module.d.ts und player/README.md.
 * Gebaut wird sie von scripts/player-plugin.mjs zusammen mit der Web-App.
 */
import { isPack, readPack, registerEmbedded } from '../engine/pack';
import { normalizeRecipe, type Recipe } from '../engine/recipe';
import { render } from '../engine/render';
import { variationRecipes, type Spread } from '../engine/vary';
import { panGain } from './pan';

export interface PlayerOptions {
  context?: AudioContext;
  output?: AudioNode;
  volume?: number;
  maxVoices?: number;
}

export interface LoadOptions {
  variations?: number | Record<string, number>;
  spread?: Spread;
  onProgress?: (done: number, total: number) => void;
}

export interface PlayOptions {
  volume?: number;
  rate?: number;
  pan?: number;
  loop?: boolean;
}

export interface Voice {
  readonly playing: boolean;
  readonly ended: Promise<void>;
  stop(fade?: number): void;
  setVolume(volume: number, fade?: number): void;
  setRate(rate: number, fade?: number): void;
  setPan(pan: number): void;
}

interface Sound {
  buffers: AudioBuffer[];
  loop: boolean;
  /** Zuletzt gespielte Variante – direkt wiederholt wird sie nicht. */
  last: number;
}

/** So spät darf ein Sound noch anfangen, wenn der Browser den Ton erst freigeben musste (ms). */
const LATE = 300;
/** Kürzeste Blende: verhindert Knackser beim Stoppen (s). */
const MIN_FADE = 0.01;

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

class ActiveVoice implements Voice {
  playing = true;
  readonly ended: Promise<void>;
  private finish!: () => void;
  private started = false;

  constructor(
    private readonly ctx: AudioContext,
    private readonly src: AudioBufferSourceNode,
    private readonly gain: GainNode,
    private readonly level: GainNode,
    private readonly pan: StereoPannerNode,
    onEnd: (v: ActiveVoice) => void,
  ) {
    this.ended = new Promise((r) => (this.finish = r));
    void this.ended.then(() => onEnd(this));
    src.onended = () => this.end();
  }

  get loop(): boolean {
    return this.src.loop;
  }

  start(): void {
    if (!this.playing) return;
    this.started = true;
    this.src.start();
  }

  end(): void {
    if (!this.playing) return;
    this.playing = false;
    this.pan.disconnect();
    this.finish();
  }

  stop(fade = 0): void {
    if (!this.playing) return;
    if (!this.started) return this.end();
    const f = Math.max(MIN_FADE, fade);
    this.ramp(this.gain.gain, 0, f);
    this.src.stop(this.ctx.currentTime + f);
  }

  setVolume(volume: number, fade = 0): void {
    this.ramp(this.gain.gain, clamp(volume, 0, 10), Math.max(MIN_FADE, fade));
  }

  setRate(rate: number, fade = 0): void {
    this.ramp(this.src.playbackRate, clamp(rate, 0.05, 16), Math.max(MIN_FADE, fade));
  }

  setPan(pan: number): void {
    const p = clamp(pan, -1, 1);
    this.ramp(this.pan.pan, p, MIN_FADE);
    this.ramp(this.level.gain, panGain(p), MIN_FADE);
  }

  private ramp(p: AudioParam, to: number, seconds: number): void {
    const t = this.ctx.currentTime;
    const from = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(from, t);
    p.linearRampToValueAtTime(to, t + seconds);
  }
}

/** Antwort auf unbekannte Namen: tut nichts, damit ein Tippfehler nicht das Spiel anhält. */
const SILENT: Voice = { playing: false, ended: Promise.resolve(), stop() {}, setVolume() {}, setRate() {}, setPan() {} };

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown'] as const;

export class BlipPlayer {
  readonly context: AudioContext;
  private readonly master: GainNode;
  private readonly sounds = new Map<string, Sound>();
  private readonly voices = new Set<ActiveVoice>();
  private readonly warned = new Set<string>();
  private readonly maxVoices: number;
  private readonly ownContext: boolean;
  private level: number;
  private silent = false;

  constructor(opts: PlayerOptions = {}) {
    this.ownContext = !opts.context;
    this.context = opts.context ?? new AudioContext();
    this.maxVoices = Math.max(1, opts.maxVoices ?? 32);
    this.level = clamp(opts.volume ?? 1, 0, 10);
    this.master = this.context.createGain();
    this.master.gain.value = this.level;
    this.master.connect(opts.output ?? this.context.destination);
    // Browser geben Ton erst nach einer Eingabe frei – und nehmen ihn am Handy manchmal wieder weg
    if (typeof window !== 'undefined') for (const e of GESTURES) window.addEventListener(e, this.unlock, { capture: true, passive: true });
  }

  unlock = (): void => {
    if (this.context.state !== 'running' && this.context.state !== 'closed') void this.context.resume().catch(() => {});
  };

  get names(): string[] {
    return [...this.sounds.keys()];
  }

  has(name: string): boolean {
    return this.sounds.has(name);
  }

  get volume(): number {
    return this.level;
  }

  set volume(v: number) {
    this.level = clamp(v, 0, 10);
    this.applyLevel();
  }

  get muted(): boolean {
    return this.silent;
  }

  set muted(on: boolean) {
    this.silent = on;
    this.applyLevel();
  }

  private applyLevel(): void {
    this.master.gain.setTargetAtTime(this.silent ? 0 : this.level, this.context.currentTime, 0.01);
  }

  /**
   * Quelle: Adresse eines Pakets, ein Paket als Objekt oder { Name: Adresse | Rezept }.
   * Zwischen zwei Sounds bekommt der Browser Luft, damit ein Ladebalken weiterläuft.
   */
  async load(source: string | object, opts: LoadOptions = {}): Promise<string[]> {
    const list = await this.collect(source);
    const count = (name: string) => clamp(Math.round((typeof opts.variations === 'object' ? opts.variations[name] : opts.variations) ?? 1), 1, 20);
    const total = list.reduce((n, [name]) => n + count(name), 0);
    let done = 0;
    for (const [name, recipe] of list) {
      const buffers: AudioBuffer[] = [];
      for (const r of variationRecipes(recipe, count(name), opts.spread)) {
        const res = render(r);
        const b = this.context.createBuffer(1, res.samples.length, res.sampleRate);
        b.getChannelData(0).set(res.samples);
        buffers.push(b);
        opts.onProgress?.(++done, total);
        await breathe();
      }
      this.sounds.set(name, { buffers, loop: recipe.loop, last: -1 });
    }
    return list.map(([name]) => name);
  }

  private async collect(source: string | object): Promise<[string, Recipe][]> {
    const data = typeof source === 'string' ? await fetchJson(source) : source;
    if (isPack(data)) return readPack(data);
    if (typeof source === 'string' || Array.isArray(data)) {
      throw new Error('This is not a Blipworks sound pack. To load single recipes, use load({ name: "file.blip" }).');
    }
    return Promise.all(
      Object.entries(data as object).map(async ([name, v]: [string, unknown]): Promise<[string, Recipe]> => {
        const raw = typeof v === 'string' ? await fetchJson(v) : v;
        if (!raw || typeof raw !== 'object' || !Array.isArray((raw as { layers?: unknown }).layers)) throw new Error(`“${name}” is not a Blipworks recipe.`);
        registerEmbedded((raw as { samples?: unknown }).samples);
        return [name, normalizeRecipe(raw)];
      }),
    );
  }

  play(name: string, opts: PlayOptions = {}): Voice {
    const sound = this.sounds.get(name);
    if (!sound) {
      if (!this.warned.has(name)) console.warn(`Blipworks: there is no sound called “${name}”. Loaded: ${this.names.join(', ') || 'none'}`);
      this.warned.add(name);
      return SILENT;
    }
    const { context: ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = sound.buffers[pickNext(sound)];
    src.loop = opts.loop ?? sound.loop;
    src.playbackRate.value = clamp(opts.rate ?? 1, 0.05, 16);
    const gain = ctx.createGain();
    gain.gain.value = clamp(opts.volume ?? 1, 0, 10);
    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(opts.pan ?? 0, -1, 1);
    const level = ctx.createGain();
    level.gain.value = panGain(pan.pan.value);
    src.connect(gain).connect(level).connect(pan).connect(this.master);

    this.makeRoom();
    const voice = new ActiveVoice(ctx, src, gain, level, pan, (v) => this.voices.delete(v));
    this.voices.add(voice);
    if (ctx.state === 'running') voice.start();
    else {
      // Ton noch gesperrt: Kurze Sounds verfallen, sonst käme beim ersten Klick alles auf einmal
      const asked = performance.now();
      ctx.resume().then(
        () => (voice.loop || performance.now() - asked < LATE ? voice.start() : voice.end()),
        () => voice.end(),
      );
    }
    return voice;
  }

  /** Zu viele Stimmen: Die älteste weicht, Schleifen nur, wenn es nichts anderes gibt. */
  private makeRoom(): void {
    while (this.voices.size >= this.maxVoices) {
      const all = [...this.voices];
      const old = all.find((v) => !v.loop) ?? all[0];
      this.voices.delete(old);
      old.stop();
    }
  }

  stopAll(fade = 0): void {
    for (const v of [...this.voices]) v.stop(fade);
  }

  /** Alles freigeben; ein von außen übergebener AudioContext bleibt offen. */
  dispose(): void {
    if (typeof window !== 'undefined') for (const e of GESTURES) window.removeEventListener(e, this.unlock, { capture: true });
    const rest = [...this.voices];
    this.stopAll();
    this.sounds.clear();
    // erst ausblenden lassen, dann abbauen – sonst knackst es
    setTimeout(() => {
      for (const v of rest) v.end();
      this.master.disconnect();
      if (this.ownContext) void this.context.close();
    }, 50);
  }
}

function pickNext(s: Sound): number {
  const n = s.buffers.length;
  if (n === 1) return 0;
  let i = Math.floor(Math.random() * (s.last < 0 ? n : n - 1));
  if (s.last >= 0 && i >= s.last) i++;
  s.last = i;
  return i;
}

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status}).`);
  try {
    return await res.json();
  } catch {
    throw new Error(`${url} is not a Blipworks file (broken JSON).`);
  }
}
