/**
 * Hilfen rund um den Store: Rendern mit Zwischenspeicher, Sitzung im Browser merken,
 * Rezept-Dateien (.blip) speichern und öffnen.
 */
import {
  normalizeExportSettings,
  normalizeRecipe,
  parseBlip,
  render,
  safeFileName,
  sampleVersion,
  serializeBlip,
  type ExportSettings,
  type Recipe,
  type RenderResult,
} from '../engine';
import { storeSample } from './samplebank';

let lastRecipe: Recipe | null = null;
let lastResult: RenderResult | null = null;
let lastSamples = -1;

/**
 * Gleiches Rezept-Objekt → kein zweites Rendern (Vorschau und Play teilen sich das Ergebnis).
 * Kommt eine Aufnahme dazu (z. B. nach dem Laden beim Start), wird neu gerechnet.
 */
export function renderCached(r: Recipe): RenderResult {
  if (r !== lastRecipe || !lastResult || lastSamples !== sampleVersion()) {
    lastResult = render(r);
    lastRecipe = r;
    lastSamples = sampleVersion();
  }
  return lastResult;
}

const SESSION_KEY = 'blipworks.session.v1';

export interface Session {
  recipe: Recipe;
  counter: number;
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as { recipe?: unknown; counter?: unknown };
    return {
      recipe: normalizeRecipe(data.recipe),
      counter: typeof data.counter === 'number' && data.counter > 0 ? Math.floor(data.counter) : 1,
    };
  } catch {
    return null;
  }
}

export function saveSession(s: Session): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  } catch {
    // Speicher voll oder gesperrt – die Sitzung ist dann eben nicht gemerkt
  }
}

/** Bietet Daten als Datei-Download an (im Browser landet sie im Download-Ordner). */
export function downloadBytes(data: string | Uint8Array, fileName: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadRecipe(r: Recipe): void {
  // Aufnahmen werden eingebettet, damit die Datei auch woanders vollständig ist
  downloadBytes(serializeBlip(r), `${safeFileName(r.name)}.blip`, 'application/json');
}

/** Öffnet den Datei-Dialog; liefert das Rezept oder wirft eine verständliche Meldung. */
export function pickRecipeFile(): Promise<Recipe | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.blip,.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      try {
        const { recipe, samples } = parseBlip(await file.text());
        for (const s of samples) await storeSample(s);
        resolve(recipe);
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
}

const EXPORT_KEY = 'blipworks.export.v1';

/** Export-Einstellungen gelten für alle Sounds und bleiben über Neustarts erhalten. */
export function loadExportSettings(): ExportSettings {
  try {
    return normalizeExportSettings(JSON.parse(localStorage.getItem(EXPORT_KEY) ?? 'null'));
  } catch {
    return normalizeExportSettings(null);
  }
}

export function saveExportSettings(s: ExportSettings): void {
  try {
    localStorage.setItem(EXPORT_KEY, JSON.stringify(s));
  } catch {
    // nicht schlimm
  }
}
