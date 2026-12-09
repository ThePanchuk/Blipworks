/**
 * Rezept → Samples. Die Engine rechnet komplett selbst (kein Web Audio), damit Vorschau,
 * Export, Tests und die spätere Spiel-Bibliothek bitgenau denselben Klang liefern.
 * Soundeffekte sind kurz: selbst eine 2-Sekunden-Explosion sind nur ~90 000 Samples.
 *
 * Signalweg: jede klingende Ebene → eigene Hüllkurve → Summe → Filter → Sättigung → Bittiefe
 * → Abtastrate → Echo → Hall → Normalisierung.
 * Mit Konsolen-Grenzen (limits.ts) entfallen Filter, Sättigung und Hall, und Tonhöhe und
 * Lautstärke ändern sich nur in 60-Hz-Schritten mit 16 Lautstärkestufen.
 */
import { applyEcho, MODAL_TABLES, NoiseSource, oscSample, quantize, reverb, saturate, SVF } from './dsp';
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

/** Wirksame Effektwerte: Konsolen-Grenzen schalten Filter, Sättigung und Hall ab. */
function effective(r: Recipe) {
  const limits = consoleLimits(r);
  return { limits, space: limits ? 0 : r.space, drive: limits ? 0 : r.drive, filter: !limits };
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
  return f.type !== 'lowpass' || f.cutoff < 19000 || (f.cutoffEnd > 0 && f.cutoffEnd < 19000) || f.envAmount !== 0;
}

/** Eine Ebene im Moment des Renderns: Sample ohne Hüllkurve und Verstärkung für lokale Zeit tl. */
interface Voice {
  from: number;
  to: number;
  sample: (tl: number) => number;
  gain: (tl: number) => number;
}

function makeVoice(r: Recipe, l: Layer, sr: number, rng: Rng, retro: boolean, limits: boolean): Voice {
  const env = layerEnvelope(r, l);
  const pc = layerPitch(r, l);
  const vib = pc.vibratoDepth > 0 && pc.vibratoRate > 0;
  const fr = CONSOLE.frameRate;
  // Chip-Zeit: Werte gelten jeweils ein ganzes Bild lang (gemessen in der Bildmitte)
  const tick = limits ? (tl: number) => (Math.floor(tl * fr) + 0.5) / fr : (tl: number) => tl;
  const freq = (tl: number) => {
    const t = tick(tl);
    let f = pitchAt(pc, env.length, t);
    if (vib) f *= Math.pow(2, (pc.vibratoDepth / 12) * Math.sin(2 * Math.PI * pc.vibratoRate * t));
    return f;
  };
  const steps = CONSOLE.volumeSteps;
  const level = limits ? Math.round(l.level * steps) / steps : l.level;
  const gain = limits
    ? (tl: number) => (level * Math.round(envelopeAt(env, tick(tl)) * steps)) / steps
    : (tl: number) => level * envelopeAt(env, tl);
  const voice = (sample: (tl: number) => number): Voice => ({
    from: Math.floor(env.delay * sr),
    to: Math.ceil((env.delay + env.length) * sr),
    sample,
    gain,
  });

  switch (l.kind) {
    case 'tone': {
      const det = Math.pow(2, l.detune / 12);
      const wave = limits ? consoleWave(l.wave) : l.wave;
      const duty = limits ? consoleDuty(l.duty) : l.duty;
      let ph = 0;
      return voice((tl) => {
        const dt = Math.min(0.5, (freq(tl) * det) / sr);
        ph += dt;
        if (ph >= 1) ph -= Math.floor(ph);
        return oscSample(wave, ph, dt, duty, retro);
      });
    }
    case 'noise': {
      const src = new NoiseSource(limits ? 'lfsr' : l.color, rng, sr);
      return voice((tl) => {
        const rate = l.rate > 0 && l.trackPitch ? l.rate * (freq(tl) / pc.start) : l.rate;
        return src.next(rate);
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
  }
}

export function render(r: Recipe, opts: RenderOptions = {}): RenderResult {
  const sr = opts.sampleRate ?? DEFAULT_SAMPLE_RATE;
  const retro = r.mode === 'retro';
  const mainLen = soundLength(r);
  const mainN = Math.max(1, Math.ceil(mainLen * sr));
  const total = mainN + Math.ceil(tailLength(r) * sr);
  const out = new Float32Array(total);

  const fx = effective(r);
  const rng = createRng(r.seed ^ 0x5bd1e995);
  const voices = playingLayers(r).map((l) => makeVoice(r, l, sr, rng, retro, fx.limits));

  const filter = new SVF(sr);
  filter.type = r.filter.type;
  const filterOn = fx.filter && filterNeeded(r);
  // Abtastraten-Reduktion: Wert halten, bis der nächste „langsame“ Takt kommt
  const ds = r.downsample > 0 && r.downsample < sr ? r.downsample / sr : 0;
  let dsAcc = 1;
  let held = 0;

  for (let i = 0; i < mainN; i++) {
    let x = 0;
    for (const v of voices) {
      if (i < v.from || i >= v.to) continue;
      const tl = (i - v.from) / sr;
      x += v.sample(tl) * v.gain(tl);
    }
    if (filterOn) {
      if ((i & 15) === 0) filter.set(cutoffAt(r, i / sr, mainLen), r.filter.resonance);
      x = filter.process(x);
    }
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
    out[i] = x;
  }

  if (r.echo.mix > 0) applyEcho(out, sr, r.echo.time, r.echo.feedback, r.echo.mix);

  if (fx.space > 0) {
    const wet = reverb(out, sr, fx.space);
    const mix = fx.space * 1.5;
    for (let i = 0; i < total; i++) out[i] += wet[i] * mix;
  }

  let peak = 0;
  for (let i = 0; i < total; i++) {
    const a = Math.abs(out[i]);
    if (a > peak) peak = a;
  }
  if (opts.normalize !== false && peak > 1e-9) {
    const g = TARGET_PEAK / peak;
    for (let i = 0; i < total; i++) out[i] *= g;
  }
  return { samples: out, sampleRate: sr, duration: total / sr, rawPeak: peak };
}
