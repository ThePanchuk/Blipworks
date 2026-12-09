import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// Relative Pfade, damit derselbe Build später auch in der Electron-Hülle (Etappe 9) läuft.
export default defineConfig({
  plugins: [react()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  // Der OGG/MP3-Encoder (WASM eingebettet, ~780 kB) ist ein eigener Chunk und wird erst beim Export geladen.
  build: { chunkSizeWarningLimit: 900 },
  server: { port: 3100, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
