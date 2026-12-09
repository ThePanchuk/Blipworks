# Design-Vorlage

- `xp-classic.png` – Referenzbild des gewählten Entwurfs „D · XP Classic“ (1280 × 800).
- `prototype/XP.dc.html` – der klickbare Entwurf (Format der Claude-Design-Leinwand). Farben,
  Abstände und Bausteine daraus übernehmen.
- `prototype/engine.js` – Prototyp der Klang-Engine aus der Designphase. Dient als Ausgangspunkt
  für Etappe 1, wird dort in TypeScript neu und testbar aufgebaut.
- `prototype/preview.html` – kleiner Nachbau des Leinwand-Formats, mit dem die Entwürfe lokal
  angezeigt und nach Figma übertragen wurden (`?b=XP`, `&tab=…`, `&flat` zeichnet Regler nach).
- `prototype/Main|Guided|Console.dc.html` – die verworfenen Richtungen A–C, nur zum Nachschlagen.

## XP-Bausteine (Farben)

| Baustein | Werte |
|---|---|
| Titelleiste | Verlauf `#0997FF → #0053EE (8 %) → #0050EE (40 %) → #0066FF (88 %) → #003DD7`, Rahmen `#0831D9` |
| Fensterfläche | `#ECE9D8`, Trennlinien `#D4D0C8` |
| Aufgabenleiste | Verlauf `#7BA2E7 → #6375D6`, Kästen `#D6DFF7`, Kopf `#FFFFFF → #C6D3F7`, Kopfschrift `#215DC6` |
| Auswahl | `#316AC5` mit weißer Schrift |
| Knöpfe | Rahmen `#003C74`, Verlauf `#FFFFFF → #ECEBE6 → #D6D0C5` |
| Gruppenrahmen | Rahmen `#D0D0BF`, Titel `#0046D5` |
| Reiter | Rahmen `#919B9C`, aktiver Reiter oben `#FFC83C`, Seite `#FCFCFE` |
| Vorschau-Display | Schwarz, Welle `#3CFF3C`, Gitter `#146314` |
| Hinweis-Sprechblase | `#FFFFE1`, Rahmen schwarz |
| Schrift | Tahoma, Verdana (System), Titel Trebuchet MS |

Hinweis Figma-Import: `fieldset/legend` und native Schieberegler kommen dort kaputt an – Gruppenrahmen
als `div` mit aufgesetztem Titel bauen, Regler für den Import nachzeichnen.

## Symbole (Nutzerwunsch: alles im XP-Stil)

Alle Symbole stehen in `src/ui/xp/icons.tsx` und sind selbst gezeichnet. Regeln für neue Symbole:
Licht von oben links, Verläufe hell → satt, Umriss in einer dunkleren Variante der Füllfarbe
(nie reines Schwarz, außer Mauszeiger), Glanzlicht auf runden Formen, weicher Schlagschatten
nach unten rechts, Gegenstände leicht räumlich. Größen: Werkzeugleiste 24 px, Listen und
Aufgabenleiste 16 px, Dialoge 32 px. Prüfen auf http://localhost:3100/?icons.
