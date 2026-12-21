// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Rezept → Samples. Die Engine rechnet komplett selbst (kein Web Audio), damit Vorschau,
 * Export, Tests und die spätere Spiel-Bibliothek bitgenau denselben Klang liefern.
 * Soundeffekte sind kurz: selbst eine 2-Sekunden-Explosion sind nur ~90 000 Samples.
 *
 * Signalweg: jede klingende Ebene → eigene Hüllkurve → Summe → Filter (mit Bewegung) →
 * Bewegung der Lautstärke → Sättigung → Bittiefe → Abtastrate → Echo → Hall → Normalisierung.
 * Schleifen (`loop`) werden so gerechnet, dass das Ende nahtlos in den Anfang übergeht:
 * gleichmäßige Ebenen werden über die Nahtstelle überblendet, Hall und Echo laufen aus dem
 * vorigen Durchgang in den Anfang hinein.
 * Mit Konsolen-Grenzen (limits.ts) entfallen Filter, Sättigung und Hall, und Tonhöhe und
 * Lautstärke ändern sich nur in 60-Hz-Schritten mit 16 Lautstärkestufen.
 */
import { applyEcho, MODAL_TABLES, NoiseSource, oscSample, quantize, reverb, saturate, SVF } from './dsp';
import { scatterVoice } from './scatter';
import { sampleVoice } from './sampler';
import { getSample } from './samples';
import { CONSOLE, consoleDuty, consoleLimits, consoleWave, playingLayers, soundLength } from './limits';
import { createRng, type Rng } from './rng';
import { layerEnvelope, layerPitch, type Layer, type PitchCurve, type Recipe } from './recipe';

export interface RenderOptions {
  sampleRate?: number;
  /** Spitzenpegel auf −1 dBFS bringen (Standard: an). */
  normalize?: boolean;
}

export interface RenderResult {
  samples: Float32Array;
  sampleRate: number;
  /** Gesamtdauer inklusive Hallfahne in Sekunden. */
  duration: number;
  /** Spitzenpegel vor der Normalisierung (zur Diagnose). */
  rawPeak: number;
  /** Nahtlose Schleife: beim Abspielen wiederholen. */
  loop: boolean;
}

export const DEFAULT_SAMPLE_RATE = 44100;
const TARGET_PEAK = 0.891; // −1 dBFS
const FADE = 0.004; // weiches Ende gegen Knackser
const LN_60DB = Math.log(0.001);

/**
 * Lautstärkehüllkurve (t ab Einsatz): Anstieg, Halten, exponentielles Abklingen auf −60 dB,
 * kurzer Ausklang.
 */
export function envelopeAt(e: { attack: number; sustain: number; length: number }, t: number): number {
  const { length, attack } = e;
  if (t < 0 || t >= length) return 0;
  if (t < attack) return t / attack;
  const holdEnd = attack + (length - attack) * e.sustain;
  let a = 1;
  if (t > holdEnd) {
    const span = Math.max(1e-6, length - holdEnd);
    a = Math.exp((LN_60DB * (t - holdEnd)) / span);
  }
  const fadeStart = length - FADE;
  if (t > fadeStart) a *= (length - t) / FADE;
  return a;
}

/** Grundtonhöhe ohne Vibrato; der Verlauf erstreckt sich über `length` Sekunden. */
export function pitchAt(p: PitchCurve, length: number, t: number): number {
  if (p.jumpRatio > 0) return t >= p.jumpAt ? p.start * p.jumpRatio : p.start;
  if (p.end === p.start) return p.start;
  return p.start * Math.pow(p.end / p.start, Math.min(1, Math.max(0, t / length)));
}

/** Wirksame Effektwerte: Konsolen-Grenzen schalten Filter, Sättigung, Hall und Bewegung ab. */
function effective(r: Recipe) {
  const limits = consoleLimits(r);
  const m = r.motion;
  return {
    limits,
    space: limits ? 0 : r.space,
    drive: limits ? 0 : r.drive,
    filter: !limits,
    motion: !limits && (m.filter > 0 || m.level > 0),
  };
}

