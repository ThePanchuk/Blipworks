// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Klangquelle der Sample-Ebene: spielt einen Ausschnitt einer Aufnahme ab – gestimmt,
 * rückwärts oder als Schleife, auf Wunsch der Tonhöhenkurve folgend.
 *
 * Die Schleife wird vorab nahtlos gemacht: das letzte Stück des Ausschnitts wird in den Anfang
 * überblendet, so gibt es an der Wiederholstelle keinen Knacks (gleiches Verfahren wie bei
 * Sound-Schleifen in render.ts).
 */
import type { SampleLayer } from './recipe';
import type { SampleData } from './samples';

/** Ausschnitt als eigener Puffer (rückwärts gedreht, als Schleife vorbereitet). */
export function sampleRegion(l: SampleLayer, s: SampleData): Float32Array {
  const n = s.data.length;
  const a = Math.min(n - 1, Math.max(0, Math.floor(l.start * n)));
  const b = Math.max(a + 1, Math.min(n, Math.ceil(l.end * n)));
  const region = s.data.slice(a, b);
  if (l.reverse) region.reverse();
  if (!l.loop || region.length < 8) return region;
  // Überblendung: höchstens ein Viertel des Ausschnitts, höchstens 30 ms
  const xf = Math.max(2, Math.min(Math.floor(region.length / 4), Math.round(s.rate * 0.03)));
  const len = region.length - xf;
  const out = region.slice(0, len);
  for (let i = 0; i < xf; i++) {
    const w = (i + 0.5) / xf;
    out[i] = region[i] * Math.sqrt(w) + region[len + i] * Math.sqrt(1 - w);
  }
  return out;
}

/** Wert zwischen zwei Samples (4-Punkt-Hermite: weich, ohne Treppenstufen beim Umstimmen). */
function hermite(buf: Float32Array, pos: number, wrap: boolean): number {
  const n = buf.length;
  const i = Math.floor(pos);
  const t = pos - i;
  const at = (k: number) => {
    if (wrap) return buf[((k % n) + n) % n];
    return k < 0 || k >= n ? 0 : buf[k];
  };
  const y0 = at(i - 1);
  const y1 = at(i);
  const y2 = at(i + 1);
  const y3 = at(i + 2);
  const c1 = 0.5 * (y2 - y0);
  const c2 = y0 - 2.5 * y1 + 2 * y2 - 0.5 * y3;
  const c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
  return ((c3 * t + c2) * t + c1) * t + y1;
}

/** Abspieldauer des Ausschnitts in Sekunden (ohne Schleife, ohne Tonhöhenkurve). */
export function regionSeconds(l: SampleLayer, s: SampleData): number {
  return ((l.end - l.start) * s.data.length) / s.rate / Math.pow(2, l.detune / 12);
}

/**
 * Sample-Quelle für die Render-Schleife. freq(tl) / ref ist der Geschwindigkeitsfaktor, wenn
 * die Ebene der Tonhöhe folgt.
 */
export function sampleVoice(
  l: SampleLayer,
  s: SampleData,
  sr: number,
  freq: (tl: number) => number,
  ref: number,
): (tl: number) => number {
  const buf = sampleRegion(l, s);
  const base = (s.rate / sr) * Math.pow(2, l.detune / 12);
  let pos = 0;
  return (tl) => {
    if (!l.loop && pos >= buf.length) return 0;
    const x = hermite(buf, pos, l.loop);
    pos += l.trackPitch ? base * (freq(tl) / ref) : base;
    if (l.loop && pos >= buf.length) pos -= buf.length * Math.floor(pos / buf.length);
    return x;
  };
}
