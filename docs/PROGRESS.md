# Blipworks – Fortschritt

## 2026-12-09 – Konzept und Design

- Machbarkeit, Klangarten und Hilfsmittel geklärt (prozedurale Synthese als Kern, eigene Samples
  als Zusatz, keine KI/Cloud).
- Vier klickbare Design-Richtungen mit echter Klangerzeugung gebaut: A Studio, B Guided, C Console,
  D XP Classic. Leinwand: https://claude.ai/artifact/VJrZBxXGfUZsbvrwPHUkBR ·
  Figma: https://www.figma.com/design/UqbiuZ7VaHANgXSyxtPLId
- **Entscheidung: D · XP Classic ist die Grundlage.**
- Prototyp-Dateien und Referenzbild in `docs/design/`; Etappenplan in `docs/PLAN.md`.


## 2026-12-09 – Etappe 1: Gerüst + Engine-Kern ✅

- Projekt: Vite 8 + React 19 + TypeScript 7 + Vitest 5, Dev-Server Port 3100 (`blipworks-dev`).
- **Rezept-Modell v1** (`src/engine/recipe.ts`): versioniertes JSON, `normalizeRecipe` füllt Lücken
  und zwingt Werte in Grenzen (4 gültige Stellen), meldet kaputtes JSON und zu neue Versionen.
- **Seed-Zufall** (mulberry32): gleiches Rezept + Seed = bitgleicher Klang.
- **Engine in reinem TypeScript**: Rechteck (Tastgrad 12,5/25/50 %), Dreieck (im Retro-Modus
  16-stufig wie bei alten Konsolen), Sägezahn, Sinus; im Realistic-Modus kantengeglättet (PolyBLEP).
  Rauschen weiß/rosa/Schieberegister mit Sample & Hold, folgt auf Wunsch der Tonhöhe.
  Hüllkurve (Anstieg/Halten/exponentielles Abklingen), Tonhöhenverlauf oder Arpeggio-Sprung,
  Vibrato, Tiefpass mit Verlauf und Resonanz, Sättigung, Bittiefe, Hall (Freeverb-Art),
  Normalisierung auf −1 dBFS.
- **8 Kategorien × 2 Modi** als Grundrezepte, `generate` (kräftig, im Retro-Modus auch Wellenform-
  und Tastgradwechsel) und `mutate` (leicht).
- **50 Tests** grün: Reproduzierbarkeit, Grenzen, JSON-Rundweg, jede Kategorie hörbar ohne
  Übersteuerung/Knacks, Tonsprung der Münze, fallender Laser, Filter, Bittiefe, Hall, Hüllkurve,
  Tempo (Explosion < 400 ms; gemessen ~35 ms im Browser).
- **Prüfstand** unter http://localhost:3100: Modus, Kategorie, Play (Leertaste), Generate, Mutate,
  Wellenform, Rezept als JSON ansehen und ändern.



## 2026-12-09 – Etappe 2: XP-Oberfläche ✅

Nutzerwunsch dazu: **alle Knöpfe im XP-Stil.**

- **XP-Bausteine** (`src/ui/xp/`, Aussehen komplett in `xp.css`): Druckknopf mit allen XP-Zuständen
  (normal, Hover mit oranger Innenkante, gedrückt, Fokus mit blauer Innenkante und gepunktetem
  Rahmen, gesperrt, Standardknopf), flache Werkzeugleisten-Knöpfe, Fenster-Knöpfe der Titelleiste,
  Menüleiste mit Aufklappmenüs, Optionsfelder, Kontrollkästchen, Auswahllisten, Trackbar-Regler,
  Reiter, aufklappbare Kästen der Aufgabenleiste, Gruppenrahmen, Statusleiste, Sprechblase, Dialog.
  Alle Symbole selbst gezeichnet.
