/**
 * Grundrezepte der Geräusch-Kategorien (Etappe 5): Schritte, Tür, Wind, Regen, Feuer, Wasser,
 * Motor, Schuss, Glas – sowie mehrschichtige Explosion und Einschlag für „Realistic“.
 *
 * Realistisch wird es durch Schichten: ein kurzer heller Anteil (Knall, Klick), ein Körper
 * (tiefer Ton, angeschlagenes Material) und ein Nachklang (Rauschen, Streu-Ereignisse).
 * Retro-Fassungen kommen mit den Konsolen-Grenzen aus: höchstens 4 Kanäle aus Rechteck,
 * Dreieck und 8-Bit-Rauschen; Bewegung entsteht dort über Vibrato und „Follows pitch“.
 * Schleifen (Wind, Regen, Feuer, Motor …) sind so lang, dass gleichmäßige Töne genau aufgehen.
 */
import { env, modal, noise, pitch, scatter, tone, type Base } from './kit';
import type { CategoryId } from './recipe';

/** Grundrezepte je Kategorie und Variante ('' = Kategorie ohne Varianten). */
export type VariantTable = Partial<Record<CategoryId, Record<string, Base>>>;

const loop = (length: number): Partial<Base> => ({ loop: true, length, attack: 0.001, sustain: 0.9 });

