// Rysowanie postaci (całe ciało, animacje). Wygląd postaci jest w characters.ts (LOOKS).
import type { Look } from './characters';

type Ctx = CanvasRenderingContext2D;
// Kolor z wyglądu postaci; brak koloru (undefined) — przeglądarka zostawia poprzedni, jak wcześniej w JS
type Color = string | undefined;

// Stan animacji: time — czas gry, phase — przesunięcie fazy, face — 1 w prawo / -1 w lewo,
// side — z profilu, back — tyłem (np. na drabinie)
export interface Anim { time: number; phase: number; walking: boolean; face: number; side: boolean; back: boolean }

export const Sprites = (() => {
  const OUT = '#1e1812';
  const PI = Math.PI;

  function paint(c: Ctx, fill: Color, stroke: string | null = OUT, lw = 1) {
    if (fill !== undefined) c.fillStyle = fill;
    c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  }
  function circle(c: Ctx, x: number, y: number, r: number, fill: Color, stroke?: string | null) { c.beginPath(); c.arc(x, y, r, 0, PI * 2); paint(c, fill, stroke); }
  function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number, fill: Color, stroke?: string | null, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, PI * 2); paint(c, fill, stroke); }
  function rrect(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: Color, stroke?: string | null) { c.beginPath(); c.roundRect(x, y, w, h, r); paint(c, fill, stroke); }
  function poly(c: Ctx, pts: number[], fill: Color, stroke?: string | null) {
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); paint(c, fill, stroke);
  }
  function line(c: Ctx, x1: number, y1: number, x2: number, y2: number) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
  function limb(c: Ctx, x1: number, y1: number, x2: number, y2: number, w: number, color: Color) {
    c.lineCap = 'round';
    c.strokeStyle = OUT; c.lineWidth = w + 1.6; line(c, x1, y1, x2, y2);
    if (color !== undefined) c.strokeStyle = color; c.lineWidth = w; line(c, x1, y1, x2, y2);
  }

  // ----- Ludzik -----
  function humanoid(c: Ctx, L: Look, a: Anim) {
    const cyc = a.time * 11 + a.phase;
    const sw = a.walking ? Math.sin(cyc) : 0;
    const bob = a.walking ? -Math.abs(Math.cos(cyc)) * 1.2 : Math.sin(a.time * 2 + a.phase) * 0.4;
    c.translate(0, bob);

    // Peleryna za plecami
    if (L.cape) {
      const fl = Math.sin(a.time * 6 + a.phase) * (a.walking ? 2 : 0.6);
      poly(c, [-6, -9, 6, -9, 9 + fl, 10, -9 + fl, 10], L.cape);
    }

    // Nogi i buty
    const sx = a.side ? 3.5 : 1, lift = a.side ? 1 : 2;
    const fl = [-2.5 + sw * sx, 10 - Math.max(0, sw) * lift];
    const fr = [2.5 - sw * sx, 10 - Math.max(0, -sw) * lift];
    if (L.robe) {
      poly(c, [-6, -8, 6, -8, 8, 9.5, -8, 9.5], L.robe);
    } else {
      limb(c, -2.5, 1, fl[0], fl[1], 3.2, L.pants);
      limb(c, 2.5, 1, fr[0], fr[1], 3.2, L.pants);
    }
    ellipse(c, fl[0] + 0.6, fl[1] + 1, 2.4, 1.4, L.shoes);
    ellipse(c, fr[0] + 0.6, fr[1] + 1, 2.4, 1.4, L.shoes);
    if (L.sandals) {
      c.strokeStyle = L.sandals; c.lineWidth = 1.1;
      for (const f of [fl, fr]) { line(c, f[0] - 1.6, f[1] + 0.4, f[0] + 2.6, f[1] + 0.4); line(c, f[0] - 1.8, f[1] + 2.3, f[0] + 3, f[1] + 2.3); }
    }
    if (L.skirt) poly(c, [-6, -1, 6, -1, 8.5, 7, -8.5, 7], L.skirt);

    // Tułów
    if (!L.robe) rrect(c, -6, -9, 12, 11, 3, L.shirt);
    if (L.belly) ellipse(c, 1.5, -2, 6, 4.6, L.shirt);
    if (L.stripes) { c.strokeStyle = L.stripes; c.lineWidth = 1.2; line(c, -4.5, -8, -4.5, 1); line(c, 4.5, -8, 4.5, 1); }
    if (L.apron) rrect(c, -4.5, -5, 9, 9, 1.5, L.apron);
    if (L.buttons) for (const y of [-6, -3, 0]) circle(c, 0.5, y, 0.8, L.buttons, null);
    if (L.collar) rrect(c, -2, -9.5, 4, 2.2, 1, L.collar);
    if (L.scarf) {
      for (let i = 0; i < 4; i++) rrect(c, -6 + i * 3, -10.5, 3, 3, 0.5, L.scarf[i % 2], null);
      const sf = Math.sin(a.time * 6 + a.phase) * (a.walking ? 1.5 : 0.3);
      for (let i = 0; i < 3; i++) rrect(c, 2.5 + sf * (i / 2), -8 + i * 2.5, 3, 2.5, 0.5, L.scarf[i % 2], null);
    }

    // Gitara na piersi (pod rękami)
    if (L.hold === 'guitar') {
      c.strokeStyle = '#5a3a1e'; c.lineWidth = 1.8; line(c, 2, -1, -8, -9);
      ellipse(c, 2.5, 0.5, 4.6, 3.6, '#b5651d', OUT, -0.5);
      circle(c, 2, 0, 1.1, '#3a2410', null);
    }

    // Ręce
    const sleeve = L.robe || L.shirt;
    const as = sw * (a.side ? 3 : 2);
    let hl = [-8, 1 - as], hr = [8, 1 + as];
    if (L.hold === 'controller') { hl = [-2.5, -1]; hr = [2.5, -1]; }
    if (L.hold === 'guitar') { hl = [-4.5, -4]; hr = [4.5, 1 + Math.sin(a.time * 9) * 0.9]; }
    if (L.hold === 'phone') hr = [3.5, -5];
    if (L.hold === 'rod') hr = [7, -3];
    limb(c, -5.5, -7, hl[0], hl[1], 3, sleeve);
    limb(c, 5.5, -7, hr[0], hr[1], 3, sleeve);
    if (L.hold === 'controller') {
      rrect(c, -4.5, -3, 9, 4, 2, '#333');
      circle(c, 2.5, -1.5, 0.6, '#e74c3c', null);
    }
    circle(c, hl[0], hl[1], 1.7, L.skin);
    circle(c, hr[0], hr[1], 1.7, L.skin);
    if (L.hold === 'phone') rrect(c, hr[0] - 1.2, hr[1] - 4.5, 2.6, 4.2, 0.6, '#222');
    if (L.hold === 'rod') {
      c.strokeStyle = '#6b4423'; c.lineWidth = 1.3; line(c, hr[0], hr[1], hr[0] + 9, hr[1] - 14);
      c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 0.6;
      line(c, hr[0] + 9, hr[1] - 14, hr[0] + 12, hr[1] + 8 + Math.sin(a.time * 2 + a.phase));
    }
    if (L.hold === 'basket') {
      c.beginPath(); c.arc(hl[0], hl[1] + 2, 3.2, PI, 0); c.strokeStyle = OUT; c.lineWidth = 1; c.stroke();
      rrect(c, hl[0] - 4, hl[1] + 2, 8, 5, 1.5, '#b07a3c');
      circle(c, hl[0] - 1.5, hl[1] + 1.5, 1.6, '#c0392b', null);
      circle(c, hl[0] + 1.8, hl[1] + 1.8, 1.4, '#e8d2a0', null);
    }
    if (L.hold === 'bag') {
      c.strokeStyle = OUT; c.lineWidth = 1; line(c, hl[0], hl[1], hl[0], hl[1] + 2);
      rrect(c, hl[0] - 3, hl[1] + 2, 6, 6, 1.2, L.bagColor || '#8b5a2b');
    }
    if (L.hold === 'bottle') {
      rrect(c, hr[0] - 1.3, hr[1] - 6.5, 2.6, 5.5, 0.8, '#2e7d32');
      rrect(c, hr[0] - 0.6, hr[1] - 8.5, 1.2, 2.2, 0.3, '#2e7d32');
    }

    if (L.head === 'wolf') wolfHead(c, L, a, -14);
    else head(c, L, a, -14);
  }

  function hairCap(c: Ctx, hy: number, color: Color) {
    c.beginPath();
    c.arc(0, hy, 6.9, PI, 0);
    c.lineTo(6.9, hy - 1);
    c.quadraticCurveTo(0, hy - 4.5, -6.9, hy - 1);
    c.closePath();
    paint(c, color);
  }

  function head(c: Ctx, L: Look, a: Anim, hy: number) {
    if (L.hair === 'long') rrect(c, -7.5, hy - 4, 15, 13, 4, L.hairColor);
    if (L.hair === 'bun') circle(c, 0, hy - 7, 3, L.hairColor);
    circle(c, 0, hy, 6.5, L.skin);

    if (a.back) {
      if (L.hair !== 'bald') circle(c, 0, hy, 6.6, L.hairColor);
      hat(c, L, a, hy, true);
      return;
    }

    switch (L.hair) {
      case 'short': case 'bun': case 'long':
        hairCap(c, hy, L.hairColor);
        if (L.streak) poly(c, [-6.5, hy - 2, -3, hy - 6.5, -0.5, hy - 5.5, -4.5, hy + 4, -7, hy + 6], L.streak);
        break;
      case 'slick':
        c.beginPath(); c.arc(0, hy, 6.9, PI, 0); c.lineTo(6.9, hy - 2); c.lineTo(1, hy - 4); c.lineTo(0, hy - 1); c.lineTo(-1, hy - 4); c.lineTo(-6.9, hy - 2);
        c.closePath(); paint(c, L.hairColor);
        break;
      case 'messy':
        hairCap(c, hy, L.hairColor);
        poly(c, [-5, hy - 5, -3, hy - 9.5, -1, hy - 6, 1, hy - 10, 3, hy - 6, 5.5, hy - 8.5, 6, hy - 4], L.hairColor);
        break;
      case 'bald':
        ellipse(c, 2, hy - 3.5, 1.6, 0.9, '#fff3dc', null);
        break;
    }

    const ex = 1;
    if (L.stubble) for (const [dx, dy] of [[-2, 3], [0, 4], [2, 3.5], [3.5, 2.5], [-3.5, 2], [1, 5]]) circle(c, ex + dx, hy + dy, 0.45, L.stubble, null);
    if (L.beard) { c.beginPath(); c.arc(0, hy + 0.5, 6.6, 0.2, PI - 0.2); c.quadraticCurveTo(0, hy + 3, 6.2, hy + 1.8); paint(c, L.beard); }
    if (L.eyes === 'glasses') {
      c.strokeStyle = '#111'; c.lineWidth = 1;
      c.strokeRect(ex - 4.3, hy - 1.7, 3.4, 3); c.strokeRect(ex + 0.9, hy - 1.7, 3.4, 3); line(c, ex - 0.9, hy - 0.5, ex + 0.9, hy - 0.5);
    }
    const eyeC = L.eyeColor || '#1b1b1b';
    if (L.eyes === 'cross') { circle(c, ex - 1.6, hy - 0.2, 1.1, eyeC, null); circle(c, ex + 1.6, hy + 0.3, 1.1, eyeC, null); }
    else { circle(c, ex - 2.6, hy - 0.2, 1.1, eyeC, null); circle(c, ex + 2.6, hy - 0.2, 1.1, eyeC, null); }
    if (L.nose === 'red') circle(c, ex + 0.5, hy + 1.6, 1.4, '#d9534f', null);
    if (L.mustache) ellipse(c, ex, hy + 2.7, 3, 1.1, L.mustache, null);
    c.strokeStyle = '#4a2a20'; c.lineWidth = 0.9;
    if (L.mouth === 'tongue') { line(c, ex - 1.5, hy + 3.5, ex + 1.5, hy + 3.5); ellipse(c, ex + 0.8, hy + 4.6, 1.2, 1.4, '#ff7aa2', null); }
    else if (L.mouth === 'fangs') {
      line(c, ex - 1.8, hy + 3.4, ex + 1.8, hy + 3.4);
      poly(c, [ex - 1.4, hy + 3.4, ex - 0.6, hy + 3.4, ex - 1, hy + 5], '#fff', null);
      poly(c, [ex + 0.6, hy + 3.4, ex + 1.4, hy + 3.4, ex + 1, hy + 5], '#fff', null);
    } else if (L.lips) { c.strokeStyle = L.lips; c.lineWidth = 1.4; line(c, ex - 1.4, hy + 3.4, ex + 1.4, hy + 3.4); }
    else if (!L.beard && !L.mustache) line(c, ex - 1.2, hy + 3.4, ex + 1.2, hy + 3.4);
    hat(c, L, a, hy, false);
  }

  function hat(c: Ctx, L: Look, a: Anim, hy: number, back: boolean) {
    switch (L.hat) {
      case 'peaked':
        rrect(c, -6.5, hy - 9.5, 13, 5.5, 2, L.hatColor);
        if (!back) { ellipse(c, 1.5, hy - 4, 6.5, 1.5, '#111'); circle(c, 0.5, hy - 7, 1, '#e0c060', null); }
        break;
      case 'kerchief':
        c.beginPath(); c.arc(0, hy, 7.3, PI * 0.92, PI * 2.08); c.closePath(); paint(c, L.hatColor);
        if (!back) poly(c, [-1, hy + 5, 1.5, hy + 5, 0.2, hy + 7.5], L.hatColor);
        break;
      case 'propeller': {
        c.beginPath(); c.arc(0, hy - 1, 7, PI, 0); c.closePath(); paint(c, '#2980b9');
        c.strokeStyle = OUT; c.lineWidth = 1; line(c, 0, hy - 8, 0, hy - 11);
        const w = Math.cos(a.time * 18) * 5;
        c.strokeStyle = '#e74c3c'; c.lineWidth = 2; line(c, -w, hy - 11, w, hy - 11);
        break;
      }
      case 'biretta':
        rrect(c, -6.6, hy - 10, 13.2, 6.5, 1.5, L.hatColor);
        if (!back) { c.strokeStyle = '#333'; c.lineWidth = 0.8; line(c, -2, hy - 9.5, -2, hy - 4); line(c, 2.5, hy - 9.5, 2.5, hy - 4); }
        circle(c, 0, hy - 11, 1.7, L.hatColor);
        break;
      case 'cap':
        c.beginPath(); c.arc(0, hy - 1.5, 6.9, PI, 0); c.closePath(); paint(c, L.hatColor);
        if (!back) ellipse(c, 5, hy - 2, 4.5, 1.3, L.hatColor);
        break;
      case 'bucket':
        ellipse(c, 0, hy - 3, 9, 2, L.hatColor);
        rrect(c, -5.5, hy - 9.5, 11, 7, 3, L.hatColor);
        break;
      case 'foil':
        poly(c, [-7, hy - 3, 7, hy - 3, 1, hy - 15], '#c9ced6');
        if (!back) { c.strokeStyle = '#8f96a3'; c.lineWidth = 0.7; line(c, -3, hy - 5, 1, hy - 12); line(c, 2, hy - 4, 3, hy - 10); }
        break;
      case 'pyramid':
        poly(c, [-6, hy - 4, 6, hy - 4, 0, hy - 14], '#d4af37');
        if (!back) { ellipse(c, 0, hy - 7.5, 2.2, 1.3, '#fff'); circle(c, 0, hy - 7.5, 0.8, '#111', null); }
        break;
      case 'headphones':
        c.beginPath(); c.arc(0, hy, 7.6, PI * 1.05, PI * 1.95); c.strokeStyle = '#222'; c.lineWidth = 1.8; c.stroke();
        rrect(c, -8.6, hy - 3, 3, 5.5, 1, '#222', null);
        rrect(c, 5.6, hy - 3, 3, 5.5, 1, '#222', null);
        break;
    }
  }

  function wolfHead(c: Ctx, L: Look, a: Anim, hy: number) {
    poly(c, [-6, hy - 3, -5, hy - 11, -1.5, hy - 5], L.fur);
    poly(c, [6, hy - 3, 5, hy - 11, 1.5, hy - 5], L.fur);
    circle(c, 0, hy, 6.7, L.fur);
    if (a.back) return;
    ellipse(c, 3.5, hy + 2.6, 4.2, 2.7, L.snout);
    circle(c, 7.2, hy + 1.8, 1.2, '#111', null);
    circle(c, -1.2, hy - 1.8, 1.3, '#f4d03f', null); circle(c, -1, hy - 1.8, 0.55, '#111', null);
    circle(c, 3, hy - 1.8, 1.3, '#f4d03f', null); circle(c, 3.2, hy - 1.8, 0.55, '#111', null);
    c.strokeStyle = '#3a2a1a'; c.lineWidth = 0.9; line(c, 1.5, hy + 4.3, 6, hy + 3.8);
  }

  // ----- Stworki -----
  function ghost(c: Ctx, L: Look, a: Anim) {
    c.translate(0, -5 + Math.sin(a.time * 3 + a.phase) * 3);
    c.beginPath();
    c.moveTo(-8, 9);
    c.lineTo(-8, -9);
    c.arc(0, -9, 8, PI, 0);
    c.lineTo(8, 9);
    for (let i = 0; i < 4; i++) {
      const x0 = 8 - i * 4, wob = Math.sin(a.time * 8 + a.phase + i) * 1.5;
      c.quadraticCurveTo(x0 - 2, 13 + wob, x0 - 4, 9);
    }
    c.closePath();
    paint(c, '#f4f4fa', '#8a90a0', 1.2);
    const wave = Math.sin(a.time * 5 + a.phase) * 2;
    ellipse(c, -9, -1 + wave, 2.2, 3.4, '#f4f4fa', '#8a90a0', -0.5);
    ellipse(c, 9, -1 - wave, 2.2, 3.4, '#f4f4fa', '#8a90a0', 0.5);
    ellipse(c, -1.5, -10, 1.7, 2.4, '#111', null);
    ellipse(c, 3.5, -10, 1.7, 2.4, '#111', null);
    ellipse(c, 1, -4, 1.8, 2.2 + Math.sin(a.time * 2 + a.phase) * 0.6, '#333', null);
  }

  function poroniec(c: Ctx, L: Look, a: Anim) {
    c.translate(0, -4 + Math.sin(a.time * 2.5 + a.phase) * 2.5);
    const sway = Math.sin(a.time * 4 + a.phase) * 3;
    // Mglisty ogon zamiast nóg
    c.beginPath();
    c.moveTo(-5, -2);
    c.quadraticCurveTo(-6, 6, sway, 12);
    c.quadraticCurveTo(5, 6, 5, -2);
    c.closePath();
    paint(c, '#9fb3b8', '#5d6f74');
    // Chude rączki
    const r = Math.sin(a.time * 3 + a.phase) * 2;
    limb(c, -4, -3, -8, 2 + r, 1.8, '#b9c7c9');
    limb(c, 4, -3, 8, 2 - r, 1.8, '#b9c7c9');
    // Duża głowa
    circle(c, 0, -9, 7.5, '#b9c7c9', '#5d6f74');
    ellipse(c, -2.2, -9, 2.2, 3, '#0c0c10', null);
    ellipse(c, 3.2, -9, 2.2, 3, '#0c0c10', null);
    circle(c, -1.6, -10.2, 0.7, '#fff', null);
    circle(c, 3.8, -10.2, 0.7, '#fff', null);
    c.strokeStyle = '#3a4448'; c.lineWidth = 0.9; line(c, 0, -3.8, 2, -4);
  }

  function pumpkin(c: Ctx, L: Look, a: Anim) {
    const s = Math.sin(a.time * 5 + a.phase);
    const air = Math.abs(s) * 10;
    const squash = Math.abs(s) < 0.25 ? 0.88 : 1;
    // Nóżki: podkurczone w locie, rozstawione przy lądowaniu
    const legLen = air > 3 ? 2.5 : 4.5;
    c.translate(0, -air);
    limb(c, -4, 6, -5, 6 + legLen, 2.2, '#3d6b2a');
    limb(c, 4, 6, 5, 6 + legLen, 2.2, '#3d6b2a');
    c.save();
    c.translate(0, 8); c.scale(1, squash); c.translate(0, -8);
    ellipse(c, 0, -1, 10.5, 8.5, '#f08a24');
    c.strokeStyle = '#c0621a'; c.lineWidth = 1.2;
    for (const rx of [3.5, 7]) { c.beginPath(); c.ellipse(0, -1, rx, 8.3, 0, 0, PI * 2); c.stroke(); }
    rrect(c, -1.5, -12.5, 3, 4.5, 1, '#3d6b2a');
    poly(c, [-6, -4, -2, -4, -4, -7.5], '#3a1f00', null);
    poly(c, [2, -4, 6, -4, 4, -7.5], '#3a1f00', null);
    poly(c, [-6, 1, -4, 3.5, -2, 1.5, 0, 4, 2, 1.5, 4, 3.5, 6, 1, 4, 5.5, -4, 5.5], '#3a1f00', null);
    c.restore();
    // Rączki-liście
    limb(c, -9, 0, -12, -3 + s * 2, 1.8, '#3d6b2a');
    limb(c, 9, 0, 12, -3 - s * 2, 1.8, '#3d6b2a');
  }

  function dog(c: Ctx, L: Look, a: Anim) {
    const cyc = a.time * 14 + a.phase;
    const sw = a.walking ? Math.sin(cyc) * 2 : 0;
    const body = '#d9b98c', mask = '#2b2420';
    // Nogi (dalsza para ciemniejsza)
    limb(c, -5, 4, -5 - sw, 10, 2.2, '#bfa070');
    limb(c, 5, 4, 5 + sw, 10, 2.2, '#bfa070');
    // Ogonek zakręcony
    c.beginPath(); c.arc(-9, -1, 2.4, 0, PI * 1.7); c.strokeStyle = OUT; c.lineWidth = 2.8; c.stroke();
    c.strokeStyle = body; c.lineWidth = 1.6; c.stroke();
    ellipse(c, 0, 2.5, 9.5, 5.5, body);
    limb(c, -3, 5, -3 + sw, 10.5, 2.4, body);
    limb(c, 6, 5, 6 - sw, 10.5, 2.4, body);
    // Obroża
    rrect(c, 5, -3.5, 2, 6, 0.5, '#c0392b', null);
    circle(c, 6.3, 3, 1, '#f1c40f', null);
    // Głowa
    const hb = a.walking ? Math.abs(Math.sin(cyc)) * -0.8 : Math.sin(a.time * 2 + a.phase) * 0.4;
    circle(c, 9, -4 + hb, 5.8, body);
    poly(c, [5, -8 + hb, 7.5, -10 + hb, 8, -6 + hb], mask);
    poly(c, [10.5, -9.5 + hb, 13, -9 + hb, 11.5, -6 + hb], mask);
    ellipse(c, 12, -2.6 + hb, 3, 2.5, mask, null);
    circle(c, 13.5, -3.4 + hb, 0.9, '#000', null);
    circle(c, 8.7, -5 + hb, 1.3, '#111', null);
    circle(c, 9.1, -5.4 + hb, 0.4, '#fff', null);
    if (a.walking) ellipse(c, 12.5, 0 + hb, 1, 1.6, '#ff7aa2', null);
  }

  function frog(c: Ctx, L: Look, a: Anim) {
    const hop = Math.max(0, Math.sin(a.time * 2 + a.phase) - 0.85) * 40;
    c.translate(0, -hop);
    const g = '#5fae3c', dk = '#3d7a26';
    ellipse(c, -7, 6, 4, 3, dk);
    ellipse(c, 7, 6, 4, 3, dk);
    ellipse(c, 0, 3, 9, 6.5, g);
    ellipse(c, 0, 5, 5.5, 3.5, '#c8e6a0', null);
    limb(c, -4, 6, -5, 9.5, 2, g);
    limb(c, 4, 6, 5, 9.5, 2, g);
    circle(c, -4.5, -3.5, 3.4, g);
    circle(c, 4.5, -3.5, 3.4, g);
    circle(c, -4.5, -3.8, 2, '#fff', null);
    circle(c, 4.5, -3.8, 2, '#fff', null);
    ellipse(c, -4.3, -3.6, 1.2, 0.8, '#111', null);
    ellipse(c, 4.7, -3.6, 1.2, 0.8, '#111', null);
    c.strokeStyle = '#2a5a18'; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0.5, 4, 0.2, PI - 0.2); c.stroke();
  }

  const KINDS: Record<NonNullable<Look['kind']>, (c: Ctx, L: Look, a: Anim) => void> = { ghost, poroniec, pumpkin, dog, frog };

  // x, y — środek postaci (stopy ok. 11 px niżej)
  function draw(c: Ctx, look: Look, x: number, y: number, a: Anim) {
    c.save();
    c.translate(x, y);
    if (a.face < 0) c.scale(-1, 1);
    (look.kind ? KINDS[look.kind] : humanoid)(c, look, a);
    c.restore();
  }

  return { draw };
})();
