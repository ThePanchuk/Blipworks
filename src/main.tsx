import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { importAudioFile, restoreSamples } from './app/samplebank';
import { loadSession, renderCached, saveSession } from './app/session';
import { CATEGORIES, usedSamples } from './engine';
import { SoundStore } from './app/store';
import { App } from './ui/App';
import { IconSheet } from './ui/IconSheet';
import './ui/xp/xp.css';

// Letzte Sitzung wiederherstellen (nur der aktuelle Sound; die Bibliothek folgt in Etappe 8)
const store = new SoundStore(loadSession() ?? {});
let saveTimer = 0;
store.subscribe(() => {
  clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const { recipe, counter } = store.getState();
    saveSession({ recipe, counter });
  }, 300);
});

// Aufnahmen des letzten Sounds aus dem Browser-Speicher holen; danach rechnet die Vorschau neu
void restoreSamples(usedSamples(store.getState().recipe)).then(() => store.touch());

// Test-Zugang für automatische Browser-Prüfungen (nur mit ?test)
if (new URLSearchParams(location.search).has('test')) {
  (window as unknown as Record<string, unknown>).__bw = {
    store,
    renderCached,
    importAudioFile,
    categories: CATEGORIES.map((c) => c.id),
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has('icons') ? <IconSheet /> : <App store={store} />}
  </StrictMode>,
);