export const WORLD_REAL: VariantTable = {
  explosion: {
    '': {
      length: 2.2, attack: 0.004, sustain: 0.05, pitch: { start: 70, end: 28 },
      layers: [
        noise('white', 0.7, { hp: 1200, env: env(0.12) }), // Knall
        tone('sine', 0.9, 0.5, 0, { env: env(0.9) }), // Druckwelle (folgt der fallenden Haupt-Tonhöhe)
        noise('pink', 1, { lp: 450, env: env(2.2, { attack: 0.01, sustain: 0.08 }) }), // Grollen
        scatter('tick', 0.35, 1400, 40, { densityEnd: 1.5, decay: 0.012, spread: 1, env: env(1.6, { delay: 0.12, attack: 0.05 }) }), // Trümmer
      ],
      filter: { cutoff: 9000, cutoffEnd: 700 }, drive: 0.4, space: 0.35,
    },
  },
  hit: {
    '': {
      length: 0.25, attack: 0.001, pitch: { start: 150, end: 55 },
      layers: [
        tone('sine', 0.85, 0.5, 0, { env: env(0.22) }),
        noise('white', 0.6, { lp: 3500, env: env(0.04) }),
        modal('membrane', 0.35, 95, 0.25, 0.3),
      ],
      drive: 0.3, space: 0.1,
    },
  },
  footsteps: {
    concrete: {
      length: 0.2, pitch: { start: 110, end: 60 },
      layers: [
        noise('white', 0.8, { lp: 3000, hp: 200, env: env(0.07) }), // Ferse
        noise('white', 0.45, { lp: 4500, hp: 400, env: env(0.06, { delay: 0.05 }) }), // Ballen
        tone('sine', 0.45, 0.5, 0, { env: env(0.06) }), // dumpfer Körper
      ],
      space: 0.12,
    },
    wood: {
      length: 0.3,
      layers: [
        modal('wood', 0.7, 170, 0.12, 0.35),
        modal('wood', 0.4, 205, 0.1, 0.4, { env: env(0.2, { delay: 0.05, attack: 0.0005, sustain: 0.9 }) }),
        noise('white', 0.3, { lp: 3000, env: env(0.03) }),
      ],
      space: 0.15,
    },
    gravel: {
      length: 0.25,
      layers: [
        scatter('tick', 0.8, 2200, 320, { densityEnd: 60, decay: 0.004, spread: 1.1, env: env(0.2, { attack: 0.005 }) }),
        noise('pink', 0.35, { lp: 900, env: env(0.08) }),
        scatter('tick', 0.5, 3000, 200, { densityEnd: 40, decay: 0.004, spread: 1, env: env(0.15, { delay: 0.06 }) }),
      ],
      space: 0.1,
    },
    grass: {
      length: 0.25,
      layers: [
        noise('pink', 0.6, { hp: 900, lp: 6000, env: env(0.22, { attack: 0.03, sustain: 0.15 }) }),
        scatter('tick', 0.35, 4500, 150, { densityEnd: 50, decay: 0.003, spread: 0.7, env: env(0.2, { attack: 0.02 }) }),
      ],
    },
    metal: {
      length: 0.45, pitch: { start: 90, end: 60 },
      layers: [
        modal('metal', 0.5, 330, 0.35, 0.55),
        noise('white', 0.4, { hp: 1500, env: env(0.025) }),
        tone('sine', 0.4, 0.5, 0, { env: env(0.06) }),
      ],
      space: 0.2,
    },
    snow: {
      length: 0.26,
      layers: [
        scatter('tick', 0.75, 1100, 380, { densityEnd: 120, decay: 0.007, spread: 0.6, env: env(0.24, { attack: 0.03, sustain: 0.2 }) }),
        noise('pink', 0.45, { lp: 1400, env: env(0.2, { attack: 0.03 }) }),
      ],
    },
  },
  door: {
    knock: {
      length: 0.8,
      layers: [0, 0.2, 0.4].flatMap((d) => [
        modal('wood', 0.7, 140, 0.14, 0.4, { env: env(0.3, { delay: d, attack: 0.0005, sustain: 0.9 }) }),
        noise('white', 0.3, { lp: 2500, env: env(0.02, { delay: d }) }),
      ]),
      space: 0.25,
    },
    slam: {
      length: 0.8,
      layers: [
        noise('pink', 0.9, { lp: 900, env: env(0.3) }),
        tone('sine', 0.7, 0.5, 0, { env: env(0.3), pitch: pitch(65, 38) }),
        modal('wood', 0.5, 110, 0.45, 0.3),
        modal('metal', 0.2, 1200, 0.15, 0.6, { env: env(0.3, { delay: 0.015, attack: 0.0005, sustain: 0.9 }) }), // Schloss
        scatter('tick', 0.25, 1800, 70, { densityEnd: 3, decay: 0.01, spread: 0.5, env: env(0.35, { delay: 0.03 }) }), // Klappern
      ],
      drive: 0.2, space: 0.35,
    },
    creak: {
      length: 1.3,
      layers: [
        // Haften und Rutschen der Angel: ein fast gleichmäßiger Takt von Knacksern, der schneller wird
        scatter('tick', 0.9, pitch(700, 980), 30, { densityEnd: 70, decay: 0.012, spread: 0.04, regular: 0.85, env: env(1.3, { attack: 0.15, sustain: 0.6 }) }),
        scatter('tick', 0.4, pitch(1500, 1900), 15, { densityEnd: 35, decay: 0.008, spread: 0.05, regular: 0.7, env: env(1.3, { attack: 0.2, sustain: 0.5 }) }),
      ],
      space: 0.2,
    },
  },
  wind: {
    '': {
      ...loop(4),
      layers: [noise('pink', 0.9), noise('white', 0.12, { hp: 2500 })],
      filter: { type: 'bandpass', cutoff: 650, resonance: 0.5 },
      motion: { shape: 'gusts', rate: 0.4, filter: 1.5, level: 0.65 },
      space: 0.15,
    },
  },
  rain: {
    '': {
      ...loop(3),
      layers: [
        noise('pink', 0.4, { hp: 500, lp: 9000 }),
        scatter('tick', 0.6, 3200, 160, { decay: 0.005, spread: 1.2 }),
        scatter('drop', 0.25, 1600, 8, { decay: 0.03, spread: 0.5 }),
      ],
      motion: { shape: 'gusts', rate: 0.3, level: 0.15 },
      space: 0.2,
    },
  },
  fire: {
    '': {
      ...loop(3),
      layers: [
        noise('pink', 0.7, { lp: 420 }), // Fauchen
        scatter('tick', 0.9, 2800, 14, { decay: 0.004, spread: 1.5 }), // Knistern
        scatter('tick', 0.7, 900, 3, { decay: 0.02, spread: 0.6 }), // Knacken von Holz
        noise('white', 0.08, { hp: 3000 }),
      ],
      motion: { shape: 'gusts', rate: 0.9, level: 0.45 },
      space: 0.1,
    },
  },
  water: {
    bubbles: {
      ...loop(3),
      layers: [scatter('drop', 0.9, 550, 12, { decay: 0.06, spread: 0.9 }), noise('pink', 0.15, { lp: 700 })],
      space: 0.2,
    },
    splash: {
      length: 0.9, pitch: { start: 140, end: 60 },
      layers: [
        noise('white', 0.9, { lp: 6000, hp: 250, env: env(0.45, { attack: 0.006, sustain: 0.05 }) }),
        scatter('drop', 0.6, 1000, 70, { densityEnd: 4, decay: 0.035, spread: 1, env: env(0.85, { delay: 0.03 }) }),
        tone('sine', 0.45, 0.5, 0, { env: env(0.12) }),
      ],
      space: 0.2,
    },
    stream: {
      ...loop(4),
      layers: [noise('pink', 0.45, { hp: 300, lp: 3500 }), scatter('drop', 0.5, 900, 45, { decay: 0.025, spread: 1 })],
      motion: { shape: 'gusts', rate: 1.2, level: 0.25 },
      space: 0.1,
    },
  },
  engine: {
    '': {
      ...loop(2), pitch: { start: 46 },
      layers: [
        tone('sawtooth', 0.6),
        scatter('tick', 0.9, 260, 46, { regular: 1, decay: 0.02, spread: 0.15 }), // Auspuffstöße im Takt
        tone('square', 0.25, 0.3, -12),
        noise('pink', 0.15, { lp: 1200 }),
      ],
      filter: { cutoff: 1000, resonance: 0.2 }, drive: 0.45,
    },
  },
  gunshot: {
    '': {
      length: 0.4, pitch: { start: 120, end: 45 },
      layers: [
        noise('white', 1, { hp: 900, env: env(0.05) }),
        noise('pink', 0.8, { lp: 1800, env: env(0.3) }),
        tone('sine', 0.7, 0.5, 0, { env: env(0.2) }),
      ],
      drive: 0.5, echo: { time: 0.19, feedback: 0.3, mix: 0.3 }, space: 0.35,
    },
  },
  glass: {
    break: {
      length: 1.1,
      layers: [
        noise('white', 0.8, { hp: 2500, env: env(0.06) }),
        modal('glass', 0.45, 1700, 0.5, 0.7, { env: env(1, { attack: 0.0005, sustain: 0.9 }) }),
        scatter('ping', 0.7, 3300, 130, { densityEnd: 6, decay: 0.07, spread: 0.8, env: env(1.05, { delay: 0.015 }) }), // Scherben
        scatter('tick', 0.3, 5500, 80, { densityEnd: 4, decay: 0.004, spread: 0.6, env: env(0.7) }),
      ],
      space: 0.25,
    },
    clink: {
      length: 1.2,
      layers: [modal('glass', 0.8, 2100, 1, 0.6, { env: env(1.2, { attack: 0.0005, sustain: 0.9 }) }), noise('white', 0.25, { hp: 4000, env: env(0.012) })],
      space: 0.2,
    },
  },
};

