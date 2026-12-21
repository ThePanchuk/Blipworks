/** Hauptfenster von Blipworks im XP-Stil. */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent as ReactDragEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import {
  CATEGORIES,
  categoryLabel,
  categoryOf,
  channelsUsed,
  CONSOLE,
  consoleLimits,
  MAX_LAYERS,
  MAX_SAMPLE_SECONDS,
  normalizeRecipe,
  parseRecipe,
  render,
  sampleVersion,
  serializeRecipe,
  usedSamples,
  variationRecipes,
  variantLabel,
  waveformPath,
  type Category,
  type CategoryId,
  type Mode,
  type Recipe,
} from '../engine';
import type { ParamDef } from '../app/params';
import { MAX_PROJECT_NAME, type Library, type Project, type SavedSound } from '../app/library';
import { importAudioFile, isAudioFile, loadSamples, pickAudioFile } from '../app/samplebank';
import { desktop, errorText, saveOut, type OutFile, type WindowState } from '../app/desktop';
import { exportFiles, exportSound } from '../app/encoders';
import {
  loadExportSettings,
  loadShelfView,
  pickRecipeFile,
  recipeFile,
  renderCached,
  saveExportSettings,
  saveShelfView,
  type ShelfView,
} from '../app/session';
import type { SoundStore, TabId } from '../app/store';
import { playSamples, stopPlayback } from '../audio/player';
import { MySounds, type MySoundsActions } from './MySounds';
import { WebGameDialog } from './WebGameDialog';
import { BasicsTab, EffectsTab, ExportTab, LayersTab, WaveDisplay, type ExportActions, type LayerActions } from './panels';
import type { SliderHandlers } from './ParamSlider';
import { Balloon, Button, Checkbox, Group, Radio, Tabs, TaskPanel, ToolButton, ToolSeparator } from './xp/controls';
import { AppIcon, CategoryIcon, LayerIcon, DiceIcon, ExportIcon, InfoIcon, NewIcon, OpenIcon, PlayIcon, SaveIcon, StopIcon, UndoIcon, WandIcon, WarningIcon } from './xp/icons';
import { TooltipLayer } from './xp/Tooltip';
import { MenuBar, type MenuDef } from './xp/MenuBar';
import { ConfirmDialog, Dialog, PromptDialog, TitleBar } from './xp/Window';
import './app.css';

const TABS: readonly { id: TabId; label: string }[] = [
  { id: 'basics', label: 'Basics' },
  { id: 'layers', label: 'Layers' },
  { id: 'effects', label: 'Effects' },
  { id: 'export', label: 'Export' },
];

const MODE_NAME: Record<Mode, string> = { retro: 'Retro 8-bit', realistic: 'Realistic' };
const MODE_NOTE: Record<Mode, string> = {
  retro: 'Console-style waves, bitcrushed, tiny and punchy.',
  realistic: 'Smooth waves, filtered noise and room – closer to real life.',
};

const LIMITS_NOTE = `Sound like a real 8-bit chip: ${CONSOLE.channels} channels, square, triangle and noise only, 16 volume steps, no filter or room.`;

const SHORTCUTS: readonly [string, string][] = [
  ['Space or P', 'Play the sound'],
  ['Esc', 'Stop playback'],
  ['G', 'Generate a new sound'],
  ['M', 'Mutate the current sound'],
  ['1 – 8', 'Pick a sound category'],
  ['Ctrl+Z / Ctrl+Y', 'Undo / Redo'],
  ['Ctrl+N', 'New sound from the category preset'],
  ['Ctrl+S', 'Save the sound in My sounds'],
  ['Ctrl+O', 'Open a recipe file'],
  ['Ctrl+Shift+S', 'Save the sound as a recipe file'],
  ['Ctrl+E', 'Export audio (WAV, OGG or MP3)'],
  ['F2', 'Rename the sound'],
  ['F1', 'Show this list'],
  ['Alt+letter', 'Open a menu (File, Edit, View, Sound, Tools, Help)'],
];

type DialogId = 'about' | 'keys' | 'recipe' | 'webGame' | null;

/** Nachfragen zu „My sounds“. */
type Ask =
  | { kind: 'newProject' }
  | { kind: 'renameProject'; project: Project }
  | { kind: 'removeProject'; project: Project }
  | { kind: 'removeSound'; sound: SavedSound }
  | { kind: 'overwrite'; project: string; sound: string; files: OutFile[]; conflicts: string[] }
  | null;

/** Ziel einer Taste ist ein Eingabefeld, in dem Buchstaben getippt werden. */
function isTyping(t: EventTarget | null): boolean {
  return t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type !== 'range');
}
/** Ziel ist ein Bedienelement, das die Leertaste selbst braucht. */
function usesSpace(t: EventTarget | null): boolean {
  return isTyping(t) || t instanceof HTMLButtonElement || (t instanceof HTMLElement && t.getAttribute('role') === 'menuitem');
}

