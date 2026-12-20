'use strict';
// Erzeugt desktop/build/icon.png (1024 × 1024, auch für macOS): Lautsprecher-Symbol aus index.html auf einer
// blauen Kachel im XP-Stil. Aufruf (in desktop/): node_modules/electron/dist/electron.exe scripts/make-icon.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const SIZE = 1024;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${SIZE}" height="${SIZE}">
<defs>
<linearGradient id="t" x2="0" y2="1"><stop offset="0" stop-color="#5E9BEA"/><stop offset="1" stop-color="#1F4FA8"/></linearGradient>
<linearGradient id="b" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#C9D2DF"/><stop offset="1" stop-color="#8492A9"/></linearGradient>
<linearGradient id="w" x2="0" y2="1"><stop offset="0" stop-color="#FFD27A"/><stop offset="1" stop-color="#E46A00"/></linearGradient>
</defs>
<rect x="1" y="1" width="30" height="30" rx="7" fill="url(#t)" stroke="#16397A" stroke-width=".8"/>
<g transform="translate(4 4)">
<path d="M3 8.5h4l6-5v17l-6-5H3z" fill="url(#b)" stroke="#2A3650"/>
<path d="M15.5 8.5a4.5 4.5 0 0 1 0 7M18.2 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="#7A3600" stroke-width="3.2" stroke-linecap="round"/>
<path d="M15.5 8.5a4.5 4.5 0 0 1 0 7M18.2 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="url(#w)" stroke-width="1.8" stroke-linecap="round"/>
</g>
</svg>`;
const html = `<html><body style="margin:0;background:transparent">${svg}</body></html>`;

app.whenReady().then(async () => {
  const w = new BrowserWindow({
    width: SIZE,
    height: SIZE,
    show: false,
    frame: false,
    transparent: true,
    webPreferences: { offscreen: true },
  });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 300));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: SIZE, height: SIZE });
  const out = path.join(__dirname, '..', 'build', 'icon.png');
  fs.writeFileSync(out, img.resize({ width: SIZE, height: SIZE }).toPNG());
  console.log('icon written', out, img.getSize());
  app.exit(0);
});
