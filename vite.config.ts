import { defineConfig } from 'vite';

// Każdy build trafia do NOWEGO katalogu dist/rc.<data>-<godzina>/ (czas lokalny) i niczego nie nadpisuje.
const d = new Date();
const p = (n: number) => String(n).padStart(2, '0');
const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;

export default defineConfig(({ command }) => ({
  base: './',
  build: command === 'build' ? { outDir: `dist/rc.${stamp}`, emptyOutDir: false } : {},
}));
