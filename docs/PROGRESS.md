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

## Etappe 4 – Effekte und Konsolen-Grenzen (2026-12-09) ✔

- **Rezept Version 3:** Filtertyp, Filter-Hüllkurve, Abtastraten-Reduktion, Echo und
  `limits` (Konsolen-Grenzen). Ältere Rezepte und Sitzungen werden umgewandelt und klingen wie
  vorher (Grenzen aus).
- **Effects-Reiter in drei XP-Gruppen:**
  - *Filter:* Typ Low-pass/High-pass/Band-pass, Cutoff, Resonance, Sweep (langsam über den ganzen
    Klang) und neu eine eigene Filter-Hüllkurve (Envelope ± Halbtöne, Env attack, Env decay) für
    „Wow“, Zupfen oder dumpfe Schläge. Wechsel von offenem Tiefpass auf Hochpass setzt eine
    hörbare Startfrequenz.
  - *Lo-fi:* Drive, Bitcrush, Sample rate (Abtastraten-Reduktion 500 Hz … aus).
  - *Echo and room:* Echo (Lautstärke), Echo delay, Repeats, Room. Echo verlängert den Sound um
    seine Ausklingzeit.
- **Konsolen-Grenzen** (`src/engine/limits.ts`), Häkchen „Console limits“ unter *Sound style* und
  im *Sound*-Menü, nur im Retro-Modus; **neue Retro-Sounds haben sie standardmäßig an**:
  - höchstens 4 Kanäle; Rechteck (12,5/25/50 %), Dreieck, 8-Bit-Rauschen; Sinus klingt als
    Dreieck, Sägezahn als Rechteck, FM und Modal schweigen,
  - Lautstärke in 16 Stufen, Tonhöhe und Lautstärke ändern sich nur 60-mal pro Sekunde
    (stufige Sweeps wie bei echten Konsolen),
  - kein Filter, keine Sättigung, kein Hall; Bitcrush, Abtastrate und Echo bleiben.
  - Angezeigt wird das: Hinweis unter *Sound style*, gelbe Informationsleiste im Effects-Reiter
    mit Knopf „Turn limits off“, gesperrte Regler grau, im Layers-Reiter Warn-/Info-Symbol an
    betroffenen Ebenen mit Erklärung, „1 of 4 chip channels“ in Layers und Details.
- Retro-Generate würfelt keinen Sägezahn mehr (passt nicht zu den Grenzen).
- **89 Tests** grün (neu: Hoch-/Tief-/Bandpass, Filter-Hüllkurve, Abtastrate, Echo-Lage und
  -Länge, Regler, Filtertyp-Wechsel, 4 Kanäle, FM/Filter wirkungslos unter Grenzen,
  60-Hz-/16-Stufen-Lautstärke, Sinus = Dreieck), Typprüfung und Build sauber. Im Browser geprüft:
  Grenzen-Leiste und Knopf, Filtertyp-Auswahl mit Rückgängig, Ebenen-Hinweise, Sound-Menü.

Feedback: Die Konsolen-Grenzen bleiben bei neuen Retro-Sounds standardmäßig an
(Nutzerentscheidung, 09.12.2026).

## Etappe 5 – Mehr Kategorien, realistischer (2026-12-09) ✔

- **Rezept v4** (`normalizeRecipe` wandelt v1–v3 um, alte Sounds klingen gleich): Streu-Ebene,
  Tief-/Hochpass je Rauschebene, Bewegung (`motion`), nahtlose Schleife (`loop`), Variante.
- **9 neue Kategorien** unter „World sounds“ in der Aufgabenleiste (Spiele-Sounds jetzt unter
  „Game sounds“): Footsteps (Concrete, Wood, Gravel, Grass, Metal, Snow), Door (Knock, Slam,
  Creak), Gunshot, Glass (Break, Clink), Water (Bubbles, Splash, Stream), Wind, Rain, Fire, Engine.
  Varianten stehen eingerückt unter der gewählten Kategorie (wie Unterordner im Explorer);
  Generate und Retro/Realistic behalten die Variante. Je Kategorie ein eigenes XP-Symbol.
- **Mehrschichtige Vorlagen** (`src/engine/world.ts`, Baukasten `kit.ts`): Knall + Körper +
  Nachklang, z. B. Explosion = heller Knall, fallende Druckwelle, Grollen, Trümmer; Einschlag
  (Hit) = Körper, Klatsch, Fell. Retro-Fassungen bleiben in den Konsolen-Grenzen (≤ 4 Kanäle,
  Bewegung über Vibrato + „Follows pitch“).
