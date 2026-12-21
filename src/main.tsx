import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { desktop } from './app/desktop';
import { browserDisk, connectAutosave, Library } from './app/library';
import { cleanSamples, importAudioFile, loadSamples } from './app/samplebank';
import { loadSession, renderCached, saveSession } from './app/session';
import { CATEGORIES, usedSamples } from './engine';
import { SoundStore } from './app/store';
import { App } from './ui/App';
import { IconSheet } from './ui/IconSheet';
import './ui/xp/xp.css';

// Letzte Sitzung wiederherstellen; gespeicherte Sounds liegen in der Bibliothek („My sounds“)
const store = new SoundStore(loadSession() ?? {});
const library = new Library(browserDisk);
let saveTimer = 0;
const saveNow = () => {
  clearTimeout(saveTimer);
  const { recipe, counter } = store.getState();
  saveSession({ recipe, counter, saved: store.saved });
};
store.subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(saveNow, 300);
});
// Fenster wird geschlossen oder verdeckt: nichts Ausstehendes verlieren
const flushAll = async () => {
  saveNow();
  await library.flush();
};
window.addEventListener('pagehide', () => void flushAll());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void flushAll();
});
// Desktop-App: Das Fenster wartet mit dem Schließen, bis alles geschrieben ist
desktop?.onClosing(async () => {
  (document.activeElement as HTMLElement | null)?.blur?.(); // getippten Namen übernehmen
  await flushAll();
});

void (async () => {
  // Aufnahmen des aktuellen Sounds holen; danach rechnet die Vorschau neu
  await loadSamples(usedSamples(store.getState().recipe));
  store.touch();
  const complete = await library.load();
  connectAutosave(store, library);
  // nur mit vollständig gelesener Bibliothek aufräumen – sonst gingen benötigte Aufnahmen verloren
  if (!complete) return;
  const used = library.getState().sounds.flatMap((s) => usedSamples(s.recipe));
  await cleanSamples([...used, ...usedSamples(store.getState().recipe)]);
})();

// Test-Zugang für automatische Browser-Prüfungen (nur mit ?test)
if (new URLSearchParams(location.search).has('test')) {
  (window as unknown as Record<string, unknown>).__bw = {
    store,
    library,
    renderCached,
    importAudioFile,
    categories: CATEGORIES.map((c) => c.id),
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('icons') ? <IconSheet /> : <App store={store} library={library} />}
  </StrictMode>,
);
