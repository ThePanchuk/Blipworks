# Blipworks – Notizen für den Betreiber (ThePanchuk)

Gilt nur für das Original-Repo `ThePanchuk/Blipworks` auf dem Rechner des Betreibers. In Forks und fremden
Kopien gibt es keine Secrets und keine Webseite – dort nichts davon ausführen.

## Arbeitsweise

- In Etappen nach `docs/PLAN.md`. Nach jeder Etappe: Tests, Typprüfung, Build, Browser-Check,
  Eintrag in `docs/PROGRESS.md`, lokaler Commit – dann auf Feedback des Betreibers warten.
- Lokal committen; **pushen nur auf ausdrücklichen Wunsch** – jeder Push auf `main` geht sofort live.
- `gh` immer mit leerem `GITHUB_TOKEN` aufrufen (`GITHUB_TOKEN= gh …`); das Token in der Umgebung ist ungültig.
- Repo seit 2026-12-20 **öffentlich** (GPL-3.0), Branch `main`. Nichts Vertrauliches committen.

## Node-Falle auf diesem Rechner

System-Node unter Program Files ist 18.15 und zu alt. Werkzeuge direkt mit dem fnm-Node starten:
`C:/Users/stepa/AppData/Roaming/fnm/node-versions/v20.20.2/installation/node.exe` (in Git Bash diesen Ordner
vorne in `PATH` setzen). `npm install` ggf. mit `--legacy-peer-deps`.

Dev-Server: Eintrag `blipworks-dev` in der lokalen `.claude/launch.json` (nicht im Repo; auch in `AIgames/.claude/`),
Port 3100.

## Deployment

Unterprojekt der Portfolio-Seite (Repo `ThePanchuk/PanchukPort`) auf IONOS Shared Hosting (nur statische Dateien).

| | |
|---|---|
| Slug | `blipworks` |
| Live-URL | https://thepanchuk.com/blipworks/ |
| Vite-`base` | `./` (relativ) – gilt für Webseite und Electron gleichermaßen |
| Workflow | `.github/workflows/deploy.yml`, startet bei jedem Push auf `main` – jeder Push geht live |
| `remote_path` | `/dist/blipworks/` – niemals `/dist/`, `/` oder `.`; `delete_remote_files: false` nie ändern |
| Secrets | `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` (gleiche Werte wie in `ThePanchuk/PanchukPort` und `HumPad`) |
| Screenshots | `portfolio/previews/blipworks1.png` … `blipworks5.png` (PNG, 1600 × 1000; Bild 1 = Startansicht). Der Deploy lädt sie nach `/dist/images/previews/` und löscht dort veraltete `blipworks<Ziffer>.png` |

- Nichts außerhalb von `/blipworks/` beanspruchen (kein Service Worker, kein Manifest, kein `.htaccess` für die Domain).
- `localStorage` und IndexedDB teilt sich die Domain mit allen Unterprojekten: Schlüssel mit `blipworks.` präfixiert,
  Datenbank `blipworks`.
- `/dist/blipworks/download/` gehört dem Desktop-Workflow; der Deploy löscht dort nichts.
- **Commit-Titel sind öffentlich:** „Export patch notes“ schreibt die letzten 5 Commit-Titel nach
  `patchnotes.json`; die Portfolio-Seite zeigt sie als Patch Notes und im Ticker. Erste Zeile englisch, kurz,
  für Nutzer verständlich. Commits mit `docs`, `readme`, `chore`, `wip` am Anfang oder mit `docs/…`, `CLAUDE`,
  `AGENTS.md` im Titel werden ausgefiltert – reine Doku-Commits deshalb mit `docs:` beginnen.

## Desktop-Downloads

`.github/workflows/desktop.yml` (nur Knopfdruck: `GITHUB_TOKEN= gh workflow run desktop.yml -R ThePanchuk/Blipworks --ref main`)
baut Windows (NSIS) + Mac (Universal-DMG, Notsignatur), testet die gepackte App (`BLIPWORKS_SELFTEST`) und lädt
per SFTP nach `/dist/blipworks/download/` (Installer, dann `latest.json`, dann alte Versionen löschen).
Die Portfolio-Seite (Knopf „Download“ bei Blipworks) liest `latest.json`.
Neue Version = `version` in `package.json` **und** `desktop/package.json` erhöhen, pushen, Workflow starten.

Lokal: `desktop/node_modules/electron/dist/electron.exe` ist installiert. Screenshots für das Portfolio entstanden
mit einem kleinen Electron-Skript (Fenster 1600 × 1000, `?test`, je Bild Kategorie/Modus/Reiter über `__bw.store`).
