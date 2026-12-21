# Blipworks

Sound effects for games – from 8-bit blips to realistic blasts. Pick a category (coin, jump, laser, explosion,
footsteps, door, rain, fire, engine …), press **Generate**, tweak the result and export it as WAV, OGG or MP3.
Every sound is a small recipe that you can save and change later. Everything happens on your computer:
no internet, no accounts, no AI. The interface looks like a classic Windows XP program.

- **Try it in the browser:** https://thepanchuk.com/blipworks/
- **Desktop app for Windows and macOS:** https://thepanchuk.com → Blipworks → **Download**
- **Source code:** this repository

## Work on Blipworks with Claude

The repository is prepared for [Claude](https://claude.ai): [`CLAUDE.md`](CLAUDE.md) explains setup, commands,
architecture and conventions, so Claude can start right away.

1. Download the repository (**Code → Download ZIP** and unpack it) or clone it:
   `git clone https://github.com/ThePanchuk/Blipworks.git`
2. Open the folder with Claude – for example in the Claude desktop app (Code tab) or with Claude Code in a
   terminal (`cd Blipworks`, then `claude`).
3. Tell Claude what you want, e.g. *“Start Blipworks”*, *“Make ten retro coin sounds for my game”*,
   *“Add a sound category for swords”* or *“Build the Windows installer”*. Claude reads `CLAUDE.md` on its own.

## Run it yourself

Requires [Node.js](https://nodejs.org) 20.19 or newer.

```bash
npm install
npm run dev        # http://localhost:3100
npm test           # unit tests
npm run build      # production build → dist/
```

Desktop app (Electron): see the section “Desktop app” in [`CLAUDE.md`](CLAUDE.md).

## Status

Version 1.0: engine, XP interface, layers, effects and console limits, world sounds, sample import, export, a sound
library with projects, the desktop app (own window, native dialogs, export straight into your game's folder) and the
[JavaScript player](player/README.md) that plays recipes directly in a web game, without audio files.
Notes in `docs/` (German).

## Tech

React 19, TypeScript, Vite, an own synthesis engine in plain TypeScript (no Web Audio graph),
`wasm-media-encoders` for OGG/MP3 (loaded on demand), Electron for the desktop app.

## Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io/), certificate by
[SignPath Foundation](https://signpath.org/) – the Windows installer is being set up for signing.

- Only installers built by the GitHub Actions workflow `.github/workflows/desktop.yml` from this repository's source
  code are signed. Nothing built elsewhere and no third-party program is signed.
- **Committers and reviewers:** [ThePanchuk](https://github.com/ThePanchuk)
- **Approvers:** [ThePanchuk](https://github.com/ThePanchuk) – every release is approved by hand before it is signed.

### Privacy

This program will not transfer any information to other networked systems unless specifically requested by the
user or the person installing or operating it. Blipworks has no accounts, no telemetry and no online services; projects
and settings stay on your computer.

## Licence

[GPL-3.0](LICENSE). The MP3 encoder (LAME, inside `wasm-media-encoders`) is LGPL.

The **player for web games** may also be used under the [MIT licence](player/LICENSE.txt), so it can go into any game.
This covers `player/`, `src/player/` and every source file that starts with
`// SPDX-License-Identifier: MIT OR GPL-3.0-only` (the parts of the engine that the player contains). Contributions to
these files are accepted under both licences. The look is inspired by
Windows XP; no Microsoft logos, images or fonts are included.
