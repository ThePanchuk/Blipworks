import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
// @ts-ignore -- reines Node-Skript ohne Typen
import { playerPlugin } from './scripts/player-plugin.mjs';
import pkg from './package.json' with { type: 'json' };

// Relative Pfade: derselbe Build läuft unter thepanchuk.com/blipworks/ und in der Electron-Hülle.
// `--mode desktop` schreibt nach desktop/app (siehe desktop/main.cjs), `--mode itch` nach dist-itch/ (scripts/build-itch.mjs).
export default defineConfig(({ mode }) => ({
  plugins: [react(), playerPlugin(pkg.version)],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Der OGG/MP3-Encoder (WASM eingebettet, ~780 kB) ist ein eigener Chunk und wird erst beim Export geladen.
  build:
    mode === 'desktop'
      ? { outDir: 'desktop/app', emptyOutDir: true, chunkSizeWarningLimit: 900 }
      : mode === 'itch'
        ? { outDir: 'dist-itch', emptyOutDir: true, chunkSizeWarningLimit: 900 }
        : { chunkSizeWarningLimit: 900 },
  server: { port: 3100, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
}));
