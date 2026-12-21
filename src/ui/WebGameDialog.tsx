/** „Use in a web game“: Player speichern, Sounds als Paket speichern, Code zum Einfügen. */
import { useRef, useState } from 'react';
import { packNames, serializePack, type Recipe } from '../engine';
import { errorText, saveOut } from '../app/desktop';
import type { LibraryState } from '../app/library';
import { Button, Select } from './xp/controls';
import { Dialog } from './xp/Window';

const PLAYER_ZIP = 'blipworks-player.zip';
const PACK_FILE = 'sounds.json';

/** Auswahl, die kein Projekt ist. */
const CURRENT = '#current';
const ALL = '#all';

function snippet(name: string): string {
  return `<script src="blipworks-player.js"></script>
<script>
  const sfx = new Blipworks.BlipPlayer();
  sfx.load('${PACK_FILE}');

  // later, in your game:
  sfx.play(${JSON.stringify(name).replace(/</g, '\\u003c')});
</script>`;
}

export function WebGameDialog({
  recipe,
  library,
  project,
  onClose,
}: {
  recipe: Recipe;
  library: LibraryState;
  /** Vorausgewähltes Projekt. */
  project: string | null;
  onClose: () => void;
}) {
  const inProject = (id: string) => library.sounds.filter((s) => s.project === id);
  const [choice, setChoice] = useState(() => (project && inProject(project).length ? project : library.sounds.length ? ALL : CURRENT));
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const [note, setNote] = useState<{ step: 1 | 2 | 3; text: string } | null>(null);

  const chosen = choice === CURRENT ? [] : (choice === ALL ? library.sounds : inProject(choice)).map((s) => s.recipe);
  const recipes = chosen.length ? chosen : [recipe];
  const code = snippet(packNames(recipes)[0]);
  const options = [
    { value: CURRENT, label: `Only “${recipe.name}”` },
    ...(library.sounds.length ? [{ value: ALL, label: `All of My sounds (${library.sounds.length})` }] : []),
    ...library.projects
      .map((p) => ({ value: p.id, label: p.name, count: inProject(p.id).length }))
      .filter((p) => p.count)
      .map((p) => ({ value: p.value, label: `Project “${p.label}” (${p.count})` })),
  ];

  const run = async (step: 1 | 2 | 3, job: () => Promise<string | null>) => {
    try {
      const text = await job();
      setNote(text ? { step, text } : null);
    } catch (e) {
      setNote({ step, text: errorText(e) });
    }
  };
  const savePlayer = async () => {
    const res = await fetch(`player/${PLAYER_ZIP}`);
    if (!res.ok) throw new Error('The player could not be loaded. Please try again.');
    return saveOut(new Uint8Array(await res.arrayBuffer()), PLAYER_ZIP, 'application/zip');
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // in eingebetteten Seiten (itch.io) gesperrt – dann markieren und auf dem alten Weg kopieren
      codeRef.current?.select();
      if (!document.execCommand('copy')) return 'The code is selected. Press Ctrl+C to copy it.';
    }
    return 'Copied.';
  };
  const status = (step: 1 | 2 | 3) => (
    <span className="bw-note" role="status">
      {note?.step === step ? note.text : ''}
    </span>
  );

  return (
    <Dialog title="Use in a web game" wide onClose={onClose} buttons={<Button onClick={onClose}>Close</Button>}>
      <p>JavaScript games can play your sounds straight from their recipes. You need no audio files, and a sound is only about 1 KB.</p>
      <ol className="bw-steps">
        <li>
          <b>1. Save the player</b>
          <span>A small script for your game, with a guide and an example game. You need it only once. It is free to use in any game (MIT licence).</span>
          <Button isDefault onClick={() => void run(1, savePlayer)}>
            Save player...
          </Button>
          {status(1)}
        </li>
        <li>
          <b>2. Save your sounds</b>
          <label className="bw-inline">
            Sounds: <Select label="Sounds to save" value={choice} options={options} onChange={setChoice} />
          </label>
          <Button onClick={() => void run(2, async () => saveOut(serializePack(recipes), PACK_FILE, 'application/json'))}>Save sounds...</Button>
          {status(2)}
        </li>
        <li>
          <b>3. Add this to your game</b>
          <div className="bw-recipe">
            <textarea ref={codeRef} className="xp-input" readOnly rows={8} spellCheck={false} aria-label="Code for your game" value={code} onFocus={(e) => e.target.select()} />
          </div>
          <Button onClick={() => void run(3, copy)}>Copy code</Button>
          {status(3)}
        </li>
      </ol>
    </Dialog>
  );
}