- **Streu-Ebene „Scatter“** (`scatter.ts`): viele kurze Ereignisse – Ticks (Regen, Knistern,
  Kies), Drops (Blasen, steigender Ton), Pings (Scherben); Dichte am Anfang/Ende, Länge,
  Tonhöhenstreuung, Rhythmus (zufällig ↔ gleichmäßig für Knarren und Auspuff). Eigener Zufall
  je Ebene; schweigt unter Konsolen-Grenzen.
- **Nahtlose Schleifen** („Seamless loop“ im Basics-Reiter; Wind, Regen, Feuer, Motor, Bach,
  Blubbern): gleichmäßige Ebenen werden über die Naht überblendet (Überblendung passt sich an:
  gleicher Ton linear, Rauschen mit gleicher Leistung), gleichmäßige Töne/Vibrato/Takt auf ganze
  Durchgänge gerundet, Hall und Echo laufen aus dem vorigen Durchgang in den Anfang. Abspielen
  wiederholt endlos bis Stop/Esc, Abspielmarke läuft mit.
- **Effects → Movement**: zufällige Böen oder gleichmäßige Welle; Speed, Swell (Lautstärke),
  Filter move (Oktaven).
- **Basics bei mehrschichtigen Sounds**: Pitch verschiebt auch Ebenen mit eigener Tonhöhe,
  Length dehnt eigene Hüllkurven und die Ringzeit mit.
- **169 Tests** grün (neu u. a.: jede Variante klingt und unterscheidet sich, Retro-Geräusche
  ohne stumme Ebenen, keine Sprünge an Schleifennähten, Lautstärke an der Naht, Hall in den
  Anfang, Takt geht genau auf, Dichte, Filter je Rauschebene, Böen, Grenzen schalten Neues ab,
  Migration v3 → v4, Store), Typprüfung und Build sauber. Längste Vorlage rendert in ~110 ms.
  Im Browser geprüft: Kategorien und Varianten, Schleife mit Abspielmarke, Movement, Scatter-
  Ebene im Layers-Reiter, Symbolseite.

Nächster Schritt: Feedback des Nutzers (bitte vor allem anhören: Schritte auf allen Böden, Tür,
Glas, Regen, Feuer, Motor – was klingt noch künstlich?), dann Etappe 6 (Sample-Import).


## 2026-12-09 – Etappe 6: Sample-Import ✅

- **Neue Ebenenart „Sample“** (Rezept v5, ältere Rezepte werden umgewandelt): eigene WAV/OGG/MP3
  über „Add layer → Sample from file...“, „Replace...“ in der Ebene oder per Drag & Drop aufs
  Fenster (XP-Hinweis „Drop to add the recording as a sample layer“; mehrere Dateien = mehrere
  Ebenen; keine Audiodatei oder 8 Ebenen voll → Sprechblase).
- **Aufbereitung** (`src/engine/samples.ts`): Dekodieren über Web Audio (`decodeAudioData`, nur
  zum Einlesen), dann Mono, höchstens 10 s (mit Hinweis), Spitzenpegel 1. Kennung = Prüfsumme des
  Inhalts, gleiche Datei zweimal = eine Aufnahme. Dateien über 60 MB werden abgelehnt.
- **Abspielen** (`sampler.ts`): Start/Ende (in ms angezeigt), Tune ±24 Halbtöne (Hermite-
  Interpolation), Backwards, Loop (Naht weich überblendet, läuft so lange wie die Hüllkurve),
  „Follows pitch“ (Sweep, Sprung, Vibrato ändern die Abspielgeschwindigkeit). Hüllkurve wird beim
  Laden auf die Länge der Aufnahme gesetzt. Kleine Wellenform im Display-Stil zeigt den Ausschnitt.
- **Speichern**: Aufnahmen liegen in IndexedDB und sind nach dem Neuladen wieder da (nicht mehr
  benutzte werden beim Start aufgeräumt). `.blip`-Dateien betten benutzte Aufnahmen ein
  (16 Bit, base64) – ein Rezept funktioniert so auch auf einem anderen Rechner.
- Fehlt eine Aufnahme, ist die Ebene stumm mit Hinweis („choose the file again“). Unter Konsolen-
  Grenzen schweigt sie wie FM/Modal/Scatter.
