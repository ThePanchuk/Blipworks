'use strict';
// Wertet das Ergebnis des Selbsttests (BLIPWORKS_SELFTEST, siehe main.cjs) aus.
// Aufruf: node scripts/check-selftest.cjs <ergebnis.json>
const fs = require('node:fs');

const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  console.error(`Kein Ergebnis gefunden: ${file} – App ist vermutlich abgestürzt.`);
  process.exit(1);
}
const r = JSON.parse(fs.readFileSync(file, 'utf8'));
const sounds = r.sounds || [];
const report = [
  `### Blipworks-Selbsttest (Electron ${r.electron}, ${process.platform})`,
  '',
  '| Sound | Dauer | Spitze |',
  '|---|---|---|',
  ...sounds.map((s) => `| ${s.name} | ${s.duration} s | ${s.peak} |`),
  '',
  r.errors && r.errors.length ? `Konsolenfehler:\n${r.errors.map((e) => `- ${e}`).join('\n')}` : 'Keine Konsolenfehler.',
].join('\n');
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');

const problems = [];
if (r.failure) problems.push(`Abbruch: ${r.failure}`);
if (r.errors && r.errors.length) problems.push(`${r.errors.length} Konsolenfehler`);
if (sounds.length === 0) problems.push('keine Sounds gerendert');
if (sounds.some((s) => !(s.duration > 0) || !(s.peak > 0.01))) problems.push('ein Sound ist leer oder stumm');
if (problems.length) {
  console.error('FEHLER: ' + problems.join('; '));
  process.exit(1);
}
console.log('Selbsttest bestanden.');
