# Blipworks – guide for Claude

Blipworks is a sound effect generator for video games – from 8-bit blips to realistic explosions, footsteps,
rain or engines. Every sound is a JSON **recipe** (layers of oscillators, noise, FM, modal resonators, scatter
and samples, plus effects) that the engine renders on the user's computer. The interface imitates Windows XP.
Product goal: a desktop app that works completely offline; the browser version is for trying it out.

This file is written for **anyone** who downloaded or cloned the repository and works on it with Claude
(Claude Code, the Claude desktop app, or similar). Read it fully before changing code.

> **Maintainer only:** if `git remote -v` shows `ThePanchuk/Blipworks` *and* you are working for its owner, also
> read `docs/MAINTAINER.md` first (deployment to thepanchuk.com, push rules, stage workflow, local quirks).
> Everyone else: ignore the deploy workflows – a fork has no secrets, and nothing here needs a server.

Further reading (written in German): `docs/PLAN.md` (plan in 10 stages, dependency licences),
`docs/PROGRESS.md` (what is done, decisions), `docs/design/README.md` (XP colours, icon rules).

## First steps when a user hands you this repository

1. Check Node: `node --version` must be **≥ 20.19** (Vite 8). `.node-version` names the version used here.
2. Install: `npm install` (if npm complains about peer dependencies: `npm install --legacy-peer-deps`).
3. Verify: `npm test` (Vitest, ~235 tests) and `npm run build` (type check + build) should both pass.
4. Run: `npm run dev` → http://localhost:3100. In Claude Code you can add a `.claude/launch.json` entry
   (`npm`, `["run", "dev"]`, port 3100) to preview it in the built-in browser.
5. Ask the user what they want to do – make sounds for their game, add a sound category, tweak the engine,
   build the desktop app …

No accounts, API keys, cloud services or AI models are needed – and none may be added (see conventions).

## Commands

```bash
npm run dev            # dev server on port 3100
npm test               # unit tests (tests/ mirrors src/)
npx tsc --noEmit       # type check only
npm run build          # type check + production build → dist/ (relative paths, runs from any folder)
npm run preview        # serve the production build
```

If `npm run …` picks up an old system Node, call the tools directly with a current `node`:
`node node_modules/vitest/vitest.mjs run`, `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`,
`node node_modules/vite/bin/vite.js build`.

Test hook: open the app with `?test` to get `window.__bw = { store, library, renderCached, importAudioFile, categories }`
(e.g. `__bw.store.pickCategory('laser'); __bw.store.generate()`). `?icons` shows all icons on one page.
In browser tests, intercept downloads (patch `HTMLAnchorElement.prototype.click`) instead of saving files.

## Using Blipworks for a game (no code changes)

Pick a category on the left (Coin, Jump, Laser, Explosion … Footsteps, Rain, Engine), choose *Retro 8-bit* or
*Realistic*, press **Generate** until you like it, **Mutate** for small changes, fine-tune in the tabs
*Basics / Layers / Effects*, then **Export** (WAV 16/24-bit, OGG, MP3, optionally several variations as a ZIP).
*Save* (Ctrl+S) keeps the sound in *My sounds* (projects, search, autosave); *Save as recipe file* writes a
`.blip` file to share (own recordings are embedded). For JavaScript games, *File → Use in a web game* saves a player and
`sounds.json`, so no audio files are needed (`player/README.md`).

## Architecture

- `src/engine/` – plain TypeScript, no DOM, fully tested: `recipe.ts` (recipe v5; `normalizeRecipe` upgrades
  older ones), `limits.ts` (console limits: which layers sound, `soundLength`), `rng.ts` (seeded randomness),
  `presets.ts` (categories with groups/variants, `generate`), `vary.ts` (`mutate`, variations), `kit.ts` + `world.ts` (building blocks
  and multi-layer base recipes of the world categories), `scatter.ts` (scatter layer), `samples.ts` (recording
  store, preparation, WAV/base64), `sampler.ts` (sample layer), `blip.ts` (`.blip` files with embedded
  recordings), `pack.ts` (sound packs for games: `sounds.json`), `export.ts` (export settings, level, WAV 16/24), `zip.ts`, `dsp.ts` (oscillators,
  filters, noise, reverb), `render.ts` (recipe → samples, loops, movement), `analysis.ts` (level, waveform).
