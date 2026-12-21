'use strict';
// Blipworks Desktop: Electron-Hülle um die unveränderte Web-App (Build: `vite build --mode desktop` → desktop/app).
// Rahmenloses Fenster – Titelleiste und Fensterknöpfe zeichnet die Web-App selbst. Über preload.cjs bekommt sie
// Fensterbefehle, den nativen Speichern-Dialog und Exportordner je Projekt.
//
// Umgebungsvariablen (nur für Tests):
//   BLIPWORKS_SELFTEST=<datei.json>  Selbsttest: Sounds aller Kategorien rendern, Ergebnis + Bildschirmfoto schreiben, beenden.
//   BLIPWORKS_FAKE_AUDIO=1           Kein Audiogerät nötig (CI).
const { app, BrowserWindow, dialog, ipcMain, Menu, net, protocol, screen, shell } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { fitBounds, isDir, isSafeName, ProjectFolders, readJson, writeJson } = require('./lib/files.cjs');

const APP_DIR = path.join(__dirname, 'app');
const ORIGIN = 'app://blipworks';
const SELFTEST = process.env.BLIPWORKS_SELFTEST || '';
const IS_MAC = process.platform === 'darwin';
const MIN = { width: 960, height: 640 };

// Der Selbsttest arbeitet in einem frischen Ordner und rührt die echten Sounds nicht an.
const TEST_DIR = SELFTEST ? fs.mkdtempSync(path.join(os.tmpdir(), 'blipworks-test-')) : '';
if (SELFTEST) app.setPath('userData', path.join(TEST_DIR, 'profile'));

// Vorhören darf ohne vorherigen Klick starten (eigene App, keine fremden Seiten).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (process.env.BLIPWORKS_FAKE_AUDIO === '1') app.commandLine.appendSwitch('disable-audio-output');

// Eigenes Protokoll statt file://: feste Herkunft für IndexedDB/localStorage (Sitzung, Aufnahmen),
// sicherer Kontext und funktionierende Modul-/WASM-Ladevorgänge.
protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

const primary = SELFTEST !== '' || app.requestSingleInstanceLock();
if (!primary) app.quit();

let win = null;

