/**
 * „My sounds“: gespeicherte Sounds und Projekte. Reines TypeScript – die Ablage steckt hinter
 * `Disk` (im Programm IndexedDB, in Tests ein Ersatz im Arbeitsspeicher).
 * Jeder Sound ist ein eigener Datensatz, damit eine Änderung nie die ganze Bibliothek neu schreibt.
 */
import { categoryLabel, normalizeRecipe, variantLabel, type Recipe } from '../engine';
import { readAll, withStore } from './db';
import type { SoundStore } from './store';

export interface SavedSound {
  id: string;
  recipe: Recipe;
  /** Kennung des Projekts oder null (ohne Projekt). */
  project: string | null;
  created: number;
  updated: number;
}

export interface Project {
  id: string;
  name: string;
  created: number;
}

export interface LibraryState {
  sounds: readonly SavedSound[];
  projects: readonly Project[];
  /** false, wenn das Schreiben oder Lesen fehlgeschlagen ist – dann warnt die Oberfläche. */
  stored: boolean;
}

export type Shelf = 'sounds' | 'projects';

export interface Disk {
  /** null = Lesen fehlgeschlagen. */
  read: (shelf: Shelf) => Promise<unknown[] | null>;
  write: (shelf: Shelf, value: { id: string }) => Promise<boolean>;
  remove: (shelf: Shelf, id: string) => Promise<boolean>;
}

export const browserDisk: Disk = {
  read: readAll,
  write: (shelf, value) => withStore(shelf, 'readwrite', (st) => void st.put(value)),
  remove: (shelf, id) => withStore(shelf, 'readwrite', (st) => void st.delete(id)),
};

export const MAX_PROJECT_NAME = 60;
const SAVE_DELAY = 400;

const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_PROJECT_NAME).trim();
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export class Library {
  private state: LibraryState = { sounds: [], projects: [], stored: true };
  private readonly listeners = new Set<() => void>();
  /** Geänderte, noch nicht geschriebene Sounds. */
  private readonly dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly disk: Disk,
    private readonly now: () => number = Date.now,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  getState = (): LibraryState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private set(patch: Partial<LibraryState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  private async track(job: Promise<boolean>): Promise<void> {
    const ok = await job.catch(() => false);
    if (ok !== this.state.stored) this.set({ stored: ok });
  }

  /**
   * Beim Start einlesen. Was inzwischen schon gespeichert wurde, bleibt erhalten.
   * false = etwas war nicht lesbar; dann darf niemand „unbenutzte“ Daten aufräumen.
   */
  async load(): Promise<boolean> {
    const [rawSounds, rawProjects] = await Promise.all([this.disk.read('sounds'), this.disk.read('projects')]);
    if (!rawSounds || !rawProjects) {
      this.set({ stored: false });
      return false;
    }
    let complete = true;
    const projects = [...this.state.projects];
    for (const raw of rawProjects as Partial<Project>[]) {
      if (typeof raw?.id !== 'string' || typeof raw.name !== 'string') continue;
      if (!projects.some((p) => p.id === raw.id)) projects.push({ id: raw.id, name: raw.name, created: raw.created ?? 0 });
    }
    const sounds = [...this.state.sounds];
    for (const raw of rawSounds as Partial<SavedSound>[]) {
      if (typeof raw?.id !== 'string' || sounds.some((s) => s.id === raw.id)) continue;
      try {
        sounds.push({
          id: raw.id,
          recipe: normalizeRecipe(raw.recipe),
          project: projects.some((p) => p.id === raw.project) ? raw.project! : null,
          created: raw.created ?? 0,
          updated: raw.updated ?? 0,
        });
      } catch {
        // z. B. aus einer neueren Programmversion: liegen lassen, nicht löschen
        complete = false;
      }
    }
    this.set({ sounds, projects });
    return complete;
  }

  get(id: string | null): SavedSound | undefined {
    return id === null ? undefined : this.state.sounds.find((s) => s.id === id);
  }

  // ------------------------------------------------------------------ Sounds

  add(recipe: Recipe, project: string | null = null): SavedSound {
    const t = this.now();
    const s: SavedSound = { id: this.newId(), recipe, project: this.hasProject(project) ? project : null, created: t, updated: t };
    this.set({ sounds: [...this.state.sounds, s] });
    void this.track(this.disk.write('sounds', s));
    return s;
  }

  /** Neuer Stand eines Sounds; geschrieben wird gebündelt kurz danach. */
  update(id: string, recipe: Recipe): void {
    const old = this.get(id);
    if (!old || old.recipe === recipe || JSON.stringify(old.recipe) === JSON.stringify(recipe)) return;
    this.replace({ ...old, recipe, updated: this.now() });
    this.dirty.add(id);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), SAVE_DELAY);
  }

  rename(id: string, name: string): void {
    const s = this.get(id);
    if (s && name.trim()) this.update(id, normalizeRecipe({ ...s.recipe, name }));
  }

  move(id: string, project: string | null): void {
    const s = this.get(id);
    if (!s || s.project === project || (project !== null && !this.hasProject(project))) return;
    this.replace({ ...s, project });
    this.dirty.add(id);
    void this.flush();
  }

  remove(id: string): void {
    if (!this.get(id)) return;
    this.dirty.delete(id);
    this.set({ sounds: this.state.sounds.filter((s) => s.id !== id) });
    void this.track(this.disk.remove('sounds', id));
  }

  private replace(s: SavedSound): void {
    this.set({ sounds: this.state.sounds.map((x) => (x.id === s.id ? s : x)) });
  }

  /** Ausstehende Änderungen sofort schreiben (z. B. beim Schließen des Fensters). */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    const jobs = [...this.dirty].map((id) => this.get(id)).filter((s) => s !== undefined);
    this.dirty.clear();
    if (!jobs.length) return;
    const all = Promise.all(jobs.map((s) => this.disk.write('sounds', s))).then((r) => r.every(Boolean));
    await this.track(all);
  }

  // ------------------------------------------------------------------ Projekte

  private hasProject(id: string | null): boolean {
    return id !== null && this.state.projects.some((p) => p.id === id);
  }

  /** Verständliche Meldung, wenn der Name nicht geht; sonst ''. */
  projectNameError(name: string, except?: string): string {
    const n = cleanName(name);
    if (!n) return 'Please type a name.';
    if (this.state.projects.some((p) => p.id !== except && collator.compare(p.name, n) === 0)) return `There is already a project called “${n}”.`;
    return '';
  }

  addProject(name: string): Project {
    const p: Project = { id: this.newId(), name: cleanName(name), created: this.now() };
    this.set({ projects: [...this.state.projects, p] });
    void this.track(this.disk.write('projects', p));
    return p;
  }

  renameProject(id: string, name: string): void {
    const old = this.state.projects.find((p) => p.id === id);
    if (!old || !cleanName(name)) return;
    const p = { ...old, name: cleanName(name) };
    this.set({ projects: this.state.projects.map((x) => (x.id === id ? p : x)) });
    void this.track(this.disk.write('projects', p));
  }

  /** Löscht nur das Projekt; seine Sounds bleiben ohne Projekt erhalten. */
  removeProject(id: string): void {
    if (!this.hasProject(id)) return;
    for (const s of this.state.sounds) if (s.project === id) this.dirty.add(s.id);
    this.set({
      projects: this.state.projects.filter((p) => p.id !== id),
      sounds: this.state.sounds.map((s) => (s.project === id ? { ...s, project: null } : s)),
    });
    void this.flush().then(() => this.track(this.disk.remove('projects', id)));
  }
}

