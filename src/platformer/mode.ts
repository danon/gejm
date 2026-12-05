// Widok z boku (platformówka): świat 2D z platform, domów i drzew; skakanie, drabiny, pływanie i hak z liną.
// Kilka plansz połączonych krawędziami. Fabuła, przedmioty, postacie i stan gry są wspólne (src/shared);
// ten moduł to tylko świat, ruch i rysowanie.

import { CHARACTER_TYPES, LOOKS, MAGICAL } from '../shared/characters';
import { ITEMS } from '../shared/items';
import { Sprites } from '../shared/sprites';
import { emoji, hash, tooltip, itemSprite, zabkaSign, questMark } from '../shared/draw';
import { actionMark, controls, viewZoom } from '../shared/controls';
import { TILE, SOLID, ONE_WAY, CLIMB, SLOPES, HOOKABLE, WALLS, PAD_FEET_OFFSET, CEILING, PLANK, LEVELS, FIRST_LEVEL } from './levels';
import type { Level, EntitySpec, Grid, Side } from './levels';
import type { ItemId } from '../shared/items';
import type { Mode, ModeDeps, World } from '../shared/types';

// ===== Typy =====
// Wspólne dla wszystkich postaci na planszy (pozycja w pikselach)
interface EntityBase { x: number; feet: number; phase: number; face: number }
export type NpcEntity = Extract<EntitySpec, { kind: 'npc' }> & EntityBase;
export type FrogEntity = Extract<EntitySpec, { kind: 'frog' }> & EntityBase & { offered?: boolean };
export type CreatureEntity = Extract<EntitySpec, { kind: 'creature' }> & EntityBase & {
  baseFeet: number; ground: number; range: [number, number]; dir: number; turn: number;
  hop: number; air: boolean; vx: number; vy: number;
};
export type Entity = NpcEntity | CreatureEntity | FrogEntity;
export interface LevelItem { id: ItemId; key?: string; x: number; feet: number }
// Plansza przygotowana do gry: postacie i przedmioty w pikselach, narysowane kafelki w cache
export interface PlayLevel extends Omit<Level, 'entities' | 'items'> {
  entities: Entity[];
  items: LevelItem[];
  cache: HTMLCanvasElement | null;
}
export interface Input { left: boolean; right: boolean; up: boolean; down: boolean; sprint: boolean }
export interface Player {
  x: number; y: number; w: number; h: number; vx: number; vy: number; facing: number;
  onGround: boolean; wasGround: boolean; climbing: boolean; inWater: boolean; onSlope: boolean;
  coyote: number; jumpBuf: number; dropRow: number | null; lastSafe: { x: number; y: number } | null;
}
export interface Hook { state: 'fly' | 'attached'; x: number; y: number; dx: number; dy: number; traveled: number; len: number }
// Część widoku zbudowana na początku (reszta dochodzi przez Object.assign, gdy są już funkcje wejścia)
type ModeBase = Pick<Mode, 'id' | 'name' | 'canvasClass' | 'help' | keyof World>;

const SPRITE_FEET = 11;      // stopy postaci są tyle pikseli pod środkiem sprite'a

// ===== Fizyka =====
const PHYS_DT = 1 / 120;
const GRAVITY = 1900;
const JUMP_V = 445;          // ok. 1,6 kafelka w górę: na piętro wyżej (3 kafelki) prowadzą tylko drabiny i schody
const RUN = 210;
const SPRINT = 1.6;          // mnożnik prędkości przy biegu [Shift]
const ACCEL_GROUND = 2400;
const ACCEL_AIR = 1400;
const AIR_DRAG = 300;        // wytracanie rozpędu po bujaniu
const MAX_FALL = 900;
const CLIMB_SPEED = 150;
const COYOTE = 0.1;
const JUMP_BUFFER = 0.12;
const STEP_UP = 12;
const SWIM_GRAVITY = 500;
const SWIM_STROKE = 320;
const SWIM_MAX_FALL = 120;
const HOOK_SPEED = 1500;
const ROPE_MAX = 340;
const ROPE_MIN = 28;
const REEL_SPEED = 220;
const SWING_ACCEL = 700;
const FROG_RANGE = 2.5 * TILE;
const BONK_V = 140;       // prędkość w dół po uderzeniu głową w platformę
const FROG_CHANCE = 0.5;
const FROG_COOLDOWN = 25;

