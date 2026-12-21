/**
 * Zustand der Anwendung: aktuelles Rezept, Verlauf für Rückgängig/Wiederholen, gewählter Reiter.
 * Reines TypeScript ohne React – die Oberfläche hängt sich über subscribe/getState an
 * (useSyncExternalStore), Tests rufen die Methoden direkt auf.
 */
import {
  categoryLabel,
  cloneRecipe,
  freshSeed,
  generate,
  MAX_LAYERS,
  mutate,
  newLayer,
  normalizeRecipe,
  presetRecipe,
  regionSeconds,
  type CategoryId,
  type SampleData,
  type SampleLayer,
  type LayerKind,
  type Mode,
  type Recipe,
} from '../engine';

export type TabId = 'basics' | 'layers' | 'effects' | 'export';

/** Ein Schritt im Verlauf. */
export interface Step {
  recipe: Recipe;
  doc: number;
}

export interface AppState {
  recipe: Recipe;
  /** Laufende Nummer für Namen wie „Coin 07“. */
  counter: number;
  past: Step[];
  future: Step[];
  /**
   * Welcher Sound gerade bearbeitet wird: jeder neue oder geöffnete Sound bekommt eine eigene Nummer.
   * `links` verbindet sie mit Einträgen in „My sounds“ – so weiß auch Rückgängig, wohin ein
   * alter Stand gehört.
   */
  doc: number;
  links: Readonly<Record<number, string>>;
  tab: TabId;
  /** Gewählte Ebene im Layers-Reiter (Oberflächenzustand, nicht im Rückgängig-Verlauf). */
  layer: string | null;
}

const HISTORY_LIMIT = 100;

export function soundName(category: CategoryId, n: number): string {
  return `${categoryLabel(category)} ${String(n).padStart(2, '0')}`;
}

export class SoundStore {
  private state: AppState;
  private readonly listeners = new Set<() => void>();
  /** Gleicher Schlüssel hintereinander (z. B. ein Regler wird gezogen) = ein Rückgängig-Schritt. */
  private mergeKey: string | null = null;

  constructor(
    init: { recipe?: Recipe; counter?: number; saved?: string | null } = {},
    private readonly seeds: () => number = freshSeed,
  ) {
    const counter = init.counter ?? 1;
    const recipe = init.recipe ?? { ...presetRecipe('coin', 'retro'), name: soundName('coin', counter) };
    this.state = {
      recipe,
      counter,
      past: [],
      future: [],
      doc: 1,
      links: init.saved ? { 1: init.saved } : {},
      tab: 'basics',
      layer: recipe.layers[0]?.id ?? null,
    };
  }

  getState = (): AppState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  get canUndo(): boolean {
    return this.state.past.length > 0;
  }
  get canRedo(): boolean {
    return this.state.future.length > 0;
  }

  /** Oberfläche neu zeichnen lassen, ohne etwas zu ändern (z. B. wenn Aufnahmen geladen wurden). */
  touch(): void {
    this.set({});
  }

  private set(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    for (const l of this.listeners) l();
  }

  private step(): Step {
    return { recipe: this.state.recipe, doc: this.state.doc };
  }

  private commit(next: Recipe, mergeKey: string | null = null, extra: Partial<AppState> = {}): void {
    const merge = mergeKey !== null && mergeKey === this.mergeKey;
    this.mergeKey = mergeKey;
    this.set({
      ...extra,
      recipe: next,
      past: merge ? this.state.past : [...this.state.past, this.step()].slice(-HISTORY_LIMIT),
      future: [],
    });
  }

  /** Neuer Sound mit nächster laufender Nummer im Namen. */
  private fresh(r: Recipe): void {
    const n = this.state.counter + 1;
    this.commit({ ...r, name: soundName(r.category, n) }, null, { counter: n, doc: this.nextDoc() });
  }

  private nextDoc(): number {
    const { doc, past, future } = this.state;
    return Math.max(doc, ...past.map((s) => s.doc), ...future.map((s) => s.doc), ...Object.keys(this.state.links).map(Number)) + 1;
  }

  // ------------------------------------------------------------------ Verbindung zu „My sounds“