- **184 Tests** grün (neu: Kennung, 16-Bit-Rundweg, Mono/Kürzen/Normalisieren, WAV-Kopf,
  Rückwärts, Ausschnitt, +12 Halbtöne, knackfreie Schleife, Tonhöhe folgen, fehlende Aufnahme,
  Grenzen, Regler, .blip mit Aufnahmen, Store), Typprüfung und Build sauber.
  Im Browser geprüft: WAV einlesen (22,05 kHz → Browser-Rate), Ebene mit Wellenform/Ausschnitt,
  Rückwärts, Neuladen (Aufnahme aus IndexedDB), Drag & Drop inkl. Ablehnung einer Textdatei.

Nächster Schritt: Feedback des Nutzers (bitte mit einer eigenen Aufnahme ausprobieren: ziehen,
schneiden, rückwärts, Schleife, Tune), dann Etappe 7 (Export).


## 2026-12-09 – Etappe 7: Export ✅

- **Export-Reiter** (vorher nur Platzhalter) in Gruppen: *File format* (WAV / OGG / MP3 mit
  Erklärung; WAV 16 oder 24 Bit, OGG/MP3 in drei Qualitätsstufen; 22,05 / 44,1 / 48 kHz; mono),
  *Level* (Spitzenpegel −0,1 / −1 / −3 / −6 dB oder aus), *Variations* (1/3/5/10 Dateien,
  Unterschied „Subtle“/„Clear“, Liste der Dateien mit Play-Knopf je Variante, Rezept optional mit
  in die ZIP), darunter Zielname, Format und geschätzte Größe mit großem „Export“-Knopf.
  Einstellungen gelten für alle Sounds und bleiben gespeichert.
- **Export** auch über Toolbar „Export...“, Menü File → Export audio und Strg+E. Ein Sound = eine
  Datei; mit Varianten = ZIP (`Coin 3_01.wav` … + `Coin 3.blip`). Im Browser landet die Datei im
  Download-Ordner; nativer Speichern-Dialog kommt mit der Desktop-App (Etappe 9).
- **Engine** (`src/engine/export.ts`): Rendern in Export-Rate mit eigenem Pegel, WAV 16/24 Bit,
  Varianten (erste = Original, übrige per Mutate, wiederholbar), Windows-taugliche Dateinamen,
  Größenschätzung, kleiner ZIP-Schreiber (ohne Kompression, CRC-32).
- **OGG/MP3** (`src/app/encoders.ts`): `wasm-media-encoders` (Vorbis + LAME als WASM), wird erst
  beim ersten OGG/MP3-Export geladen (eigener Chunk). Lizenzen in `docs/PLAN.md`.
  Hinweis im Reiter: MP3 hat am Anfang eine kurze Lücke → Schleifen besser als WAV/OGG.
- **200 Tests** grün (neu: Einstellungen, Pegel/aus, Abtastrate, WAV-Kopf 16/24 Bit, Varianten
  wiederholbar und verschieden, Dateinamen, ZIP-Aufbau und CRC, OGG-Seiten, MP3-Rahmen und
  Qualität, Export mit Fortschritt), Typprüfung und Build sauber.
  Im Browser geprüft: alle Formate/Qualitäten exportiert und vom Browser wieder dekodiert
  (OGG/WAV exakt so lang wie der Sound, MP3 ~50 ms länger), ZIP mit 5 MP3s + Rezept in 0,4 s,
  Größenschätzung nah an echten Dateien, Variante abspielen, MP3-Schleifen-Hinweis.

Nächster Schritt: Feedback des Nutzers (bitte exportieren und die Dateien in einem Spiel/Player
öffnen), dann Etappe 8 (Bibliothek + Projekte).


## 2026-12-20 – Öffentlich, Webseite und erste Desktop-App

- GitHub-Repo `ThePanchuk/Blipworks` angelegt, **öffentlich**, Lizenz GPL-3.0 (`LICENSE`, Hinweis im About-Dialog),
  Branch `master` → `main`.
- Live unter https://thepanchuk.com/blipworks/ (Deploy bei jedem Push, `.github/workflows/deploy.yml`),
  Eintrag auf der Portfolio-Seite (Kategorie Apps) mit Knöpfen „Press Start“, „GitHub“, „Download“.
  Screenshots in `portfolio/previews/` (5 × 1600 × 1000).
- **Desktop-App, Vorstufe von Etappe 9:** `desktop/` = Electron-Hülle (`app://blipworks`), normales Fenster,
  Exporte über den nativen Speichern-Dialog, Selbsttest `BLIPWORKS_SELFTEST` (rendert jede Kategorie, lokal
  bestanden), Symbol `desktop/build/icon.png` (`scripts/make-icon.cjs`). Installer für Windows + Mac baut
  `.github/workflows/desktop.yml` (Knopfdruck) und legt sie nach `/dist/blipworks/download/`.
  Offen für Etappe 9: rahmenloses XP-Fenster, eigene Datei-Dialoge, Projektordner.
