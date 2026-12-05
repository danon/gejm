// Wspólne rysowanie na canvasie: emoji, szum do kafelków i dymek z opisem postaci.

export const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

export function emoji(c, ch, x, y, size) {
  c.font = `${size}px ${EMOJI_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(ch, x, y);
}

// Przedmiot w świecie: własny obrazek (img), a dopóki się nie wczyta — emoji
const imgCache = new Map();
export function itemSprite(c, item, x, y, size) {
  if (!item.img) return emoji(c, item.icon, x, y, size);
  let im = imgCache.get(item.img);
  if (!im) { im = new Image(); im.src = item.img; imgCache.set(item.img, im); }
  if (!im.complete || !im.naturalWidth) return emoji(c, item.icon, x, y, size);
  const s = size * 1.4;
  c.drawImage(im, x - s / 2, y - s / 2, s, s);
}

export function hash(x, y) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Dymek nad postacią: lines = [{ text, color, bold }], x/y — dolny środek dymka
export function tooltip(c, x, y, lines) {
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
