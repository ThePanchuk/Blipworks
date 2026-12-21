import { describe, expect, it } from 'vitest';
import { connectAutosave, groupSounds, Library, type Disk, type Shelf } from '../src/app/library';
import { SoundStore } from '../src/app/store';
import { presetRecipe } from '../src/engine';

/** Ablage im Arbeitsspeicher; `fail` lässt alles scheitern. */
function memoryDisk() {
  const data: Record<Shelf, Map<string, unknown>> = { sounds: new Map(), projects: new Map() };
  const disk: Disk & { data: typeof data; fail: boolean } = {
    data,
    fail: false,
    read: async (s) => (disk.fail ? null : [...data[s].values()].map((x) => structuredClone(x))),
    write: async (s, v) => (disk.fail ? false : (data[s].set(v.id, structuredClone(v)), true)),
    remove: async (s, id) => (disk.fail ? false : (data[s].delete(id), true)),
  };
  return disk;
}
function setup(disk = memoryDisk()) {
  let n = 0;
  let seed = 100;
  const lib = new Library(disk, () => ++n, () => `id${++n}`);
  const store = new SoundStore({}, () => ++seed);
  connectAutosave(store, lib);
  const save = (project: string | null = null) => {
    const s = lib.add(store.getState().recipe, project);
    store.link(s.id);
    return s.id;
  };
  return { disk, lib, store, save };
}
const named = (name: string) => ({ ...presetRecipe('coin', 'retro'), name });

describe('Autosave', () => {
  it('Änderungen landen im Eintrag, Generate und Datei-Öffnen überschreiben ihn nicht', () => {
    const { lib, store, save } = setup();
    const id = save();
    store.rename('Mine');
    store.mutate();
    const kept = store.getState().recipe;
    expect(lib.get(id)?.recipe).toBe(kept);
    store.generate();
    expect(store.saved).toBeNull();
    store.load(presetRecipe('laser', 'retro'));
    expect(store.saved).toBeNull();
    expect(lib.get(id)?.recipe).toBe(kept);
  });

  it('Rückgängig kennt den zugehörigen Eintrag', () => {
    const { lib, store, save } = setup();
    store.edit((d) => void (d.length = 0.3));
    const id = save();
    store.undo(); // auch ein Stand von vor dem Speichern gehört zum selben Sound
    expect(store.saved).toBe(id);
    expect(lib.get(id)?.recipe).toBe(store.getState().recipe);
    store.redo();
    store.generate();
    store.undo();
    expect(store.saved).toBe(id);
    expect(lib.get(id)?.recipe.length).toBeCloseTo(0.3);
  });

  it('öffnen verbindet, löschen trennt (auch im Verlauf)', () => {
    const { lib, store, save } = setup();
    const a = save();
    store.generate();
    const b = save();
    store.openSaved(lib.get(a)!.recipe, a);
    expect(store.saved).toBe(a);
    lib.remove(b);
    store.unlink(b);
    store.undo();
    expect(store.saved).toBeNull();
    expect(lib.getState().sounds.map((s) => s.id)).toEqual([a]);
  });

  it('Verweis der letzten Sitzung auf einen gelöschten Sound wird gelöst', () => {
    const lib = new Library(memoryDisk());
    const store = new SoundStore({ saved: 'weg' });
    connectAutosave(store, lib);
    expect(store.saved).toBeNull();
  });
});

describe('Ablage', () => {
  it('übersteht einen Neustart samt Projekt und gebündelten Änderungen', async () => {
    const { disk, lib, store, save } = setup();
    const p = lib.addProject('  Space   game ');
    const id = save(p.id);
    store.rename('Pickup');
    await lib.flush();
    const again = new Library(disk);
    expect(await again.load()).toBe(true);
    expect(again.getState().projects[0].name).toBe('Space game');
    expect(again.get(id)).toMatchObject({ project: p.id, recipe: { name: 'Pickup' } });
  });

  it('Lese- und Schreibfehler werden gemeldet, unlesbare Einträge nicht gelöscht', async () => {
    const { disk, lib } = setup();
    disk.data.sounds.set('neu', { id: 'neu', recipe: { v: 999 } });
    expect(await lib.load()).toBe(false);
    expect(disk.data.sounds.has('neu')).toBe(true);
    disk.fail = true;
    expect(await lib.load()).toBe(false);
    expect(lib.getState().stored).toBe(false);
  });

  it('Projekt löschen behält die Sounds', async () => {
    const { disk, lib, save } = setup();
    const p = lib.addProject('A');
    const id = save(p.id);
    lib.removeProject(p.id);
    await new Promise((r) => setTimeout(r, 5));
    expect(lib.get(id)?.project).toBeNull();
    expect(disk.data.sounds.get(id)).toMatchObject({ project: null });
    expect(disk.data.projects.size).toBe(0);
  });

  it('Projektnamen: leer und doppelt gehen nicht', () => {
    const { lib } = setup();
    const p = lib.addProject('Game');
    expect(lib.projectNameError('  ')).not.toBe('');
    expect(lib.projectNameError('game')).toMatch(/already/);
    expect(lib.projectNameError('game', p.id)).toBe('');
  });
});

describe('Gruppieren und Suchen', () => {
  it('natürlich sortiert, Projekte zuerst, Suche über Name, Kategorie und Projekt', () => {
    const { lib } = setup();
    const p = lib.addProject('Space');
    lib.addProject('Empty');
    lib.add(named('Coin 10'));
    lib.add(named('Coin 2'));
    lib.add({ ...presetRecipe('laser', 'retro'), name: 'Zap' }, p.id);
    const names = (q = '') => groupSounds(lib.getState(), q).map((g) => [g.project?.name ?? '-', ...g.sounds.map((s) => s.recipe.name)]);
    expect(names()).toEqual([['Empty'], ['Space', 'Zap'], ['-', 'Coin 2', 'Coin 10']]);
    expect(names('laser')).toEqual([['Space', 'Zap']]);
    expect(names('space zap')).toEqual([['Space', 'Zap']]);
    expect(names('xyz')).toEqual([]);
  });
});