- `CLAUDE.md` ist jetzt eine englische Anleitung für alle, die das Repo mit Claude benutzen; Betreiber-Notizen
  in `docs/MAINTAINER.md`, dazu `README.md`. `.claude/launch.json` nur noch lokal.
- Test-Zugang `__bw` hat jetzt auch `categories`.

Nächster Schritt unverändert: Feedback zu Etappe 7, dann Etappe 8 (Bibliothek + Projekte).

## itch.io-Veröffentlichung vorbereitet (2026-12-20)

- Seite, Beschreibung, Theme und erster Devlog in `itch/` (PAGE.md, DEVLOG.md, Bilder aus `itch/art/compose.html`).
- Browser-Build für itch.io: `node scripts/build-itch.mjs` (Vite-Modus `itch`, relative Pfade, ZIP nach `itch-build/`).
- `.github/workflows/itch.yml`: bei Tag `v*` oder per Knopfdruck Browser-Version + Installer per butler auf itch.io.
- Ablauf und Regeln in `docs/MAINTAINER.md`, Abschnitt „itch.io“.

## 2026-12-21 – Etappe 8: Bibliothek + Projekte ✅

- **„My sounds“** in der Aufgabenleiste: gespeicherte Sounds als Ordnerbaum nach Projekten, Suche (Name,
  Kategorie, Variante, Projekt), darunter die Befehle zur Auswahl wie im XP-Explorer: umbenennen, Projekt
  wechseln, Kopie, löschen (mit Nachfrage), Projekt anlegen/umbenennen/löschen (Sounds bleiben erhalten).
- **Autosave:** Änderungen am geöffneten Sound (auch Mutate) landen sofort in seinem Eintrag. Generate, andere
  Kategorie/Variante, Retro/Realistic und Datei-Öffnen beginnen einen neuen Sound und überschreiben nichts.
  Rückgängig weiß, zu welchem Eintrag ein Stand gehört (`doc`/`links` in `store.ts`).
- **Strg+S speichert jetzt in „My sounds“**; die .blip-Datei liegt auf Strg+Umschalt+S („Save as recipe file“).
- **Technik:** `src/app/library.ts` (Datenmodell, Suche, Autosave), `src/app/db.ts` (IndexedDB v2 mit `sounds` und
  `projects`), `src/ui/MySounds.tsx`. Aufnahmen werden erst beim Öffnen geladen; aufgeräumt wird nur, wenn die
  Bibliothek vollständig gelesen wurde. Schreibfehler meldet die Leiste.
- **209 Tests** grün, Typprüfung und Build sauber. Im Browser geprüft: Projekt anlegen, speichern, ändern,
  Generate, neu laden, wieder öffnen. Am selben Tag nachgeholt: Dialoge zum
  Umbenennen und Löschen, doppelte Projektnamen, Suche, Kopie, Verschieben, Sound mit eigener Aufnahme nach Neuladen,
  Handy-Breite – ohne Befund.
- Bekannte Grenze: derselbe Sound in zwei Browser-Tabs gleichzeitig → die letzte Änderung gewinnt.

## 2026-12-21 – Etappe 9: Desktop-App ✅ (Version 0.9.0)

- **Rahmenloses XP-Fenster:** Unsere Titelleiste ist die echte – ziehen, Doppelklick, minimieren, maximieren,
  schließen; verblasst, wenn das Fenster nicht aktiv ist. Größe und Position werden gemerkt. „File → Exit“ geht,
  in der Taskleiste steht der Name des Sounds. Ecken bleiben eckig (`win.setShape()` holt den alten Windows-Rahmen hervor).
- **Native Dialoge:** Export und „Save as recipe file“ fragen nach dem Ort, merken sich den Ordner und melden den Pfad.
- **Exportordner je Projekt** (nur Desktop, z. B. der Sound-Ordner des Spiels): Exporte landen ohne Dialog dort, mehrere
  Varianten als einzelne Dateien statt ZIP. Der eigene Export wird ohne Nachfrage erneuert; fremde Dateien und die
  anderer Sounds nur nach Rückfrage. „Export to another place...“ umgeht den Ordner.
- **Schließen ohne Datenverlust:** Das Fenster wartet, bis alles geschrieben ist (höchstens 2 s).
- **Sicherheit:** Die Seite kennt keine Schreib-Pfade, nur Projekt-Kennungen; Dateinamen und Endungen prüft die Hülle.
- Installer enthält `LICENSE.txt` und `THIRD-PARTY.txt`.
- **Technik:** `desktop/main.cjs`, `desktop/preload.cjs`, `desktop/lib/files.cjs`, `src/app/desktop.ts`.
  Der Selbsttest prüft jetzt auch Speichern, Projektordner und „My sounds“ – in einem eigenen Wegwerf-Profil.
