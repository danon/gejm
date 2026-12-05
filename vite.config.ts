import { defineConfig } from 'vitest/config';

const d = new Date();
const p = (n: number) => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;

export default defineConfig(({ command }) => ({
  base: './',
  build: command === 'build' ? { outDir: `dist/rc.${stamp}`, emptyOutDir: false } : {},
  // Testy jednostkowe (vitest): DOM z jsdom, bo rdzeń gry rysuje okna i HUD w HTML
  test: { environment: 'jsdom', include: ['test/**/*.test.ts'] },
}));