export function App({ store, library }: { store: SoundStore; library: Library }) {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const lib = useSyncExternalStore(library.subscribe, library.getState);
  const r = state.recipe;
  // neu rechnen auch dann, wenn eine Aufnahme nachgeladen wurde
  const samplesVer = sampleVersion();
  const result = useMemo(() => renderCached(r), [r, samplesVer]);
  const path = useMemo(() => waveformPath(result.samples, 600, 100), [result]);

  const [autoPlay, setAutoPlay] = useState(true);
  const [showTasks, setShowTasks] = useState(true);
  const [showStatus, setShowStatus] = useState(true);
  const [panels, setPanels] = useState({ tasks: true, mine: true, library: true, world: true, details: true });
  const [win, setWin] = useState<WindowState>({ maximized: false, focused: true });
  const [folders, setFolders] = useState<Record<string, string>>({});
  const [hint, setHint] = useState('');
  const [dialog, setDialog] = useState<DialogId>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const closeAsk = useCallback(() => setAsk(null), []);
  const [shelf, setShelf] = useState(loadShelfView);
  const [balloon, setBalloon] = useState<{ title: string; text: string } | null>(null);
  const [play, setPlay] = useState({ id: 0, on: false });
  const [dragging, setDragging] = useState(false);
  const [exportSettings, setExportSettings] = useState(loadExportSettings);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const balloonTimer = useRef(0);

  const say = useCallback((text: string, title = 'Blipworks') => {
    setBalloon({ title, text });
    clearTimeout(balloonTimer.current);
    balloonTimer.current = window.setTimeout(() => setBalloon(null), 5000);
  }, []);

  // Desktop-App: Fensterzustand und Exportordner kommen aus der Hülle
  useEffect(() => {
    if (!desktop) return;
    void desktop.folders().then(setFolders);
    return desktop.onWindowState(setWin);
  }, []);

  // steht im Browser-Tab bzw. in der Taskleiste
  useEffect(() => {
    document.title = `${r.name} - Blipworks`;
  }, [r.name]);

  const doPlay = useCallback(() => {
    const res = renderCached(store.getState().recipe);
    playSamples(res.samples, res.sampleRate, res.loop);
    setPlay((p) => ({ id: p.id + 1, on: true }));
  }, [store]);

  const doStop = useCallback(() => {
    stopPlayback();
    setPlay((p) => ({ ...p, on: false }));
  }, []);

  /** Befehl ausführen und – wenn eingeschaltet – gleich anhören. */
  const run = useCallback(
    (fn: () => void) => {
      fn();
      if (autoPlay) doPlay();
    },
    [autoPlay, doPlay],
  );

  const pick = useCallback((c: CategoryId) => run(() => store.pickCategory(c)), [run, store]);
  const pickVariant = useCallback((v: string) => run(() => store.pickVariant(v)), [run, store]);
  const setLoop = useCallback((on: boolean) => run(() => store.setLoop(on)), [run, store]);
  const setMode = useCallback((m: Mode) => run(() => store.setMode(m)), [run, store]);
  const setLimits = useCallback((on: boolean) => run(() => store.setLimits(on)), [run, store]);
  const limits = consoleLimits(r);
  const gen = useCallback(() => run(() => store.generate()), [run, store]);
  const mut = useCallback(() => run(() => store.mutate()), [run, store]);
  const newSound = useCallback(() => run(() => store.newSound()), [run, store]);
  const undo = useCallback(() => run(() => store.undo()), [run, store]);
  const redo = useCallback(() => run(() => store.redo()), [run, store]);

  /** Dateien in den Exportordner des Projekts schreiben; belegte Namen erst nach Rückfrage. */
  const writeOut = useCallback(
    async (project: string, sound: string, files: OutFile[], replace: boolean) => {
      const res = await desktop!.writeToFolder(project, sound, files, replace);
      if (res.conflicts) setAsk({ kind: 'overwrite', project, sound, files, conflicts: res.conflicts });
      else if (res.missing) say(`The folder ${res.missing} can't be found. Click the project in My sounds to choose another one.`, 'Export failed');
      else say(files.length === 1 ? `“${files[0].name}” is now in ${res.dir}` : `${files.length} files are now in ${res.dir}`, 'Export finished');
    },
    [say],
  );

  /** `elsewhere`: auch bei einem Projekt mit Exportordner nach dem Speicherort fragen. */
  const doExport = useCallback(
    async (elsewhere = false) => {
      if (exportBusy !== null) return;
      const recipe = store.getState().recipe;
      const sound = library.get(store.saved);
      const direct = !elsewhere && desktop && sound?.project && folders[sound.project] ? { project: sound.project, sound: sound.id } : null;
      const progress = (done: number, total: number) => {
        const n = Math.min(done + 1, total);
        setExportBusy(total > 1 ? `${n} / ${total}` : 'Exporting...');
        setHint(total > 1 ? `Exporting ${n} of ${total}...` : 'Exporting...');
      };
      setExportBusy('Exporting...');
      try {
        if (direct) {
          await writeOut(direct.project, direct.sound, await exportFiles(recipe, exportSettings, progress), false);
        } else {
          const file = await exportSound(recipe, exportSettings, progress);
          const message = await saveOut(file.data, file.name, file.type);
          if (message) say(message, 'Export finished');
        }
      } catch (e) {
        say(errorText(e), 'Export failed');
      } finally {
        setExportBusy(null);
        setHint('');
      }
    },
    [exportBusy, exportSettings, store, library, folders, say, writeOut],
  );

  const chooseFolder = useCallback(
    async (p: Project) => {
      try {
        const dir = await desktop?.chooseFolder(p.id, p.name);
        if (!dir) return;
        setFolders((f) => ({ ...f, [p.id]: dir }));
        say(`Exports of “${p.name}” now go straight to ${dir}`, 'Export folder');
      } catch (e) {
        say(errorText(e), 'Could not use the folder');
      }
    },
    [say],
  );
  const forgetFolder = useCallback((project: string) => {
    void desktop?.forgetFolder(project);
    setFolders(({ [project]: _gone, ...rest }) => rest);
  }, []);

  const changeShelf = useCallback((patch: Partial<ShelfView>) => {
    setShelf((v) => {
      const next = { ...v, ...patch };
      saveShelfView(next);
      return next;
    });
  }, []);

  /** In „My sounds“ ablegen; danach speichert sich der Sound bei jeder Änderung selbst. */
  const keep = useCallback(() => {
    if (document.activeElement === nameRef.current) nameRef.current?.blur(); // getippten Namen übernehmen
    const { recipe } = store.getState();
    if (library.get(store.saved)) {
      void library.flush();
      say(`“${recipe.name}” is already in My sounds. Changes are saved automatically.`, 'Saved');
      return;
    }
    const s = library.add(recipe, shelf.target);
    store.link(s.id);
    setShowTasks(true);
    setPanels((p) => ({ ...p, mine: true }));
    const project = library.getState().projects.find((p) => p.id === s.project);
    say(`“${recipe.name}” is now in My sounds${project ? `, project “${project.name}”` : ''}. Later changes are saved automatically.`, 'Saved');
  }, [store, library, say, shelf.target]);

  /** Neuester Klick gewinnt, falls Aufnahmen erst geladen werden müssen. */
  const opening = useRef('');
  const openSound = useCallback(
    async (s: SavedSound) => {
      opening.current = s.id;
      changeShelf({ target: s.project });
      await loadSamples(usedSamples(s.recipe));
      if (opening.current !== s.id) return;
      const fresh = library.get(s.id);
      if (fresh) run(() => store.openSaved(fresh.recipe, fresh.id));
    },
    [store, library, run, changeShelf],
  );

  const save = useCallback(async () => {
    const { name, text } = recipeFile(store.getState().recipe);
    try {
      const message = await saveOut(text, name, 'application/json');
      if (message) say(message, 'Recipe saved');
    } catch (e) {
      say(errorText(e), 'Could not save the recipe');
    }
  }, [store, say]);

  const open = useCallback(async () => {
    try {
      const rec = await pickRecipeFile();
      if (rec) run(() => store.load(rec));
    } catch (e) {
      say(e instanceof Error ? e.message : String(e), 'Could not open the file');
    }
  }, [run, store, say]);

  const rename = useCallback(() => {
    setShowTasks(true);
    setPanels((p) => ({ ...p, details: true }));
    setTimeout(() => {
      nameRef.current?.focus();
      nameRef.current?.select();
    }, 0);
  }, []);

  const desktopOnly = useCallback(() => say('This button works in the Blipworks desktop app.'), [say]);

  const sliders: SliderHandlers = useMemo(
    () => ({
      onChange: (def: ParamDef, v: number) => store.edit((d) => def.set(d, v), `param:${def.id}`),
      onCommit: () => {
        store.endGesture();
        if (autoPlay) doPlay();
      },
      onHint: setHint,
    }),
    [store, autoPlay, doPlay],
  );
  const editNow = useCallback((fn: (d: Recipe) => void) => run(() => store.edit(fn)), [run, store]);
  /** Audiodatei als Aufnahme übernehmen: neue Sample-Ebene oder Ersatz in Ebene `target`. */
  const takeAudio = useCallback(
    async (file: File, target?: string) => {
      if (!target && !store.canAddLayer) {
        say(`A sound can have up to ${MAX_LAYERS} layers. Delete one first.`, 'No room for another layer');
        return;
      }
      setHint(`Reading “${file.name}”...`);
      try {
        const { sample, truncated } = await importAudioFile(file);
        run(() => (target ? store.setLayerSample(target, sample) : store.addSampleLayer(sample)));
        if (truncated) say(`Only the first ${MAX_SAMPLE_SECONDS} seconds of “${file.name}” are used.`, 'Recording shortened');
      } catch (e) {
        say(e instanceof Error ? e.message : String(e), 'Could not use the file');
      } finally {
        setHint('');
      }
    },
    [run, store, say],
  );
  const pickSample = useCallback(
    async (target?: string) => {
      const file = await pickAudioFile();
      if (file) await takeAudio(file, target);
    },
    [takeAudio],
  );

  const onDragOver = (e: ReactDragEvent) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  };
  const onDrop = (e: ReactDragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    const audio = files.filter(isAudioFile);
    if (!audio.length) {
      if (files.length) say('Drop a WAV, OGG or MP3 file to add it as a sample layer.', 'Not an audio file');
      return;
    }
    void (async () => {
      for (const f of audio) await takeAudio(f);
    })();
  };

  const layerActions: LayerActions = useMemo(
    () => ({
      select: (id) => store.selectLayer(id),
      pickSample: (id) => void pickSample(id),
      add: (kind) => run(() => store.addLayer(kind)),
      duplicate: (id) => run(() => store.duplicateLayer(id)),
      remove: (id) => run(() => store.removeLayer(id)),
      move: (id, dir) => store.moveLayer(id, dir),
      mute: (id) => run(() => store.toggleMute(id)),
      solo: (id) => run(() => store.toggleSolo(id)),
    }),
    [run, store, pickSample],
  );

  const savedSound = library.get(store.saved);
  const savedProject = lib.projects.find((p) => p.id === savedSound?.project);
  const exportFolder = (savedProject && folders[savedProject.id]) ?? null;

  const exportActions: ExportActions = useMemo(
    () => ({
      change: (patch) =>
        setExportSettings((s) => {
          const next = { ...s, ...patch };
          saveExportSettings(next);
          return next;
        }),
      run: () => void doExport(),
      playVariation: (i) => {
        const s = exportSettings;
        const v = variationRecipes(store.getState().recipe, s.variations, s.spread)[i];
        if (!v) return;
        const res = i === 0 ? renderCached(v) : render(v);
        playSamples(res.samples, res.sampleRate, false);
      },
      save: () => void save(),
      open: () => void open(),
      chooseFolder: desktop && savedProject ? () => void chooseFolder(savedProject) : null,
    }),
    [doExport, exportSettings, store, save, open, chooseFolder, savedProject],
  );

  const shelfActions: MySoundsActions = useMemo(
    () => ({
      open: (s) => void openSound(s),
      save: keep,
      rename,
      copy: () => {
        const { recipe } = store.getState();
        const old = library.get(store.saved);
        const s = library.add(normalizeRecipe({ ...recipe, name: `Copy of ${recipe.name}` }), old?.project ?? null);
        store.openSaved(s.recipe, s.id);
      },
      remove: (sound) => setAsk({ kind: 'removeSound', sound }),
      move: (s, project) => {
        library.move(s.id, project);
        changeShelf({ target: project });
      },
      newProject: () => setAsk({ kind: 'newProject' }),
      renameProject: (project) => setAsk({ kind: 'renameProject', project }),
      removeProject: (project) => setAsk({ kind: 'removeProject', project }),
      webGame: (project) => {
        changeShelf({ target: project.id });
        setDialog('webGame');
      },
      chooseFolder: (project) => void chooseFolder(project),
      openFolder: (project) =>
        void desktop?.openFolder(project.id).then((ok) => {
          if (!ok) say(`The folder ${folders[project.id]} can't be opened. Choose another one.`, 'Export folder');
        }),
      forgetFolder: (project) => forgetFolder(project.id),
    }),
    [store, library, keep, rename, openSound, changeShelf, chooseFolder, forgetFolder, folders, say],
  );

  // Tastenkürzel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialog || ask) return;
      const k = e.key;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && !e.altKey) {
        const lower = k.toLowerCase();
        if (isTyping(e.target) && (lower === 'z' || lower === 'y')) return; // Text-Rückgängig im Feld
        const map: Record<string, () => void> = {
          z: e.shiftKey ? redo : undo,
          y: redo,
          n: newSound,
          o: () => void open(),
          s: e.shiftKey ? () => void save() : keep,
          e: () => void doExport(),
        };
        if (map[lower]) {
          e.preventDefault();
          map[lower]();
        }
        return;
      }
      if (e.altKey) return;
      if (k === 'F1') {
        e.preventDefault();
        setDialog('keys');
        return;
      }
      if (k === 'F2') {
        e.preventDefault();
        rename();
        return;
      }
      if (k === 'Escape') {
        doStop();
        return;
      }
      if (k === ' ' && !usesSpace(e.target)) {
        e.preventDefault();
        doPlay();
        return;
      }
      if (isTyping(e.target) || e.repeat) return;
      const lower = k.toLowerCase();
      if (lower === 'p') doPlay();
      else if (lower === 'g') gen();
      else if (lower === 'm') mut();
      else if (/^[1-8]$/.test(k)) pick(CATEGORIES[Number(k) - 1].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, ask, undo, redo, newSound, open, save, keep, doExport, rename, doStop, doPlay, gen, mut, pick]);

  const menus: MenuDef[] = [
    {
      label: '&File',
      items: [
        { label: '&New sound', shortcut: 'Ctrl+N', hint: 'Start again from the preset of this category.', onSelect: newSound },
        { label: '&Save in My sounds', shortcut: 'Ctrl+S', hint: 'Keep this sound in the list on the left. Later changes are saved automatically.', onSelect: keep },
        { separator: true },
        { label: '&Open recipe file...', shortcut: 'Ctrl+O', hint: 'Open a .blip recipe file.', onSelect: () => void open() },
        { label: 'Save as &recipe file...', shortcut: 'Ctrl+Shift+S', hint: 'Save this sound as a .blip file, for example to share it.', onSelect: () => void save() },
        { separator: true },
        { label: '&Export audio', shortcut: 'Ctrl+E', disabled: exportBusy !== null, hint: 'Save the sound as WAV, OGG or MP3 with the settings of the Export tab.', onSelect: () => void doExport() },
        ...(exportFolder
          ? [{ label: 'Export to another &place...', disabled: exportBusy !== null, hint: `Without this, exports of this project go to ${exportFolder}`, onSelect: () => void doExport(true) }]
          : []),
        { label: 'Export se&ttings...', hint: 'Choose format, level and variations.', onSelect: () => store.setTab('export') },
        { separator: true },
        { label: 'Use in a &web game...', hint: 'Play your sounds in a JavaScript game, without audio files.', onSelect: () => setDialog('webGame') },
        { separator: true },
        { label: 'E&xit', disabled: !desktop, hint: 'Close Blipworks.', onSelect: () => desktop?.close() },
      ],
    },
    {
      label: '&Edit',
      items: [
        { label: '&Undo', shortcut: 'Ctrl+Z', disabled: !store.canUndo, hint: 'Take back the last change.', onSelect: undo },
        { label: '&Redo', shortcut: 'Ctrl+Y', disabled: !store.canRedo, hint: 'Redo what was undone.', onSelect: redo },
        { separator: true },
        { label: 'Re&name...', shortcut: 'F2', hint: 'Give this sound a name.', onSelect: rename },
        { label: 'Edit recipe as &text...', hint: 'View or change the raw recipe (JSON).', onSelect: () => setDialog('recipe') },
      ],
    },
    {
      label: '&View',
      items: [
        { label: '&Task pane', check: 'checkbox', checked: showTasks, hint: 'Show or hide the blue side bar.', onSelect: () => setShowTasks((v) => !v) },
        { label: '&Status bar', check: 'checkbox', checked: showStatus, hint: 'Show or hide the status bar.', onSelect: () => setShowStatus((v) => !v) },
        { separator: true },
        ...TABS.map((t) => ({
          label: `&${t.label}`,
          check: 'radio' as const,
          checked: state.tab === t.id,
          hint: `Show the ${t.label} tab.`,
          onSelect: () => store.setTab(t.id),
        })),
      ],
    },
    {
      label: '&Sound',
      items: [
        { label: '&Play', shortcut: 'Space', hint: 'Listen to the sound.', onSelect: doPlay },
        { label: 'S&top', shortcut: 'Esc', hint: 'Stop playback.', onSelect: doStop },
        { separator: true },
        { label: '&Generate', shortcut: 'G', hint: 'Roll a new random sound in this category.', onSelect: gen },
        { label: '&Mutate', shortcut: 'M', hint: 'Change the current sound a little.', onSelect: mut },
        { separator: true },
        { label: '&Retro 8-bit', check: 'radio', checked: r.mode === 'retro', hint: MODE_NOTE.retro, onSelect: () => setMode('retro') },
        { label: 'Rea&listic', check: 'radio', checked: r.mode === 'realistic', hint: MODE_NOTE.realistic, onSelect: () => setMode('realistic') },
        {
          label: '&Console limits',
          check: 'checkbox',
          checked: r.limits,
          disabled: r.mode !== 'retro',
          hint: LIMITS_NOTE,
          onSelect: () => setLimits(!r.limits),
        },
        { separator: true },
        ...CATEGORIES.map((c, i) => ({
          label: c.label,
          shortcut: i < 8 ? String(i + 1) : undefined,
          check: 'radio' as const,
          checked: r.category === c.id,
          hint: c.hint,
          onSelect: () => pick(c.id),
        })),
      ],
    },
    {
      label: '&Tools',
      items: [
        {
          label: '&Auto-play changes',
          check: 'checkbox',
          checked: autoPlay,
          hint: 'Play the sound automatically after every change.',
          onSelect: () => setAutoPlay((v) => !v),
        },
      ],
    },
    {
      label: '&Help',
      items: [
        { label: '&Keyboard shortcuts', shortcut: 'F1', hint: 'All keys at a glance.', onSelect: () => setDialog('keys') },
        { separator: true },
        { label: '&About Blipworks', hint: 'Version and info.', onSelect: () => setDialog('about') },
      ],
    },
  ];

  const dur = result.duration;
  const toolHint = (text: string) => ({ onPointerEnter: () => setHint(text), onPointerLeave: () => setHint(''), onFocus: () => setHint(text), onBlur: () => setHint('') });

  return (
    <div className={`xp-desktop${desktop ? ' is-app' : ''}${win.maximized ? ' is-max' : ''}`}>
      <div
        className="xp-window"
        aria-label="Blipworks"
        onDragOver={onDragOver}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        {dragging && (
          <div className="bw-drop" aria-hidden="true">
            <div>
              <LayerIcon kind="sample" size={32} /> Drop to add the recording as a sample layer
            </div>
          </div>
        )}
        <TitleBar
          title={`${r.name} - Blipworks`}
          // nie das Klick-Ereignis selbst übergeben – die Brücke zur Hülle kann es nicht kopieren
          onMinimize={desktop ? () => desktop?.minimize() : desktopOnly}
          onMaximize={desktop ? () => desktop?.toggleMaximize() : () => setWin((w) => ({ ...w, maximized: !w.maximized }))}
          onClose={desktop ? () => desktop?.close() : desktopOnly}
          maximized={win.maximized}
          inactive={!win.focused || dialog !== null || ask !== null}
        />
        <MenuBar menus={menus} onHint={setHint} />
        <div className="xp-toolbar" role="toolbar" aria-label="Main toolbar">
          <span className="xp-grip" aria-hidden="true" />
          <ToolButton icon={<PlayIcon />} label="Play" data-tip="Play (Space)" onClick={doPlay} {...toolHint('Listen to the sound.')} />
          <ToolButton icon={<StopIcon />} label="Stop" showLabel={false} data-tip="Stop (Esc)" onClick={doStop} {...toolHint('Stop playback.')} />
          <ToolSeparator />
          <ToolButton icon={<DiceIcon />} label="Generate" data-tip="Generate (G)" onClick={gen} {...toolHint('Roll a new random sound in this category.')} />
          <ToolButton icon={<WandIcon />} label="Mutate" data-tip="Mutate (M)" onClick={mut} {...toolHint('Change the current sound a little.')} />
          <ToolSeparator />
          <ToolButton icon={<UndoIcon />} label="Undo" showLabel={false} data-tip="Undo (Ctrl+Z)" disabled={!store.canUndo} onClick={undo} {...toolHint('Take back the last change.')} />
          <ToolButton icon={<UndoIcon redo />} label="Redo" showLabel={false} data-tip="Redo (Ctrl+Y)" disabled={!store.canRedo} onClick={redo} {...toolHint('Redo what was undone.')} />
          <ToolSeparator />
          <ToolButton icon={<NewIcon />} label="New" showLabel={false} data-tip="New sound (Ctrl+N)" onClick={newSound} {...toolHint('Start again from the preset of this category.')} />
          <ToolButton icon={<OpenIcon />} label="Open recipe" showLabel={false} data-tip="Open recipe file (Ctrl+O)" onClick={() => void open()} {...toolHint('Open a .blip recipe file.')} />
          <ToolButton icon={<SaveIcon />} label="Save in My sounds" showLabel={false} data-tip="Save in My sounds (Ctrl+S)" onClick={keep} {...toolHint('Keep this sound in the list on the left.')} />
          <ToolSeparator />
          <ToolButton
            icon={<ExportIcon />}
            label="Export..."
            disabled={exportBusy !== null}
            onClick={() => void doExport()}
            data-tip="Export as WAV, OGG or MP3 (Ctrl+E)"
            {...toolHint('Save the sound as an audio file with the settings of the Export tab.')}
          />
        </div>

        <div className="bw-body">
          {showTasks && (
            <aside className="xp-taskpane" aria-label="Task pane">
              <TaskPanel special title="Sound tasks" open={panels.tasks} onToggle={() => setPanels((p) => ({ ...p, tasks: !p.tasks }))}>
                <button type="button" className="xp-tasklink" onClick={doPlay}>
                  <PlayIcon size={16} /> Play this sound
                </button>
                <button type="button" className="xp-tasklink" onClick={gen}>
                  <DiceIcon size={16} /> Generate a new sound
                </button>
                <button type="button" className="xp-tasklink" onClick={mut}>
                  <WandIcon size={16} /> Mutate this sound
                </button>
                <button type="button" className="xp-tasklink" onClick={() => store.setTab('export')}>
                  <ExportIcon size={16} /> Export this sound
                </button>
              </TaskPanel>
              <TaskPanel title="My sounds" open={panels.mine} onToggle={() => setPanels((p) => ({ ...p, mine: !p.mine }))}>
                <MySounds
                  library={library}
                  current={store.saved}
                  target={shelf.target}
                  closed={shelf.closed}
                  onTarget={(target) => changeShelf({ target })}
                  onClosed={(closed) => changeShelf({ closed })}
                  onListKey={onListKey}
                  actions={shelfActions}
                  exportFolders={desktop ? folders : null}
                />
              </TaskPanel>
              <TaskPanel title="Game sounds" open={panels.library} onToggle={() => setPanels((p) => ({ ...p, library: !p.library }))}>
                <CategoryList cats={CATEGORIES.filter((c) => c.group === 'arcade')} recipe={r} onPick={pick} onVariant={pickVariant} label="Game sound categories" />
              </TaskPanel>
              <TaskPanel title="World sounds" open={panels.world} onToggle={() => setPanels((p) => ({ ...p, world: !p.world }))}>
                <CategoryList cats={CATEGORIES.filter((c) => c.group === 'world')} recipe={r} onPick={pick} onVariant={pickVariant} label="World sound categories" />
              </TaskPanel>
              <TaskPanel title="Details" open={panels.details} onToggle={() => setPanels((p) => ({ ...p, details: !p.details }))}>
                <div className="bw-details-head">
                  <CategoryIcon id={r.category} size={32} />
                  <NameField key={r.name} inputRef={nameRef} name={r.name} onRename={(n) => store.rename(n)} />
                </div>
                <span>
                  Category: {categoryLabel(r.category)}
                  {r.variant && ` – ${variantLabel(r.category, r.variant)}`}
                </span>
                <span>Style: {MODE_NAME[r.mode]}</span>
                <span>
                  Length: {dur.toFixed(2)} s{r.loop && ' (loop)'}
                </span>
                <span>
                  Layers: {r.layers.length} · Seed: {r.seed}
                </span>
                <span>{savedSound ? `Saved in: ${savedProject?.name ?? 'My sounds'}` : 'Not saved in My sounds yet'}</span>
                {limits && (
                  <span>
                    Chip channels: {channelsUsed(r)} of {CONSOLE.channels}
                  </span>
                )}
              </TaskPanel>
            </aside>
          )}

          <main className="bw-main">
            <Group label="Sound style" className="bw-style">
              <div role="radiogroup" aria-label="Sound style" className="bw-row">
                <Radio checked={r.mode === 'retro'} onSelect={() => setMode('retro')}>
                  Retro 8-bit
                </Radio>
                <Radio checked={r.mode === 'realistic'} onSelect={() => setMode('realistic')}>
                  Realistic
                </Radio>
                <span className="bw-style-sep" />
                <span data-tip={LIMITS_NOTE}>
                  <Checkbox checked={r.mode === 'retro' && r.limits} disabled={r.mode !== 'retro'} onChange={setLimits}>
                    Console limits
                  </Checkbox>
                </span>
                <span className="bw-note">{limits ? `${CONSOLE.channels} channels, square/triangle/noise, 16 volume steps.` : MODE_NOTE[r.mode]}</span>
              </div>
            </Group>

            <Group label="Preview">
              <WaveDisplay
                path={path}
                duration={dur}
                playId={play.id}
                playing={play.on}
                onPlay={doPlay}
                onPlayEnd={() => setPlay((p) => ({ ...p, on: false }))}
                loop={r.loop}
              />
              <div className="bw-row bw-preview-buttons">
                <Button bold isDefault onClick={doPlay}>
                  <PlayIcon size={16} /> Play
                </Button>
                <Button onClick={doStop}>
                  <StopIcon size={16} /> Stop
                </Button>
                <Button onClick={gen}>
                  <DiceIcon size={16} /> Generate
                </Button>
                <Button onClick={mut}>
                  <WandIcon size={16} /> Mutate
                </Button>
              </div>
            </Group>

            <div className="bw-tabs">
              <Tabs tabs={TABS} active={state.tab} onChange={(t) => store.setTab(t)} label="Sound settings" idBase="bw" />
              <section className="xp-tabpanel" role="tabpanel" id="bw-panel" aria-labelledby={`bw-tab-${state.tab}`}>
                {state.tab === 'basics' && <BasicsTab recipe={r} h={sliders} onLoop={setLoop} />}
                {state.tab === 'layers' && <LayersTab recipe={r} selected={store.selectedLayer} h={sliders} edit={editNow} actions={layerActions} />}
                {state.tab === 'effects' && <EffectsTab recipe={r} h={sliders} edit={editNow} onLimits={setLimits} />}
                {state.tab === 'export' && (
                  <ExportTab recipe={r} duration={result.duration} settings={exportSettings} busy={exportBusy} actions={exportActions} folder={exportFolder} />
                )}
              </section>
            </div>
          </main>
        </div>

        {showStatus && (
          <footer className="xp-statusbar">
            <span style={{ flex: 1 }} aria-live="polite">
              {hint || 'Ready'}
            </span>
            <span style={{ width: 170 }}>
              {categoryLabel(r.category)} · {dur.toFixed(2)} s{r.loop && ' · loop'}
            </span>
            <span style={{ width: 110 }}>{MODE_NAME[r.mode]}</span>
            <i className="xp-sizegrip" aria-hidden="true" />
          </footer>
        )}
      </div>

      {balloon && (
        <Balloon
          title={
            <>
              <InfoIcon size={16} /> {balloon.title}
            </>
          }
          onClose={() => setBalloon(null)}
        >
          {balloon.text}
        </Balloon>
      )}

      <TooltipLayer />
      {dialog === 'about' && <AboutDialog onClose={() => setDialog(null)} />}
      {dialog === 'webGame' && <WebGameDialog recipe={r} library={lib} project={shelf.target} onClose={() => setDialog(null)} />}
      {dialog === 'keys' && <KeysDialog onClose={() => setDialog(null)} />}
      {ask?.kind === 'newProject' && (
        <PromptDialog
          title="New project"
          label="Name of the project, for example the name of your game:"
          maxLength={MAX_PROJECT_NAME}
          check={(t) => library.projectNameError(t)}
          onClose={closeAsk}
          onSubmit={(t) => {
            changeShelf({ target: library.addProject(t).id });
            setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'renameProject' && (
        <PromptDialog
          title="Rename project"
          label="New name:"
          initial={ask.project.name}
          maxLength={MAX_PROJECT_NAME}
          check={(t) => library.projectNameError(t, ask.project.id)}
          onClose={closeAsk}
          onSubmit={(t) => {
            library.renameProject(ask.project.id, t);
            setAsk(null);
          }}
        />
      )}
      {ask?.kind === 'removeProject' && (
        <ConfirmDialog
          title="Delete project"
          onClose={closeAsk}
          onYes={() => {
            library.removeProject(ask.project.id);
            forgetFolder(ask.project.id);
            setAsk(null);
          }}
        >
          <p>Delete the project “{ask.project.name}”?</p>
          <p>Its sounds are kept. You find them below the projects in My sounds.</p>
        </ConfirmDialog>
      )}
      {ask?.kind === 'overwrite' && (
        <ConfirmDialog
          title="Replace files"
          onClose={closeAsk}
          onYes={() => {
            setAsk(null);
            writeOut(ask.project, ask.sound, ask.files, true).catch((e: unknown) => say(errorText(e), 'Export failed'));
          }}
        >
          <p>
            {ask.conflicts.length === 1 ? `“${ask.conflicts[0]}” is` : `${ask.conflicts.length} files, such as “${ask.conflicts[0]}”, are`} already in{' '}
            {folders[ask.project]} and {ask.conflicts.length === 1 ? 'was' : 'were'} not made from this sound.
          </p>
          <p>Replace {ask.conflicts.length === 1 ? 'it' : 'them'}?</p>
        </ConfirmDialog>
      )}
      {ask?.kind === 'removeSound' && (
        <ConfirmDialog
          title="Delete sound"
          onClose={closeAsk}
          onYes={() => {
            library.remove(ask.sound.id);
            store.unlink(ask.sound.id);
            setAsk(null);
          }}
        >
          <p>Delete “{ask.sound.recipe.name}” from My sounds?</p>
          <p>It stays open until you pick another sound, so you can still save it again.</p>
        </ConfirmDialog>
      )}
      {dialog === 'recipe' && (
        <RecipeDialog
          recipe={r}
          onClose={() => setDialog(null)}
          onApply={(rec) => {
            setDialog(null);
            run(() => store.replace(rec));
          }}
        />
      )}
    </div>
  );
}

/** Pfeiltasten wandern durch die Einträge einer Kategorienliste. */
function onListKey(e: ReactKeyboardEvent<HTMLDivElement>) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button'));
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
}

/**
 * Kategorien in der Aufgabenleiste. Hat die gewählte Kategorie Varianten (Untergrund, Türart …),
 * stehen sie eingerückt darunter – wie Unterordner im XP-Explorer.
 */
function CategoryList({
  cats,
  recipe,
  onPick,
  onVariant,
  label,
}: {
  cats: readonly Category[];
  recipe: Recipe;
  onPick: (c: CategoryId) => void;
  onVariant: (v: string) => void;
  label: string;
}) {
  return (
    <div className="bw-library" role="group" aria-label={label} onKeyDown={onListKey}>
      {cats.map((c) => {
        const key = CATEGORIES.indexOf(c) + 1;
        const active = recipe.category === c.id;
        return (
          <div key={c.id} className="bw-cat-entry">
            <button
              type="button"
              className="xp-listitem"
              aria-pressed={active}
              aria-label={c.label}
              aria-describedby={`cat-hint-${c.id}`}
              data-tip={`${c.label} – ${c.hint}${key <= 8 ? ` (key ${key})` : ''}`}
              onClick={() => onPick(c.id)}
            >
              <span className="bw-cat">
                <CategoryIcon id={c.id} />
                {c.label}
              </span>
              <span className="sub" id={`cat-hint-${c.id}`}>
                {c.hint}
              </span>
            </button>
            {active && categoryOf(c.id).variants && (
              <div className="bw-variants" role="group" aria-label={`${c.label} variants`}>
                {categoryOf(c.id).variants?.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className="xp-listitem is-sub"
                    aria-pressed={recipe.variant === v.id}
                    data-tip={`${c.label}: ${v.label}`}
                    onClick={() => onVariant(v.id)}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Name des Sounds; übernommen wird beim Verlassen des Felds oder mit Enter. */
function NameField({ name, onRename, inputRef }: { name: string; onRename: (n: string) => void; inputRef: RefObject<HTMLInputElement | null> }) {
  const [value, setValue] = useState(name);
  const commit = () => {
    if (value.trim() && value.trim() !== name) onRename(value);
    else setValue(name);
  };
  return (
    <label className="bw-name">
      <span>Name:</span>
      <input
        ref={inputRef}
        aria-label="Sound name"
        className="xp-input"
        value={value}
        maxLength={80}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            setValue(name);
            e.stopPropagation();
          }
        }}
      />
    </label>
  );
}

function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="About Blipworks"
      onClose={onClose}
      buttons={
        <Button isDefault onClick={onClose}>
          OK
        </Button>
      }
    >
      <div className="bw-info">
        <AppIcon size={32} />
        <div>
          <p>
            <b>Blipworks</b> · version {__APP_VERSION__}
          </p>
          <p>Sound effects for games – from 8-bit blips to realistic blasts.</p>
          <p>Everything is made on your computer. No internet, no accounts, no AI.</p>
          <p>Free and open source under the GPL-3.0. The player for web games is also MIT-licensed. MP3 export uses LAME (LGPL).</p>
        </div>
      </div>
    </Dialog>
  );
}

function KeysDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog
      title="Keyboard shortcuts"
      onClose={onClose}
      buttons={
        <Button isDefault onClick={onClose}>
          OK
        </Button>
      }
    >
      <table className="bw-keys">
        <tbody>
          {SHORTCUTS.map(([k, v]) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}

function RecipeDialog({ recipe, onClose, onApply }: { recipe: Recipe; onClose: () => void; onApply: (r: Recipe) => void }) {
  const [text, setText] = useState(() => serializeRecipe(recipe));
  const [error, setError] = useState('');
  const apply = () => {
    try {
      onApply(parseRecipe(text));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <Dialog
      title="Edit recipe as text"
      wide
      onClose={onClose}
      buttons={
        <>
          <Button isDefault onClick={apply}>
            Apply
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </>
      }
    >
      <label className="bw-recipe">
        Recipe (JSON):
        <textarea className="xp-textarea" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} rows={18} />
      </label>
      {error && (
        <div className="bw-info is-error" role="alert">
          <WarningIcon size={20} />
          <span>{error}</span>
        </div>
      )}
    </Dialog>
  );
}
