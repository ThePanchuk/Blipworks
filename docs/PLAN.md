# Blipworks – Architektur- und Umsetzungsplan

Stand: 2026-12-09 · Ziel: **Desktop-App (Windows zuerst)**, Browser nur zum Testen · öffentlich · **komplett offline**

## 0. Ziel in einem Satz

Ein Soundeffekt-Generator für Spiele, mit dem Einsteiger in Sekunden einen passenden Sound finden
(Kategorie wählen → Generate → Mutate → Export) und Fortgeschrittene ihn in Ebenen und Effekten
genau formen – von echtem 8-Bit bis annähernd realistisch. Oberfläche im Stil eines
Windows-XP-Programms (Entwurf „D · XP Classic“, siehe `docs/design/`).

## 1. Festgelegte Entscheidungen (vom Nutzer, 2026-12-09)

| Thema | Entscheidung |
|---|---|
| Plattform | Endprodukt Desktop-App; Browser-/Handy-Build nur zum Testen |
| Netz | Keine Online-Dienste, keine KI-Generierung, keine Credits – alles läuft lokal |
| Samples | Eigene Samples importierbar (Ebenentyp „Sample“); keine mitgelieferten Samples |
| Zielgruppe | Öffentlich, möglichst intuitiv; zusammengehörige Funktionen in Reitern |
| Design | XP-Look als Grundlage (Titelleiste, Menü, Werkzeugleiste, blaue Aufgabenleiste, schwarzes Wellenform-Display, XP-Reiter, Statusleiste) |
| Name | Blipworks |
| Sprache | Oberfläche englisch, Doku/Kommentare/Tests deutsch (wie HumPad) |

## 2. Technik

- **Vite + React + TypeScript**, Tests mit **Vitest** – gleiche Basis wie HumPad.

  | Paket | Version | Lizenz | geprüft |
  |---|---|---|---|
  | vite | 8.4.2 | MIT | 2026-12-09 per `npm view` |
  | react / react-dom | 19.3.1 | MIT | 〃 |
  | @vitejs/plugin-react | 6.3.1 | MIT | 〃 |
  | typescript | 7.0.2 | Apache-2.0 | 〃 |
  | vitest | 5.1.2 | MIT | 〃 |
  | @types/react / @types/react-dom | 19.3.3 / 19.3.0 | MIT | 〃 |

  | wasm-media-encoders | 0.7.0 | MIT (enthält libvorbis/libogg: BSD, LAME: **LGPL**) | 2026-12-09 per `npm view` |

  Sonst keine Laufzeit-Abhängigkeiten: die Engine ist reines TypeScript. Der Encoder (OGG Vorbis +
  MP3) wird nur beim Export per `import()` als eigener Chunk geladen (WASM eingebettet, offline).
  **Lizenzhinweis MP3:** LAME steht unter LGPL (wie bei HumPad, alle JS/WASM-MP3-Encoder beruhen
  darauf). Als getrennt geladenes, austauschbares Modul ist das unproblematisch; in der
  Desktop-App (Etappe 9) gehört ein Lizenzhinweis in „About“ bzw. eine Lizenzdatei dazu.
- **Audio: eigene Engine in reinem TypeScript** (kein Tone.js, auch kein Web-Audio-Knotengraph).
  Die Engine rechnet die Samples selbst (`src/engine/render.ts`); Web Audio ist nur der
  Lautsprecher-Ausgang. Begründung: Soundeffekte sind kurz (eine 2-s-Explosion rendert in ~35 ms),
  und so klingt es im Browser, in Node-Tests, im Export und später im Spiel bitgenau gleich.
- **Rendern immer vorab** → Puffer → Abspielen, Wellenform, Export kommen aus demselben Puffer.
  Was man hört, ist exakt das, was exportiert wird.
- **Zufall mit Seed**: Generate/Mutate nutzen einen eigenen Zufallsgenerator mit Startwert (Seed). Ein Rezept
  plus Seed ergibt immer denselben Klang (wichtig für Tests, Undo und die Spiel-Bibliothek).
- **Desktop: Electron-Hülle** wie bei HumPad (`desktop/`), rahmenloses Fenster mit unserer eigenen
  XP-Titelleiste (Minimieren/Maximieren/Schließen funktionieren echt), native Datei-Dialoge.
- **XP-Look ohne fremde Marken**: keine Microsoft-Logos, kein Startmenü, kein Original-Hintergrund;
  Schrift Tahoma/Verdana aus dem System (nicht mitgeliefert).

## 3. Architektur – drei Schichten