function serveApp() {
  protocol.handle('app', (req) => {
    const url = new URL(req.url);
    if (url.host !== 'blipworks') return new Response('Not found', { status: 404 });
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

// ---------------------------------------------------------------------------------------------
// Kleine Ablage neben den Browser-Daten: Fensterposition und zuletzt benutzter Ordner (settings.json),
// Exportordner je Projekt (folders.json).

const dataFile = (name) => path.join(app.getPath('userData'), name);
let folders = null;

function remember(patch) {
  try {
    writeJson(dataFile('settings.json'), { ...readJson(dataFile('settings.json')), ...patch });
  } catch {
    // Komfort-Daten – ohne sie startet die App mit den Standardwerten
  }
}

function setUpIpc() {
  folders = new ProjectFolders(dataFile('folders.json'));
  // Nur die eigene Seite darf Befehle geben
  const own = (e) => win !== null && e.sender === win.webContents && (e.senderFrame?.url ?? '').startsWith(`${ORIGIN}/`);
  const on = (channel, fn) => ipcMain.on(channel, (e) => own(e) && fn());
  const handle = (channel, fn) =>
    ipcMain.handle(channel, (e, ...args) => {
      if (!own(e)) throw new Error('Not allowed');
      return fn(...args);
    });

  on('win:minimize', () => win.minimize());
  on('win:toggle-maximize', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
  on('win:close', () => win.close());
  on('win:state?', sendState);

  // → Pfad der gespeicherten Datei oder null (abgebrochen)
  handle('file:save', async (name, data) => {
    if (!isSafeName(name) || !(data instanceof Uint8Array)) throw new Error('This file name cannot be used.');
    let target = path.join(TEST_DIR, name);
    if (!SELFTEST) {
      const last = readJson(dataFile('settings.json')).saveDir;
      const ext = path.extname(name).slice(1);
      const label = { wav: 'WAV audio', ogg: 'OGG audio', mp3: 'MP3 audio', zip: 'ZIP archive', blip: 'Blipworks recipe', json: 'Sound pack for games' }[ext];
      const res = await dialog.showSaveDialog(win, {
        title: { blip: 'Save recipe', json: 'Save sounds for a game' }[ext] ?? (name === 'blipworks-player.zip' ? 'Save player' : 'Export sound'),
        defaultPath: path.join(typeof last === 'string' && isDir(last) ? last : app.getPath('documents'), name),
        filters: [{ name: label, extensions: [ext] }],
      });
      if (res.canceled || !res.filePath) return null;
      target = res.filePath;
      remember({ saveDir: path.dirname(target) });
    }
    await fs.promises.writeFile(target, data);
    return target;
  });

  handle('folder:list', () => folders.list());
  // → Pfad oder null (abgebrochen)
  handle('folder:choose', async (project, name) => {
    let dir = path.join(TEST_DIR, 'game');
    if (SELFTEST) fs.mkdirSync(dir, { recursive: true });
    else {
      const old = folders.pathOf(String(project));
      const res = await dialog.showOpenDialog(win, {
        title: `Export folder for “${String(name)}”`,
        buttonLabel: 'Use this folder',
        defaultPath: old && isDir(old) ? old : app.getPath('documents'),
        properties: ['openDirectory', 'createDirectory', 'promptToCreate'],
      });
      if (res.canceled || !res.filePaths[0]) return null;
      dir = res.filePaths[0];
      fs.mkdirSync(dir, { recursive: true });
    }
    folders.set(String(project), dir);
    return dir;
  });
  handle('folder:forget', (project) => folders.forget(String(project)));
  // → false, wenn es den Ordner nicht (mehr) gibt
  handle('folder:open', async (project) => {
    const dir = folders.pathOf(String(project));
    if (dir === null || !isDir(dir)) return false;
    return (await shell.openPath(dir)) === '';
  });
  handle('folder:write', (project, sound, files, replace) => folders.write(String(project), String(sound), files, replace === true));
}

function sendState() {
  win?.webContents.send('win:state', { maximized: win.isMaximized(), focused: win.isFocused() });
}

/**
 * Beim Schließen (Knopf, Alt+F4, Taskleiste) darf die Web-App erst fertig speichern. Antwortet sie nicht
 * (Seite hängt oder ist nicht geladen), geht das Fenster nach kurzer Zeit trotzdem zu.
 */
function saveBeforeClose(w) {
  let done = false;
  let timer = null;
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    if (!w.isDestroyed()) w.close();
  };
  ipcMain.on('win:closed', (e) => !w.isDestroyed() && e.sender === w.webContents && finish());
  w.webContents.on('render-process-gone', finish);
  w.on('close', (e) => {
    if (done) return;
    e.preventDefault();
    if (timer) return;
    remember({ bounds: w.getNormalBounds(), maximized: w.isMaximized() });
    w.webContents.send('win:closing');
    timer = setTimeout(finish, 2000);
  });
}

function createWindow() {
  const settings = readJson(dataFile('settings.json'));
  const bounds = fitBounds(
    settings.bounds,
    screen.getAllDisplays().map((d) => d.workArea),
    MIN,
  );
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    ...bounds,
    minWidth: MIN.width,
    minHeight: MIN.height,
    title: 'Blipworks',
    backgroundColor: '#0831d9',
    frame: false, // Ecken bleiben eckig: win.setShape() würde den alten Windows-Rahmen sichtbar machen
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  const wc = win.webContents;

  // Nur Dateizugriff und Zwischenablage – kein Mikrofon, keine Kamera, kein Standort.
  const allowed = new Set(['fileSystem', 'clipboard-sanitized-write', 'clipboard-read']);
  wc.session.setPermissionRequestHandler((_wc, permission, cb) => cb(allowed.has(permission)));
  wc.session.setPermissionCheckHandler((_wc, permission) => allowed.has(permission));

  // Links nach außen im Standardbrowser öffnen, die App selbst nie wegnavigieren (auch nicht beim Ablegen von Dateien).
  wc.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (!url.startsWith(ORIGIN + '/')) e.preventDefault();
  });

  // Entwicklerwerkzeuge zur Fehlersuche: Ctrl+Shift+I.
  wc.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.control && input.shift && input.key.toLowerCase() === 'i') wc.toggleDevTools();
  });

  for (const ev of ['maximize', 'unmaximize', 'focus', 'blur']) win.on(ev, sendState);
  saveBeforeClose(win);
  win.once('ready-to-show', () => {
    if (settings.maximized === true) win.maximize();
    win.show();
  });
  win.on('closed', () => (win = null));
  void win.loadURL(`${ORIGIN}/index.html${SELFTEST ? '?test' : ''}`);
  return win;
}

