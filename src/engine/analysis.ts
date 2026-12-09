/** Messwerkzeuge für Tests und Anzeige (Wellenform, Pegel). */

export function peak(s: Float32Array, from = 0, to = s.length): number {
  let p = 0;
  for (let i = from; i < to; i++) {
    const a = Math.abs(s[i]);
    if (a > p) p = a;
  }
  return p;
}

export function rms(s: Float32Array, from = 0, to = s.length): number {
  if (to <= from) return 0;
  let sum = 0;
  for (let i = from; i < to; i++) sum += s[i] * s[i];
  return Math.sqrt(sum / (to - from));
}

/** Nulldurchgänge pro Sekunde – grobes Maß für Tonhöhe bzw. Helligkeit. */
export function zeroCrossingRate(s: Float32Array, sampleRate: number, from = 0, to = s.length): number {
  let n = 0;
  for (let i = Math.max(1, from); i < to; i++) {
    if ((s[i - 1] < 0 && s[i] >= 0) || (s[i - 1] >= 0 && s[i] < 0)) n++;
  }
  return (n / Math.max(1, to - from)) * sampleRate;
}

/** Größter Ausschlag je Abschnitt – Grundlage der Wellenform-Anzeige. */
export function waveformPeaks(s: Float32Array, buckets: number): number[] {
  const out: number[] = [];
  const step = s.length / buckets;
  for (let b = 0; b < buckets; b++) {
    out.push(peak(s, Math.floor(b * step), Math.max(Math.floor(b * step) + 1, Math.floor((b + 1) * step))));
  }
  return out;
}

/** SVG-Pfad (gespiegelt um die Mittellinie) für eine Anzeige der Größe width × height. */
export function waveformPath(s: Float32Array, width: number, height: number, buckets = 200): string {
  const peaks = waveformPeaks(s, buckets);
  const max = Math.max(1e-6, ...peaks);
  const mid = height / 2;
  const amp = mid * 0.92;
  const x = (i: number) => ((i * width) / (buckets - 1)).toFixed(1);
  let d = `M0 ${mid}`;
  for (let i = 0; i < buckets; i++) d += ` L${x(i)} ${(mid - (peaks[i] / max) * amp).toFixed(1)}`;
  for (let i = buckets - 1; i >= 0; i--) d += ` L${x(i)} ${(mid + (peaks[i] / max) * amp).toFixed(1)}`;
  return d + ' Z';
}

export function countDistinct(s: Float32Array, from = 0, to = s.length): number {
  const set = new Set<number>();
  for (let i = from; i < to; i++) set.add(s[i]);
  return set.size;
}
