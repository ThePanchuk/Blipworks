/**
 * Verbindung zur Desktop-App (desktop/preload.cjs). Im Browser ist `desktop` null, dann gibt es
 * keine Fensterknöpfe und keine Exportordner, und Dateien landen im Download-Ordner.
 */
import { downloadBytes } from './session';

export interface WindowState {
  maximized: boolean;
  focused: boolean;
}

export interface OutFile {
  name: string;
  data: Uint8Array;
}

/** Ergebnis beim Schreiben in den Exportordner: geschrieben, Namen belegt oder Ordner weg. */
export interface FolderWrite {
  dir?: string;
  conflicts?: string[];
  missing?: string;
}

export interface DesktopApi {
  minimize: () => void;
  toggleMaximize: () => void;
  close: () => void;
  onWindowState: (fn: (s: WindowState) => void) => () => void;
  onClosing: (fn: () => Promise<void>) => void;
  /** Nativer Speichern-Dialog; Pfad oder null (abgebrochen). */
  saveFile: (name: string, data: Uint8Array) => Promise<string | null>;
  /** Projekt-Kennung → Exportordner. */
  folders: () => Promise<Record<string, string>>;
  chooseFolder: (project: string, name: string) => Promise<string | null>;
  forgetFolder: (project: string) => Promise<void>;
  openFolder: (project: string) => Promise<boolean>;
  writeToFolder: (project: string, sound: string, files: OutFile[], replace: boolean) => Promise<FolderWrite>;
}

export const desktop: DesktopApi | null =
  typeof window === 'undefined' ? null : ((window as unknown as { blipworksDesktop?: DesktopApi }).blipworksDesktop ?? null);

/** Speichert eine Datei; liefert die Meldung für den Nutzer oder null, wenn abgebrochen wurde. */
export async function saveOut(data: string | Uint8Array, name: string, type: string): Promise<string | null> {
  if (!desktop) {
    downloadBytes(data, name, type);
    return `“${name}” was saved to your downloads.`;
  }
  const path = await desktop.saveFile(name, typeof data === 'string' ? new TextEncoder().encode(data) : data);
  return path === null ? null : `Saved as ${path}`;
}

/** Fehler aus der Hülle kommen mit Technik-Vorspann an – der gehört nicht in die Meldung. */
export function errorText(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  return text.replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, '');
}
