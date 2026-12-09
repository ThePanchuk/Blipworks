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

Offen für später: Kategorie-Knöpfe zeigen ihre Beschreibung nur als Tooltip – kommt in Etappe 2 in
die XP-Aufgabenleiste.

Nächster Schritt: Feedback zum Klang, dann Etappe 2 (XP-Oberfläche).