export interface SoundGroup {
  /** null = Sounds ohne Projekt. */
  project: Project | null;
  sounds: SavedSound[];
}

/**
 * Sounds nach Projekt gruppiert und natürlich sortiert (Coin 2 vor Coin 10), Projekte zuerst.
 * Mit Suchtext: jedes Wort muss in Name, Kategorie, Variante oder Projektname vorkommen;
 * Projekte ohne Treffer fallen weg.
 */
export function groupSounds(state: LibraryState, query = ''): SoundGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups: SoundGroup[] = [...state.projects]
    .sort((a, b) => collator.compare(a.name, b.name))
    .map((project) => ({ project, sounds: [] }));
  const loose: SoundGroup = { project: null, sounds: [] };
  for (const s of state.sounds) {
    const g = groups.find((x) => x.project!.id === s.project) ?? loose;
    const r = s.recipe;
    const text = [r.name, categoryLabel(r.category), r.variant && variantLabel(r.category, r.variant), g.project?.name].join(' ').toLowerCase();
    if (words.every((w) => text.includes(w))) g.sounds.push(s);
  }
  const all = [...groups, loose];
  for (const g of all) g.sounds.sort((a, b) => collator.compare(a.recipe.name, b.recipe.name) || a.created - b.created);
  return all.filter((g) => g.sounds.length > 0 || (g.project !== null && words.length === 0));
}

/**
 * Autosave: Jede Änderung am geöffneten Sound landet in seinem Bibliothekseintrag.
 * Erst nach `load()` verbinden. Verweist die letzte Sitzung auf einen gelöschten Sound,
 * wird die Verbindung gelöst.
 */
export function connectAutosave(store: SoundStore, library: Library): () => void {
  const sync = () => {
    const id = store.saved;
    if (id === null) return;
    if (library.get(id)) library.update(id, store.getState().recipe);
    else store.unlink(id);
  };
  sync();
  return store.subscribe(sync);
}