/** Länge des Echo-Ausklangs: bis die Wiederholungen unter −40 dB gefallen sind (höchstens 6 s). */
export function echoTail(r: Recipe): number {
  const e = r.echo;
  if (e.mix <= 0) return 0;
  const repeats = e.feedback > 0.01 ? Math.ceil(Math.log(0.01) / Math.log(e.feedback)) : 1;
  return Math.min(6, e.time * repeats);
}

/** Länge der Hall- und Echofahne in Sekunden. */
export function tailLength(r: Recipe): number {
  const space = effective(r).space;
  return echoTail(r) + (space > 0 ? 0.3 + 1.7 * space : 0);
}

/** Grenzfrequenz des Filters zum Zeitpunkt t (Verlauf × Hüllkurve). */
export function cutoffAt(r: Recipe, t: number, length: number): number {
  const f = r.filter;
  let c = f.cutoffEnd > 0 ? f.cutoff * Math.pow(f.cutoffEnd / f.cutoff, Math.min(1, t / length)) : f.cutoff;
  if (f.envAmount !== 0) {
    const e = t < f.envAttack ? t / f.envAttack : Math.exp((LN_60DB * (t - f.envAttack)) / f.envDecay);
    c *= Math.pow(2, (f.envAmount * e) / 12);
  }
  return Math.min(20000, Math.max(20, c));
}

/** Filter überhaupt nötig? Ein ganz offener Tiefpass ohne Bewegung ändert nichts. */
function filterNeeded(r: Recipe): boolean {
  const f = r.filter;
  return (
    f.type !== 'lowpass' ||
    f.cutoff < 19000 ||
    (f.cutoffEnd > 0 && f.cutoffEnd < 19000) ||
    f.envAmount !== 0 ||
    r.motion.filter > 0
  );
}

/** In einer Schleife muss eine Frequenz eine ganze Zahl von Durchgängen pro Schleife haben. */
export function loopSnap(f: number, loopLen: number): number {
  return Math.max(1, Math.round(f * loopLen)) / loopLen;
}

/**
 * Bewegung als Kurve −1 … 1 über der Zeit. „wave“ ist eine Sinuswelle, „gusts“ eine weich
 * verbundene Folge zufälliger Werte (Böen). In Schleifen wiederholt sich die Kurve genau.
 */
export function motionCurve(r: Recipe, loopLen: number | null, rng: Rng): (t: number) => number {
  const m = r.motion;
  if (m.shape === 'wave') {
    const rate = loopLen ? loopSnap(m.rate, loopLen) : m.rate;
    return (t) => Math.sin(2 * Math.PI * rate * t);
  }
  const step = loopLen ? loopLen / Math.max(1, Math.round(loopLen * m.rate)) : 1 / m.rate;
  const count = loopLen ? Math.round(loopLen / step) : Math.ceil(soundLength(r) / step) + 2;
  // Böen: zufällige Stärken, aber nie zwei fast gleiche hintereinander
  const knots: number[] = [];
  for (let k = 0; k < count; k++) {
    const prev = knots[k - 1] ?? 0;
    let v = rng() * 2 - 1;
    if (Math.abs(v - prev) < 0.4) v = prev > 0 ? v - 0.6 : v + 0.6;
    knots.push(Math.max(-1, Math.min(1, v)));
  }
  return (t) => {
    const x = t / step;
    const k = Math.floor(x);
    const a = knots[loopLen ? k % count : Math.min(k, count - 1)];
    const b = knots[loopLen ? (k + 1) % count : Math.min(k + 1, count - 1)];
    const w = (1 - Math.cos(Math.PI * (x - k))) / 2;
    return a + (b - a) * w;
  };
}

/** Eine Ebene im Moment des Renderns: Sample ohne Hüllkurve und Verstärkung für lokale Zeit tl. */
interface Voice {
  from: number;
  to: number;
  /** Gleichmäßige Ebene einer Schleife (ohne eigene Hüllkurve). */
  steady: boolean;
  sample: (tl: number) => number;
  gain: (tl: number) => number;
}

interface VoiceCtx {
  sr: number;
  rng: Rng;
  retro: boolean;
  limits: boolean;
  /** Schleifenlänge in Sekunden, sonst null. */
  loopLen: number | null;
  /** Kennzahl der Ebene für ihren eigenen Zufall. */
  index: number;
}

