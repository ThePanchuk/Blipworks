import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative Pfade, damit derselbe Build später auch in der Electron-Hülle (Etappe 9) läuft.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 3100, strictPort: true },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
