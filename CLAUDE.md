# Blipworks

Soundeffekt-Generator für Videospiele (8-Bit bis realistisch), Oberfläche im Windows-XP-Stil.
Endprodukt: Desktop-App, komplett offline. Plan: `docs/PLAN.md` · Stand: `docs/PROGRESS.md` ·
Design: `docs/design/README.md`.

## Arbeitsweise

- In Etappen nach `docs/PLAN.md`. Nach jeder Etappe: Tests, Typprüfung, Build, Browser-Check,
  Eintrag in `docs/PROGRESS.md`, lokaler Commit – dann auf Feedback des Nutzers warten.
- Lokal committen; pushen nur auf ausdrücklichen Wunsch.
- Oberflächentexte englisch, Doku/Kommentare/Tests deutsch.
- Nichts, was Netz braucht: keine CDN-Schriften, keine Online-APIs, keine Telemetrie.
- XP-Look nur nachempfunden: keine Microsoft-Logos, -Bilder oder -Schriftdateien einbinden.

## Node-Falle (wie HumPad)

System-Node unter Program Files ist 18.15 und zu alt. Werkzeuge direkt mit dem fnm-Node starten:
`C:/Users/stepa/AppData/Roaming/fnm/node-versions/v20.20.2/installation/node.exe`.
`npm install` ggf. mit `--legacy-peer-deps`.

## Dev-Server

Port 3100, Eintrag `blipworks-dev` in `.claude/launch.json` (hier und in `AIgames/.claude/`).
Mit `?test` hängt die Seite `window.__bw = { store, renderCached, importAudioFile }` an.

## Aufbau

- `src/engine/` – reines TypeScript, ohne DOM: `recipe.ts` (Rezept v5, `normalizeRecipe` wandelt ältere um), `limits.ts` (Konsolen-Grenzen,
  welche Ebenen klingen, `soundLength`),
  `rng.ts` (Seed-Zufall), `presets.ts` (Kategorien mit Gruppen/Varianten, `generate`, `mutate`),
  `kit.ts` + `world.ts` (Baukasten und mehrschichtige Grundrezepte der Geräusch-Kategorien),
  `scatter.ts` (Streu-Ebene), `samples.ts` (Aufnahmen-Speicher, Aufbereitung, WAV/base64),
  `sampler.ts` (Sample-Ebene abspielen), `blip.ts` (.blip mit eingebetteten Aufnahmen),
  `export.ts` (Export-Einstellungen, Pegel, WAV 16/24, Varianten, ZIP), `dsp.ts` (Oszillatoren, Filter, Rauschen, Hall),
  `render.ts` (Rezept → Samples, Schleifen, Bewegung), `analysis.ts` (Pegel, Wellenform).
- `src/app/` – `store.ts` (Zustand, Rückgängig), `params.ts` (Regler ↔ Rezept), `session.ts`
  (Render-Zwischenspeicher, Sitzung merken, .blip speichern/öffnen), `samplebank.ts`
  (Audiodatei einlesen, Aufnahmen in IndexedDB), `encoders.ts` (OGG/MP3 über `wasm-media-encoders`,
  per `import()` nachgeladen; LAME ist LGPL), Export-Einstellungen in `session.ts`.
- `src/audio/player.ts` – spielt fertige Samples ab.
- `src/ui/xp/` – XP-Bausteine; **jeder neue Knopf nutzt `Button`, `ToolButton`, `Radio`, `Checkbox`,
  `Select` oder `xp-tasklink`/`xp-listitem` – nie ungestylte `<button>`s** (Nutzerwunsch: alles im XP-Stil).
- `src/ui/xp/icons.tsx` – alle Symbole im XP-Stil (Regeln in `docs/design/README.md`), Prüfseite `?icons`.
  Tooltips über `data-tip` (gelbe XP-Tooltips), nie `title`.
- `src/ui/App.tsx` + `panels.tsx` – Hauptfenster und Reiter-Inhalte.
- **Design-Grundsatz (Nutzerwunsch): alles orientiert sich an Windows XP** – Knöpfe, Symbole,
  Schrift (Tahoma 11 px), Tooltips, Bildlaufleisten, Dialoge.
- Tests: `node node_modules/vitest/vitest.mjs run` · Typen: `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`
  (jeweils mit dem fnm-Node).