function makeVoice(r: Recipe, l: Layer, c: VoiceCtx): Voice {
  const { sr, rng, retro, limits, loopLen } = c;
  const env = layerEnvelope(r, l);
  const steady = loopLen !== null && l.env === null;
  const pc = layerPitch(r, l);
  const constant = pc.jumpRatio === 0 && pc.end === pc.start;
  const vibRate = steady && loopLen ? loopSnap(pc.vibratoRate, loopLen) : pc.vibratoRate;
  const vib = pc.vibratoDepth > 0 && pc.vibratoRate > 0;
  const fr = CONSOLE.frameRate;
  // Chip-Zeit: Werte gelten jeweils ein ganzes Bild lang (gemessen in der Bildmitte)
  const tick = limits ? (tl: number) => (Math.floor(tl * fr) + 0.5) / fr : (tl: number) => tl;
  // mit Konsolen-Grenzen gilt eine Tonhöhe ein ganzes Bild lang – nur einmal pro Bild rechnen
  let lastT = Number.NaN;
  let lastF = 0;
  const freq = (tl: number) => {
    const t = tick(tl);
    if (t === lastT) return lastF;
    let f = pitchAt(pc, env.length, t);
    if (vib) f *= Math.pow(2, (pc.vibratoDepth / 12) * Math.sin(2 * Math.PI * vibRate * t));
    lastT = t;
    lastF = f;
    return f;
  };
  const steps = CONSOLE.volumeSteps;
  const level = limits ? Math.round(l.level * steps) / steps : l.level;
  const gain = steady
    ? () => level
    : limits
      ? (tl: number) => (level * Math.round(envelopeAt(env, tick(tl)) * steps)) / steps
      : (tl: number) => level * envelopeAt(env, tl);
  const voice = (sample: (tl: number) => number): Voice => ({
    from: steady ? 0 : Math.floor(env.delay * sr),
    to: steady ? Number.POSITIVE_INFINITY : Math.ceil((env.delay + env.length) * sr),
    steady,
    sample,
    gain,
  });

  switch (l.kind) {
    case 'tone': {
      const det = Math.pow(2, l.detune / 12);
      const wave = limits ? consoleWave(l.wave) : l.wave;
      const duty = limits ? consoleDuty(l.duty) : l.duty;
      // gleichbleibender Ton in einer Schleife: so stimmen, dass er genau wieder ansetzt
      const snap = steady && loopLen && constant ? (f: number) => loopSnap(f, loopLen) : (f: number) => f;
      let ph = 0;
      return voice((tl) => {
        const dt = Math.min(0.5, snap(freq(tl) * det) / sr);
        ph += dt;
        if (ph >= 1) ph -= Math.floor(ph);
        return oscSample(wave, ph, dt, duty, retro);
      });
    }
    case 'noise': {
      const src = new NoiseSource(limits ? 'lfsr' : l.color, rng, sr);
      const lp = !limits && l.lowpass < 19900 ? new SVF(sr) : null;
      const hp = !limits && l.highpass > 21 ? new SVF(sr) : null;
      lp?.set(l.lowpass, 0.05);
      if (hp) {
        hp.type = 'highpass';
        hp.set(l.highpass, 0.05);
      }
      return voice((tl) => {
        const rate = l.rate > 0 && l.trackPitch ? l.rate * (freq(tl) / pc.start) : l.rate;
        let x = src.next(rate);
        if (lp) x = lp.process(x);
        if (hp) x = hp.process(x);
        return x;
      });
    }
    case 'fm': {
      const det = Math.pow(2, l.detune / 12);
      let pcar = 0;
      let pmod = 0;
      return voice((tl) => {
        const f = freq(tl) * det;
        const dt = Math.min(0.5, f / sr);
        pcar += dt;
        if (pcar >= 1) pcar -= Math.floor(pcar);
        pmod += Math.min(0.5, (f * l.ratio) / sr);
        if (pmod >= 1) pmod -= Math.floor(pmod);
        const idx = l.index + (l.indexEnd - l.index) * Math.min(1, tl / env.length);
        let ph = pcar + (idx * Math.sin(2 * Math.PI * pmod)) / (2 * Math.PI);
        ph -= Math.floor(ph);
        return oscSample(l.wave, ph, dt, 0.5, retro);
      });
    }
    case 'modal': {
      const table = MODAL_TABLES[l.material];
      const det = Math.pow(2, l.detune / 12);
      const n = table.ratios.length;
      const phases = new Float64Array(n);
      const amps = new Float64Array(n);
      const mult = new Float64Array(n);
      let sum = 0;
      for (let k = 0; k < n; k++) {
        amps[k] = Math.pow(k + 1, -2 * (1 - l.brightness));
        sum += amps[k];
        mult[k] = Math.exp(LN_60DB / Math.max(1e-3, l.decay * table.decays[k] * sr));
      }
      for (let k = 0; k < n; k++) amps[k] /= sum;
      return voice((tl) => {
        const f = freq(tl) * det;
        let x = 0;
        for (let k = 0; k < n; k++) {
          const dt = (f * table.ratios[k]) / sr;
          phases[k] += dt;
          if (phases[k] >= 1) phases[k] -= Math.floor(phases[k]);
          // Moden oberhalb der halben Abtastrate würden zurückspiegeln – weglassen
          if (dt < 0.45) x += amps[k] * Math.sin(2 * Math.PI * phases[k]);
          amps[k] *= mult[k];
        }
        return x;
      });
    }
    case 'scatter': {
      // eigener Zufall je Ebene: eine neue Streu-Ebene verändert das Rauschen der anderen nicht
      const own = createRng((r.seed ^ 0x2545f491 ^ Math.imul(c.index + 1, 0x9e3779b1)) >>> 0);
      return voice(scatterVoice(l, sr, own, freq, steady ? loopLen : null, env.length));
    }
    case 'sample': {
      const s = getSample(l.sample);
      // fehlende Aufnahmen zählen nicht zu den klingenden Ebenen (limits.ts) – nur zur Sicherheit
      if (!s) return voice(() => 0);
      return voice(sampleVoice(l, s, sr, freq, pc.start));
    }
  }
}

