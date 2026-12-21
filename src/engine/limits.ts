// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Konsolen-Grenzen für den Retro-Modus: Der Klang verhält sich wie ein einfacher 8-Bit-Soundchip.
 *
 * - höchstens 4 Kanäle gleichzeitig (weitere Ebenen schweigen),
 * - nur Rechteck (Tastgrad 12,5/25/50 %), Dreieck und Schieberegister-Rauschen;
 *   Sinus klingt als Dreieck, Sägezahn als Rechteck, FM, Modal, Streu- und Sample-Ebenen schweigen,
 * - Lautstärke in 16 Stufen, Tonhöhe und Lautstärke ändern sich nur 60-mal pro Sekunde,
 * - kein Filter (auch nicht je Rauschebene), keine Sättigung, kein Hall, keine Bewegung
 *   (Echo, Bitcrush und Abtastrate bleiben erlaubt –
 *   Spiele haben Echos früher mit Wiederholungen nachgebaut).
 *
 * Hier steht auch, welche Ebenen tatsächlich klingen, und damit die Länge des Sounds.
 */
import { audibleLayers, layerEnvelope, type Layer, type Recipe, type Wave } from './recipe';
import { hasSample } from './samples';

export const CONSOLE = {
  channels: 4,
  /** Lautstärke 0 … 15 */
  volumeSteps: 15,
  /** Aktualisierungen pro Sekunde (ein Bild bei 60 Hz) */
  frameRate: 60,
  duties: [0.125, 0.25, 0.5] as readonly number[],
} as const;

export function consoleLimits(r: Recipe): boolean {
  return r.mode === 'retro' && r.limits;
}

export function consoleWave(w: Wave): 'square' | 'triangle' {
  return w === 'triangle' || w === 'sine' ? 'triangle' : 'square';
}

/** Tastgrad auf die drei Chip-Werte runden; 75 % klingt wie 25 %. */
export function consoleDuty(d: number): number {
  const x = d > 0.5 ? 1 - d : d;
  let best: number = CONSOLE.duties[0];
  for (const c of CONSOLE.duties) if (Math.abs(c - x) < Math.abs(best - x)) best = c;
  return best;
}

export interface LayerStatus {
  /** Ebene ist im fertigen Klang zu hören. */
  plays: boolean;
  /** Hinweis, was die Konsolen-Grenzen an der Ebene ändern (englisch, für die Oberfläche). */
  note: string | null;
}

/** Zustand jeder Ebene (nach Kennung): klingt sie, und was ändern die Grenzen? */
export function layerStatus(r: Recipe): Map<string, LayerStatus> {
  const audible = new Set(audibleLayers(r).map((l) => l.id));
  const limits = consoleLimits(r);
  const out = new Map<string, LayerStatus>();
  let channels = 0;
  for (const l of r.layers) {
    if (!audible.has(l.id)) {
      out.set(l.id, { plays: false, note: null });
      continue;
    }
    if (l.kind === 'sample' && !hasSample(l.sample)) {
      const note = l.sample
        ? `The recording “${l.name || 'unknown'}” is missing – choose the file again.`
        : 'No recording yet – choose a WAV, OGG or MP3 file.';
      out.set(l.id, { plays: false, note });
      continue;
    }
    if (!limits) {
      out.set(l.id, { plays: true, note: null });
      continue;
    }
    if (l.kind === 'fm' || l.kind === 'modal' || l.kind === 'scatter' || l.kind === 'sample') {
      const what =
        l.kind === 'fm' ? 'do FM' : l.kind === 'modal' ? 'do struck objects' : l.kind === 'scatter' ? 'scatter many small sounds' : 'play recordings';
      out.set(l.id, { plays: false, note: `An 8-bit sound chip can't ${what} – silent with console limits.` });
      continue;
    }
    if (channels >= CONSOLE.channels) {
      out.set(l.id, { plays: false, note: `Only ${CONSOLE.channels} channels – silent with console limits.` });
      continue;
    }
    channels++;
    let note: string | null = null;
    if (l.kind === 'tone') {
      if (l.wave === 'sine') note = 'Plays as triangle with console limits.';
      else if (l.wave === 'sawtooth') note = 'Plays as square with console limits.';
      else if (l.wave === 'square' && consoleDuty(l.duty) !== l.duty)
        note = `Pulse width rounded to ${consoleDuty(l.duty) * 100}% with console limits.`;
    } else if (l.color !== 'lfsr') {
      note = 'Plays as 8-bit noise with console limits.';
    } else if (l.lowpass < 20000 || l.highpass > 20) {
      note = 'The chip has no filter – low-pass and high-pass are off with console limits.';
    }
    out.set(l.id, { plays: true, note });
  }
  return out;
}

/** Ebenen, die im fertigen Klang zu hören sind (Stumm/Solo und Konsolen-Grenzen berücksichtigt). */
export function playingLayers(r: Recipe): Layer[] {
  const st = layerStatus(r);
  return r.layers.filter((l) => st.get(l.id)?.plays);
}

/** Belegte Kanäle unter Konsolen-Grenzen. */
export function channelsUsed(r: Recipe): number {
  return consoleLimits(r) ? playingLayers(r).length : 0;
}

/**
 * Länge des Klangs ohne Hallfahne: bis die letzte klingende Ebene verklungen ist.
 * Eine Schleife ist immer genau `length` lang (Hall und Echo laufen in den Anfang hinein).
 */
export function soundLength(r: Recipe): number {
  if (r.loop) return r.length;
  let end = 0;
  for (const l of playingLayers(r)) {
    const e = layerEnvelope(r, l);
    end = Math.max(end, e.delay + e.length);
  }
  return end > 0 ? end : r.length;
}
