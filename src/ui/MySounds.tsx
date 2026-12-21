/**
 * „My sounds“ in der Aufgabenleiste: gespeicherte Sounds als Ordnerbaum nach Projekten, Suche und
 * darunter – wie die „Datei- und Ordneraufgaben“ im XP-Explorer – die Befehle zur Auswahl.
 */
import { useMemo, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { groupSounds, type Library, type Project, type SavedSound } from '../app/library';
import { Select } from './xp/controls';
import { CategoryIcon, CopyIcon, DeleteIcon, ExportIcon, FolderIcon, RenameIcon, SaveIcon, WarningIcon, WebGameIcon } from './xp/icons';

export interface MySoundsActions {
  open: (s: SavedSound) => void;
  save: () => void;
  rename: () => void;
  copy: () => void;
  remove: (s: SavedSound) => void;
  move: (s: SavedSound, project: string | null) => void;
  newProject: () => void;
  renameProject: (p: Project) => void;
  removeProject: (p: Project) => void;
  /** Dialog „Use in a web game“ mit den Sounds dieses Projekts. */
  webGame: (p: Project) => void;
  /** Nur Desktop-App: Exportordner des Projekts. */
  chooseFolder: (p: Project) => void;
  openFolder: (p: Project) => void;
  forgetFolder: (p: Project) => void;
}

const NONE = '';

export function MySounds({
  library,
  current,
  target,
  closed,
  onTarget,
  onClosed,
  onListKey,
  actions,
  exportFolders,
}: {
  library: Library;
  /** Eintrag des geöffneten Sounds oder null. */
  current: string | null;
  /** Projekt, in das neue Sounds kommen. */
  target: string | null;
  closed: readonly string[];
  onTarget: (project: string | null) => void;
  onClosed: (closed: string[]) => void;
  onListKey: (e: KeyboardEvent<HTMLDivElement>) => void;
  actions: MySoundsActions;
  /** Projekt-Kennung → Exportordner; null im Browser, dort gibt es keine. */
  exportFolders: Record<string, string> | null;
}) {
  const lib = useSyncExternalStore(library.subscribe, library.getState);
  const [query, setQuery] = useState('');
  /** Angeklickter Ordner: seine Befehle stehen unter der Liste. */
  const [folderId, setFolderId] = useState<string | null>(null);
  const groups = useMemo(() => groupSounds(lib, query), [lib, query]);
  const sound = library.get(current);
  const folder = lib.projects.find((p) => p.id === folderId);
  const targetProject = lib.projects.find((p) => p.id === target);
  const exportFolder = folder && exportFolders?.[folder.id];
  const searching = query.trim() !== '';
  const empty = lib.sounds.length === 0 && lib.projects.length === 0;

  const item = (s: SavedSound) => (
    <button
      key={s.id}
      type="button"
      className="xp-listitem bw-sound"
      aria-pressed={s.id === current}
      data-tip={`Open and play “${s.recipe.name}”`}
      onClick={() => {
        setFolderId(null);
        actions.open(s);
      }}
    >
      <CategoryIcon id={s.recipe.category} />
      <span className="bw-ellipsis">{s.recipe.name}</span>
    </button>
  );

  return (
    <>
      {!lib.stored && (
        <p className="bw-shelf-warn" role="alert">
          <WarningIcon size={16} />
          <span>Sounds can't be stored on this computer right now. Save them as recipe files to keep them.</span>
        </p>
      )}
      {lib.sounds.length > 0 && (
        <input
          type="search"
          className="xp-input bw-search"
          placeholder="Search my sounds"
          aria-label="Search my sounds"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && query) {
              e.stopPropagation();
              setQuery('');
            }
          }}
        />
      )}
      {empty ? (
        <span className="bw-note">Save a sound to find it here again. Later changes are saved automatically.</span>
      ) : (
        <div className="bw-shelf" role="group" aria-label="Saved sounds" onKeyDown={onListKey}>
          {groups.map(({ project, sounds }) => {
            if (!project) return sounds.map(item);
            const open = searching || !closed.includes(project.id);
            return (
              <div key={project.id} className="bw-cat-entry">
                <button
                  type="button"
                  className={`xp-listitem bw-sound bw-folder${folder?.id === project.id ? ' is-picked' : ''}`}
                  aria-expanded={open}
                  aria-label={`Project ${project.name}, ${sounds.length} ${sounds.length === 1 ? 'sound' : 'sounds'}`}
                  onClick={() => {
                    // erster Klick wählt aus (und klappt auf), weitere Klicks klappen um
                    const picked = folder?.id === project.id;
                    if (!open) onClosed(closed.filter((id) => id !== project.id));
                    else if (picked) onClosed([...closed, project.id]);
                    setFolderId(project.id);
                    onTarget(project.id);
                  }}
                >
                  <FolderIcon open={open} />
                  <span className="bw-ellipsis">{project.name}</span>
                  <span className="sub">{sounds.length}</span>
                </button>
                {open && (
                  <div className="bw-variants">
                    {sounds.map(item)}
                    {!sounds.length && <span className="bw-note bw-empty">empty</span>}
                  </div>
                )}
              </div>
            );
          })}
          {!groups.length && <span className="bw-note bw-empty">Nothing found.</span>}
        </div>
      )}

      <div className="bw-shelf-tasks">
        {!sound && (
          <button type="button" className="xp-tasklink" onClick={actions.save} data-tip="Keep this sound in My sounds (Ctrl+S)">
            <SaveIcon size={16} />
            <span className="bw-ellipsis">{targetProject ? `Save this sound to “${targetProject.name}”` : 'Save this sound'}</span>
          </button>
        )}
        {sound && !folder && (
          <>
            {lib.projects.length > 0 && (
              <label className="bw-inline bw-shelf-move">
                Project:
                <Select
                  label="Project of this sound"
                  value={sound.project ?? NONE}
                  options={[{ value: NONE, label: '(none)' }, ...lib.projects.map((p) => ({ value: p.id, label: p.name }))]}
                  onChange={(v) => actions.move(sound, v === NONE ? null : v)}
                />
              </label>
            )}
            <button type="button" className="xp-tasklink" onClick={actions.rename}>
              <RenameIcon /> Rename this sound
            </button>
            <button type="button" className="xp-tasklink" onClick={actions.copy} data-tip="Keeps this version and continues with a copy">
              <CopyIcon /> Make a copy
            </button>
            <button type="button" className="xp-tasklink" onClick={() => actions.remove(sound)}>
              <DeleteIcon /> Delete this sound
            </button>
          </>
        )}
        {folder && exportFolders && (
          <>
            {exportFolder && (
              <>
                <span className="bw-note bw-ellipsis" data-tip={exportFolder}>
                  Exports go to {exportFolder}
                </span>
                <button type="button" className="xp-tasklink" onClick={() => actions.openFolder(folder)}>
                  <FolderIcon open /> Open the export folder
                </button>
              </>
            )}
            <button
              type="button"
              className="xp-tasklink"
              onClick={() => actions.chooseFolder(folder)}
              data-tip="For example the sound folder of your game. Exports of this project are saved there directly."
            >
              <ExportIcon size={16} /> {exportFolder ? 'Change the export folder' : 'Choose an export folder'}
            </button>
            {exportFolder && (
              <button type="button" className="xp-tasklink" onClick={() => actions.forgetFolder(folder)} data-tip="Ask for a place at every export again. No files are deleted.">
                <DeleteIcon /> Stop using this folder
              </button>
            )}
          </>
        )}
        {folder && (
          <>
            <button type="button" className="xp-tasklink" onClick={() => actions.webGame(folder)} data-tip="Play these sounds in a JavaScript game, without audio files">
              <WebGameIcon /> Use in a web game
            </button>
            <button type="button" className="xp-tasklink" onClick={() => actions.renameProject(folder)}>
              <RenameIcon /> Rename this project
            </button>
            <button type="button" className="xp-tasklink" onClick={() => actions.removeProject(folder)}>
              <DeleteIcon /> Delete this project
            </button>
          </>
        )}
        <button type="button" className="xp-tasklink" onClick={actions.newProject} data-tip="A folder for the sounds of one game">
          <FolderIcon add /> Make a new project
        </button>
      </div>
    </>
  );
}
