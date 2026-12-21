// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Streu-Ebene: viele kurze Einzelgeräusche zu zufälligen (oder gleichmäßigen) Zeitpunkten.
 * Daraus entstehen Regen, Feuerknistern, Blasen, Kies unter den Schuhen, Scherben und – mit
 * gleichmäßigem Takt – knarrende Türen und Auspuffstöße.
 *
 * Arten der Einzelereignisse:
 *  - tick: kurzer Rauschstoß durch ein Bandpassfilter (Knacks, Tropfen auf Stein, Kies),
 *  - drop: Sinus mit steigender Tonhöhe (Wassertropfen, Blase),
 *  - ping: kurz klingender Sinus mit einem Oberton (Scherbe, Glöckchen).
 */
import { SVF } from './dsp';
import type { Rng } from './rng';
import type { ScatterLayer } from './recipe';

const LN_60DB = Math.log(0.001);
/** Höchstens so viele Ereignisse klingen gleichzeitig; das älteste macht Platz. */
const MAX_ACTIVE = 48;

interface GrainEvent {
  age: number;
  amp: number;
  mult: number;
  freq: number;
  phase: number;
  phase2: number;
  /** Lautstärke des Obertons (klingt doppelt so schnell ab). */
  over: number;
  bp: SVF | null;
}

/** Ereignisse pro Sekunde zum Zeitpunkt tl (exponentieller Verlauf über die Hüllkurve). */
export function densityAt(l: ScatterLayer, tl: number, envLength: number): number {
  if (l.densityEnd === l.density) return l.density;
  return l.density * Math.pow(l.densityEnd / l.density, Math.min(1, Math.max(0, tl / envLength)));
}

/**
 * Zeitpunkte der Ereignisse (für Tests und die Anzeige): gleiche Regeln wie beim Rendern.
 * loopLen ≠ null: gleichmäßige Dichte, bei vollem Takt so gerundet, dass er genau aufgeht.
 */
export function scatterTimes(l: ScatterLayer, rng: Rng, length: number, loopLen: number | null): number[] {
  const out: number[] = [];
  const next = scheduler(l, rng, loopLen, length);
  for (let t = next(0, true); t < length; t = next(t, false)) out.push(t);
  return out;
}

/** Liefert zu einem Ereignis den Zeitpunkt des nächsten. */
function scheduler(l: ScatterLayer, rng: Rng, loopLen: number | null, envLength: number) {
  const fixed = loopLen !== null && l.regular >= 0.999 && l.density === l.densityEnd;
  const steady = loopLen !== null ? Math.max(1, Math.round(l.density * loopLen)) / loopLen : 0;
  let k = 0;
  return (t: number, first: boolean): number => {
    // fester Takt in Schleifen: Zeitpunkte zählen statt aufsummieren – sonst rutscht durch
    // Rundungsfehler ein zusätzlicher Schlag knapp vor die Nahtstelle
    if (fixed) return first ? (k = 0) : ++k / steady;
    const d = loopLen !== null ? l.density : densityAt(l, t, envLength);
    const base = 1 / d;
    if (first) return l.regular >= 0.999 ? 0 : -Math.log(1 - rng()) * base * (1 - l.regular);
    const random = -Math.log(1 - rng() * 0.999999) * base;
    return t + l.regular * base + (1 - l.regular) * random;
  };
}

/**
 * Klangquelle einer Streu-Ebene. freq(tl) ist die mittlere Tonhöhe zum Zeitpunkt tl;
 * jedes Ereignis streut zufällig um bis zu ±spread Oktaven darum.
 */
export function scatterVoice(
  l: ScatterLayer,
  sr: number,
  rng: Rng,
  freq: (tl: number) => number,
  loopLen: number | null,
  envLength: number,
): (tl: number) => number {
  const next = scheduler(l, rng, loopLen, envLength);
  const active: GrainEvent[] = [];
  let due = next(0, true);
  const decay = Math.max(0.001, l.decay);
  const mult = Math.exp(LN_60DB / (decay * sr));
  const attack = Math.max(1, Math.round(sr * 0.0006));

  const spawn = (tl: number) => {
    const f = Math.min(sr * 0.45, Math.max(30, freq(tl) * Math.pow(2, l.spread * (rng() * 2 - 1))));
    let bp: SVF | null = null;
    let amp = 0.3 + 0.7 * rng();
    if (l.grain === 'tick') {
      bp = new SVF(sr);
      bp.type = 'bandpass';
      bp.set(f, 0.2);
      // schmales Band aus weißem Rauschen ist leise – nach Bandbreite ausgleichen
      amp *= Math.min(6, 0.6 * Math.sqrt((sr / 2) / (f / 2.4)));
    }
    const ev: GrainEvent = { age: 0, amp, mult, freq: f, phase: rng(), phase2: 0, over: 0.35, bp };
    if (active.length >= MAX_ACTIVE) active.shift();
    active.push(ev);
  };

  return (tl: number) => {
    while (tl >= due) {
      spawn(due);
      due = next(due, false);
    }
    let x = 0;
    for (let k = active.length - 1; k >= 0; k--) {
      const e = active[k];
      const a = e.age < attack ? (e.amp * e.age) / attack : e.amp;
      switch (l.grain) {
        case 'tick':
          x += a * (e.bp as SVF).process(rng() * 2 - 1);
          break;
        case 'drop': {
          // Blasen werden beim Aufsteigen kleiner – ihr Ton steigt
          const f = e.freq * (1 + (2 * e.age) / (decay * sr));
          e.phase += Math.min(0.45, f / sr);
          if (e.phase >= 1) e.phase -= 1;
          x += a * Math.sin(2 * Math.PI * e.phase);
          break;
        }
        case 'ping': {
          e.phase += e.freq / sr;
          if (e.phase >= 1) e.phase -= 1;
          const f2 = e.freq * 2.76;
          let y = Math.sin(2 * Math.PI * e.phase);
          if (f2 < sr * 0.45) {
            e.phase2 += f2 / sr;
            if (e.phase2 >= 1) e.phase2 -= 1;
            y += e.over * Math.sin(2 * Math.PI * e.phase2);
            e.over *= e.mult;
          }
          x += a * y * 0.8;
          break;
        }
      }
      e.age++;
      if (e.age >= attack) e.amp *= e.mult;
      if (e.amp < 1e-4) active.splice(k, 1);
    }
    return x;
  };
}
