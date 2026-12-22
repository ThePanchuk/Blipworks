# itch.io-Seite: Blipworks

Alle Werte für „Create new project“ / „Edit project“ auf itch.io. Aufbau wie bei
[ZombieDoc](https://thepanchuk.itch.io/zombiedoc) und [Kugelblitz](https://thepanchuk.itch.io/kugelblitz), dazu
Downloads für Windows und macOS. Texte für Nutzer auf Englisch.

## Grunddaten

| Feld | Wert |
|---|---|
| Title | `Blipworks` |
| Project URL | `https://thepanchuk.itch.io/blipworks` |
| Short description or tagline | `Sound effects for your game, from 8-bit blips to realistic blasts. Free and offline.` |
| Classification | Tools |
| Kind of project | HTML (im Browser nutzbar), Downloads kommen zusätzlich als eigene Uploads dazu |
| Release status | Released (seit Version 1.0, 2026-12-22; vorher In development) |
| Pricing | No payments |
| Uploads | `html5`: `itch-build/blipworks-html.zip` (aus `node scripts/build-itch.mjs`), Haken „This file will be played in the browser“. `windows` + `mac`: Installer von thepanchuk.com, per butler über `.github/workflows/itch.yml` |
| Tags (max. 10) | `sound-effects`, `sfx`, `audio`, `8-bit`, `retro`, `game-development`, `generator`, `procedural`, `open-source`, `windows-xp` |
| AI generation disclosure | Yes. Bereiche: Code, Graphics, Sounds, Text (wie bei ZombieDoc/Kugelblitz). Begleitsatz: `Claude has served as a dedicated and reliable employee, whose close collaboration was instrumental in the development of the tool.` |
| Community | Comments |
| Visibility & access | zuerst **Draft**; öffentlich erst nach Freigabe durch den Nutzer |

## Embed options (HTML5)

| Option | Wert |
|---|---|
| Embed in page | Manually set size: **1280 × 800** |
| Mobile friendly | aus (gebaut für Maus und Tastatur) |
| Automatically start on page load | aus |
| Fullscreen button | an |
| Enable scrollbars | aus |
| SharedArrayBuffer support | aus |

## Uploads (Downloads)

| Kanal | Datei | Plattform-Haken |
|---|---|---|
| `html5` | Browser-Version | „This file will be played in the browser“ |
| `windows` | `Blipworks-Setup-<version>.exe` | Windows (setzt butler aus dem Kanalnamen) |
| `mac` | `Blipworks-<version>-universal.dmg` | macOS |

## Details (More information)

| Feld | Wert |
|---|---|
| Platforms | HTML5, Windows, macOS (ergibt sich aus den Uploads) |
| Languages | English |
| Inputs | Keyboard, Mouse |
| Links (falls angeboten) | Source code: https://github.com/ThePanchuk/Blipworks |

## Bilder

| Feld | Datei |
|---|---|
| Cover image (630 × 500) | `itch/images/cover-630x500.png` |
| Screenshots (in dieser Reihenfolge) | `itch/screenshots/1-retro-coin.png` … `5-rain-loop.png`, seit 1.0 zusätzlich `7-web-game.png` |
| Gameplay video or trailer | keins |
| Theme → Banner (Header) | `itch/images/logo-banner.png` (1280 × 240, volle Kopfbreite, Hintergrund = Verlauf der Titelleiste, mittig) |
| Theme → Background | `itch/images/page-background.jpg` (2560 × 1440; Repeat: None, Align: Center, Fixed) |
| Theme → Embed BG | `itch/images/embed-bg.png` (1280 × 800) |
| Devlog-Bild oben | `itch/images/devlog-header.png` |

Bilder neu erzeugen: `itch/art/compose.html?img=banner|cover|embed|background|devlog` headless in genau der
Größe aus dem Kommentar oben in der Datei aufnehmen (Banner ohne Transparenz, 1280 × 240), Hintergrund danach als
JPG speichern. Die Screenshots sind die Portfolio-Bilder (`portfolio/previews/`).

## Theme (Edit theme)

| Einstellung | Wert |
|---|---|
| Layout | Screenshots in der rechten Spalte (wie ZombieDoc/Kugelblitz) |
| Background | `#3a6ea5` (XP-Desktopblau) |
| Background 2 (Panel) | `#ece9d8` (XP-Fensterbeige) |
| Text | `#000000` |
| Link | `#0046d5` |
| Button | `#3c9a3c`, Button-Text `#ffffff` |
| Border | `#7f9db9` |
| Font | Lato (Standard; Tahoma gibt es bei itch.io nicht) |

## Description (Editor, Modus HTML)

```html
<p><strong>Sound effects for your game. From 8-bit blips to realistic blasts.</strong></p>
<p>Blipworks makes sound effects for games. Pick a category, press <strong>Generate</strong> until you like what you hear, tweak it, and export it as WAV, OGG or MP3. Every sound is a small recipe you can save and change later. It all happens on your computer: no internet, no account, no AI. And it looks like a classic Windows XP program, because why not.</p>
<h4>What's inside</h4>
<ul>
<li><strong>17 categories:</strong> coin, jump, laser, explosion, hit, power-up, UI click and magic, plus world sounds like footsteps on six surfaces, doors, gunshots, glass, water, wind, rain, fire and engines.</li>
<li><strong>Retro or realistic:</strong> Retro mode can stick to real console limits (four channels, square/triangle/noise, 16 volume steps). Realistic mode uses noise, FM and modal resonators with filters and a room.</li>
<li><strong>Generate and Mutate:</strong> one click for a new idea, one click for a small variation of the current one.</li>
<li><strong>Layers and effects</strong> for fine tuning: up to 8 layers, filters, bitcrush, echo, room and movement.</li>
<li><strong>Seamless loops</strong> for wind, rain, fire and engines.</li>
<li><strong>Your own recordings:</strong> drag an audio file in and use it as a layer.</li>
<li><strong>Export</strong> as WAV (16/24 bit), OGG or MP3, or 3, 5 or 10 variations at once, so your footsteps don't all sound the same.</li>
<li><strong>My sounds:</strong> save sounds, sort them into projects and search them. Changes are saved automatically.</li>
<li><strong>Play them in web games:</strong> a small JavaScript player plays your sounds straight from their recipes, without audio files. A sound is only about 1 KB.</li>
</ul>
<h4>Browser or download</h4>
<ul>
<li><strong>Use it here in the browser.</strong> Works best with mouse and keyboard on a computer.</li>
<li><strong>Desktop app for Windows and macOS</strong> (downloads below), with its own window, native save dialogs and an export folder per project, so sounds land right in your game.</li>
<li>macOS: the app isn't notarized yet. On first start, right-click Blipworks and choose <em>Open</em>.</li>
</ul>
<h4>Open source, and made to work with Claude</h4>
<p>Blipworks is open source (GPL-3.0). The full code is on GitHub: <a href="https://github.com/ThePanchuk/Blipworks">github.com/ThePanchuk/Blipworks</a></p>
<p>The repository comes with a guide for <a href="https://claude.ai">Claude</a> (<code>CLAUDE.md</code>), so you can drive Blipworks from Claude: download or clone the repo, open the folder in Claude Code or the Claude desktop app and tell it what you need, for example <em>“Start Blipworks”</em>, <em>“Make ten retro coin sounds for my game”</em> or <em>“Add a sound category for swords”</em>. Claude reads the guide on its own.</p>
<h4>For JavaScript games</h4>
<p>Choose <em>File → Use in a web game</em>. Blipworks saves a small player script and a <code>sounds.json</code> with your sounds, and shows the two lines of code you need. The player is MIT-licensed, so you can ship it in any game, free or commercial. A guide and an example game come with it.</p>
<h4>Keyboard</h4>
<table><thead><tr><th></th><th>Key</th></tr></thead><tbody>
<tr><td>Play / stop</td><td>Space or P / Esc</td></tr>
<tr><td>Generate / Mutate</td><td>G / M</td></tr>
<tr><td>Pick a game sound category</td><td>1–8</td></tr>
<tr><td>Export</td><td>Ctrl+E</td></tr>
<tr><td>Save in My sounds</td><td>Ctrl+S</td></tr>
<tr><td>Save / open recipe file</td><td>Ctrl+Shift+S / Ctrl+O</td></tr>
<tr><td>Undo / redo</td><td>Ctrl+Z / Ctrl+Y</td></tr>
<tr><td>All shortcuts</td><td>F1</td></tr>
</tbody></table>
<h4>Licence of your sounds</h4>
<p>The sounds you make are yours. Use them in any game, free or commercial, no credit needed.</p>
<h4>Credits</h4>
<p>© 2026 ThePanchuk. Licensed under GPL-3.0; the player for web games is also available under MIT.<br>
OGG/MP3 export with wasm-media-encoders (MIT) and LAME (LGPL). The XP look is a homage drawn from scratch; no Microsoft assets are included.</p>
```

## Veröffentlichung (Ablauf)

1. Projekt als Draft anlegen (Felder oben), `itch-build/blipworks-html.zip` als HTML hochladen, Embed-Optionen setzen.
2. Theme und Bilder eintragen.
3. Installer: Secret `BUTLER_API_KEY` im Repo setzen (itch.io → Settings → API keys), dann
   `git tag v0.7.0 && git push origin v0.7.0` oder `GITHUB_TOKEN= gh workflow run itch.yml -R ThePanchuk/Blipworks --ref main`.
   Der Workflow schiebt Browser-Version (`html5`) und beide Installer (`windows`, `mac`).
   Danach den von Hand hochgeladenen ZIP löschen, falls butler einen eigenen html5-Upload angelegt hat, und beim
   butler-Upload „This file will be played in the browser“ anhaken.
4. Seite prüfen (Browser-Version starten, Downloads sichtbar), dann öffentlich schalten.
5. Devlog aus `itch/DEVLOG.md` posten.