export function createPlatformerMode({ game, canvas, ctx }: ModeDeps): Mode {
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
  let time = 0;
  let frogCooldown = 5;
  let nearFrog = false;
  let banner: { text: string; until: number } | null = null;
  let noRopeLogAt = -99;

  // ===== Poziomy =====
  // Zasięg (w kafelkach) platformy, na której stoi postać — żeby nie schodziła w przepaść
  function supportRange(L: Pick<Level, 'grid' | 'w'>, tx: number, row: number): [number, number] {
    const standable = (x: number): boolean => {
      const c = L.grid[row]?.[x], above = L.grid[row - 1]?.[x];
      return (SOLID.has(c) || ONE_WAY.has(c)) && !SOLID.has(above);
    };
    if (!standable(tx)) return [tx, tx];
    let a = tx, b = tx;
    while (a > 0 && standable(a - 1)) a--;
    while (b < L.w - 1 && standable(b + 1)) b++;
    return [a, b];
  }
  function prepareLevel(L: Level): PlayLevel {
    const entities = L.entities.map((e): Entity => {
      const x = e.tx * TILE + 16;
      const feet = (e.kind === 'frog' ? e.feet : undefined) ?? (e.ty + 1) * TILE;   // własne stopy ma tylko żaba
      const o = { ...e, x, feet, phase: Math.random() * 6, face: 1 };
      if (o.kind === 'creature') {
        return Object.assign(o, {
          baseFeet: feet, ground: feet, range: supportRange(L, e.tx, e.ty + 1), dir: 0, turn: Math.random() * 2,
          hop: Math.random(), air: false, vx: 0, vy: 0,
        });
      }
      return o;
    });
    const items = L.items.map((i): LevelItem => ({ id: i.id, key: i.key, x: i.tx * TILE + 16, feet: (i.ty + 1) * TILE }));
    // Ten sam obiekt planszy, uzupełniony o pola widoku
    return Object.assign(L, { entities, items, cache: null });
  }
  const levels = Object.fromEntries(LEVELS.map(make => { const L = prepareLevel(make()); return [L.id, L]; }));
  let lv = levels[FIRST_LEVEL];

  // ===== Kafelki =====
  const ftile = (v: number): number => Math.floor(v / TILE);
  // Poza bokami poziomu ciągnie się ostatnia kolumna (żeby dało się wyjść krawędzią)
  const tileAtIn = (L: Pick<Level, 'grid' | 'w' | 'h'>, tx: number, ty: number): string => {
    if (ty < 0) return 'B';
    if (ty >= L.h) return ' ';
    return L.grid[ty][Math.max(0, Math.min(L.w - 1, tx))];
  };
  const tileAt = (tx: number, ty: number): string => tileAtIn(lv, tx, ty);
  const solidAt = (tx: number, ty: number): boolean => SOLID.has(tileAt(tx, ty));
  const climbAt = (tx: number, ty: number): boolean => CLIMB.has(tileAt(tx, ty));
  // Górna krawędź platformy przenikalnej od dołu (kładka, liście, szczyt drabiny) albo null
  function platformTop(tx: number, ty: number): number | null {
    const c = tileAt(tx, ty);
    if (ONE_WAY.has(c)) return ty * TILE + (c === 'p' ? PAD_FEET_OFFSET : 0);
    if (CLIMB.has(c) && !climbAt(tx, ty - 1)) return ty * TILE;
    return null;
  }
  function overlapsSolid(x: number, y: number, w: number, h: number): boolean {
    for (let ty = ftile(y); ty <= ftile(y + h - 0.001); ty++)
      for (let tx = ftile(x); tx <= ftile(x + w - 0.001); tx++)
        if (solidAt(tx, ty)) return true;
    return false;
  }

  // ===== Gracz =====
  const P: Player = {
    x: 0, y: 0, w: 20, h: 28, vx: 0, vy: 0, facing: 1,
    onGround: false, wasGround: false, climbing: false, inWater: false, onSlope: false,
    coyote: 0, jumpBuf: 0, dropRow: null, lastSafe: null,
  };
  let hook: Hook | null = null;
  function placePlayer(tx: number, ty: number): void {
    P.x = tx * TILE + 16 - P.w / 2;
    P.y = (ty + 1) * TILE - P.h;
    P.vx = P.vy = 0;
    P.climbing = false;
    P.dropRow = null;
    P.onSlope = false;
    hook = null;
    P.lastSafe = { x: P.x, y: P.y };
  }
  const pcx = () => P.x + P.w / 2;
  const pcy = () => P.y + P.h / 2;
  const pfeet = () => P.y + P.h;

  // ===== Wejście =====
  const keys = new Set<string>();
  let forcedInput: Input | null = null; // do testów
  const readInput = (): Input => forcedInput || {
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    up: keys.has('ArrowUp') || keys.has('KeyW'),
    down: keys.has('ArrowDown') || keys.has('KeyS'),
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight'),
  };
  const mouse = { x: 0, y: 0, inside: false };
  const cam = { x: 0, y: 0 };
  const approach = (v: number, target: number, d: number): number => v < target ? Math.min(v + d, target) : Math.max(v - d, target);

  // ===== Rysowanie poziomu (cache) =====
  function dirt(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, grass: boolean): void {
    c.fillStyle = '#7a5230';
    c.fillRect(x, y, w, h);
    if (grass) { c.fillStyle = '#5da34e'; c.fillRect(x, y, w, 6); }
  }

  function levelCache(L: PlayLevel): HTMLCanvasElement {
    if (L.cache) return L.cache;
    const cv = document.createElement('canvas');
    cv.width = L.w * TILE;
    cv.height = L.h * TILE;
    const c = cv.getContext('2d')!;   // nowy canvas zawsze daje kontekst 2d
    // Tło: skalna ściana za półkami (np. na klifie)
    if (L.back) for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
      if (!L.back[ty][tx]) continue;
      const px = tx * TILE, py = ty * TILE, h = hash(tx * 3 + 1, ty * 5);
      c.fillStyle = h < 0.5 ? '#9a8f84' : '#948a7f';
      c.fillRect(px, py, TILE, TILE);
      c.fillStyle = '#857b71';
      if (h < 0.4) c.fillRect(px + h * 50, py + 6 + h * 30, 10, 2);
      if (h > 0.7) c.fillRect(px + 4, py + 20, 2, 9);
      if (!L.back[ty][tx - 1]) { c.fillStyle = '#7a7067'; c.fillRect(px, py, 4, TILE); }
      if (!L.back[ty - 1]?.[tx]) { c.fillStyle = '#7a7067'; c.fillRect(px, py, TILE, 4); }
    }
    // Warstwa kafelków; sąsiedzi (krawędzie półek, kolor ścian) brani z tej samej warstwy
    const drawLayer = (grid: Grid): void => {
      const at = (x: number, y: number): string => (y < 0 ? 'B' : y >= L.h ? ' ' : grid[y][Math.max(0, Math.min(L.w - 1, x))]);
      for (let ty = 0; ty < L.h; ty++) for (let tx = 0; tx < L.w; tx++) {
        const ch = grid[ty][tx], px = tx * TILE, py = ty * TILE, h = hash(tx + L.w * 7, ty);
        const above = at(tx, ty - 1);
        switch (ch) {
          case '#':
            dirt(c, px, py, TILE, TILE, !SOLID.has(above) && !SLOPES.has(above) && above !== '%');
            if (h < 0.3) { c.fillStyle = '#6a4628'; c.fillRect(px + h * 60, py + 14 + h * 20, 4, 3); }
            break;
          case '%':
            dirt(c, px, py, TILE, TILE, false);
            break;
          case 'B': case 'W':
            c.fillStyle = '#6e7480';
            c.fillRect(px, py, TILE, TILE);
            c.strokeStyle = '#596070';
            c.lineWidth = 2;
            c.strokeRect(px + 1, py + 1, 15, 14);
            c.strokeRect(px + 16, py + 1, 15, 14);
            c.strokeRect(px + 8, py + 17, 16, 14);
            break;
          case '/': case '\\': {
            // Drewniane schody: stopnie na skośnej belce
            const up = ch === '/';
            c.strokeStyle = '#6b4423';
            c.lineWidth = 5;
            c.beginPath();
            c.moveTo(px, up ? py + TILE + 4 : py + 4);
            c.lineTo(px + TILE, up ? py + 4 : py + TILE + 4);
            c.stroke();
            for (let k = 0; k < 2; k++) {
              const sx = px + k * 16, sy = up ? py + TILE - (k + 1) * 16 : py + k * 16;
              c.fillStyle = '#a0713f';
              c.fillRect(sx, sy, 16, 5);
              c.fillStyle = '#8a5f33';
              c.fillRect(up ? sx + 13 : sx, sy, 3, 16);
            }
            break;
          }
          case 'o': {
            // Krótka półka ziemi: trawa na wierzchu, zaokrąglony spód z korzonkami
            const left = at(tx - 1, ty) !== 'o', right = at(tx + 1, ty) !== 'o';
            c.fillStyle = '#7a5230';
            c.beginPath();
            c.roundRect(px, py + 2, TILE, 14, [0, 0, right ? 8 : 0, left ? 8 : 0]);
            c.fill();
            c.fillStyle = '#5da34e';
            c.beginPath();
            c.roundRect(px, py, TILE, 6, [left ? 3 : 0, right ? 3 : 0, 0, 0]);
            c.fill();
            c.fillStyle = '#5a3d25';
            if (h < 0.5) c.fillRect(px + 6 + h * 30, py + 16, 2, 5);
            break;
          }
          case 's': {
            // Skalny występ: szara płyta z nierównym spodem
            const left = at(tx - 1, ty) !== 's', right = at(tx + 1, ty) !== 's';
            c.fillStyle = '#7d838f';
            c.beginPath();
            c.roundRect(px, py, TILE, 12 + h * 8, [left ? 4 : 0, right ? 4 : 0, right ? 10 : 0, left ? 10 : 0]);
            c.fill();
            c.fillStyle = '#9aa0ab';
            c.fillRect(px, py, TILE, 4);
            c.fillStyle = '#5f6571';
            c.fillRect(px + 6 + h * 14, py + 8, 6, 2);
            break;
          }
          case '=':
            c.fillStyle = '#9c6b3c';
            c.fillRect(px, py, TILE, 8);
            c.fillStyle = '#6b4423';
            c.fillRect(px, py + 6, TILE, 2);
            c.fillRect(px + 4, py + 8, 3, 6);
            c.fillRect(px + 25, py + 8, 3, 6);
            break;
          case 'p':
            c.fillStyle = '#3f9b4a';
            c.beginPath();
            c.ellipse(px + 16, py + 28, 16, 5, 0, 0.3, Math.PI * 2);
            c.lineTo(px + 16, py + 28);
            c.fill();
            break;
          case 'L':
            c.fillStyle = h < 0.5 ? '#2e7d32' : '#388e3c';
            for (let k = 0; k < 4; k++) {
              c.beginPath();
              c.arc(px + 8 + (k % 2) * 16, py + 8 + Math.floor(k / 2) * 16, 11, 0, Math.PI * 2);
              c.fill();
            }
            break;
          case 'I':
            c.fillStyle = '#6d4c2f';
            c.fillRect(px + 10, py, 12, TILE);
            c.fillStyle = '#5a3d25';
            c.fillRect(px + 14, py + 6 + h * 16, 3, 8);
            break;
          case 'H':
            // Drabina w szybie przez ziemię: ziemia za nią
            if (SOLID.has(at(tx - 1, ty)) || SOLID.has(at(tx + 1, ty))) dirt(c, px, py, TILE, TILE, false);
            c.fillStyle = '#a0713f';
            c.fillRect(px + 5, py, 4, TILE);
            c.fillRect(px + 23, py, 4, TILE);
            for (let k = 4; k < TILE; k += 9) c.fillRect(px + 5, py + k, 22, 3);
            break;
          case 'w': case 'v': case 'u': case 'z': case 'n': case 'd': {
            // Kolor ściany bierzemy z sąsiedniej ściany (okno i drzwi nie mają własnego)
            let wc: string = ch;
            for (let k = 1; k < 6 && (wc === 'n' || wc === 'd'); k++) wc = [at(tx - k, ty), at(tx + k, ty)].find(t => 'wvuz'.includes(t) && t !== ' ') || wc;
            c.fillStyle = (<Record<string, string>>{ v: '#c9dbe8', u: '#efc9c0', z: '#dff0e0' })[wc] || '#e8d9b5';
            c.fillRect(px, py, TILE, TILE);
            c.fillStyle = 'rgba(0,0,0,0.08)';
            for (let k = 7; k < TILE; k += 8) c.fillRect(px, py + k, TILE, 1);
            c.fillStyle = '#8d6e4a';
            c.fillRect(px, py + TILE - 3, TILE, 3);
            if (ch === 'd') { c.fillStyle = '#6b4423'; c.fillRect(px + 4, py + (above === 'd' ? 4 : 0), 24, TILE); }
            if (ch === 'n') {
              c.fillStyle = '#6b4423';
              c.fillRect(px + 6, py + 6, 20, 18);
              c.fillStyle = h < 0.5 ? '#fff3b0' : '#9fd3f0';
              c.fillRect(px + 8, py + 8, 7, 6); c.fillRect(px + 17, py + 8, 7, 6);
              c.fillRect(px + 8, py + 16, 7, 6); c.fillRect(px + 17, py + 16, 7, 6);
            }
            break;
          }
          case 'K': case 'R':
            c.fillStyle = '#5d6b7a';
            c.fillRect(px, py, TILE, TILE);
            c.fillStyle = '#4b5764';
            for (let k = 4; k < TILE; k += 8) c.fillRect(px, py + k, TILE, 2);
            break;
          case '^': case 'r': case '1':
            c.fillStyle = '#a33d2f';
            c.fillRect(px, py, TILE, TILE);
            c.fillStyle = '#8c3226';
            for (let k = 4; k < TILE; k += 8) c.fillRect(px, py + k, TILE, 2);
            if (ch === '1') emoji(c, '⛪', px + 16, py + 6, 30);
            break;
          case 'G': case 'g': case '2':
            c.fillStyle = '#2e9a45';
            c.fillRect(px, py, TILE, TILE);
            c.fillStyle = '#237a36';
            for (let k = 4; k < TILE; k += 8) c.fillRect(px, py + k, TILE, 2);
            break;
          case '*':
            emoji(c, ['🌼', '🌸', '🌷'][Math.floor(h * 3)], px + 16, py + 24, 16);
            break;
        }
      }
    };
    // Tło: domy i drzewa (bez kolizji), lekko przygaszone, żeby było widać, że są z tyłu
    if (L.bg) {
      drawLayer(L.bg);
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(205,228,240,0.35)';
      c.fillRect(0, 0, cv.width, cv.height);
      c.globalCompositeOperation = 'source-over';
    }
    drawLayer(L.grid);
    for (const d of L.decor) emoji(c, d.icon, d.tx * TILE + 16, (d.ty + 1) * TILE - d.size / 2 + d.dy, d.size);
    if (L.oak) emoji(c, '🌳', L.oak.tx * TILE + 16, (L.oak.ty + 1) * TILE - 56, 120);
    // Szyld Żabki na wierzchu, żeby nie zasłaniały go dach, kładki ani ozdoby
    if (L.bg) L.bg.forEach((row, ty) => [...row].forEach((ch, tx) => { if (ch === '2') zabkaSign(c, tx * TILE + 16, ty * TILE - 4, 120); }));
    L.cache = cv;
    return cv;
  }

  // ===== Opis widoku dla wspólnej gry =====
  const MAP_ROWS = 30;      // ile wierszy klifu (od góry) widać na mapie
  const mode: ModeBase = {
    id: 'platformer',
    name: 'Widok z boku',
    canvasClass: 'platformer',
    help: `A / D, ← / → — ruch, Shift — bieg (zużywa energię)<br>
      Spacja / Z — skok (S + Spacja — zeskok z półki)<br>
      W / S — drabiny, skracanie/wydłużanie liny<br>
      W przy schodach — wejdź na schody (bez W przechodzisz obok)<br>
      Klik / F — hak z liną, gdy już ją masz (klik ponownie, PPM lub skok — puść)<br>
      E — rozmowa / kopanie, mysz na postaci — kto to jest`,
    places: {
      meadow: 'na łące na wschód od wioski',
      gowno: 'na uboczu: wysoko na kładkach, w koronach drzew, nawet na dnie stawu',
      oak: 'na szczycie klifu za lasem',
      route: 'przez skałę za Starym Dębem, potem nad przepaścią',
      revealLog: 'Na mapie skała za Starym Dębem jest narysowana przerywaną linią.',
      ending: 'Siedzicie przy ognisku na skraju przepaści, mops chrapie, a czarodziejskie istoty tańczą do przesteru.',
    },
    gossip: [
      'Kije to szukaj wysoko, dziecko. Na dole wszystko już wyzbierane.',
      'Jak znajdziesz gdzieś linę z hakiem, to rzucaj w skały albo w drzewa i się bujaj. Ja w twoim wieku tak do sklepu chodziłam.',
    ],
    // Mapa pokazuje szczyt klifu i przepaść obok siebie, wyrównane do poziomu trasy
    mapSize: { w: 640, h: Math.round(640 * MAP_ROWS / (levels.klif.w + levels.przepasc.w)) },
    drawMap(mv, W, H) {
      const k = levels.klif, p = levels.przepasc, kurt = p.entities.find(e => e.kind === 'npc' && e.id === 'kurt')!;
      const offY = (k.mapRow! - p.mapRow!) * TILE, kw = k.w * TILE;
      const sc = W / ((k.w + p.w) * TILE);
      mv.fillStyle = '#e9dcb8';
      mv.fillRect(0, 0, W, H);
      mv.filter = 'sepia(0.8)';
      mv.drawImage(levelCache(k), 0, 0, kw, MAP_ROWS * TILE, 0, 0, kw * sc, H);
      mv.drawImage(levelCache(p), kw * sc, offY * sc, p.w * TILE * sc, p.h * TILE * sc);
      mv.filter = 'none';
      const rowY = (k.digSpot!.ty + 0.5) * TILE * sc;
      mv.strokeStyle = '#b71c1c';
      mv.lineWidth = 2;
      mv.setLineDash([4, 3]);
      mv.beginPath();
      mv.moveTo((k.digSpot!.tx * TILE + 16) * sc, rowY);
      mv.lineTo((kw + 5 * TILE) * sc, rowY);
      mv.quadraticCurveTo((kw + 15 * TILE) * sc, (offY + 14 * TILE) * sc, (kw + 24 * TILE) * sc, rowY);
      mv.lineTo((kw + kurt.x) * sc, rowY);
      mv.stroke();
      mv.setLineDash([]);
      mv.font = 'bold 18px sans-serif';
      mv.fillStyle = '#b71c1c';
      mv.textAlign = 'center';
      mv.textBaseline = 'middle';
      mv.fillText('X', (kw + kurt.x) * sc, (offY + kurt.feet - 30) * sc);
      const here = lv === k ? [pcx(), pcy()] : lv === p ? [kw + pcx(), offY + pcy()] : null;
      if (here && here[1] < MAP_ROWS * TILE) {
        mv.fillStyle = '#1565c0';
        mv.beginPath();
        mv.arc(here[0] * sc, here[1] * sc, 3, 0, Math.PI * 2);
        mv.fill();
      }
    },
    revealPath() {
      for (const L of Object.values(levels)) {
        let changed = false;
        for (const row of L.grid) for (let x = 0; x < row.length; x++) if (row[x] === 'W') { row[x] = ' '; changed = true; }
        if (changed) L.cache = null;
      }
    },
    onModalOpen() { keys.clear(); },
  };

  // ===== Przejścia między poziomami =====
  function goToLevel(id: string, side: Side): void {
    const from = lv;
    lv = levels[id];
    const ty = lv.entry[side]!;   // plansza z wyjściem ma drzwi po drugiej stronie
    const keepVx = P.vx;
    placePlayer(side === 'left' ? 0 : lv.w - 1, ty);
    P.x = side === 'left' ? 2 : lv.w * TILE - P.w - 2;
    P.vx = keepVx;
    P.lastSafe = { x: P.x, y: P.y };
    // Mops idzie za graczem na kolejny poziom
    const mops = from.entities.find(e => e.kind === 'creature' && e.type === 'mops');
    if (mops && S.mopsFollowing) {
      from.entities.splice(from.entities.indexOf(mops), 1);
      lv.entities.push(mops);
      mops.x = pcx() - (side === 'left' ? 24 : -24);
      mops.feet = pfeet();
    }
    banner = { text: lv.name, until: time + 2.5 };
  }
  function checkExits() {
    if (pcx() < 0 && lv.exits.left) goToLevel(lv.exits.left, 'right');
    else if (pcx() > lv.w * TILE && lv.exits.right) goToLevel(lv.exits.right, 'left');
  }

  // ===== Skok =====
  function pressJump() { P.jumpBuf = JUMP_BUFFER; }
  function releaseJump() {
    if (P.vy < 0 && !P.inWater && !P.climbing && !(hook && hook.state === 'attached')) P.vy *= 0.5;
  }

  // ===== Hak z liną =====
  // Hak działa dopiero, gdy gracz znajdzie linę
  function canHook() {
    if (game.has('lina')) return true;
    if (time - noRopeLogAt > 4) { noRopeLogAt = time; log('Nie masz czym rzucić. Przydałaby się lina z hakiem.'); }
    return false;
  }
  function fireHook(wx: number, wy: number): void {
    if (hook) { hook = null; return; }
    if (!canHook()) return;
    const dx = wx - pcx(), dy = wy - pcy(), d = Math.hypot(dx, dy);
    if (d < 1) return;
    hook = { state: 'fly', x: pcx(), y: pcy(), dx: dx / d, dy: dy / d, traveled: 0, len: 0 };
  }
  function fireHookDefault() {
    if (mouse.inside) fireHook(mouse.x + cam.x, mouse.y + cam.y);
    else fireHook(pcx() + P.facing * 60, pcy() - 100);
  }
  function stepHook(dt: number): void {
    if (!hook || hook.state !== 'fly') return;
    let dist = HOOK_SPEED * dt;
    while (dist > 0) {
      const s = Math.min(6, dist);
      dist -= s;
      hook.x += hook.dx * s;
      hook.y += hook.dy * s;
      hook.traveled += s;
      const ty = ftile(hook.y);
      if (ty >= 0 && HOOKABLE.has(tileAt(ftile(hook.x), ty))) {
        hook.state = 'attached';
        hook.len = Math.max(ROPE_MIN, Math.min(ROPE_MAX, Math.hypot(pcx() - hook.x, pcy() - hook.y)));
        P.climbing = false;
        return;
      }
      if (hook.traveled > ROPE_MAX || ty < 0) { hook = null; return; }
    }
  }
  function constrainRope(): void {
    if (!hook) return;
    const dx = pcx() - hook.x, dy = pcy() - hook.y, d = Math.hypot(dx, dy);
    if (d <= hook.len || d === 0) return;
    const nx = dx / d, ny = dy / d;
    const tx = hook.x + nx * hook.len - P.w / 2, ty = hook.y + ny * hook.len - P.h / 2;
    if (!overlapsSolid(tx, ty, P.w, P.h)) { P.x = tx; P.y = ty; }
    const vr = P.vx * nx + P.vy * ny;
    if (vr > 0) { P.vx -= vr * nx; P.vy -= vr * ny; }
  }

  // ===== Ruch z kolizjami =====
  function moveX(dx: number): void {
    if (!dx) return;
    P.x += dx;
    const tx = dx > 0 ? ftile(P.x + P.w - 0.001) : ftile(P.x);
    for (let ty = ftile(P.y); ty <= ftile(P.y + P.h - 0.001); ty++) {
      if (!solidAt(tx, ty)) continue;
      const top = ty * TILE, rise = pfeet() - top;
      // Wejście na niski stopień (np. koniec schodów)
      if (P.wasGround && !P.climbing && rise > 0 && rise <= STEP_UP && !overlapsSolid(P.x, top - P.h, P.w, P.h)) {
        P.y = top - P.h;
        return;
      }
      P.x = dx > 0 ? tx * TILE - P.w : (tx + 1) * TILE;
      P.vx = 0;
      return;
    }
  }
  function moveY(dy: number): void {
    if (!dy) return;
    const prevFeet = pfeet();
    P.y += dy;
    const x0 = ftile(P.x), x1 = ftile(P.x + P.w - 0.001);
    if (dy > 0) {
      const feet = pfeet(), ty = ftile(feet - 0.001);
      let land: number | null = null;
      for (let tx = x0; tx <= x1; tx++) {
        let top: number | null = null;
        if (solidAt(tx, ty)) top = ty * TILE;
        else if (!P.climbing && ty !== P.dropRow) {   // zeskok: pomijamy tylko półkę, z której się zeskoczyło
          const pt = platformTop(tx, ty);
          // Kto szedł (np. schodami), wchodzi na półkę, nawet gdy stopy są kilka pikseli niżej jej krawędzi
          if (pt !== null && prevFeet <= pt + (P.wasGround ? 6 : 0.01) && feet > pt) top = pt;
        }
        if (top !== null && (land === null || top < land)) land = top;
      }
      if (land !== null) {
        P.y = land - P.h;
        P.vy = 0;
        P.onGround = true;
        P.climbing = false;
      }
    } else {
      const ty = ftile(P.y);
      for (let tx = x0; tx <= x1; tx++) {
        if (solidAt(tx, ty)) { P.y = (ty + 1) * TILE; P.vy = 0; return; }
      }
      // Na platformę nie da się wskoczyć od dołu: głowa odbija się od jej spodu (na drabinie się przechodzi)
      if (P.climbing) return;
      const prevHead = P.y - dy;
      for (const ty2 of new Set([ftile(P.y), ftile(prevHead)])) {
        const under = ty2 * TILE + PLANK;
        if (!(prevHead >= under - 0.01 && P.y < under)) continue;
        for (let tx = x0; tx <= x1; tx++) {
          if (!CEILING.has(tileAt(tx, ty2))) continue;
          P.y = under;
          P.vy = BONK_V;
          return;
        }
      }
    }
  }
  // Schody działają jak pochylnia: stopy „przyklejają się” do powierzchni.
  // Od dołu wchodzi się na nie tylko z W (inaczej przechodzi się obok); z góry i spadając — zawsze.
  function snapSlope(inp: Input, wasSlope: boolean): boolean {
    const cx = pcx(), tx = ftile(cx), feet = pfeet();
    for (let ty = ftile(feet - 24); ty <= ftile(feet + 24); ty++) {
      const c = tileAt(tx, ty);
      if (!SLOPES.has(c)) continue;
      const lx = cx - tx * TILE;
      const s = c === '/' ? (ty + 1) * TILE - lx : ty * TILE + lx;
      // Na schody wchodzi się od dołu schodów albo spadając na nie; idąc pod nimi z drugiej strony po prostu się przechodzi
      const ok = (feet >= s - 0.01 && feet <= s + 10) || (P.wasGround && feet < s && s - feet <= 24);
      if (!ok || overlapsSolid(P.x, s - P.h, P.w, P.h)) continue;
      // Dolny stopień od strony podnóża: bez W gracz idzie dalej obok schodów
      const up = c === '/';
      const foot = !SLOPES.has(tileAt(up ? tx - 1 : tx + 1, ty + 1)) && (up ? lx < 16 : lx > 16);
      if (!wasSlope && foot && !inp.up) continue;
      P.y = s - P.h;
      P.vy = 0;
      P.onGround = true;
      return true;
    }
    return false;
  }
  function standingOnOneWay() {
    const feet = pfeet();
    for (let tx = ftile(P.x); tx <= ftile(P.x + P.w - 0.001); tx++) {
      if (solidAt(tx, ftile(feet + 1))) return false;
    }
    for (let tx = ftile(P.x); tx <= ftile(P.x + P.w - 0.001); tx++) {
      const pt = platformTop(tx, ftile(feet + 1));
      if (pt !== null && Math.abs(pt - feet) < 1) return true;
    }
    return false;
  }
  function startClimb() {
    P.climbing = true;
    P.onGround = false;
    P.vx = P.vy = 0;
    const nx = ftile(pcx()) * TILE + 16 - P.w / 2;
    if (!overlapsSolid(nx, P.y, P.w, P.h)) P.x = nx;
  }

  function stepPlayer(dt: number, inp: Input): void {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir) P.facing = dir;
    P.jumpBuf = Math.max(0, P.jumpBuf - dt);
    if (P.dropRow !== null && (pfeet() > (P.dropRow + 1) * TILE || P.climbing)) P.dropRow = null;
    P.coyote = P.onGround ? COYOTE : Math.max(0, P.coyote - dt);
    const tx = ftile(pcx());
    P.inWater = tileAt(tx, ftile(pcy())) === '~' || tileAt(tx, ftile(pfeet() - 4)) === '~';
    const hooked = hook && hook.state === 'attached';
    const running = game.sprint(dt, inp.sprint && dir !== 0 && !P.inWater && !P.climbing && !hooked);

    // Drabiny i pnie
    if (!P.climbing && !hooked) {
      const onLadder = climbAt(tx, ftile(pfeet() - 1)) || climbAt(tx, ftile(pcy()));
      if (inp.up && onLadder) startClimb();
      else if (inp.down && P.onGround && climbAt(tx, ftile(pfeet() + 1))) startClimb();
    }

    if (P.climbing) {
      P.vx = dir * 70;
      P.vy = ((inp.down ? 1 : 0) - (inp.up ? 1 : 0)) * CLIMB_SPEED;
      if (P.jumpBuf > 0) {
        P.climbing = false;
        P.jumpBuf = 0;
        P.vy = -JUMP_V * 0.75;
        P.vx = dir * RUN;
      }
    } else if (hooked && !P.onGround) {
      // Bujanie na linie
      P.vx = P.vx * 0.999 + dir * SWING_ACCEL * dt;
      P.vy = Math.min(P.vy + GRAVITY * dt, MAX_FALL);
      if (P.jumpBuf > 0) { hook = null; P.jumpBuf = 0; P.vy -= 180; }
    } else {
      const target = dir * RUN * (P.inWater ? 0.6 : running ? SPRINT : 1);
      if (!P.onGround && Math.abs(P.vx) > RUN && Math.sign(P.vx) === Math.sign(target || P.vx)) P.vx = approach(P.vx, target, AIR_DRAG * dt);
      else P.vx = approach(P.vx, target, (P.onGround ? ACCEL_GROUND : ACCEL_AIR) * dt);

      if (P.inWater) {
        P.vy = Math.min(P.vy + SWIM_GRAVITY * dt, SWIM_MAX_FALL);
        if (P.jumpBuf > 0) { P.jumpBuf = 0; P.vy = -SWIM_STROKE; }
      } else {
        P.vy = Math.min(P.vy + GRAVITY * dt, MAX_FALL);
        if (P.jumpBuf > 0 && P.coyote > 0) {
          P.jumpBuf = 0;
          P.coyote = 0;
          if (inp.down && standingOnOneWay()) { P.dropRow = ftile(pfeet() + 1); P.vy = 60; }
          else P.vy = -JUMP_V;
        }
      }
    }

    if (hook && hook.state === 'attached') {
      if (inp.up) hook.len = Math.max(ROPE_MIN, hook.len - REEL_SPEED * dt);
      if (inp.down) hook.len = Math.min(ROPE_MAX, hook.len + REEL_SPEED * dt);
    }

    P.wasGround = P.onGround;
    P.onGround = false;
    moveX(P.vx * dt);
    moveY(P.vy * dt);
    P.onSlope = !P.climbing && P.vy >= 0 && snapSlope(inp, P.onSlope);
    if (hook && hook.state === 'attached') constrainRope();

    // Zejście z drabiny górą lub bokiem
    if (P.climbing) {
      const t2 = ftile(pcx());
      if (!climbAt(t2, ftile(pfeet() - 1)) && !climbAt(t2, ftile(pcy()))) {
        P.climbing = false;
        if (P.vy < 0) P.vy = 0;
      }
    }

    // Ostatnie bezpieczne miejsce: na tym stawiamy gracza po upadku w przepaść
    if (P.onGround && !P.inWater) P.lastSafe = { x: P.x, y: P.y };
    if (P.y > lv.h * TILE + 64) {
      hook = null;
      P.x = P.lastSafe!.x; P.y = P.lastSafe!.y; P.vx = P.vy = 0;   // ustawione już w placePlayer
      log('Auć. Spróbuj jeszcze raz.', { minor: true });
    }
    checkExits();
  }

  // ===== Postacie =====
  function followPlayer(e: CreatureEntity, dt: number): void {
    const tx = pcx() - P.facing * 28;
    if (Math.abs(tx - e.x) > 400) e.x = tx;
    const dx = tx - e.x;
    e.dir = Math.abs(dx) > 6 ? Math.sign(dx) : 0;
    if (e.dir) e.face = e.dir;
    e.x = approach(e.x, tx, 260 * dt);
    e.feet = approach(e.feet, pfeet(), 400 * dt);
  }
  function updateCreature(e: CreatureEntity, dt: number): void {
    if (e.type === 'mops' && S.mopsFollowing) return followPlayer(e, dt);
    if (e.type === 'mops' && S.mopsWithKurt) {
      // Mops zostaje u Kurta Cobaina
      const kurt = lv.entities.find(k => k.kind === 'npc' && k.id === 'kurt');
      if (kurt) { e.x = kurt.x + 26; e.feet = kurt.feet; e.dir = 0; e.face = -1; }
      return;
    }
    const t = CHARACTER_TYPES[e.type];
    const home = (t.motion === 'float' && lv.areas[t.home]) || e.range;
    const minX = home[0] * TILE + 16, maxX = home[1] * TILE + 16;
    const speed = t.speed * TILE;
    // Gracz stoi tak blisko, że można pogadać: postać staje i patrzy na niego (skacząca najpierw ląduje)
    if (!e.air && isNear(e)) {
      if (Math.abs(pcx() - e.x) > 4) e.face = Math.sign(pcx() - e.x);
      if (t.motion === 'float') e.feet = e.baseFeet + Math.sin(time * 1.5 + e.phase) * 14;
      e.dir = 0; e.turn = Math.min(e.turn, 0.5);
      return;
    }
    e.turn -= dt;
    if (e.turn <= 0) {
      e.turn = 2 + Math.random() * 4;
      e.dir = Math.random() < 0.25 ? 0 : (Math.random() < 0.5 ? -1 : 1);
    }
    // Ktoś stoi przed nią na tej samej półce: zawraca, zamiast na niego wejść
    if (!e.air) {
      const d = e.dir || e.face || 1;
      const blocked = lv.entities.some(o => o !== e && Math.abs(o.feet - e.feet) < 12
        && (o.x - e.x) * d > 0 && Math.abs(o.x - e.x) < 30);
      // Ktoś na drodze: zawraca; gdy zawracała przed chwilą (zablokowana z obu stron) — staje na moment
      if (blocked && e.dir) {
        if (e.turn > 1.5) { e.dir = -d; e.face = -d; e.vx = -Math.abs(e.vx) * d; e.turn = 1.5; }
        else { e.dir = 0; e.turn = 0.6 + Math.random(); }
      }
    }
    // Za krótki kawałek półki, żeby po nim chodzić: stoi
    if (maxX - minX < 8) e.dir = 0;
    if (t.motion === 'hop') {
      if (e.air) {
        e.vy += GRAVITY * dt;
        e.x += e.vx * dt;
        e.feet += e.vy * dt;
        if (e.feet >= e.ground) { e.feet = e.ground; e.air = false; }
      } else {
        e.hop -= dt;
        if (e.hop <= 0) {
          e.hop = 0.6 + Math.random() * 1.2;
          const d = e.dir || (Math.random() < 0.5 ? -1 : 1);
          e.air = true;
          e.vy = -(300 + Math.random() * 200);
          e.vx = d * speed * 1.5;
          e.face = d;
        }
      }
    } else {
      e.x += e.dir * speed * dt;
      if (e.dir) e.face = e.dir;
      if (t.motion === 'float') e.feet = e.baseFeet + Math.sin(time * 1.5 + e.phase) * 14;
    }
    if (e.x < minX) { e.x = minX; e.dir = 1; e.vx = Math.abs(e.vx); }
    if (e.x > maxX) { e.x = maxX; e.dir = -1; e.vx = -Math.abs(e.vx); }
  }

  function pickupItems() {
    for (let i = lv.items.length - 1; i >= 0; i--) {
      const it = lv.items[i];
      if (Math.abs(it.x - pcx()) < P.w / 2 + 8 && Math.abs((it.feet - 10) - pcy()) < P.h / 2 + 8) {
        lv.items.splice(i, 1);
        game.pickUp(it.id, it.key);
      }
    }
  }

  // Żaba sama ofiaruje hundo, kiedy przechodzisz obok
  function checkFrogs() {
    // Każda żaba ofiaruje hundo tylko raz
    const frog = lv.entities.find((e): e is FrogEntity => e.kind === 'frog' && !e.offered && Math.abs(e.x - pcx()) < FROG_RANGE && Math.abs(e.feet - pfeet()) < FROG_RANGE);
    if (frog && !nearFrog && frogCooldown <= 0 && Math.random() < FROG_CHANCE) {
      frogCooldown = FROG_COOLDOWN;
      frog.offered = true;
      game.offerHundo();
    }
    nearFrog = !!frog;
  }

  // ===== Rysowanie klatki =====
  function drawBackground() {
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, lv.sky[0]);
    g.addColorStop(1, lv.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const layers: [number, string, number, number][] = [[0.15, lv.hills[0], 340, 120], [0.3, lv.hills[1], 400, 90]];
    for (const [par, color, base, amp] of layers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, VIEW_H);
      for (let x = 0; x <= VIEW_W; x += 16) {
        const wx = x + cam.x * par;
        ctx.lineTo(x, base + (lv.h * TILE - VIEW_H - cam.y) * par + Math.sin(wx / 180) * amp * 0.5 + Math.sin(wx / 67) * amp * 0.15);
      }
      ctx.lineTo(VIEW_W, VIEW_H);
      ctx.fill();
    }
  }

  // Postać pod kursorem myszy (do dymka z imieniem i rodzajem)
  function hoveredCharacter() {
    if (!mouse.inside || game.isBusy()) return null;
    const wx = cam.x + mouse.x, wy = cam.y + mouse.y;
    let best: Entity | null = null, bestD = Infinity;
    for (const e of lv.entities) {
      const dx = wx - e.x, dy = wy - (e.feet - SPRITE_FEET - 6);
      if (Math.abs(dx) > 13 || dy < -20 || dy > 18) continue;
      const d = Math.hypot(dx, dy);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  const TALK_RANGE = 44;
  const nearDist = (e: Entity) => Math.max(Math.abs(e.x - pcx()), Math.abs((e.feet - 14) - pcy()));
  const isNear = (e: Entity) => nearDist(e) < TALK_RANGE;
  function nearestInteractable() {
    let best: Entity | null = null, bestD = TALK_RANGE;
    for (const e of lv.entities) {
      if (e.kind === 'frog') continue;
      const d = nearDist(e);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }
  const nearDigSpot = () => {
    const d = lv.digSpot;
    return d && game.canDig() && Math.abs(d.tx * TILE + 16 - pcx()) < 40 && Math.abs((d.ty + 1) * TILE - pfeet()) < 24;
  };

  function drawCharacter(e: Entity): void {
    const walking = e.kind === 'creature' && CHARACTER_TYPES[e.type].motion === 'walk' && e.dir !== 0;
    const look = e.kind === 'frog' ? LOOKS.frog : e.kind === 'creature' ? LOOKS[e.type] : LOOKS[e.id];
    if (e.kind === 'npc' && Math.abs(pcx() - e.x) > 6 && Math.abs(pcx() - e.x) < 160) e.face = Math.sign(pcx() - e.x);
    Sprites.draw(ctx, look, e.x, e.feet - SPRITE_FEET, { time, phase: e.phase, walking, face: e.face, side: true, back: false });
    // Babka Halina zaczyna zadanie: pytajnik nad nią, dopóki z nią nie pogadasz
    if (e.kind === 'npc' && e.id === 'halina' && S.halinaLine === 0) questMark(ctx, e.x, e.feet - 80, time);
  }

  function render() {
    applyZoom();
    cam.x = Math.round(Math.max(0, Math.min(pcx() - VIEW_W / 2, lv.w * TILE - VIEW_W)));
    cam.y = Math.round(Math.max(0, Math.min(pcy() - VIEW_H / 2 + 40, lv.h * TILE - VIEW_H)));
    drawBackground();
    ctx.drawImage(levelCache(lv), cam.x, cam.y, VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    if (lv.digSpot && game.canDig()) {
      const d = lv.digSpot;
      emoji(ctx, '❌', d.tx * TILE + 16, (d.ty + 1) * TILE - 8, 18 + Math.sin(time * 4) * 2);
    }
    for (const it of lv.items) itemSprite(ctx, ITEMS[it.id], it.x, it.feet - 10, it.id === 'kij' ? 20 : 18);

    for (const e of lv.entities) {
      drawCharacter(e);
      if (e.kind === 'creature' && CHARACTER_TYPES[e.type].rodzaj === MAGICAL && Math.sin(time * 5 + e.phase) > 0.6) {
        emoji(ctx, '✨', e.x + 12, e.feet - 28, 12);
      }
    }

    // Lina
    if (hook) {
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pcx(), pcy());
      ctx.lineTo(hook.x, hook.y);
      ctx.stroke();
      ctx.fillStyle = '#9e9e9e';
      ctx.beginPath();
      ctx.arc(hook.x, hook.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gracz
    const moving = P.climbing ? P.vy !== 0 || P.vx !== 0 : P.inWater || (P.onGround && Math.abs(P.vx) > 20);
    Sprites.draw(ctx, LOOKS.player, pcx(), pfeet() - SPRITE_FEET + 1, {
      time, phase: 0, walking: moving, face: P.facing, side: !P.climbing, back: P.climbing,
    });

    // Woda na wierzchu (gracz jest „w” wodzie)
    const tx0 = ftile(cam.x), tx1 = ftile(cam.x + VIEW_W), ty0 = ftile(cam.y), ty1 = ftile(cam.y + VIEW_H);
    for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAt(tx, ty) !== '~') continue;
      ctx.fillStyle = 'rgba(40,110,210,0.6)';
      ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
      if (tileAt(tx, ty - 1) !== '~') {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(tx * TILE, ty * TILE + Math.sin(time * 2 + tx) * 1.5, TILE, 2);
      }
    }

    // Podpowiedź [E]
    const near = nearestInteractable();
    const hintAt = near ? { x: near.x, y: near.feet - 56 } : nearDigSpot() ? { x: lv.digSpot!.tx * TILE + 16, y: (lv.digSpot!.ty + 1) * TILE - 40 } : null;
    if (hintAt && !game.isBusy()) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(hintAt.x - 8, hintAt.y - 8, 16, 16);
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(actionMark('E'), hintAt.x, hintAt.y + 1);
    }

    // Podpowiedź [W] u stóp schodów
    if (!hintAt && P.onGround && !P.onSlope && !game.isBusy()) {
      const fy = ftile(pfeet() - 1), tx = ftile(pcx());
      if ([tx - 1, tx, tx + 1].some(x => SLOPES.has(tileAt(x, fy)))) {
        const hx = pcx(), hy = P.y - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(hx - 8, hy - 8, 16, 16);
        ctx.fillStyle = '#ffd54f';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(actionMark('W'), hx, hy + 1);
      }
    }

    // Dymek: kto to jest i czy da się z nim pogadać. Na telefonie nie ma najeżdżania myszą —
    // dymek pokazuje się sam nad postacią, przy której stoisz
    const hov = controls.touch ? (game.isBusy() ? null : near) : hoveredCharacter();
    if (hov) tooltip(ctx, hov.x, hov.feet - 42, game.describeLines(hov, hov === near));

    // Celownik haka (tylko z liną, i nie nad postacią)
    if (mouse.inside && !hook && !hov && game.has('lina')) {
      const wx = mouse.x + cam.x, wy = mouse.y + cam.y;
      const inRange = Math.hypot(wx - pcx(), wy - pcy()) <= ROPE_MAX;
      ctx.strokeStyle = inRange ? 'rgba(255,255,255,0.8)' : 'rgba(255,80,80,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wx, wy, 7, 0, Math.PI * 2);
      ctx.moveTo(wx - 11, wy); ctx.lineTo(wx - 4, wy);
      ctx.moveTo(wx + 4, wy); ctx.lineTo(wx + 11, wy);
      ctx.stroke();
    }
    ctx.restore();

    // Nazwa poziomu po wejściu
    if (banner && time < banner.until) {
      const a = Math.min(1, banner.until - time);
      ctx.globalAlpha = a;
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText(banner.text, VIEW_W / 2, 40);
      ctx.fillStyle = '#ffd54f';
      ctx.fillText(banner.text, VIEW_W / 2, 40);
      ctx.globalAlpha = 1;
    }
  }

  // ===== Interakcja [E] =====
  function interact() {
    if (nearDigSpot()) return game.dig();
    const e = nearestInteractable();
    if (e) return game.talkTo(e);
    const tx = ftile(pcx() + P.facing * 20), ty = ftile(pcy());
    if (tileAt(tx, ty) === 'W') return log('Ta skała brzmi dziwnie pusto.');
    const { oak } = lv;
    if (oak && Math.abs(oak.tx * TILE + 16 - pcx()) < 64 && Math.abs((oak.ty + 1) * TILE - pfeet()) < 24) return log('Stary Dąb. Pamięta czasy, kiedy grunge był nowy.', { minor: true });
  }

  // ===== Pętla =====
  let acc = 0;
  function update(dt: number): void {
    time += dt;
    if (frogCooldown > 0) frogCooldown -= dt;
    // W trakcie rozmowy stoi tylko gracz (i ten, z kim rozmawia — jest obok); reszta chodzi dalej
    if (game.isBusy()) {
      for (const e of lv.entities) if (e.kind === 'creature') updateCreature(e, dt);
      return;
    }
    acc += dt;
    const inp = readInput();
    while (acc >= PHYS_DT) {
      stepHook(PHYS_DT);
      stepPlayer(PHYS_DT, inp);
      acc -= PHYS_DT;
    }
    for (const e of lv.entities) if (e.kind === 'creature') updateCreature(e, dt);
    pickupItems();
    checkFrogs();
  }

  // ===== Klawiatura i mysz (zdarzenia przekazuje wspólna powłoka gry) =====
  const JUMP_KEYS = new Set(['Space', 'KeyZ']);
  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  const setMouse = (e: PointerEvent | MouseEvent): void => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (VIEW_W / r.width);   // w pikselach widoku (z przybliżeniem)
    mouse.y = (e.clientY - r.top) * (VIEW_H / r.height);
    mouse.inside = true;
  };

  // Mops idzie za graczem; po powrocie do tego widoku dołącza do gracza na bieżącej planszy
  function bringMops() {
    for (const L of Object.values(levels)) {
      const i = L.entities.findIndex(e => e.kind === 'creature' && e.type === 'mops');
      if (i < 0 || L === lv) continue;
      const [mops] = L.entities.splice(i, 1);
      lv.entities.push(mops);
      mops.x = pcx() - P.facing * 28;
      mops.feet = pfeet();
    }
  }

  // Mops został u Kurta Cobaina (np. w widoku z góry) — przenieś go na planszę Kurta
  function mopsToKurt() {
    const home = Object.values(levels).find(L => L.entities.some(e => e.kind === 'npc' && e.id === 'kurt'))!;
    for (const L of Object.values(levels)) {
      const i = L.entities.findIndex(e => e.kind === 'creature' && e.type === 'mops');
      if (i < 0 || L === home) continue;
      home.entities.push(...L.entities.splice(i, 1));
    }
  }

  const platformer: Mode = Object.assign<ModeBase, Omit<Mode, keyof ModeBase>>(mode, {
    keyDown(e) {
      if (GAME_KEYS.has(e.code)) e.preventDefault();
      keys.add(e.code);
      if (e.repeat) return;
      if (JUMP_KEYS.has(e.code)) pressJump();
      else if (e.code === 'KeyE') interact();
      else if (e.code === 'KeyF') fireHookDefault();
    },
    keyUp(e) {
      keys.delete(e.code);
      if (JUMP_KEYS.has(e.code)) releaseJump();
    },
    mouseDown(e) {
      setMouse(e);
      if (e.button === 2) { hook = null; return; }
      if (e.button === 0) fireHook(mouse.x + cam.x, mouse.y + cam.y);
    },
    mouseMove: setMouse,
    mouseLeave() { mouse.inside = false; },
    mouseUp() {},
    releaseInput() { keys.clear(); },
    update,
    render,
    // Po przełączeniu widoku: dogoń to, co wydarzyło się w drugim widoku
    talkNearby() {
      const e = nearestInteractable();
      if (!e) return false;
      hook = null;
      game.talkTo(e);
      return true;
    },
    activate() {
      for (const L of Object.values(levels)) L.items = L.items.filter(it => !(it.key && S.taken.has(it.key)));
      if (S.mapRead) mode.revealPath();
      if (S.mopsFollowing) bringMops();
      if (S.mopsWithKurt) mopsToKurt();
      banner = { text: lv.name, until: time + 2.5 };
    },
    // Konsola deweloperska (F12): debug.platformer.go('klif', 20, 8), debug.platformer.sim(1, { right: true })
    debug: {
      P, levels, interact, fireHook, release: releaseJump,
      get lv() { return lv; },
      get hook() { return hook; },
      tp(tx: number, ty: number) { placePlayer(tx, ty); },
      go(id: string, tx: number, ty: number) { lv = levels[id]; placePlayer(tx, ty); },
      // Symulacja fizyki bez renderowania: sim(1.5, { right: true }, { jump: true })
      sim(seconds: number, inp: Partial<Input> = {}, { jump = false }: { jump?: boolean } = {}) {
        forcedInput = { left: false, right: false, up: false, down: false, sprint: false, ...inp };
        if (jump) pressJump();
        for (let t = 0; t < seconds; t += PHYS_DT) { stepHook(PHYS_DT); stepPlayer(PHYS_DT, forcedInput); pickupItems(); }
        forcedInput = null;
        return { level: lv.id, tx: +(pcx() / TILE).toFixed(2), feetTy: +(pfeet() / TILE).toFixed(2), onGround: P.onGround, climbing: P.climbing };
      },
    },
  });

  placePlayer(lv.playerStart!.tx, lv.playerStart!.ty);   // pierwsza plansza ma start
  return platformer;
}
