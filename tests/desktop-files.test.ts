// @ts-ignore -- tsconfig kennt bewusst nur Browser-Typen
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// Dateiarbeit der Desktop-Hülle (desktop/lib/files.cjs) – reines Node, ohne Electron.
// @ts-ignore
const fs = await import('node:fs');
// @ts-ignore
const os = await import('node:os');
// @ts-ignore
const path = await import('node:path');
const lib = createRequire(import.meta.url)('../desktop/lib/files.cjs');

let dir = '';
let game = '';
const book = () => new lib.ProjectFolders(path.join(dir, 'folders.json'));
const file = (name: string, ...bytes: number[]) => ({ name, data: new Uint8Array(bytes) });
const read = (name: string) => [...fs.readFileSync(path.join(game, name))];

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'blipworks-unit-'));
  game = path.join(dir, 'game');
  fs.mkdirSync(game);
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('Dateinamen', () => {
  it('erlaubt nur reine Namen mit bekannter Endung', () => {
    for (const ok of ['Coin 01.wav', 'Tür_02.ogg', 'Pack.zip', 'Laser.BLIP']) expect(lib.isSafeName(ok), ok).toBe(true);
    for (const bad of ['../x.wav', 'a/b.wav', 'a\\b.wav', 'C:x.wav', '.wav', 'run.exe', 'coin', '', 7, null]) expect(lib.isSafeName(bad), String(bad)).toBe(false);
  });
});

describe('Exportordner je Projekt', () => {
  it('schreibt Dateien und merkt sich den Ordner über einen Neustart', () => {
    const b = book();
    b.set('p', game);
    expect(b.write('p', 'coin', [file('Coin_01.wav', 1), file('Coin_02.wav', 2)], false)).toEqual({ dir: game });
    expect(read('Coin_02.wav')).toEqual([2]);
    expect(book().list()).toEqual({ p: game });
  });

  it('erneuert eigene Dateien ohne Nachfrage, auch nach einem Neustart', () => {
    const b = book();
    b.set('p', game);
    b.write('p', 'coin', [file('Coin.wav', 1)], false);
    expect(book().write('p', 'coin', [file('Coin.wav', 9)], false)).toEqual({ dir: game });
    expect(read('Coin.wav')).toEqual([9]);
  });

  it('meldet fremde Dateien und schreibt dann gar nichts', () => {
    fs.writeFileSync(path.join(game, 'Coin_02.wav'), 'fremd');
    const b = book();
    b.set('p', game);
    expect(b.write('p', 'coin', [file('Coin_01.wav', 1), file('Coin_02.wav', 2)], false)).toEqual({ conflicts: ['Coin_02.wav'] });
    expect(fs.readdirSync(game)).toEqual(['Coin_02.wav']);
    expect(fs.readFileSync(path.join(game, 'Coin_02.wav'), 'utf8')).toBe('fremd');
  });

  it('schützt die Dateien anderer Sounds, bis Ersetzen bestätigt ist', () => {
    const b = book();
    b.set('p', game);
    b.write('p', 'a', [file('Hit.wav', 1)], false);
    expect(b.write('p', 'b', [file('Hit.wav', 2)], false)).toEqual({ conflicts: ['Hit.wav'] });
    expect(b.write('p', 'b', [file('Hit.wav', 2)], true)).toEqual({ dir: game });
    expect(b.write('p', 'a', [file('Hit.wav', 3)], false)).toEqual({ conflicts: ['Hit.wav'] });
  });

  it('meldet einen verschwundenen Ordner und legt ihn nicht neu an', () => {
    const b = book();
    b.set('p', game);
    fs.rmdirSync(game);
    expect(b.write('p', 'a', [file('Hit.wav', 1)], false)).toEqual({ missing: game });
    expect(fs.existsSync(game)).toBe(false);
  });

  it('lehnt Pfade im Namen und Projekte ohne Ordner ab', () => {
    const b = book();
    expect(() => b.write('p', 'a', [file('Hit.wav', 1)], true)).toThrow();
    b.set('p', game);
    expect(() => b.write('p', 'a', [file('../Hit.wav', 1)], true)).toThrow();
    expect(() => b.write('__proto__', 'a', [file('Hit.wav', 1)], true)).toThrow();
  });

  it('vergisst den Ordner, lässt die Dateien aber liegen', () => {
    const b = book();
    b.set('p', game);
    b.write('p', 'a', [file('Hit.wav', 1)], false);
    b.forget('p');
    expect(book().list()).toEqual({});
    expect(read('Hit.wav')).toEqual([1]);
  });

  it('startet mit kaputter Ablage leer', () => {
    fs.writeFileSync(path.join(dir, 'folders.json'), '{"p":');
    expect(book().list()).toEqual({});
  });
});

describe('Fensterposition', () => {
  const screen = [{ x: 0, y: 0, width: 1920, height: 1040 }];
  const min = { width: 960, height: 640 };
  it('übernimmt eine sichtbare Position und hält die Mindestgröße ein', () => {
    expect(lib.fitBounds({ x: 100, y: 50, width: 500, height: 900 }, screen, min)).toEqual({ x: 100, y: 50, width: 960, height: 900 });
  });
  it('verwirft Positionen auf einem abgesteckten Bildschirm und Unsinn', () => {
    expect(lib.fitBounds({ x: 2500, y: 50, width: 1200, height: 800 }, screen, min)).toBeNull();
    expect(lib.fitBounds({ x: 0, y: 1035, width: 1200, height: 800 }, screen, min)).toBeNull();
    expect(lib.fitBounds({ x: 'a' }, screen, min)).toBeNull();
    expect(lib.fitBounds(undefined, screen, min)).toBeNull();
  });
});
