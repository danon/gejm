// Widok z góry: swobodne chodzenie (360°) po mapie z kafelków.
// Fabuła, przedmioty, postacie i stan gry są wspólne (src/shared); ten moduł to tylko świat, ruch i rysowanie.

import { CHARACTER_TYPES, LOOKS, MAGICAL } from '../shared/characters';
import { ITEMS } from '../shared/items';
import { Sprites } from '../shared/sprites';
import { pick } from '../shared/util';
import { emoji, hash, tooltip, itemSprite, zabkaSign, questMark } from '../shared/draw';
import { actionMark, controls, viewZoom } from '../shared/controls';
import { TILE, MAP_W, MAP_H, T, SOLID_TILES, AREAS, HALINA_SPOT, HALINA_CLEAR, buildWorld, type Body, type Building, type CreatureEntity, type Entity } from './world';
import type { Mode, ModeDeps } from '../shared/types';

type Point = { x: number; y: number };
interface Player extends Body { dir: Point; walking: boolean; face: number }
// Na co patrzy gracz: miejsce do kopania, postać albo kafelek
type Target =
  | { type: 'dig'; x: number; y: number }
  | { type: 'entity'; e: Entity; x: number; y: number }
  | { type: 'tile'; t: number; tx: number; ty: number; x: number; y: number };

const PLAYER_SPEED = 4.5;   // kafelki na sekundę
const SPRINT = 1.7;         // mnożnik prędkości przy biegu [Shift]
const PLAYER_R = 0.3;       // promień ciała (w kafelkach)
const NPC_R = 0.35;
const CREATURE_R = 0.3;
const TALK_RANGE = 1.4;
const FROG_RANGE = 1.6;     // żaba zaczepia, gdy przechodzisz tak blisko
const FROG_GAP = 4;         // przerwa między ofertami różnych żab