```
 ┌──────────── UI (React, XP-Look) ────────────┐
 │ Fenster · Menü · Toolbar · Aufgabenleiste    │  liest Store, schickt Befehle
 │ Vorschau-Display · Reiter · Statusleiste     │
 └──────────────────┬───────────────────────────┘
                    │ Befehle (undo-fähig)
 ┌──────────────────▼───────────────────────────┐
 │ Datenmodell (reines TypeScript)               │
 │ Rezept = Kopf + Ebenen[] + Effekte[] + Seed   │ ← einzige Quelle der Wahrheit
 │ Presets · Generate/Mutate · Retro-Grenzen     │
 └──────────────────┬───────────────────────────┘
                    │ Rezept → AudioBuffer
 ┌──────────────────▼───────────────────────────┐
 │ Engine (Web Audio, offline)                   │
 │ Generatoren: Puls/Dreieck/Säge/Sinus, Rauschen│
 │ (weiß/rosa/„NES-Noise“), FM, Modal, Sample    │
 │ Hüllkurven, Filter, Drive, Crush, Hall, Echo  │
 └───────────────────────────────────────────────┘
```

Das **Rezept** ist versioniertes JSON (`{ v: 1, … }`). Es wird gespeichert, exportiert und von der
Player-Bibliothek im Spiel gelesen – deshalb von Anfang an mit Versionsnummer und Migration.

## 4. Etappen

Jede Etappe endet mit: Tests + Typprüfung + Build + Browser-Check, Eintrag in `docs/PROGRESS.md`,
lokalem Commit. **Danach wartet die Arbeit auf das Feedback des Nutzers.**

| # | Etappe | Ergebnis zum Testen |
|---|---|---|
| 1 | **Gerüst + Engine-Kern** | Projekt läuft (Port 3100), Rezept-Modell v1, Engine rendert Ton- und Rauschebene mit Hüllkurve, Tonhöhenverlauf, Filter; 8 Kategorien × 2 Modi; Zufall mit Seed; Tests für Länge, Pegel, Reproduzierbarkeit. Einfache Testseite zum Anhören. |
| 2 | **XP-Oberfläche** | Fenster mit Titelleiste, Menü (aufklappbar), Toolbar, Aufgabenleiste, Vorschau-Display, Reiter *Basics*, Statusleiste; Play/Generate/Mutate; Undo/Redo; Tastenkürzel (Leertaste = Play, G, M, Strg+Z/Y). |
| 3 | **Ebenen** | Reiter *Layers*: beliebig viele Ebenen (Tone, Noise, FM, Modal), je Ebene Lautstärke, Stumm/Solo, eigene Hüllkurve und Tonhöhe; Ebene hinzufügen/löschen/duplizieren. |
| 4 | **Effekte + Retro-Grenzen** | Reiter *Effects*: Filter mit eigener Hüllkurve, Drive, Bitcrush, Abtastraten-Reduktion, Hall, Echo. Retro-Modus erzwingt Konsolen-Grenzen (wenige Kanäle, feste Wellenformen, niedrige Auflösung) und zeigt sie an. |
| 5 | **Mehr Kategorien, realistischer** | Weitere Kategorien: Schritte (Material), Tür/Holz/Metall (Modal), Wind, Regen, Feuer, Wasser, Motor-Schleife, Schuss, Glas. Mehrschichtige Presets für Explosion/Einschlag. |
| 6 | **Sample-Import** | Eigene WAV/OGG/MP3 als Ebene (Datei-Dialog, Drag & Drop), Start/Ende, Tonhöhe, Rückwärts, Schleife. |
| 7 | **Export** | Reiter *Export*: WAV (16/24 Bit), OGG, MP3; Varianten (1/3/5/10, leicht unterschiedlich); Normalisierung; Rezept-JSON; Stapel-Export. Encoder-Lizenzen vorher prüfen (MP3-Encoder sind LGPL, siehe HumPad). |
| 8 | **Bibliothek + Projekte** | „My sounds“ in der Aufgabenleiste: Sounds speichern, umbenennen, nach Projekt gruppieren, suchen; Autosave. |
| 9 | **Desktop-App** | Electron-Hülle, rahmenloses XP-Fenster, native Dialoge, Projektordner auf der Festplatte, Windows-Installer. |
| 10 | **Player-Bibliothek** | Kleine JS-Bibliothek, die Rezepte direkt im Spiel abspielt (ohne Audiodateien), mit Beispiel und Doku. |

Die Reihenfolge ist so gewählt, dass nach jeder Etappe etwas Hörbares und Bedienbares da ist.
Etappe 5 kann vor 3/4 gezogen werden, falls die Klangqualität wichtiger ist als die Werkzeuge.

## 5. Was bewusst nicht drin ist

- Keine KI-/Cloud-Generierung, keine Konten, keine Telemetrie.
- Keine mitgelieferten Fremd-Samples (Lizenzfreiheit der Ausgabe bleibt einfach).
- Kein Musik-/Sequenzer-Teil – dafür gibt es HumPad.
