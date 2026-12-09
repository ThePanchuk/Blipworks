# Blipworks

Soundeffekt-Generator für Videospiele (8-Bit bis realistisch), Oberfläche im Windows-XP-Stil.
Endprodukt: Desktop-App, komplett offline. Plan: `docs/PLAN.md` · Stand: `docs/PROGRESS.md` ·
Design: `docs/design/README.md`.

## Arbeitsweise

- In Etappen nach `docs/PLAN.md`. Nach jeder Etappe: Tests, Typprüfung, Build, Browser-Check,
  Eintrag in `docs/PROGRESS.md`, lokaler Commit – dann auf Feedback des Nutzers warten.
- Lokal committen; pushen nur auf ausdrücklichen Wunsch.
- Oberflächentexte englisch, Doku/Kommentare/Tests deutsch.
- Nichts, was Netz braucht: keine CDN-Schriften, keine Online-APIs, keine Telemetrie.
- XP-Look nur nachempfunden: keine Microsoft-Logos, -Bilder oder -Schriftdateien einbinden.

## Node-Falle (wie HumPad)

System-Node unter Program Files ist 18.15 und zu alt. Werkzeuge direkt mit dem fnm-Node starten:
`C:/Users/stepa/AppData/Roaming/fnm/node-versions/v20.20.2/installation/node.exe`.
`npm install` ggf. mit `--legacy-peer-deps`.

## Dev-Server

Port 3100 (wird in Etappe 1 als `blipworks-dev` in `.claude/launch.json` eingetragen).
