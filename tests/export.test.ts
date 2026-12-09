import { describe, expect, it } from 'vitest';
import { encodeAudio, exportSound } from '../src/app/encoders';
import {
  crc32,
  DEFAULT_EXPORT,
  encodePcmWav,
  estimateBytes,
  exportFileName,
  normalizeExportSettings,
  presetRecipe,
  renderForExport,
  safeFileName,
  serializeRecipe,
  variationRecipes,
  zipFiles,
  type ExportSettings,
} from '../src/engine';

const peakOf = (d: Float32Array) => d.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const str = (b: Uint8Array, from: number, n: number) => String.fromCharCode(...b.slice(from, from + n));

describe('Export-Einstellungen', () => {
  it('Unsinn wird zu gültigen Werten, null-Pegel bleibt „aus“', () => {
    expect(normalizeExportSettings(undefined)).toEqual(DEFAULT_EXPORT);
    const s = normalizeExportSettings({ format: 'flac', bits: 8, rate: 96000, peak: -2, variations: 7, recipe: 'ja' });
    expect(s).toEqual(DEFAULT_EXPORT);
    expect(normalizeExportSettings({ peak: null, format: 'mp3', variations: 5 })).toMatchObject({ peak: null, format: 'mp3', variations: 5 });
  });
});

describe('Pegel', () => {
  it('Spitzenpegel wie gewählt', () => {
    const r = presetRecipe('explosion', 'realistic');
    for (const db of [-0.1, -1, -6]) expect(peakOf(renderForExport(r, { rate: 44100, peak: db }))).toBeCloseTo(10 ** (db / 20), 3);
  });

  it('„aus“ lässt leise Sounds leise, begrenzt aber laute auf 0 dBFS', () => {
    const r = presetRecipe('coin', 'retro');
    const quiet = { ...r, layers: r.layers.map((l) => ({ ...l, level: l.level * 0.1 })) };
    const p = peakOf(renderForExport(quiet, { rate: 44100, peak: null }));
    expect(p).toBeGreaterThan(0.001);
    expect(p).toBeLessThan(0.5);
    expect(peakOf(renderForExport(r, { rate: 44100, peak: null }))).toBeLessThanOrEqual(1);
  });

  it('Abtastrate bestimmt die Länge', () => {
    const r = presetRecipe('jump', 'retro');
    const a = renderForExport(r, { rate: 22050, peak: -1 }).length;
    const b = renderForExport(r, { rate: 44100, peak: -1 }).length;
    expect(Math.abs(b - 2 * a)).toBeLessThan(4);
  });
});

describe('WAV', () => {
  it('16 Bit: Kopf und Werte', () => {
    const w = encodePcmWav(new Float32Array([0, 1, -1, 0.5]), 44100, 16);
    const v = new DataView(w.buffer);
    expect(str(w, 0, 4) + str(w, 8, 4)).toBe('RIFFWAVE');
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getUint32(40, true)).toBe(8);
    expect([0, 1, 2, 3].map((i) => v.getInt16(44 + i * 2, true))).toEqual([0, 32767, -32767, 16384]);
  });

  it('24 Bit: 3 Bytes je Sample, Vorzeichen richtig', () => {
    const w = encodePcmWav(new Float32Array([1, -0.5]), 48000, 24);
    const v = new DataView(w.buffer);
    expect(v.getUint16(32, true)).toBe(3);
    expect(v.getUint16(34, true)).toBe(24);
    expect(v.getUint32(28, true)).toBe(48000 * 3);
    expect(w.length).toBe(44 + 6);
    const s24 = (at: number) => (w[at] | (w[at + 1] << 8) | (w[at + 2] << 16)) << 8 >> 8;
    expect(s24(44)).toBe(8388607);
    expect(s24(47)).toBe(-4194303);
  });
});

describe('Varianten', () => {
  it('erste = Original, alle verschieden, wiederholbar', () => {
    const r = presetRecipe('laser', 'retro', 4);
    const vs = variationRecipes(r, 5);
    expect(vs).toHaveLength(5);
    expect(vs[0]).toBe(r);
    const json = vs.map((x) => serializeRecipe(x));
    expect(new Set(json).size).toBe(5);
    expect(variationRecipes(r, 5).map((x) => serializeRecipe(x))).toEqual(json);
    expect(vs.every((x) => x.name === r.name && x.mode === r.mode)).toBe(true);
  });

  it('„clear“ weicht stärker ab als „subtle“', () => {
    const r = presetRecipe('coin', 'realistic');
    const dist = (spread: 'subtle' | 'clear') =>
      variationRecipes(r, 6, spread)
        .slice(1)
        .reduce((n, x) => n + Math.abs(Math.log(x.pitch.start / r.pitch.start)), 0);
    expect(dist('clear')).toBeGreaterThan(dist('subtle'));
  });
});

