// Wspólne rysowanie na canvasie: emoji, szum do kafelków i dymek z opisem postaci.
import type { Item } from './items';

type Ctx = CanvasRenderingContext2D;

export const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

export function emoji(c: Ctx, ch: string, x: number, y: number, size: number): void {
  c.font = `${size}px ${EMOJI_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#000';   // kolorowe emoji dziedziczą przezroczystość wypełnienia — zawsze pełne krycie
  c.fillText(ch, x, y);
}

// Znak zapytania nad postacią, od której zaczyna się zadanie: żółty, lekko podskakuje
export function questMark(c: Ctx, x: number, y: number, time: number): void {
  const by = y + Math.sin(time * 4) * 3;
  c.font = 'bold 26px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 5;
  c.strokeStyle = '#3a2a00';
  c.strokeText('?', x, by);
  c.fillStyle = '#ffd54f';
  c.fillText('?', x, by);
}

// Przedmiot w świecie: własny obrazek (img), a dopóki się nie wczyta — emoji
const imgCache = new Map<string, HTMLImageElement>();
export function itemSprite(c: Ctx, item: Item, x: number, y: number, size: number): void {
  if (!item.img) return emoji(c, item.icon, x, y, size);
  let im = imgCache.get(item.img);
  if (!im) { im = new Image(); im.src = item.img; imgCache.set(item.img, im); }
  if (!im.complete || !im.naturalWidth) return emoji(c, item.icon, x, y, size);
  const s = size * 1.4;
  c.drawImage(im, x - s / 2, y - s / 2, s, s);
}

// Szyld Żabki: zielona tabliczka z żabką i napisem
export function zabkaSign(c: Ctx, x: number, y: number, w: number): void {
  const h = Math.round(w * 0.4), x0 = x - w / 2, y0 = y - h / 2;
  c.save();
  c.fillStyle = '#1e8f3c'; c.strokeStyle = '#f4f4f4'; c.lineWidth = 2;
  c.beginPath(); c.roundRect(x0, y0, w, h, h * 0.25); c.fill(); c.stroke();
  // żabka: głowa z dwojgiem oczu na czubku
  const fx = x0 + h * 0.55, fy = y + h * 0.08, r = h * 0.3;
  c.fillStyle = '#9be15d';
  c.beginPath(); c.ellipse(fx, fy, r * 1.15, r * 0.85, 0, 0, Math.PI * 2); c.fill();
  for (const s of [-1, 1]) {
    c.fillStyle = '#9be15d'; c.beginPath(); c.arc(fx + s * r * 0.55, fy - r * 0.7, r * 0.42, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(fx + s * r * 0.55, fy - r * 0.72, r * 0.27, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#111'; c.beginPath(); c.arc(fx + s * r * 0.55, fy - r * 0.7, r * 0.13, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = '#145c27'; c.lineWidth = 1.2;
  c.beginPath(); c.arc(fx, fy, r * 0.55, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  // napis
  c.fillStyle = '#fff';
  c.font = `bold ${Math.round(h * 0.46)}px sans-serif`;
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText('żabka', x0 + h * 1.05, y + 1);
  c.restore();
}

export function hash(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export interface TooltipLine { text: string; color?: string; bold?: boolean }

// Dymek nad postacią; x/y — dolny środek dymka
export function tooltip(c: Ctx, x: number, y: number, lines: TooltipLine[]): void {
  const lh = 15, pad = 6;
  c.font = 'bold 12px sans-serif';
  const w = Math.max(...lines.map(l => { c.font = `${l.bold ? 'bold ' : ''}12px sans-serif`; return c.measureText(l.text).width; })) + pad * 2;
  const h = lines.length * lh + pad * 2 - 3;
  const left = Math.round(x - w / 2), top = Math.round(y - h);
  c.fillStyle = 'rgba(20,22,28,0.88)';
  c.strokeStyle = '#ffd54f';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(left, top, w, h, 5);
  c.fill();
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'top';
  lines.forEach((l, i) => {
    c.font = `${l.bold ? 'bold ' : ''}12px sans-serif`;
    c.fillStyle = l.color || '#eee';
    c.fillText(l.text, x, top + pad + i * lh);
  });
}