// ---------------------------------------------------------------------------------------------
// Selbsttest: rendert je Kategorie einen neuen Sound, prüft Länge und Pegel, sammelt Konsolenfehler.

async function selfTest(w) {
  const wc = w.webContents;
  const errors = [];
  wc.on('console-message', (e) => {
    if (e.level === 'error') errors.push(String(e.message).slice(0, 300));
  });
  wc.on('render-process-gone', (_e, d) => errors.push(`render-process-gone: ${d.reason}`));
  await new Promise((r) => wc.once('did-finish-load', r));
  await new Promise((r) => (w.isVisible() ? r() : w.once('show', r)));
  const result = { electron: process.versions.electron, errors };
  try {
    result.sounds = await wc.executeJavaScript(`(async () => {
      for (let i = 0; i < 100 && !window.__bw; i++) await new Promise((r) => setTimeout(r, 100));
      const bw = window.__bw;
      if (!bw) throw new Error('test harness missing');
      const out = [];
      for (const id of bw.categories) {
        bw.store.pickCategory(id);
        bw.store.generate();
        const r = bw.renderCached(bw.store.getState().recipe);
        let peak = 0;
        for (const s of r.samples) peak = Math.max(peak, Math.abs(s));
        out.push({ name: bw.store.getState().recipe.name, duration: Math.round(r.duration * 1000) / 1000, peak: Math.round(peak * 1000) / 1000 });
      }
      return out;
    })()`);
    result.desktop = await wc.executeJavaScript(`(async () => {
      const bw = window.__bw;
      const d = window.blipworksDesktop;
      if (!d) throw new Error('desktop bridge missing');
      const data = new Uint8Array([1, 2, 3]);
      const file = (name) => [{ name, data }];
      const out = { saved: await d.saveFile('Self test.wav', data) };
      out.folder = await d.chooseFolder('p', 'Self test');
      out.first = await d.writeToFolder('p', 'a', file('Coin.wav'), false);
      out.again = await d.writeToFolder('p', 'a', file('Coin.wav'), false);
      out.other = await d.writeToFolder('p', 'b', file('Coin.wav'), false);
      out.escape = await d.writeToFolder('p', 'a', file('../evil.wav'), true).then(() => 'written', () => 'refused');
      const before = bw.library.getState().sounds.length;
      bw.library.add(bw.store.getState().recipe);
      await bw.library.flush();
      out.library = bw.library.getState().sounds.length === before + 1 && bw.library.getState().stored;
      const player = await fetch('player/blipworks-player.zip');
      out.player = player.ok && (await player.arrayBuffer()).byteLength > 50000;
      return out;
    })()`);
    await new Promise((r) => setTimeout(r, 500));
    fs.writeFileSync(SELFTEST.replace(/\.json$/, '') + '.png', (await wc.capturePage()).toPNG());
  } catch (err) {
    result.failure = String(err && err.stack ? err.stack : err);
  }
  fs.writeFileSync(SELFTEST, JSON.stringify(result, null, 2));
  app.exit(result.failure ? 1 : 0);
}

app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});

app.whenReady().then(() => {
  if (!primary) return;
  // Windows: kein Menü (Blipworks hat sein eigenes). macOS braucht ein App-Menü, sonst fehlen Cmd+C/V/A/Q.
  // Undo/Redo bewusst nicht im Menü – die übernimmt Blipworks selbst.
  const edit = { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] };
  Menu.setApplicationMenu(IS_MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, edit, { role: 'windowMenu' }]) : null);
  serveApp();
  setUpIpc();
  const w = createWindow();
  if (SELFTEST) void selfTest(w);
});

app.on('window-all-closed', () => app.quit());