/**
 * Effektkette pro Sample (Filter, Bewegung, Sättigung, Bittiefe, Abtastrate) mit Zustand.
 * t ist die Zeit im Klang (in Schleifen: innerhalb des Durchgangs).
 */
function makeChain(r: Recipe, sr: number, length: number, fx: ReturnType<typeof effective>, motion: ((t: number) => number) | null) {
  const filter = new SVF(sr);
  filter.type = r.filter.type;
  const filterOn = fx.filter && filterNeeded(r);
  const mFilter = motion ? r.motion.filter : 0;
  const mLevel = motion ? r.motion.level : 0;
  // Abtastraten-Reduktion: Wert halten, bis der nächste „langsame“ Takt kommt
  const ds = r.downsample > 0 && r.downsample < sr ? r.downsample / sr : 0;
  let dsAcc = 1;
  let held = 0;
  return (x: number, i: number): number => {
    const t = i / sr;
    if (filterOn) {
      if ((i & 15) === 0) {
        let fc = cutoffAt(r, t, length);
        if (motion && mFilter > 0) fc = Math.min(20000, Math.max(20, fc * Math.pow(2, mFilter * motion(t))));
        filter.set(fc, r.filter.resonance);
      }
      x = filter.process(x);
    }
    if (motion && mLevel > 0) x *= 1 - (mLevel * (1 - motion(t))) / 2;
    // Bittiefe nach der Hüllkurve: auch das Abklingen wird stufig – wie bei echten Konsolen
    x = quantize(saturate(x, fx.drive), r.bitDepth);
    if (ds > 0) {
      dsAcc += ds;
      if (dsAcc >= 1) {
        dsAcc -= Math.floor(dsAcc);
        held = x;
      }
      x = held;
    }
    return x;
  };
}

/** Echo und Hall auf einen Puffer (in place). */
function applySpace(r: Recipe, buf: Float32Array, sr: number, space: number): void {
  if (r.echo.mix > 0) applyEcho(buf, sr, r.echo.time, r.echo.feedback, r.echo.mix);
  if (space > 0) {
    const wet = reverb(buf, sr, space);
    const mix = space * 1.5;
    for (let i = 0; i < buf.length; i++) buf[i] += wet[i] * mix;
  }
}

