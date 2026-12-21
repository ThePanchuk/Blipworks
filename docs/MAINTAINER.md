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

## Windows-Signatur (SignPath Foundation) – vorbereitet, noch aus

Stand 2026-12-20: Bewerbung bei https://signpath.org/apply steht aus (Online-Formular, SignPath prüft von Hand,
Dauer unbekannt). Voraussetzungen erfüllt bzw. erledigt: GPL-3.0, öffentliches Repo, Build in GitHub Actions,
Abschnitt „Code signing policy“ + „Privacy“ in `README.md`, Link „Code signing policy“ im Download-Fenster der
Portfolio-Seite. Pflicht laut SignPath: Zwei-Faktor-Anmeldung bei GitHub **und** SignPath für alle Beteiligten.

Einschalten nach der Zusage:
1. In SignPath: Projekt anlegen (Slug = `blipworks`), vordefiniertes Trusted Build System „GitHub.com“ mit dem Projekt
   verknüpfen, Artifact Configuration aus einer Beispieldatei erzeugen (hochgeladenes GitHub-Artefakt = ZIP mit
   genau einer `.exe` darin), Signing Policy (Standard-Slug `release-signing`), API-Token eines Nutzers mit
   Submitter-Recht erzeugen.
2. In GitHub (Repo → Settings → Secrets and variables → Actions): Secret `SIGNPATH_API_TOKEN`, Variable
   `SIGNPATH_ORGANIZATION_ID`; nur falls abweichend: Variablen `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_SIGNING_POLICY_SLUG`.
3. `desktop.yml` starten. Der Windows-Lauf wartet bis zu 1 h, bis die Signatur in SignPath von Hand freigegeben ist,
   und ersetzt dann den Installer durch den signierten (`Get-AuthenticodeSignature` im Log).

Signiert wird nur der Installer, nicht die App-Datei darin. SmartScreen warnt anfangs trotzdem, bis der Herausgeber
„SignPath Foundation“ genug Downloads gesammelt hat – die Meldung nennt dann aber einen Herausgeber.

## itch.io

Seit 2026-12-20 auch auf https://thepanchuk.itch.io/blipworks (Nutzer `ThePanchuk`, Klassifizierung „Tools“), Aufbau wie
ZombieDoc/Kugelblitz: Browser-Version plus Downloads. Alle Feldwerte, Beschreibung und Theme in `itch/PAGE.md`,
erster Devlog in `itch/DEVLOG.md`, Bilder in `itch/images/` und `itch/screenshots/` (Quelle: `itch/art/compose.html`).

- Browser-Build: `node scripts/build-itch.mjs` → `dist-itch/` (Vite-Modus `itch`, relative Pfade) und
  `itch-build/blipworks-html.zip` für den Upload von Hand. Beide Ordner sind git-ignoriert.
- `.github/workflows/itch.yml` läuft nur bei Versions-Tags `v*` oder per Knopfdruck
  (`GITHUB_TOKEN= gh workflow run itch.yml -R ThePanchuk/Blipworks --ref main`): baut die Browser-Version und schiebt sie
  per butler in den Kanal `html5`, holt die Installer laut `latest.json` von thepanchuk.com/blipworks/download/ und schiebt
  sie in die Kanäle `windows` und `mac`. Bei neuer Desktop-Version also erst `desktop.yml`, dann `itch.yml`.
- Secret `BUTLER_API_KEY` (itch.io → Settings → API keys) muss im Repo gesetzt sein.
- Release: `version` in `package.json` erhöhen, pushen, dann `git tag vX.Y.Z && git push origin vX.Y.Z`
  (erstes Release: v0.7.0). Tags nur auf Wunsch des Nutzers pushen.
- **Mitpflegen, aber nur bei größeren Updates** (Betreiber, 2026-12-21): Bei großen Änderungen immer fragen, ob auch
  auf itch.io veröffentlicht werden soll; kleine Änderungen nicht.
- Jedes itch.io-Release bekommt einen englischen Devlog (Stil wie `itch/DEVLOG.md`), gepostet erst nach Freigabe des
  Textes durch den Nutzer. itch.io hat dafür keine API: im Browser über die Projektseite → Devlog.