- `src/app/` – `store.ts` (state, undo/redo, link to the saved sound), `library.ts` (My sounds: saved sounds,
  projects, search, autosave), `db.ts` (IndexedDB), `params.ts` (sliders ↔ recipe), `session.ts` (render cache,
  remembered session, save/open `.blip`, export settings), `samplebank.ts` (read audio files, recordings in
  IndexedDB), `encoders.ts` (OGG/MP3 via `wasm-media-encoders`, loaded with `import()` on first use).
- `src/audio/player.ts` – plays rendered samples inside the app.
- `src/player/` – the **player library** for web games (`BlipPlayer`), built on the same engine. It must not import
  `presets.ts`/`world.ts` (size). `player/` holds its public files: guide (`README.md`), types (`.d.ts`, written by hand –
  keep them in step with `src/player/index.ts`), example game. `scripts/player-plugin.mjs` builds everything into
  `player/` of every web build, plus `blipworks-player.zip`; the dev server offers it at `/player/example/`.
- `src/ui/xp/` – XP building blocks. **Every new control uses `Button`, `ToolButton`, `Radio`, `Checkbox`,
  `Select` or `xp-tasklink`/`xp-listitem` – never an unstyled `<button>`.** Icons live in `src/ui/xp/icons.tsx`
  (rules in `docs/design/README.md`). Tooltips via `data-tip` (yellow XP tooltips), never `title`.
- `src/ui/App.tsx` + `panels.tsx` + `MySounds.tsx` + `WebGameDialog.tsx` – main window, tab contents, saved sounds,
  *File → Use in a web game*.
- `src/app/desktop.ts` – the only door to the desktop shell: `desktop` is `null` in the browser. Save files with
  `saveOut()` (native dialog on the desktop, download in the browser). Never pass DOM/React events over the bridge.
- `desktop/` – Electron shell around the web app: `main.cjs` (frameless window, native dialogs, saves before
  closing), `preload.cjs` (bridge `window.blipworksDesktop`), `lib/files.cjs` (export folder per project, tested in
  `tests/desktop-files.test.ts`).

## Desktop app (Electron)

```bash
npx vite build --mode desktop                 # web app → desktop/app
cd desktop && npm install                     # once; if node_modules/electron/dist is missing:
node node_modules/electron/install.js         #   download the Electron binary
npx electron .                                # start (inside desktop/)
BLIPWORKS_SELFTEST=out.json BLIPWORKS_FAKE_AUDIO=1 npx electron .   # self test → out.json + out.png
node scripts/check-selftest.cjs out.json      # evaluate it
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --win nsis --x64 --publish never
                                              # → desktop/release/Blipworks-Setup-<version>.exe (unsigned)
```

The page loads from `app://blipworks/index.html` (`protocol.handle` in `desktop/main.cjs`); exports open the
native save dialog, or go straight into the export folder of the project (*My sounds* → click a project → *Choose an
export folder*); files not made from the same sound are only replaced after a question. Test with a separate profile:
`npx electron . "--user-data-dir=<folder>"` (the self test uses a temporary one by itself).
Mac builds need a Mac (`--mac dmg --universal`); `.github/workflows/desktop.yml` shows the full recipe. Version of the installer: `version` in `desktop/package.json` (keep it equal to `package.json`).
Ready-made installers: https://thepanchuk.com (Blipworks → Download).
Licence notes for the installer: `desktop/THIRD-PARTY.txt` – update it when a runtime dependency changes.

## Conventions

- **Offline only:** no CDN fonts, no online APIs, no telemetry, no AI generation, no bundled third-party samples.
- **Everything looks like Windows XP** (buttons, icons, Tahoma 11 px, tooltips, scrollbars, dialogs) – but only
  imitated: never include Microsoft logos, images or font files.
- UI text in English. Identifiers in English. Existing comments, tests and docs are German – keep the language
  of the file you edit.
- Engine code stays pure (no DOM) and gets unit tests in `tests/`. Recipe changes need a version bump and an
  upgrade path in `normalizeRecipe`.
- **Licence of the player:** files that the player bundles start with `// SPDX-License-Identifier: MIT OR GPL-3.0-only`
  and may be used under MIT. Such a file must never import a GPL-only file – the build stops if the player would
  contain one. Code that is not yours (copied, ported) never goes into these files.
- New runtime dependencies only after checking version and licence (`docs/PLAN.md`); the project is GPL-3.0,
  the MP3 encoder (LAME) is LGPL.
- Storage keys stay prefixed `blipworks.`, the IndexedDB database is called `blipworks`; no absolute paths
  (`/assets/…`, `fetch('/…')`) – the web build runs under a sub-path and inside Electron.
- After each change: `npm test`, type check, build, and a look in the browser.
