'use strict';
// Dateiarbeit der Desktop-App ohne Electron-Abhängigkeit (getestet in tests/desktop-files.test.ts):
// erlaubte Dateinamen, Ordner je Projekt mit Überschreib-Schutz, kleine JSON-Ablagen, Fensterposition.
const fs = require('node:fs');
const path = require('node:path');

const EXTENSIONS = new Set(['.wav', '.ogg', '.mp3', '.zip', '.blip']);

/** Reiner Dateiname mit erlaubter Endung – keine Pfade, keine versteckten Dateien. */
function isSafeName(name) {
  return (
    typeof name === 'string' &&
    name.length > 0 &&
    name.length <= 200 &&
    !name.startsWith('.') &&
    !/[\\/:*?"<>|\u0000-\u001f]/.test(name) &&
    EXTENSIONS.has(path.extname(name).toLowerCase())
  );
}

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function readJson(file) {
  try {
    const o = JSON.parse(fs.readFileSync(file, 'utf8'));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}

/** Erst daneben schreiben, dann umbenennen: Ein Absturz hinterlässt nie eine halbe Datei. */
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2));
  fs.renameSync(`${file}.tmp`, file);
}

/**
 * Exportordner je Projekt. Merkt sich, welcher Sound welche Datei geschrieben hat: Der eigene Export darf
 * ohne Nachfrage erneuert werden, fremde Dateien und die anderer Sounds nicht.
 */
class ProjectFolders {
  constructor(file) {
    this.file = file;
    this.map = {};
    for (const [id, v] of Object.entries(readJson(file))) {
      if (v && typeof v.path === 'string') this.map[id] = { path: v.path, owners: v.owners && typeof v.owners === 'object' ? v.owners : {} };
    }
  }

  /** Projekt-Kennung → Ordnerpfad. */
  list() {
    return Object.fromEntries(Object.entries(this.map).map(([id, v]) => [id, v.path]));
  }

  pathOf(project) {
    return Object.hasOwn(this.map, project) ? this.map[project].path : null;
  }

  set(project, dir) {
    if (this.pathOf(project) === dir) return;
    this.map[project] = { path: dir, owners: {} };
    writeJson(this.file, this.map);
  }

  forget(project) {
    if (this.pathOf(project) === null) return;
    delete this.map[project];
    writeJson(this.file, this.map);
  }

  /**
   * Schreibt alle Dateien oder keine (wenn ein Name belegt ist und `replace` fehlt).
   * → { dir } | { conflicts: [Namen] } | { missing: Pfad }
   */
  write(project, sound, files, replace) {
    const dir = this.pathOf(project);
    if (dir === null) throw new Error('This project has no folder yet.');
    if (!Array.isArray(files) || !files.length || !files.every((f) => isSafeName(f.name) && f.data instanceof Uint8Array)) {
      throw new Error('This file name cannot be used.');
    }
    if (!isDir(dir)) return { missing: dir };
    const { owners } = this.map[project];
    const key = (name) => name.toLowerCase();
    if (!replace) {
      const conflicts = files.map((f) => f.name).filter((n) => fs.existsSync(path.join(dir, n)) && owners[key(n)] !== sound);
      if (conflicts.length) return { conflicts };
    }
    for (const f of files) {
      fs.writeFileSync(path.join(dir, f.name), f.data);
      owners[key(f.name)] = sound;
    }
    writeJson(this.file, this.map);
    return { dir };
  }
}

/** Gemerkte Fensterposition nur übernehmen, wenn die Titelleiste auf einem Bildschirm erreichbar ist. */
function fitBounds(saved, workAreas, min) {
  const ok = saved && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(saved[k]));
  if (!ok) return null;
  const b = { x: Math.round(saved.x), y: Math.round(saved.y), width: Math.round(Math.max(min.width, saved.width)), height: Math.round(Math.max(min.height, saved.height)) };
  const reachable = workAreas.some(
    (a) => b.y >= a.y - 8 && b.y + 30 <= a.y + a.height && Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x) >= 200,
  );
  return reachable ? b : null;
}

module.exports = { isSafeName, isDir, readJson, writeJson, ProjectFolders, fitBounds };