  /** Kennung des Bibliothekseintrags, zu dem der aktuelle Sound gehört, sonst null. */
  get saved(): string | null {
    return this.state.links[this.state.doc] ?? null;
  }

  /** Der aktuelle Sound wurde unter `id` gespeichert. */
  link(id: string): void {
    this.set({ links: { ...this.state.links, [this.state.doc]: id } });
  }

  /** Eintrag gelöscht: der Sound bleibt offen, gilt aber wieder als nicht gespeichert. */
  unlink(id: string): void {
    this.set({ links: Object.fromEntries(Object.entries(this.state.links).filter(([, v]) => v !== id)) });
  }

  /** Gespeicherten Sound öffnen (rückgängig machbar). */
  openSaved(recipe: Recipe, id: string): void {
    if (this.saved === id) return;
    const doc = this.nextDoc();
    this.commit(recipe, null, { doc, links: { ...this.state.links, [doc]: id } });
  }

  pickCategory(category: CategoryId): void {
    this.fresh(presetRecipe(category, this.state.recipe.mode));
  }

  /** Andere Variante der Kategorie (z. B. Untergrund bei Schritten): neues Grundrezept. */
  pickVariant(variant: string): void {
    const { category, mode } = this.state.recipe;
    if (variant === this.state.recipe.variant) return;
    this.fresh(presetRecipe(category, mode, 1, variant));
  }

  setMode(mode: Mode): void {
    const { category, variant } = this.state.recipe;
    if (mode === this.state.recipe.mode) return;
    this.fresh(presetRecipe(category, mode, 1, variant));
  }

  /** Grundrezept der aktuellen Kategorie (und Variante), ohne Zufall. */
  newSound(): void {
    const { category, mode, variant } = this.state.recipe;
    this.fresh(presetRecipe(category, mode, 1, variant));
  }

  generate(): void {
    const { category, mode, variant } = this.state.recipe;
    this.fresh(generate(category, mode, this.seeds(), variant));
  }

  /** Nahtlose Schleife an/aus (rückgängig machbar). */
  setLoop(on: boolean): void {
    this.edit((d) => {
      d.loop = on;
    });
  }

  mutate(): void {
    const r = this.state.recipe;
    this.commit({ ...mutate(r, this.seeds()), name: r.name });
  }

  /**
   * Ändert das Rezept über eine Arbeitskopie. Das Ergebnis wird normalisiert;
   * ändert sich dabei nichts, entsteht auch kein Rückgängig-Schritt.
   */
  edit(fn: (draft: Recipe) => void, mergeKey?: string): void {
    const draft = cloneRecipe(this.state.recipe);
    fn(draft);
    const next = normalizeRecipe(draft);
    if (JSON.stringify(next) === JSON.stringify(this.state.recipe)) return;
    this.commit(next, mergeKey ?? null);
  }

  /** Regler losgelassen: die nächste Änderung beginnt einen neuen Rückgängig-Schritt. */
  endGesture(): void {
    this.mergeKey = null;
  }

  rename(name: string): void {
    this.edit((d) => {
      d.name = name;
    });
  }

  /** Rezept aus einer Datei: ein neuer Sound, der nichts Gespeichertes überschreibt. */
  load(recipe: Recipe): void {
    this.commit(normalizeRecipe(recipe), null, { doc: this.nextDoc() });
  }

  /** Bearbeitetes Rezept aus dem JSON-Dialog: bleibt derselbe Sound. */
  replace(recipe: Recipe): void {
    this.commit(normalizeRecipe(recipe));
  }

  undo(): void {
    const { past, future } = this.state;
    if (!past.length) return;
    this.mergeKey = null;
    this.set({ ...past[past.length - 1], past: past.slice(0, -1), future: [this.step(), ...future] });
  }

  redo(): void {
    const { past, future } = this.state;
    if (!future.length) return;
    this.mergeKey = null;
    this.set({ ...future[0], past: [...past, this.step()], future: future.slice(1) });
  }

  /** Konsolen-Grenzen an/aus (wirken nur im Retro-Modus). */
  setLimits(on: boolean): void {
    this.edit((d) => void (d.limits = on));
  }