/**
 * Trockene Summe einer Schleife (n Samples). Gleichmäßige Ebenen laufen über das Ende hinaus
 * und werden mit dem Anfang überblendet; die Überblendung gleicht dabei aus, wie ähnlich sich
 * die beiden Stücke sind (gleicher Ton: linear, Rauschen: mit gleicher Leistung). Ebenen mit
 * eigener Hüllkurve werden einfach um die Nahtstelle herumgelegt.
 */
function loopDry(voices: Voice[], n: number, sr: number): Float32Array {
  const xf = Math.max(1, Math.min(Math.round(n * 0.15), Math.round(sr * 0.3)));
  const a = new Float64Array(n + xf);
  for (const v of voices) {
    if (!v.steady) continue;
    for (let i = 0; i < n + xf; i++) {
      const tl = i / sr;
      a[i] += v.sample(tl) * v.gain(tl);
    }
  }
  let ab = 0;
  let aa = 0;
  let bb = 0;
  for (let i = 0; i < xf; i++) {
    ab += a[i] * a[n + i];
    aa += a[i] * a[i];
    bb += a[n + i] * a[n + i];
  }
  const rho = aa > 0 && bb > 0 ? Math.max(0, Math.min(1, ab / Math.sqrt(aa * bb))) : 0;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = a[i];
  for (let i = 0; i < xf; i++) {
    const w = (i + 0.5) / xf;
    const g = 1 / Math.sqrt(w * w + (1 - w) * (1 - w) + 2 * rho * w * (1 - w));
    out[i] = (a[i] * w + a[n + i] * (1 - w)) * g;
  }
  for (const v of voices) {
    if (v.steady) continue;
    for (let i = v.from; i < v.to; i++) {
      const tl = (i - v.from) / sr;
      out[i % n] += v.sample(tl) * v.gain(tl);
    }
  }
  return out;
}

export function render(r: Recipe, opts: RenderOptions = {}): RenderResult {
  const sr = opts.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const retro = r.mode === 'retro';
  const mainLen = soundLength(r);
  const mainN = Math.max(1, Math.ceil(mainLen * sr));
  const fx = effective(r);
  const rng = createRng(r.seed ^ 0x5bd1e995);
  const loopLen = r.loop ? mainN / sr : null;
  const voices = playingLayers(r).map((l, index) => makeVoice(r, l, { sr, rng, retro, limits: fx.limits, loopLen, index }));
  const motion = fx.motion ? motionCurve(r, loopLen, createRng(r.seed ^ 0x68e31da4)) : null;
  const chain = makeChain(r, sr, mainLen, fx, motion);

  let out: Float32Array;
  if (r.loop) {
    const dry = loopDry(voices, mainN, sr);
    // mehrere Durchgänge rechnen, bis Filter, Echo und Hall eingeschwungen sind; der letzte zählt
    const cycles = Math.max(2, 1 + Math.ceil((tailLength(r) + 0.05) * sr / mainN));
    const big = new Float32Array(cycles * mainN);
    for (let c = 0; c < cycles; c++) {
      for (let i = 0; i < mainN; i++) big[c * mainN + i] = chain(dry[i], i);
    }
    applySpace(r, big, sr, fx.space);
    out = big.slice((cycles - 1) * mainN);
  } else {
    out = new Float32Array(mainN + Math.ceil(tailLength(r) * sr));
    for (let i = 0; i < mainN; i++) {
      let x = 0;
      for (const v of voices) {
        if (i < v.from || i >= v.to) continue;
        const tl = (i - v.from) / sr;
        x += v.sample(tl) * v.gain(tl);
      }
      out[i] = chain(x, i);
    }
    applySpace(r, out, sr, fx.space);
  }

  const total = out.length;
  let peak = 0;
  for (let i = 0; i < total; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (opts.normalize !== false && peak > 1e-9) {
    const g = TARGET_PEAK / peak;
    for (let i = 0; i < total; i++) out[i] *= g;
  }
  return { samples: out, sampleRate: sr, duration: total / sr, rawPeak: peak, loop: r.loop };
}