describe('Dateinamen und Größe', () => {
  it('Windows-taugliche Namen, Varianten nummeriert', () => {
    expect(safeFileName('a/b:c*?.')).toBe('a_b_c_');
    expect(exportFileName('Coin 3', 'wav')).toBe('Coin 3.wav');
    expect(exportFileName('Coin 3', 'ogg', 1, 10)).toBe('Coin 3_02.ogg');
  });

  it('Schätzung: WAV genau, verlustbehaftet ungefähr', () => {
    const s: ExportSettings = { ...DEFAULT_EXPORT, bits: 24, rate: 48000 };
    expect(estimateBytes(1, s)).toBe(44 + 48000 * 3);
    expect(estimateBytes(1, { ...s, format: 'mp3' })).toBeLessThan(estimateBytes(1, s) / 5);
  });
});

describe('ZIP', () => {
  it('CRC-32 stimmt mit dem Standard überein', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('Aufbau: lokale Köpfe, Verzeichnis, Ende', () => {
    const files = [
      { name: 'a.txt', data: new TextEncoder().encode('hello') },
      { name: 'Ü b.wav', data: new Uint8Array([1, 2, 3]) },
    ];
    const z = zipFiles(files);
    const v = new DataView(z.buffer);
    expect(v.getUint32(0, true)).toBe(0x04034b50);
    expect(str(z, 30, 5)).toBe('a.txt');
    expect(str(z, 35, 5)).toBe('hello');
    const end = z.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
    const cd = v.getUint32(end + 16, true);
    expect(v.getUint32(cd, true)).toBe(0x02014b50);
    expect(v.getUint32(cd + 16, true)).toBe(crc32(files[0].data));
    // zweiter Eintrag zeigt auf seinen lokalen Kopf
    const second = cd + 46 + 5;
    expect(v.getUint32(v.getUint32(second + 42, true), true)).toBe(0x04034b50);
    expect(new TextDecoder().decode(z.slice(second + 46, second + 46 + v.getUint16(second + 28, true)))).toBe('Ü b.wav');
  });
});

describe('OGG und MP3', () => {
  const data = renderForExport(presetRecipe('coin', 'realistic'), { rate: 44100, peak: -1 });

  it('OGG Vorbis: gültige Seiten', async () => {
    const o = await encodeAudio(data, { ...DEFAULT_EXPORT, format: 'ogg' });
    expect(str(o, 0, 4)).toBe('OggS');
    expect(str(o, 29, 6)).toBe('vorbis');
    expect(o.length).toBeGreaterThan(1000);
  });

  it('MP3: Rahmenkopf, kleiner als WAV, Qualität ändert die Größe', async () => {
    const small = await encodeAudio(data, { ...DEFAULT_EXPORT, format: 'mp3', quality: 'small' });
    const high = await encodeAudio(data, { ...DEFAULT_EXPORT, format: 'mp3', quality: 'high' });
    const start = str(small, 0, 3) === 'ID3' ? -1 : 0;
    expect(start).toBe(0);
    expect(small[0]).toBe(0xff);
    expect(small[1] & 0xe0).toBe(0xe0);
    expect(small.length).toBeLessThan(encodePcmWav(data, 44100).length / 4);
    expect(high.length).toBeGreaterThan(small.length);
  });
});

describe('exportSound', () => {
  it('ein Sound → eine Datei', async () => {
    const f = await exportSound(presetRecipe('jump', 'retro'), DEFAULT_EXPORT);
    expect(f.name).toMatch(/\.wav$/);
    expect(f.type).toBe('audio/wav');
  });

  it('Varianten → ZIP mit nummerierten Dateien und Rezept', async () => {
    const steps: number[] = [];
    const f = await exportSound(presetRecipe('hit', 'retro'), { ...DEFAULT_EXPORT, variations: 3 }, (d) => steps.push(d));
    expect(f.name).toMatch(/\.zip$/);
    const text = new TextDecoder('latin1').decode(f.data);
    for (const n of ['_01.wav', '_02.wav', '_03.wav', '.blip']) expect(text).toContain(n);
    expect(steps).toEqual([0, 1, 2, 3]);
  });
});