- **220 Tests** grün, Typprüfung und Builds sauber. Installer `Blipworks-Setup-0.9.0.exe` (116 MB, unsigniert) gebaut.
  An der gepackten bzw. laufenden App geprüft: Fensterknöpfe, Maximieren, Exit, Neustart mit allen Daten, Ändern und
  sofort schließen, echte Speichern- und Ordner-Dialoge, Rückfrage beim Ersetzen, 3 Varianten + Rezept im Ordner.
  Nicht geprüft: Ziehen des Fensters mit der Maus, Installation auf einem Rechner.
- **Veröffentlicht am 2026-12-21:** Webseite, Installer für Windows + Mac (Selbsttest auf beiden bestanden), itch.io
  (html5/windows/mac 0.9.0, neue Seitenbeschreibung, Devlog https://thepanchuk.itch.io/blipworks/devlog/1889729).

## 2026-12-21 – Etappe 10: Player-Bibliothek ✅ (Version 1.0.0)

- **Player** (`src/player/`, Klasse `BlipPlayer`): spielt Rezepte direkt im Browser-Spiel, mit derselben Engine wie das
  Programm. Gerechnet wird einmal beim Laden, danach nur noch abgespielt. 27 KB, gepackt ~12 KB, keine Abhängigkeiten.
  Als Script (`Blipworks.BlipPlayer`) und als Modul, dazu Typen für TypeScript.
- **Kann:** Pakete oder einzelne `.blip` laden, Varianten (nie zweimal dieselbe hintereinander), Lautstärke/Tempo/Richtung
  auch während des Abspielens, Schleifen, Ausblenden, Stummschalten, Stimmen-Grenze. Entsperrt den Ton bei der ersten
  Eingabe; kurze Sounds von davor verfallen, Schleifen starten dann. Unbekannte Namen warnen nur.
- **Lautstärke wie im Programm:** Der StereoPanner senkt Mono in der Mitte um 3 dB, `panGain` gleicht das aus
  (gemessen: Spitze 0,891 = −1 dBFS in der Mitte und ganz links).
- **Klang-Paket** `sounds.json` (`src/engine/pack.ts`): alle Sounds eines Projekts, eine Zeile je Sound (~1 KB), Aufnahmen
  eingebettet und nur einmal. Doppelte Namen bekommen eine Nummer.
- **In Blipworks:** *File → Use in a web game* und derselbe Befehl bei jedem Projekt in „My sounds“: Player speichern,
  Sounds speichern, Code kopieren.
- **Beispielspiel** „Coin Cart“ (`player/example/`), läuft auch per Doppelklick ohne Server. **Anleitung:** `player/README.md`.
- **Build:** `scripts/player-plugin.mjs` legt alles unter `player/` in jeden Build (Webseite, itch.io, Desktop) – offline dabei.
- `mutate` und die Varianten liegen jetzt in `vary.ts`, der ZIP-Schreiber in `zip.ts` (Player und Build-Skript brauchen
  die Kategorien nicht).
- 234 Tests grün, Desktop-Selbsttest mit neuer Prüfung „Player-Bibliothek liegt bei“ bestanden.
- **Lizenz (Entscheidung des Betreibers, 2026-12-21):** Player und die Engine-Dateien darin stehen zusätzlich unter
  MIT (`player/LICENSE.txt`), damit ihn jedes Spiel nutzen darf; das Programm bleibt GPL-3.0. Solche Dateien beginnen
  mit `// SPDX-License-Identifier: MIT OR GPL-3.0-only`; `scripts/player-plugin.mjs` bricht ab, wenn der Player eine
  Datei ohne diese Zeile enthielte.

- **Veröffentlicht am 2026-12-22:** Webseite, Installer für Windows + Mac (der Mac-Build lief erst im zweiten Versuch:
  GitHub hatte 15 Minuten lang keinen macOS-Rechner frei, Abbruch ohne Fehler im Code), itch.io (html5/windows/mac
  1.0.0, Status „Released“, Abschnitt „For JavaScript games“, 6. Screenshot `7-web-game.png`, Devlog
  https://thepanchuk.itch.io/blipworks/devlog/1892015).

Alle 10 Etappen aus `docs/PLAN.md` sind fertig. Nächster Schritt: Feedback des Nutzers.
