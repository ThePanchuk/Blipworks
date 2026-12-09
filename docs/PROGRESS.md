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

## Etappe 3 – Ebenen (2026-12-09) ✔

- **Rezept Version 2** (`src/engine/recipe.ts`): jede Ebene hat Kennung, Lautstärke, Stumm/Solo und
  optional eigene Hüllkurve (`env`: Verzögerung, Anstieg, Halten, Länge) und eigenen Tonhöhenverlauf
  (`pitch`); `null` = folgt den Hauptwerten aus *Basics*. Höchstens 8 Ebenen. Version-1-Rezepte und
  alte Sitzungen werden beim Einlesen automatisch umgewandelt.
- **Zwei neue Ebenenarten:**
  - *FM* – Träger (Welle wählbar) wird von einem Modulator verbogen; Verhältnis, Tiefe am Anfang und
    am Ende (der Klang wird mit der Zeit weicher). Für Glocken, Metall, Zaps, Knurren.
  - *Modal* – angeschlagener Körper aus abklingenden Eigenschwingungen; Material Metall, Holz, Glas
    oder Trommelfell, Nachklingzeit, Helligkeit. Klingt von selbst aus.
- **Engine:** jede hörbare Ebene läuft durch ihre eigene Hüllkurve, dann Summe → Filter →
  Sättigung → Bittiefe → Hall. Die Klanglänge reicht bis zum Ende der letzten hörbaren Ebene
  (`soundLength`). Solo: sobald eine Ebene Solo hat, klingen nur die Solo-Ebenen.
- **Layers-Reiter neu** im XP-Stil: Werkzeugzeile (*Add layer ▾* als Aufklappknopf mit
  Ebenen-Symbolen, *Duplicate*, *Delete*, Pfeile hoch/runter, Zähler „4 of 8 layers“), weißes
  Listenfeld mit Symbol, Name, Kurzinfo und kleinen M/S-Umschaltknöpfen, darunter bzw. daneben die
  Eigenschaften der gewählten Ebene in drei Gruppen: Quelle, *Pitch* (Häkchen „Own pitch“),
  *Envelope* (Häkchen „Own envelope and start delay“). Stumme Ebenen erscheinen blass und kursiv.
- Neue XP-Symbole: Ton, Rauschen, FM, Modal (Glocke), Hinzufügen, Duplizieren, Löschen, Pfeile.
- Alle Ebenen-Aktionen sind rückgängig machbar; die Auswahl selbst nicht (Oberflächenzustand).
- **78 Tests** grün (neu: Umwandlung v1→v2, jede Ebenenart klingt, Modal klingt aus, FM-Tiefe macht
  heller, Stumm/Solo, Verzögerung, eigene Tonhöhe, Store-Aktionen, Regler je Art), Typprüfung und
  Build sauber. Im Browser geprüft: Aufklappmenü mit Tastatur, Solo-Darstellung, eigene Hüllkurve,
  Rückgängig, schmale und breite Ansicht, Symbol-Prüfseite.

Nächster Schritt: Feedback des Nutzers (bitte vor allem FM- und Modal-Ebenen anhören), dann
Etappe 4.