export function createTopdownMode({ game, canvas, ctx }: ModeDeps): Mode {
  // Rozmiar widoku w pikselach świata; na telefonie świat jest przybliżony (viewZoom)
  let VIEW_W = canvas.width;
  let VIEW_H = canvas.height;
  function applyZoom() {
    const z = viewZoom();
    VIEW_W = canvas.width / z;
    VIEW_H = canvas.height / z;
    ctx.setTransform(z, 0, 0, z, 0, 0);
  }
  const { S, log } = game;
  const world = buildWorld();
  const player: Player = { x: world.playerStart.x, y: world.playerStart.y, dir: { x: 0, y: 1 }, walking: false, face: 1, phase: 0 };
  let time = 0;
  let frogReadyAt = 3;

  // ===== Wejście =====
  const DIRS: Record<string, [number, number]> = {
    ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  };
  const held: string[] = [];
  const mouse = { x: 0, y: 0, down: false, inside: false };
  let sprintHeld = false;
  const cam = { x: 0, y: 0 };

  // ===== Pomocnicze =====
  const idx = (x: number, y: number) => y * MAP_W + x;
  const tileAt = (x: number, y: number): number => (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) ? T.TREE : world.tiles[idx(x, y)];
  const solidAt = (x: number, y: number) => SOLID_TILES.has(tileAt(Math.floor(x), Math.floor(y)));
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const ctype = (e: CreatureEntity) => CHARACTER_TYPES[e.type];

  // ===== Mapa (cache) =====
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = MAP_W * TILE;
  mapCanvas.height = MAP_H * TILE;
  const mctx = mapCanvas.getContext('2d') as CanvasRenderingContext2D;

  function renderMapCache() {
    const c = mctx;
    const at = (x: number, y: number) => tileAt(x, y);
    const WALKWAY = new Set<number>([T.PATH, T.PIER, T.DOOR, T.BRIDGE]);
    const GRASS_TONES = ['#5da34e', '#59a04a', '#62a853'];
    const WET = new Set<number>([T.WATER, T.PIER, T.BRIDGE]);
    // Który budynek stoi na kafelku (kolory dachu i ścian zależą od rodzaju)
    const bAt = new Map<number, Building>();
    for (const bd of world.buildings) for (let y = bd.y; y < bd.y + bd.h; y++) for (let x = bd.x; x < bd.x + bd.w; x++) bAt.set(idx(x, y), bd);
    const COLORS: Record<Building['kind'], { roof: string; stripe: string; wall: string }> = {
      church: { roof: '#a33d2f', stripe: '#8c3226', wall: '#e0cfa8' },
      shop:   { roof: '#2e9a45', stripe: '#237a36', wall: '#dff0e0' },
      house:  { roof: '#c46a2b', stripe: '#a85a22', wall: '#f1e3c2' },
      blok:   { roof: '#8d939c', stripe: '#7b8189', wall: '#b9bec6' },
    };

    // 1. Podłoże
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = world.tiles[idx(x, y)];
      const px = x * TILE, py = y * TILE, h = hash(x, y);
      const bc = COLORS[bAt.get(idx(x, y))?.kind ?? 'church'];
      let fill = GRASS_TONES[Math.floor(h * 3)];
      if (t === T.TREE || t === T.HIDDEN) fill = h < 0.5 ? '#4b8a3f' : '#47853b';   // ściółka w lesie
      if (t === T.PATH) fill = h < 0.5 ? '#c9a66b' : '#c4a065';
      if (t === T.SAND) fill = h < 0.5 ? '#e2cd92' : '#dbc588';
      if (WET.has(t)) fill = '#3b7dd8';
      if (t === T.FIELD) fill = '#86643f';
      if (t === T.ROOF) fill = bc.roof;
      if (t === T.WALL || t === T.DOOR) fill = bc.wall;
      c.fillStyle = fill;
      c.fillRect(px, py, TILE, TILE);

      // Kępki trawy
      if ((t === T.GRASS || t === T.FLOWER) && h > 0.72) {
        c.strokeStyle = 'rgba(30,70,25,0.35)';
        c.lineWidth = 1.5;
        const gx = px + 6 + h * 18, gy = py + 10 + ((h * 97) % 1) * 14;
        c.beginPath();
        c.moveTo(gx - 3, gy); c.lineTo(gx - 4, gy - 5);
        c.moveTo(gx, gy); c.lineTo(gx, gy - 7);
        c.moveTo(gx + 3, gy); c.lineTo(gx + 4, gy - 5);
        c.stroke();
      }
      // Krawędzie drogi: ciemniejszy pas tam, gdzie droga graniczy z trawą
      if (t === T.PATH) {
        c.fillStyle = '#ad8c55';
        if (!WALKWAY.has(at(x, y - 1))) c.fillRect(px, py, TILE, 3);
        if (!WALKWAY.has(at(x, y + 1))) c.fillRect(px, py + TILE - 3, TILE, 3);
        if (!WALKWAY.has(at(x - 1, y))) c.fillRect(px, py, 3, TILE);
        if (!WALKWAY.has(at(x + 1, y))) c.fillRect(px + TILE - 3, py, 3, TILE);
        if (h < 0.25) { c.fillStyle = '#a7895a'; c.beginPath(); c.arc(px + 8 + h * 50, py + 20, 2, 0, Math.PI * 2); c.fill(); }
      }
      // Piasek: drobne kropki
      if (t === T.SAND) {
        c.fillStyle = 'rgba(150,120,60,0.35)';
        for (let k = 0; k < 4; k++) c.fillRect(px + ((h * 37 + k * 7) % 1) * 28 + 2, py + ((h * 53 + k * 11) % 1) * 28 + 2, 2, 2);
      }
      // Woda: jaśniejsza przy brzegu, zmarszczki, lilie
      if (WET.has(t)) {
        c.fillStyle = 'rgba(140,200,255,0.35)';
        if (!WET.has(at(x, y - 1))) c.fillRect(px, py, TILE, 5);
        if (!WET.has(at(x - 1, y))) c.fillRect(px, py, 5, TILE);
        if (!WET.has(at(x + 1, y))) c.fillRect(px + TILE - 5, py, 5, TILE);
        if (!WET.has(at(x, y + 1))) c.fillRect(px, py + TILE - 5, TILE, 5);
      }
      if (t === T.WATER) {
        c.strokeStyle = 'rgba(255,255,255,0.25)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px + 8 + h * 16, py + 10 + h * 12, 5, 0.2, Math.PI - 0.2);
        c.stroke();
        if (h > 0.86) {
          const lx = px + 10 + h * 10, ly = py + 18;
          c.fillStyle = '#4f9a3c';
          c.beginPath(); c.moveTo(lx, ly); c.arc(lx, ly, 7, 0.5, Math.PI * 2 - 0.1); c.closePath(); c.fill();
          if (h > 0.95) emoji(c, '🌸', lx + 2, ly - 1, 10);
        }
      }
      // Pomost: deski i palik
      if (t === T.PIER) {
        c.fillStyle = '#8d6e4a';
        c.fillRect(px + 6, py, TILE - 12, TILE);
        c.fillStyle = '#6f5236';
        for (let k = 4; k < TILE; k += 8) c.fillRect(px + 6, py + k, TILE - 12, 2);
        if (at(x, y - 1) === T.WATER) { c.fillStyle = '#5b412a'; c.fillRect(px + 5, py, 4, 6); c.fillRect(px + TILE - 9, py, 4, 6); }
      }
      // Most: deski w poprzek drogi i poręcze po bokach
      if (t === T.BRIDGE) {
        const across = WET.has(at(x, y - 1)) || WET.has(at(x, y + 1)) || at(x - 1, y) !== T.BRIDGE && at(x + 1, y) !== T.BRIDGE ? 'ew' : 'ns';
        c.fillStyle = '#9a7650';
        if (across === 'ew') {
          c.fillRect(px, py + 3, TILE, TILE - 6);
          c.fillStyle = '#7d5d3c';
          for (let k = 2; k < TILE; k += 6) c.fillRect(px + k, py + 3, 2, TILE - 6);
          c.fillStyle = '#5b412a';
          c.fillRect(px, py + 2, TILE, 3); c.fillRect(px, py + TILE - 5, TILE, 3);
        } else {
          c.fillRect(px + 3, py, TILE - 6, TILE);
          c.fillStyle = '#7d5d3c';
          for (let k = 2; k < TILE; k += 6) c.fillRect(px + 3, py + k, TILE - 6, 2);
          c.fillStyle = '#5b412a';
          c.fillRect(px + 2, py, 3, TILE); c.fillRect(px + TILE - 5, py, 3, TILE);
        }
      }
      // Okna w ścianach domu i bloku
      if (t === T.WALL) {
        const bd = bAt.get(idx(x, y));
        if (bd && (bd.kind === 'house' || bd.kind === 'blok')) {
          c.fillStyle = '#5b7fa6';
          c.fillRect(px + 9, py + 8, 14, 12);
          c.fillStyle = '#e8eef5';
          c.fillRect(px + 15, py + 8, 2, 12); c.fillRect(px + 9, py + 13, 14, 2);
        }
      }
      // Pole: bruzdy i rzędy upraw
      if (t === T.FIELD) {
        c.fillStyle = '#6f5134';
        for (let k = 6; k < TILE; k += 10) c.fillRect(px, py + k, TILE, 3);
        c.fillStyle = '#7cb342';
        for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) c.fillRect(px + 3 + j * 8, py + 2 + k * 10, 4, 4);
      }
    }

    // Boisko: jaśniejsze pasy i białe linie
    {
      const p = world.pitch;
      const x0 = p.x0 * TILE + 4, y0 = p.y0 * TILE + 4, w = (p.x1 - p.x0 + 1) * TILE - 8, hh = (p.y1 - p.y0 + 1) * TILE - 8;
      for (let k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#66b257' : '#5ea950'; c.fillRect(x0 + k * w / 6, y0, w / 6, hh); }
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 2;
      c.strokeRect(x0, y0, w, hh);
      c.beginPath(); c.moveTo(x0 + w / 2, y0); c.lineTo(x0 + w / 2, y0 + hh); c.stroke();
      c.beginPath(); c.arc(x0 + w / 2, y0 + hh / 2, 14, 0, Math.PI * 2); c.stroke();
    }

    // 2. Obiekty
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const t = world.tiles[idx(x, y)];
      const px = x * TILE, py = y * TILE, h = hash(x, y);
      const cx = px + TILE / 2, cy = py + TILE / 2;
      const bc = COLORS[bAt.get(idx(x, y))?.kind ?? 'church'];
      switch (t) {
        case T.TREE:
        case T.HIDDEN:
          emoji(c, h < 0.6 ? '🌲' : '🌳', cx + (h - 0.5) * 6, cy, 26 + h * 6);
          break;
        case T.FLOWER:
          emoji(c, ['🌼', '🌸', '🌷'][Math.floor(h * 3)], cx, cy, 14);
          break;
        case T.ROOF:
          c.fillStyle = bc.stripe;
          for (let i = 4; i < TILE; i += 8) c.fillRect(px, py + i, TILE, 2);
          break;
        case T.GRAVE:
          // Nagrobek: szara płyta z zaokrągloną górą i krzyżykiem
          c.fillStyle = 'rgba(0,0,0,0.2)';
          c.fillRect(cx - 10, cy + 9, 20, 4);
          c.fillStyle = '#9ea3ab';
          c.beginPath(); c.moveTo(cx - 8, cy + 11); c.lineTo(cx - 8, cy - 4); c.arc(cx, cy - 4, 8, Math.PI, 0); c.lineTo(cx + 8, cy + 11); c.closePath(); c.fill();
          c.fillStyle = '#6f747c';
          c.fillRect(cx - 1, cy - 8, 2, 11); c.fillRect(cx - 4, cy - 5, 8, 2);
          break;
        case T.STONE:
          // Głaz z kamiennego kręgu: duży, obły, porośnięty mchem
          c.fillStyle = 'rgba(0,0,0,0.25)';
          c.beginPath(); c.ellipse(cx + 2, cy + 9, 14, 5, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#7d828b';
          c.beginPath(); c.ellipse(cx, cy + 1, 14, 11, -0.2, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#a3a8b0';
          c.beginPath(); c.ellipse(cx - 4, cy - 3, 6, 4, -0.4, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#5f8f3e';
          c.beginPath(); c.ellipse(cx + 5, cy - 6, 6, 3, 0.3, 0, Math.PI * 2); c.fill();
          break;
        case T.DOOR:
          c.fillStyle = '#6b4423';
          c.fillRect(px + 8, py + 6, 16, 26);
          break;
        case T.CABIN:
          emoji(c, '🏚️', cx, cy, 30);
          break;
        case T.FIRE:
          emoji(c, '🔥', cx, cy, 24);
          break;
        case T.FENCE: {
          // Płot: słupki i żerdzie w stronę sąsiednich przęseł
          c.fillStyle = '#8a6a44';
          const horiz = at(x - 1, y) === T.FENCE || at(x + 1, y) === T.FENCE;
          if (horiz) {
            c.fillRect(px, py + 12, TILE, 3); c.fillRect(px, py + 20, TILE, 3);
          } else {
            c.fillRect(px + 12, py, 3, TILE); c.fillRect(px + 20, py, 3, TILE);
          }
          c.fillStyle = '#6d5133';
          c.fillRect(cx - 3, cy - 7, 6, 14);
          break;
        }
        case T.WELL:
          c.fillStyle = 'rgba(0,0,0,0.25)';
          c.beginPath(); c.ellipse(cx, cy + 9, 13, 5, 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#9a9ca3';
          c.beginPath(); c.arc(cx, cy + 2, 12, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#2f5f9e';
          c.beginPath(); c.arc(cx, cy + 2, 7, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#6d5133';
          c.fillRect(cx - 13, cy - 12, 26, 4);
          c.fillRect(cx - 12, cy - 12, 3, 14); c.fillRect(cx + 9, cy - 12, 3, 14);
          break;
      }
    }

    // 3. Ozdoby i duże obiekty na wierzchu
    for (const d of world.decor) emoji(c, d.icon, d.x * TILE + 16, d.y * TILE + 16, d.size);
    emoji(c, '🌳', world.oak.x * TILE + 16, world.oak.y * TILE + 12, 46);
    for (const bd of world.buildings) {
      const mx = (bd.x + bd.w / 2) * TILE;
      if (bd.kind === 'church') emoji(c, '⛪', mx, bd.y * TILE + 32, 30);
      if (bd.kind === 'shop') zabkaSign(c, mx, bd.y * TILE + 26, 120);
    }
  }

  // ===== Opis widoku dla wspólnej gry =====
  const view = {
    id: 'topdown' as const,
    name: 'Widok z góry',
    canvasClass: 'topdown',
    help: `WASD / strzałki — ruch (też po skosie)<br>
      Przytrzymaj mysz — idź w stronę kursora<br>
      Shift — bieg (zużywa energię)<br>
      E / Spacja — interakcja<br>
      Najedź myszą na postać — kto to jest`,
    places: {
      meadow: 'na łące za rzeką, na wschód od wioski',
      gowno: 'na uboczu, w samych rogach okolicy, z dala od wioski',
      oak: 'na północ od wioski',
      route: 'ukryta ścieżka na wschód od łąki',
      revealLog: 'Mapa pokazuje ukrytą ścieżkę przez wschodni las. Drzewa, których tam nie ma...',
      ending: 'Siedzicie przy ognisku, mops chrapie, a czarodziejskie istoty tańczą do przesteru.',
    },
    mapSize: { w: MAP_W * 6, h: MAP_H * 6 },
    drawMap(mv: CanvasRenderingContext2D, w: number, h: number) {
      const sc = w / MAP_W;
      mv.filter = 'sepia(0.8)';
      mv.drawImage(mapCanvas, 0, 0, w, h);
      mv.filter = 'none';
      mv.strokeStyle = '#b71c1c';
      mv.lineWidth = 2;
      mv.setLineDash([4, 3]);
      mv.beginPath();
      world.route.forEach(([x, y], i) => (i ? mv.lineTo(x * sc, y * sc) : mv.moveTo(x * sc, y * sc)));
      mv.stroke();
      mv.setLineDash([]);
      mv.font = 'bold 22px sans-serif';
      mv.fillStyle = '#b71c1c';
      mv.textAlign = 'center';
      mv.textBaseline = 'middle';
      mv.fillText('X', world.camp.x * sc, world.camp.y * sc);
      mv.fillStyle = '#1565c0';
      mv.beginPath();
      mv.arc(player.x * sc, player.y * sc, 4, 0, Math.PI * 2);
      mv.fill();
    },
    revealPath() {
      if (world.revealed) return;
      world.revealed = true;
      for (const i of world.hidden) world.tiles[i] = T.PATH;
      renderMapCache();
    },
    onModalOpen() { releaseInput(); },
  };

  // ===== Ruch i kolizje =====
  function hitsTiles(x: number, y: number, r: number) {
    return solidAt(x - r, y - r) || solidAt(x + r, y - r) || solidAt(x - r, y + r) || solidAt(x + r, y + r);
  }
  // Stojące postacie (NPC) blokują drogę; ruch, który oddala od nich, zawsze jest dozwolony
  function hitsNpc(body: Body, x: number, y: number, r: number) {
    for (const o of world.entities) {
      if (o === body || o.kind !== 'npc') continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < r + NPC_R && d < dist(o, body)) return true;
    }
    return false;
  }
  // Chodzące postacie nie wchodzą na nikogo: ani na inne postacie, ani na gracza (oddalać się zawsze wolno)
  const PERSONAL = 0.8;
  const HALINA_C = { x: HALINA_SPOT.x + 0.5, y: HALINA_SPOT.y + 0.5 };
  const nearHalina = (p: Point) => dist(p, HALINA_C) < HALINA_CLEAR;
  function hitsAnyone(body: Body, x: number, y: number) {
    // Środek wioski należy do babki Haliny: inni obchodzą go dookoła (wyjść zawsze wolno)
    if (nearHalina({ x, y }) && dist({ x, y }, HALINA_C) < dist(body, HALINA_C)) return true;
    const others: Body[] = [player, ...world.entities];
    for (const o of others) {
      if (o === body) continue;
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < PERSONAL && d < dist(o, body)) return true;
    }
    return false;
  }
  // Przesuwa ciało o tyle, ile się da (dosuwa do ściany zamiast stawać przed nią)
  function moveBody(body: Body, dx: number, dy: number, r: number, collideNpcs: boolean, collideAll = false) {
    const free = (x: number, y: number) => !hitsTiles(x, y, r) && !(collideNpcs && hitsNpc(body, x, y, r)) && !(collideAll && hitsAnyone(body, x, y));
    let moved = false;
    for (let i = 0; i < 4 && dx; i++, dx /= 2) {
      if (free(body.x + dx, body.y)) { body.x += dx; moved = true; break; }
    }
    for (let i = 0; i < 4 && dy; i++, dy /= 2) {
      if (free(body.x, body.y + dy)) { body.y += dy; moved = true; break; }
    }
    return moved;
  }

  // ===== Cel interakcji =====
  const INTERACTIVE_TILES = new Set<number>([T.TREE, T.OAK, T.HIDDEN, T.CABIN, T.DOOR, T.FIRE, T.WATER, T.WELL, T.GRAVE, T.STONE]);

  function findTarget(): Target | null {
    const ds = { x: world.digSpot.x + 0.5, y: world.digSpot.y + 0.5 };
    if (game.canDig() && dist(player, ds) < 1.3) return { type: 'dig', x: ds.x, y: ds.y };

    let best: Entity | null = null, bestScore = Infinity;
    for (const e of world.entities) {
      if (e.kind === 'frog') continue; // żaba sama zaczepia, z nią się nie rozmawia
      const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy);
      if (d > TALK_RANGE) continue;
      const facing = d < 0.01 ? 1 : (dx * player.dir.x + dy * player.dir.y) / d;
      if (facing < -0.2) continue;
      const score = d - facing * 0.5;
      if (score < bestScore) { bestScore = score; best = e; }
    }
    if (best) return { type: 'entity', e: best, x: best.x, y: best.y };

    const tx = Math.floor(player.x + player.dir.x * 0.75), ty = Math.floor(player.y + player.dir.y * 0.75);
    const t = tileAt(tx, ty);
    if (INTERACTIVE_TILES.has(t)) return { type: 'tile', t, tx, ty, x: tx + 0.5, y: ty + 0.5 };
    return null;
  }

  // ===== Rysowanie =====
  // Postać pod kursorem myszy (do dymka z imieniem i rodzajem)
  function hoveredCharacter(): Entity | null {
    if (!mouse.inside || game.isBusy()) return null;
    const wx = cam.x + mouse.x, wy = cam.y + mouse.y;
    let best: Entity | null = null, bestD = Infinity;
    for (const e of world.entities) {
      const dx = wx - e.x * TILE, dy = wy - (e.y * TILE - 6);
      if (Math.abs(dx) > 13 || dy < -20 || dy > 18) continue;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  function render() {
    applyZoom();
    cam.x = Math.round(Math.max(0, Math.min(player.x * TILE - VIEW_W / 2, MAP_W * TILE - VIEW_W)));
    cam.y = Math.round(Math.max(0, Math.min(player.y * TILE - VIEW_H / 2, MAP_H * TILE - VIEW_H)));

    ctx.drawImage(mapCanvas, cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // Znak X
    if (game.canDig()) {
      const { x, y } = world.digSpot;
      emoji(ctx, '❌', x * TILE + 16, y * TILE + 16, 20 + Math.sin(time * 4) * 2);
    }

    // Przedmioty na ziemi
    for (const [k, { id }] of world.items) {
      const [x, y] = k.split(',').map(Number);
      itemSprite(ctx, ITEMS[id], x * TILE + 16, y * TILE + 18, id === 'gowno' ? 18 : 16);
    }

    // Postacie (sortowane po y)
    const drawables: (Entity | Player)[] = [...world.entities, player].sort((a, b) => a.y - b.y);
    for (const e of drawables) {
      const cx = e.x * TILE;
      const cy = e.y * TILE;
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      const look = !('kind' in e) ? LOOKS.player : e.kind === 'frog' ? LOOKS.frog : e.kind === 'creature' ? LOOKS[e.type] : LOOKS[e.id];
      if ('kind' in e && e.kind === 'npc') {
        // Stojące postacie odwracają się w stronę gracza
        if (Math.abs(player.x - e.x) > 0.2 && dist(player, e) < 4) e.face = Math.sign(player.x - e.x);
      }
      Sprites.draw(ctx, look, cx, cy, {
        time, phase: e.phase || 0, walking: !!e.walking,
        face: e.face || 1, side: !!e.side, back: !!e.back,
      });
      if ('kind' in e && e.kind === 'creature' && ctype(e).rodzaj === MAGICAL && Math.sin(time * 5 + e.phase) > 0.6) emoji(ctx, '✨', cx + 12, cy - 16, 12);
      // Babka Halina zaczyna zadanie: pytajnik nad nią, dopóki z nią nie pogadasz
      if ('kind' in e && e.kind === 'npc' && e.id === 'halina' && S.halinaLine === 0) questMark(ctx, cx, cy - 48, time);
    }

    // Podpowiedź interakcji
    const target = !game.isBusy() && findTarget();
    if (target) {
      const px = target.x * TILE, py = target.y * TILE - 38;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(px - 7, py - 7, 14, 14);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionMark('E'), px, py);
    }

    // Dymek: kto to jest i czy da się z nim pogadać. Na telefonie nie ma najeżdżania myszą —
    // dymek pokazuje się sam nad postacią, przy której stoisz
    const hov = controls.touch ? (target && target.type === 'entity' ? target.e : null) : hoveredCharacter();
    if (hov) {
      const inRange = !!target && target.type === 'entity' && target.e === hov;
      tooltip(ctx, hov.x * TILE, hov.y * TILE - 30, game.describeLines(hov, inRange));
    }
    ctx.restore();
  }

  // ===== Żaby: same ofiarują hundo, gdy przechodzisz obok =====
  function checkFrogs() {
    if (time < frogReadyAt) return;
    for (const f of world.entities) {
      if (f.kind !== 'frog' || f.offered || time < f.readyAt || dist(f, player) > FROG_RANGE) continue;
      f.offered = true;   // każda żaba ofiaruje hundo tylko raz
      frogReadyAt = time + FROG_GAP;
      game.offerHundo();
      return;
    }
  }

  // ===== Interakcje ze światem =====
  const EMPTY_TREE = ['Same liście.', 'Nic tu nie ma.', 'Wiewiórka patrzy na ciebie z wyrzutem.', 'To drzewo nie ma dla ciebie kija.'];

  function interact() {
    const target = findTarget();
    if (!target) return;
    if (target.type === 'dig') return game.dig();
    if (target.type === 'entity') return game.talkTo(target.e);
    const i = idx(target.tx, target.ty);
    switch (target.t) {
      case T.TREE:
        if (world.branchTrees.has(i)) {
          world.branchTrees.delete(i);
          game.pickUp('kij');
        } else if (world.stickTrees.has(i)) {
          world.stickTrees.delete(i);
          game.pickUp('patyk');
        } else log(pick(EMPTY_TREE), { minor: true });
        break;
      case T.HIDDEN: log('Te drzewa wyglądają dziwnie... jakby ktoś je tu namalował.'); break;
      case T.OAK: log('Stary Dąb. Pamięta czasy, kiedy grunge był nowy.', { minor: true }); break;
      case T.WATER: log('Woda. Mokra.', { minor: true }); break;
      case T.DOOR: log('Zamknięte. Na drzwiach kartka: „Zaraz wracam”.', { minor: true }); break;
      case T.CABIN: log('Chatka. Ze środka dochodzi cichy przester.', { minor: true }); break;
      case T.FIRE: log('Ognisko. Ciepłe i grunge’owe.', { minor: true }); break;
      case T.WELL: log('Studnia. Na dnie błyszczy moneta. Za głęboko.', { minor: true }); break;
      case T.GRAVE: log('Nagrobek: „Tu leży Zenek. Mówił, że da radę”.', { minor: true }); break;
      case T.STONE: log('Głaz z kamiennego kręgu. Ciepły, choć słońca nie ma.', { minor: true }); break;
    }
  }

  function pickUpItems() {
    const k = Math.floor(player.x) + ',' + Math.floor(player.y);
    const it = world.items.get(k);
    if (!it) return;
    world.items.delete(k);
    game.pickUp(it.id, it.key);
  }

  // ===== Aktualizacja =====
  // Ustawia, w którą stronę patrzy postać, na podstawie kierunku ruchu
  function setFacing(e: Body, vx: number, vy: number) {
    if (Math.abs(vx) > 0.15) e.face = Math.sign(vx);
    e.side = Math.abs(vx) > Math.abs(vy);
    e.back = vy < -0.6;
  }

  function updatePlayer(dt: number) {
    let vx = 0, vy = 0;
    for (const c of held) { vx += DIRS[c][0]; vy += DIRS[c][1]; }
    if (!vx && !vy && mouse.down) {
      // Przytrzymany przycisk myszy: idź w stronę kursora, w dowolnym kierunku
      vx = (cam.x + mouse.x) / TILE - player.x;
      vy = (cam.y + mouse.y) / TILE - player.y;
      if (Math.hypot(vx, vy) < 0.2) vx = vy = 0;
    }
    const len = Math.hypot(vx, vy);
    player.walking = len > 0;
    const speed = PLAYER_SPEED * (game.sprint(dt, sprintHeld && len > 0) ? SPRINT : 1);
    if (!len) return;
    vx /= len; vy /= len;
    player.dir = { x: vx, y: vy };
    setFacing(player, vx, vy);
    moveBody(player, vx * speed * dt, vy * speed * dt, PLAYER_R, true);
    pickUpItems();
    checkFrogs();
  }

  // Losowy cel w obszarze: tylko na wolnym kafelku i poza środkiem wioski (kilka prób, potem cokolwiek)
  const randomPointIn = (r: { x0: number; y0: number; x1: number; y1: number }): Point => {
    let p: Point = { x: 0, y: 0 };
    for (let i = 0; i < 12; i++) {
      p = { x: r.x0 + 0.5 + Math.random() * (r.x1 - r.x0), y: r.y0 + 0.5 + Math.random() * (r.y1 - r.y0) };
      if (!hitsTiles(p.x, p.y, CREATURE_R) && !nearHalina(p)) break;
    }
    return p;
  };

  function followPlayer(e: Body, dt: number) {
    const d = dist(e, player);
    e.walking = d > 1.1;
    if (d > 8) { e.x = player.x - player.dir.x; e.y = player.y - player.dir.y; return; }
    if (!e.walking) return;
    const step = Math.min(d - 1.1, 5 * dt);
    setFacing(e, player.x - e.x, player.y - e.y);
    e.x += (player.x - e.x) / d * step;
    e.y += (player.y - e.y) / d * step;
  }

  function updateCreature(e: CreatureEntity, dt: number) {
    if (e.type === 'mops' && S.mopsFollowing) return followPlayer(e, dt);
    if (e.type === 'mops' && S.mopsWithKurt) {
      // Mops zostaje u Kurta Cobaina
      const kurt = world.entities.find(k => k.kind === 'npc' && k.id === 'kurt')!;
      e.x = kurt.x + 0.9; e.y = kurt.y + 0.4; e.walking = false;
      return;
    }
    const t = ctype(e);
    e.walking = false;
    // Gracz stoi tak blisko, że można pogadać: postać staje i patrzy na niego
    if (dist(e, player) < TALK_RANGE) { setFacing(e, player.x - e.x, player.y - e.y); return; }
    if (e.wait > 0) { e.wait -= dt; return; }
    if (!e.target) { e.target = randomPointIn(AREAS[t.home]); e.bestD = undefined; e.stuck = 0; }
    const dx = e.target.x - e.x, dy = e.target.y - e.y, d = Math.hypot(dx, dy);
    const giveUp = (wait: number) => { e.target = null; e.wait = wait; };
    if (d < 0.1) return giveUp(0.8 + Math.random() * 2);
    // Nie zbliża się do celu (ociera się o płot, wodę albo kogoś) — szuka innego celu, zamiast dreptać w miejscu
    if (e.bestD === undefined || d < e.bestD - 0.05) { e.bestD = d; e.stuck = 0; }
    else if ((e.stuck = (e.stuck ?? 0) + dt) > 1) return giveUp(0.3 + Math.random());
    const step = Math.min(d, t.speed * dt);
    // Prosto do celu, a gdy ktoś stoi na drodze — skręt w bok, coraz mocniej
    for (const a of [0, 0.6, -0.6, 1.2, -1.2]) {
      const c = Math.cos(a), s = Math.sin(a);
      const vx = (dx * c - dy * s) / d, vy = (dx * s + dy * c) / d;
      const x0 = e.x, y0 = e.y;
      if (!moveBody(e, vx * step, vy * step, CREATURE_R, false, true)) continue;
      // Animacja chodzenia tylko wtedy, gdy postać naprawdę się przesunęła
      e.walking = Math.hypot(e.x - x0, e.y - y0) > step * 0.3;
      if (e.walking) setFacing(e, vx, vy);
      return;
    }
    giveUp(0.4);
  }

  function update(dt: number) {
    time += dt;
    // W trakcie rozmowy stoi tylko gracz (i ten, z kim rozmawia — jest obok); reszta chodzi dalej
    if (!game.isBusy()) updatePlayer(dt);
    for (const e of world.entities) if (e.kind === 'creature') updateCreature(e, dt);
  }

  // ===== Klawiatura i mysz (zdarzenia przekazuje wspólna powłoka gry) =====
  const SHIFT = new Set(['ShiftLeft', 'ShiftRight']);
  function releaseInput() { held.length = 0; mouse.down = false; sprintHeld = false; }
  const setMouse = (e: MouseEvent) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);
    mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
  };

  const mode: Mode = Object.assign(view, {
    keyDown(e: KeyboardEvent) {
      if (SHIFT.has(e.code)) sprintHeld = true;
      if (DIRS[e.code]) { e.preventDefault(); if (!held.includes(e.code)) held.push(e.code); return; }
      if (e.repeat) return;
      if (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); interact(); }
    },
    keyUp(e: KeyboardEvent) {
      if (SHIFT.has(e.code)) sprintHeld = false;
      const i = held.indexOf(e.code);
      if (i >= 0) held.splice(i, 1);
    },
    mouseDown(e: MouseEvent) { if (e.button === 0) { setMouse(e); mouse.down = true; } },
    mouseMove(e: MouseEvent) { setMouse(e); mouse.inside = true; },
    mouseLeave() { mouse.inside = false; },
    mouseUp() { mouse.down = false; },
    releaseInput,
    update,
    render,
    // Po przełączeniu widoku: dogoń to, co wydarzyło się w drugim widoku
    talkNearby() {
      const target = findTarget();
      if (target?.type !== 'entity') return false;
      game.talkTo(target.e);
      return true;
    },
    activate() {
      for (const [k, it] of world.items) if (it.key && S.taken.has(it.key)) world.items.delete(k);
      if (S.mapRead) mode.revealPath();
    },
    // Konsola deweloperska (F12): debug.topdown.tp(15, 7)
    debug: {
      player, world, interact, update, mapCanvas,
      tp(x: number, y: number) { player.x = x + 0.5; player.y = y + 0.5; },
      face(dx: number, dy: number) { const l = Math.hypot(dx, dy) || 1; player.dir = { x: dx / l, y: dy / l }; },
    },
  });

  renderMapCache();
  return mode;
}
