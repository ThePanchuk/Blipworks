# Erster Devlog-Eintrag

Aufbau wie die Launch-Posts von ZombieDoc und Kugelblitz
(https://thepanchuk.itch.io/kugelblitz/devlog/1806950/kugelblitz-is-out-roguelike-pinball-that-fights-back):
Bild oben, fette Einleitung, kurze Abschnitte mit fetten Zwischenzeilen, zwei Screenshots im Text, „What's next“,
Aufruf zum Kommentieren, fetter Schlusssatz. Zusätzlich: GitHub-Link und der Hinweis auf die Claude-Anleitung.

| Feld | Wert |
|---|---|
| Title | `Blipworks is out: sound effects for your game, made on your PC` |
| Type | Release (bzw. „Major Update“, je nachdem, was itch.io anbietet) |
| Tags | `launch`, `sound-effects`, `open-source` |
| Bilder im Text | oben `itch/images/devlog-header.png`; im Abschnitt „What it does“ `itch/screenshots/1-retro-coin.png` und `itch/screenshots/2-explosion-layers.png` |
| Anhang | keiner nötig; der Post verlinkt automatisch die Seite |
| Veröffentlichen | erst nach Freigabe durch den Nutzer und nachdem die Seite öffentlich ist |

Vom Nutzer zu prüfen: „Where it came from“ und „Why Windows XP?“ sind in der Ich-Form geschrieben. Bitte lesen, ob
es stimmt. Ebenso der Satz, dass die erzeugten Sounds frei verwendbar sind (steht auch in der Seitenbeschreibung).

## Text (HTML)

```html
<p><img src="DEVLOG-HEADER"></p>
<p><strong>Sound effects for your game. From 8-bit blips to realistic blasts.</strong></p>
<p>Blipworks is out on itch.io. It's a free sound effect generator for game developers: pick a category, press Generate, tweak the result and export it as WAV, OGG or MP3. You can use it right here in your browser, or download the desktop app for Windows and macOS. Everything runs on your computer, without internet, accounts or AI.</p>
<p><strong>Where it came from</strong></p>
<p>Every game I make needs dozens of small sounds: coins, hits, doors, footsteps. Classic 8-bit generators are great for blips, but they stop at blips. I wanted one tool that goes from a tiny retro coin all the way to a rainy street or a creaking door, and that keeps every sound as a recipe I can open and change later instead of a dead WAV file.</p>
<p><strong>What it does</strong></p>
<p><img src="SCREENSHOT-RETRO"></p>
<p><strong>Retro, with real limits.</strong> In Retro mode Blipworks can stick to what an old console could actually do: four channels, square, triangle and noise, 16 volume steps. Your coin sound will fit right next to the music.</p>
<p><img src="SCREENSHOT-LAYERS"></p>
<p><strong>Realistic, in layers.</strong> Explosions, footsteps on six surfaces, glass, water, wind, rain, fire and engines are built from up to eight layers of noise, tones, FM and resonators, with filters, echo and a room. Loops for rain or engines are seamless, and you can drop in your own recordings as a layer.</p>
<p><strong>Ten footsteps, not one.</strong> Export 3, 5 or 10 variations of a sound at once, so the player doesn't hear the same step over and over.</p>
<p><strong>Why Windows XP?</strong></p>
<p>Because the tools I grew up with looked like that, and because a sound tool should feel like a tool: menus, toolbars, a black display with a green waveform. Every button and icon is drawn from scratch.</p>
<p><strong>Open source, and built to work with Claude</strong></p>
<p>Blipworks is open source under GPL-3.0, and the code is on GitHub: <a href="https://github.com/ThePanchuk/Blipworks">github.com/ThePanchuk/Blipworks</a>. The repository comes with a guide for <a href="https://claude.ai">Claude</a> (<code>CLAUDE.md</code>). Open the folder in Claude Code or the Claude desktop app and just say what you need: <em>“start Blipworks”</em>, <em>“make ten retro coin sounds for my game”</em>, <em>“add a sound category for swords”</em>. Claude reads the guide and knows how the engine and the recipes work.</p>
<p><strong>What's next</strong></p>
<p>A sound library with projects, so all sounds of one game live together</p>
<p>A proper desktop window with native dialogs</p>
<p>A small JavaScript player that plays recipes directly in your game</p>
<p>Blipworks is free, and the sounds you make are yours to use in any game.</p>
<p><strong>Tell me what you think</strong></p>
<p>Which sound did you need that isn't there yet? What did you make with it? Leave a comment, and follow Blipworks to see the next versions.</p>
<p><strong>Thanks for trying it. Now go make some noise.</strong></p>
```

Platzhalter `DEVLOG-HEADER`, `SCREENSHOT-RETRO`, `SCREENSHOT-LAYERS` beim Anlegen durch hochgeladene Bilder ersetzen
(im itch.io-Editor über „Insert image“).

# Zweiter Devlog-Eintrag (Version 0.9)

| Feld | Wert |
|---|---|
| Title | `Blipworks 0.9: your sounds in projects, exports straight into your game` |
| Type | Major Update |
| Tags | `update`, `sound-effects`, `open-source` |
| Bilder im Text | oben `itch/screenshots/6-my-sounds.png` |
| Veröffentlicht | 2026-12-21, https://thepanchuk.itch.io/blipworks/devlog/1889729 |

```html
<p><img src="SCREENSHOT-MY-SOUNDS"></p>
<p><strong>Blipworks now remembers your sounds, and the desktop app puts them right where your game needs them.</strong></p>
<p><strong>My sounds</strong></p>
<p>Press Ctrl+S and the sound stays in the new list on the left. Make a project for each game, move sounds between projects and search them. After that, every change is saved automatically. Generate always starts a new sound, so it never overwrites one you kept.</p>
<p><strong>A real desktop app</strong></p>
<p>The Windows and macOS version now has its own XP-style window and native save dialogs. The best part: give a project an export folder, for example the sound folder of your game. From then on, Export writes straight into it. Change a sound, press Ctrl+E, done. Files that weren't made from that sound are only replaced after a question.</p>
<p><strong>Good to know</strong></p>
<p>Ctrl+S used to save a recipe file. That is now Ctrl+Shift+S. In the browser your sounds are stored in the browser itself, so save important ones as recipe files too.</p>
<p><strong>What's next</strong></p>
<p>A small JavaScript player that plays recipes directly in your game, without audio files.</p>
<p>Which sound is still missing? Tell me in the comments.</p>
```

# Dritter Devlog-Eintrag (Version 1.0)

| Feld | Wert |
|---|---|
| Title | `Blipworks 1.0: play your sounds in web games, without audio files` |
| Type | Major Update |
| Tags | `update`, `sound-effects`, `open-source` |
| Bilder | kein Bild im Text: `7-web-game.png` ist zugleich Projekt-Screenshot, itch.io zeigt es daher von selbst als Titelbild über dem Post (sonst stünde es doppelt da) |
| Veröffentlicht | 2026-12-22, https://thepanchuk.itch.io/blipworks/devlog/1892015 |

```html
<p><strong>Blipworks 1.0 is here. Your sounds can now play directly in JavaScript games, straight from their recipes.</strong></p>
<p><strong>Use in a web game</strong></p>
<p>Choose <em>File → Use in a web game</em>, or click a project and pick <em>Use in a web game</em>. Blipworks saves two things: a small player script and a <code>sounds.json</code> with your sounds. Add two lines to your game and call <code>sfx.play("Coin")</code>. No WAV or MP3 files to ship: a sound is only about 1 KB, and the player is about 12 KB.</p>
<p><strong>Made for games</strong></p>
<p>Load a sound with a few variations, and each play picks a different one, so coins and footsteps don't repeat. You can change volume, pitch and stereo position per sound, loop engines and rain and change their pitch while they play. If too many sounds play at once, the oldest one makes room. And the player takes care of the browser rule that audio may only start after the first click or key press.</p>
<p><strong>Free for any game</strong></p>
<p>The player is MIT-licensed, so you can use it in any game, free or commercial. It comes with a guide and a small example game, <em>Coin Cart</em>, that shows everything on a single page.</p>
<p><strong>Why 1.0?</strong></p>
<p>With this, everything I planned is in: retro and realistic sounds, layers and effects, export, My sounds with projects, the desktop app and now the player. From here on it's about more sounds and your ideas.</p>
<p>Which sound is still missing? Tell me in the comments.</p>
```
