'use strict';
// Blipworks Desktop: Electron-Hülle um die unveränderte Web-App (Build: `vite build --mode desktop` → desktop/app).
// Erste Fassung (Dez. 2026): normales Fenster, Speichern über den nativen Speichern-Dialog von Electron.
// Rahmenloses XP-Fenster, Projektordner und eigene Dialoge folgen in Etappe 9 (docs/PLAN.md).
//
// Umgebungsvariablen (nur für Tests):
//   BLIPWORKS_SELFTEST=<datei.json>  Selbsttest: Sounds aller Kategorien rendern, Ergebnis + Bildschirmfoto schreiben, beenden.
//   BLIPWORKS_FAKE_AUDIO=1           Kein Audiogerät nötig (CI).
const { app, BrowserWindow, Menu, net, protocol, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const APP_DIR = path.join(__dirname, 'app');
const ORIGIN = 'app://blipworks';
const SELFTEST = process.env.BLIPWORKS_SELFTEST || '';
const IS_MAC = process.platform === 'darwin';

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

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: 'Blipworks',
    backgroundColor: '#ece9d8',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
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

  // Exporte (<a download>) öffnen den nativen Speichern-Dialog; im Selbsttest still in den Temp-Ordner.
  wc.session.on('will-download', (_e, item) => {
    if (SELFTEST) item.setSavePath(path.join(app.getPath('temp'), item.getFilename()));
  });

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

  win.once('ready-to-show', () => win.show());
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
  const w = createWindow();
  if (SELFTEST) void selfTest(w);
});

app.on('window-all-closed', () => app.quit());