  setTab(tab: TabId): void {
    if (tab !== this.state.tab) this.set({ tab });
  }

  // ------------------------------------------------------------------ Ebenen

  /** Gewählte Ebene – fällt auf die erste zurück, wenn die gewählte nicht (mehr) existiert. */
  get selectedLayer(): string | null {
    const { layer, recipe } = this.state;
    return recipe.layers.some((l) => l.id === layer) ? layer : (recipe.layers[0]?.id ?? null);
  }

  selectLayer(id: string): void {
    if (id !== this.state.layer) this.set({ layer: id });
  }

  get canAddLayer(): boolean {
    return this.state.recipe.layers.length < MAX_LAYERS;
  }

  addLayer(kind: LayerKind): void {
    if (!this.canAddLayer) return;
    const used = new Set(this.state.recipe.layers.map((l) => l.id));
    const layer = newLayer(kind, this.state.recipe.mode, used);
    this.edit((d) => void d.layers.push(layer));
    this.set({ layer: layer.id });
  }

  /** Neue Sample-Ebene mit einer Aufnahme; die Hüllkurve deckt die ganze Aufnahme ab. */
  addSampleLayer(sample: SampleData): void {
    if (!this.canAddLayer) return;
    const used = new Set(this.state.recipe.layers.map((l) => l.id));
    const layer = newLayer('sample', this.state.recipe.mode, used) as SampleLayer;
    fitSample(layer, sample);
    this.edit((d) => void d.layers.push(layer));
    this.set({ layer: layer.id, tab: 'layers' });
  }

  /** Andere Aufnahme in eine vorhandene Sample-Ebene laden (Ausschnitt beginnt neu). */
  setLayerSample(id: string, sample: SampleData): void {
    this.edit((d) => {
      const l = d.layers.find((x) => x.id === id);
      if (l?.kind === 'sample') fitSample(l, sample);
    });
  }

  duplicateLayer(id: string): void {
    const r = this.state.recipe;
    const i = r.layers.findIndex((l) => l.id === id);
    if (i < 0 || !this.canAddLayer) return;
    const used = new Set(r.layers.map((l) => l.id));
    const fresh = newLayer('tone', r.mode, used).id;
    const copy = { ...structuredClone(r.layers[i]), id: fresh, solo: false };
    this.edit((d) => void d.layers.splice(i + 1, 0, copy));
    this.set({ layer: fresh });
  }

  /** Löscht eine Ebene; die letzte verbleibende bleibt immer stehen. */
  removeLayer(id: string): void {
    const layers = this.state.recipe.layers;
    const i = layers.findIndex((l) => l.id === id);
    if (i < 0 || layers.length <= 1) return;
    const next = layers[i + 1] ?? layers[i - 1];
    this.edit((d) => void d.layers.splice(i, 1));
    this.set({ layer: next.id });
  }

  moveLayer(id: string, dir: -1 | 1): void {
    const layers = this.state.recipe.layers;
    const i = layers.findIndex((l) => l.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= layers.length) return;
    this.edit((d) => {
      const [l] = d.layers.splice(i, 1);
      d.layers.splice(j, 0, l);
    });
  }

  toggleMute(id: string): void {
    this.edit((d) => {
      const l = d.layers.find((x) => x.id === id);
      if (l) l.mute = !l.mute;
    });
  }

  toggleSolo(id: string): void {
    this.edit((d) => {
      const l = d.layers.find((x) => x.id === id);
      if (l) l.solo = !l.solo;
    });
  }
}

/** Aufnahme in eine Sample-Ebene eintragen: ganzer Ausschnitt, Hüllkurve so lang wie die Aufnahme. */
function fitSample(l: SampleLayer, s: SampleData): void {
  l.sample = s.id;
  l.name = s.name;
  l.start = 0;
  l.end = 1;
  const secs = regionSeconds(l, s);
  if (!l.loop) l.env = { delay: l.env?.delay ?? 0, attack: 0.0005, sustain: 0.9, length: Math.min(6, Math.max(0.05, secs * 1.02)) };
}
