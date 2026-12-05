import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Dwa entry pointy (widok z góry i platformówka) + strona startowa.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        topdown: resolve(import.meta.dirname, 'topdown/index.html'),
        platformer: resolve(import.meta.dirname, 'platformer/index.html'),
      },
    },
  },
});
