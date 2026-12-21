// SPDX-License-Identifier: MIT OR GPL-3.0-only
/**
 * Ausgleich für den StereoPanner: Der macht Mono in der Mitte 3 dB leiser. So bleibt ein Sound in der Mitte
 * genau so laut wie in Blipworks, und auch ganz außen übersteuert kein Kanal.
 */
export const panGain = (pan: number) => 1 / Math.max(Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4));