const LFSR = 'lfsr' as const;

export const WORLD_RETRO: VariantTable = {
  footsteps: {
    concrete: { length: 0.15, layers: [noise(LFSR, 0.8, { rate: 5000, env: env(0.06) }), noise(LFSR, 0.5, { rate: 7000, env: env(0.05, { delay: 0.08 }) })], bitDepth: 5 },
    wood: {
      length: 0.15,
      layers: [
        tone('triangle', 0.7, 0.5, 0, { env: env(0.06), pitch: pitch(180, 120) }),
        noise(LFSR, 0.4, { rate: 4000, env: env(0.03) }),
        tone('triangle', 0.5, 0.5, 0, { env: env(0.05, { delay: 0.08 }), pitch: pitch(200, 140) }),
      ],
      bitDepth: 5,
    },
    gravel: { length: 0.2, layers: [noise(LFSR, 0.8, { rate: 14000, env: env(0.12) }), noise(LFSR, 0.5, { rate: 9000, env: env(0.1, { delay: 0.07 }) })], bitDepth: 5 },
    grass: { length: 0.18, layers: [noise(LFSR, 0.6, { rate: 20000, env: env(0.16, { attack: 0.02 }) })], bitDepth: 5 },
    metal: {
      length: 0.2,
      layers: [
        tone('square', 0.5, 0.125, 0, { env: env(0.1), pitch: pitch(700, 650) }),
        noise(LFSR, 0.5, { rate: 9000, env: env(0.04) }),
        tone('square', 0.35, 0.125, 0, { env: env(0.08, { delay: 0.08 }), pitch: pitch(900) }),
      ],
      bitDepth: 5,
    },
    snow: { length: 0.2, layers: [noise(LFSR, 0.7, { rate: 2500, env: env(0.18, { attack: 0.02 }) })], bitDepth: 5 },
  },
  door: {
    knock: {
      length: 0.5,
      layers: [
        ...[0, 0.18, 0.36].map((d) => tone('triangle', 0.8, 0.5, 0, { env: env(0.07, { delay: d }), pitch: pitch(140, 90) })),
        noise(LFSR, 0.4, { rate: 3000, env: env(0.03) }),
      ],
      bitDepth: 5,
    },
    slam: {
      length: 0.35,
      layers: [
        noise(LFSR, 0.9, { rate: 2500, track: true, env: env(0.3), pitch: pitch(600, 150) }),
        tone('triangle', 0.8, 0.5, 0, { env: env(0.25), pitch: pitch(90, 40) }),
        noise(LFSR, 0.3, { rate: 9000, env: env(0.12, { delay: 0.04 }) }),
      ],
      bitDepth: 5,
    },
    creak: {
      length: 0.9, attack: 0.08, sustain: 0.6, pitch: { start: 120, end: 150, vibratoDepth: 2, vibratoRate: 9 },
      layers: [tone('square', 0.6, 0.125), tone('square', 0.3, 0.25, 12)],
      bitDepth: 5,
    },
  },
  wind: {
    '': {
      ...loop(4), pitch: { start: 400, vibratoDepth: 7, vibratoRate: 0.5 },
      layers: [noise(LFSR, 0.8, { rate: 5000, track: true }), noise(LFSR, 0.3, { rate: 12000, track: true, pitch: pitch(400, 400, { vibratoDepth: 5, vibratoRate: 0.25 }) })],
      bitDepth: 6,
    },
  },
  rain: {
    '': {
      ...loop(3), pitch: { start: 400, vibratoDepth: 12, vibratoRate: 13 },
      layers: [noise(LFSR, 0.5, { rate: 22000, pitch: pitch(400) }), noise(LFSR, 0.35, { rate: 6000, track: true })],
      bitDepth: 6,
    },
  },
  fire: {
    '': {
      ...loop(3), pitch: { start: 400, vibratoDepth: 6, vibratoRate: 6 },
      layers: [noise(LFSR, 0.8, { rate: 2200, track: true }), noise(LFSR, 0.3, { rate: 15000, track: true, pitch: pitch(400, 400, { vibratoDepth: 12, vibratoRate: 17 }) })],
      bitDepth: 5,
    },
  },
  water: {
    bubbles: {
      ...loop(2), pitch: { start: 420, vibratoDepth: 8, vibratoRate: 10 },
      layers: [tone('triangle', 0.7), tone('square', 0.3, 0.125, 0, { pitch: pitch(650, 650, { vibratoDepth: 6, vibratoRate: 7 }) })],
      bitDepth: 6,
    },
    splash: {
      length: 0.6,
      layers: [
        noise(LFSR, 0.9, { rate: 12000, track: true, env: env(0.5), pitch: pitch(800, 200) }),
        tone('triangle', 0.5, 0.5, 0, { env: env(0.15), pitch: pitch(300, 700) }),
      ],
      bitDepth: 5,
    },
    stream: {
      ...loop(3), pitch: { start: 500, vibratoDepth: 9, vibratoRate: 12 },
      layers: [noise(LFSR, 0.5, { rate: 9000, pitch: pitch(500) }), tone('triangle', 0.3)],
      bitDepth: 6,
    },
  },
  engine: {
    '': {
      ...loop(1), pitch: { start: 50 },
      layers: [tone('square', 0.7, 0.125), tone('triangle', 0.5, 0.5, -12), noise(LFSR, 0.35, { rate: 1600 })],
      bitDepth: 5,
    },
  },
  gunshot: {
    '': {
      length: 0.4,
      layers: [
        noise(LFSR, 1, { rate: 16000, track: true, env: env(0.35), pitch: pitch(1600, 120) }),
        tone('square', 0.5, 0.5, 0, { env: env(0.12), pitch: pitch(220, 50) }),
      ],
      echo: { time: 0.12, feedback: 0.25, mix: 0.25 }, bitDepth: 4,
    },
  },
  glass: {
    break: {
      length: 0.5,
      layers: [
        noise(LFSR, 0.8, { rate: 30000, env: env(0.12) }),
        tone('square', 0.5, 0.125, 0, { env: env(0.4), pitch: pitch(2400, 2400, { jumpRatio: 1.5, jumpAt: 0.05 }) }),
        tone('triangle', 0.5, 0.5, 0, { env: env(0.3, { delay: 0.08 }), pitch: pitch(3200, 2900) }),
        tone('square', 0.3, 0.125, 0, { env: env(0.25, { delay: 0.16 }), pitch: pitch(2800) }),
      ],
      bitDepth: 5,
    },
    clink: {
      length: 0.5,
      layers: [tone('square', 0.6, 0.25, 0, { env: env(0.5), pitch: pitch(2100) }), tone('triangle', 0.4, 0.5, 0, { env: env(0.35), pitch: pitch(4200) })],
      bitDepth: 5,
    },
  },
};
