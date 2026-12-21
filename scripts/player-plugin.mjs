// Vite-Plugin: baut die Player-Bibliothek (src/player) und legt sie mit Anleitung, Typen und Beispiel unter
// player/ in jeden Build der Web-App – als einzelne Dateien und als blipworks-player.zip (Knopf „Save the player“).
// Im Dev-Server werden dieselben Adressen bei jedem Abruf frisch gebaut.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'vite';
import { zipFiles } from '../src/engine/zip.ts';

const STATIC = ['README.md', 'blipworks-player.module.d.ts', 'example/index.html', 'example/sounds.js'];
const FILES = { iife: 'blipworks-player.js', es: 'blipworks-player.module.js' };
const TYPES = { js: 'text/javascript', html: 'text/html', json: 'application/json', zip: 'application/zip', md: 'text/plain', ts: 'text/plain' };

/** Alle Dateien unter player/: Name → Inhalt (Uint8Array). */
export async function playerFiles(version, root) {
  const utf8 = new TextEncoder();
  const out = {};
  const results = await build({
    root,
    configFile: false,
    logLevel: 'warn',
    publicDir: false,
    build: {
      write: false,
      target: 'es2020',
      lib: { entry: join(root, 'src/player/index.ts'), name: 'Blipworks', formats: ['iife', 'es'], fileName: (format) => FILES[format] },
    },
  });
  const banner = `/*! Blipworks player ${version} | https://github.com/ThePanchuk/Blipworks | GPL-3.0 */\n`;
  for (const o of [results].flat().flatMap((r) => r.output)) out[o.fileName] = utf8.encode(banner + o.code);
  for (const f of STATIC) out[f] = new Uint8Array(readFileSync(join(root, 'player', f)));
  out['LICENSE.txt'] = new Uint8Array(readFileSync(join(root, 'LICENSE')));
  const zip = zipFiles(Object.entries(out).map(([name, data]) => ({ name: `blipworks-player/${name}`, data })));
  return { ...out, 'blipworks-player.zip': zip };
}

export function playerPlugin(version) {
  let root = '.';
  return {
    name: 'blipworks-player',
    configResolved(config) {
      root = config.root;
    },
    async generateBundle() {
      for (const [name, source] of Object.entries(await playerFiles(version, root))) this.emitFile({ type: 'asset', fileName: `player/${name}`, source });
    },
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const name = decodeURIComponent((req.url ?? '').split('?')[0]).match(/^\/player\/(.*)$/)?.[1];
        if (name === undefined) return next();
        try {
          const data = (await playerFiles(version, root))[name.endsWith('/') ? `${name}index.html` : name];
          if (!data) return next();
          res.setHeader('Content-Type', `${TYPES[name.split('.').pop()] ?? 'text/html'}; charset=utf-8`);
          res.end(data);
        } catch (e) {
          next(e);
        }
      });
    },
  };
}