- **Hauptfenster** (`src/ui/App.tsx`): Titelleiste „<Name> - Blipworks“ (Maximieren wechselt
  Rahmen/Vollbild; Minimieren/Schließen melden, dass sie in der Desktop-App funktionieren),
  Menü File/Edit/View/Sound/Tools/Help, Werkzeugleiste, Aufgabenleiste (Sound tasks, Sound library,
  Details mit umbenennbarem Namen), Sound style, Vorschau mit Wellenform, Abspiel-Linie und
  Zeitangabe (Klick auf die Welle spielt ab), Reiter **Basics** (Pitch, Sweep, Jump, Length,
  Attack, Hold, Vibrato, Wobble speed), **Layers** (Wellenform, Pulsbreite, Rauschfarbe, Level,
  Detune, Grain je Ebene), **Effects** (Brightness, Filter sweep, Resonance, Drive, Bitcrush, Room),
  **Export** (Hinweis + Rezept speichern/öffnen). Statusleiste zeigt Hilfetexte zu Menüs,
  Knöpfen und Reglern.
- **Store** (`src/app/store.ts`): Rückgängig/Wiederholen (100 Schritte), ein Reglerzug = ein
  Schritt; Änderungen ohne Wirkung erzeugen keinen Schritt.
- **Regler-Definitionen** (`src/app/params.ts`): Umrechnung linear/logarithmisch, Anzeige mit
  Einheiten; Sweep ist gesperrt, solange Jump an ist, Wobble speed, solange Vibrato aus ist.
- **Tastatur**: Leertaste/P Play, Esc Stop, G Generate, M Mutate, 1–8 Kategorien, Strg+Z/Y,
  Strg+N/O/S, F1 Kürzel-Liste, F2 Umbenennen, Alt+Buchstabe öffnet Menüs, Pfeiltasten in Menüs,
  Reitern, Optionsfeldern und Kategorienliste.
- **Rezept als .blip-Datei** speichern und öffnen; Dialog „Edit recipe as text“ (JSON).
- Auto-play (Tools-Menü, Standard an): jede Änderung wird sofort angespielt, Regler beim Loslassen.
- Letzter Sound wird im Browser gemerkt und beim Neuladen wiederhergestellt.
- Handy-Ansicht: Aufgabenleiste rutscht unter die Bearbeitung, Regler einspaltig.
- Prüfstand aus Etappe 1 entfernt (JSON-Ansicht lebt im Dialog weiter).
- **64 Tests** grün (neu: Store, Rückgängig, Regler-Umrechnungen), Typprüfung und Build sauber.
  Im Browser geprüft: Menüs mit Maus und Tastatur, Hover-/Druck-Zustände, Regler + Rückgängig,
  Tastenkürzel, Dialoge mit Fokusfalle und Esc, Fehlermeldung, Wiederherstellen nach Neuladen,
  Handy-Breite.

### Nachtrag Etappe 2 – noch mehr XP

Nutzerwunsch: **auch die Symbole im XP-Stil, allgemein alles an Windows XP orientieren.**

- Alle Symbole neu gezeichnet nach XP-Regeln (Licht von oben links, satte Verläufe, Umriss in
  dunklerer Füllfarbe, Glanzlicht, weicher Schlagschatten, Gegenstände räumlich): Programm
  (Lautsprecher), Play, Stop, Generate (Würfel), Mutate (Zauberstab), Undo/Redo, New, Open, Save
  (Diskette), Export, Info, Warnung. Neu: je ein Symbol für die 8 Kategorien (Münze, Ball, Laser,
  Explosion, Treffer, Pfeil nach oben, Knopf mit Mauszeiger, Zaubertrank). Favicon = Programmsymbol.
  Prüfseite aller Symbole in 16/24/48 px: http://localhost:3100/?icons
- Schrift wie bei XP: Tahoma 11 px.
- Gelbe XP-Tooltips (`data-tip`) statt Browser-Tooltips.
- Bildlaufleisten im blauen Luna-Stil mit Pfeilknöpfen und Griffrillen.
- Griffe links an Menü- und Werkzeugleiste, Größengriff unten rechts in der Statusleiste.
- „Sound tasks“ als hervorgehobener Kasten mit dunkelblauem Kopf (wie „System Tasks“).
- Details-Kasten mit großem Kategorie-Symbol, Sprechblase mit Zipfel und Info-Symbol,
  Fehlermeldungen mit Warn-Symbol, Fensterrahmen mit dunkler Außenkante.

Nächster Schritt: Feedback des Nutzers, dann Etappe 3 (Ebenen hinzufügen/löschen, Stumm/Solo,
eigene Hüllkurve je Ebene, FM und Modal).
