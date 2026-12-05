// Plansze widoku z boku. Każda plansza to duży świat 2D: chodzi się w lewo i w prawo, ale też w górę i w dół.
// Świat to gęsta siatka platform: rzędy co 2 kafelki (odstęp ok. 1,5–2 wysokości gracza), w rzędzie dość długie
// platformy z przerwami 1–2 kafelki, tu i ówdzie schody, drabiny i ściany, które zagradzają przejście.
// Na samym dole jest podłoże, z którego nie da się spaść. Nie ma pustych, nudnych przestrzeni.
// Na platformę nie da się wskoczyć od dołu (gracz odbija się głową) — w górę prowadzą drabiny i schody.
// Domy i drzewa to tylko tło (L.bg): nie mają kolizji, nie zajmują miejsca platformom, nie da się po nich chodzić.
// Każda plansza ma inny charakter (wioska, latające wyspy łąki, staw, olbrzymie drzewa lasu, wspinaczka na klif).
// Plansze łączą się „drzwiami” w bocznych ścianach.
//
// Znaki kafelków (L.grid — warstwa z kolizjami):
//  ' ' powietrze      '#' ziemia          'B' skała           'W' fałszywa skała (znika po przeczytaniu mapy)
//  'o' półka ziemi, 's' skalny występ, '=' kładka — staje się na nich, od dołu blokują (głowa się odbija),
//  S + skok — zeskok w dół;  'p' liść lilii (przenikalny od dołu),  '~' woda
//  'H' drabina        '/' '\' schody        '*' kwiat (bez kolizji)
// Znaki tła (L.bg — bez kolizji): 'w' 'v' 'u' 'z' ściany domów (z — zielona Żabka), 'n' okno, 'd' drzwi,
//  '^' / 'K' / 'G' dach czerwony / szary / zielony, 'r' / 'R' / 'g' szczyt dachu, '1' / '2' znak kościoła / Żabki,
//  'I' pień, 'L' liście
// L.back — opcjonalna maska tła (skalna ściana za półkami), bez kolizji
import type { ItemId } from '../shared/items';

// ===== Typy =====
export type Grid = string[][];                 // [y][x] — znaki kafelków
export type Point = [x: number, y: number];   // kafelek
export type Side = 'left' | 'right';
// Poziomy odcinek kafelków (np. platforma); stopy na górnej krawędzi wiersza y
export interface Run { x0: number; x1: number; y: number }
// Odcinek, z którego się skacze: wolne wiersze nad nim i czy jest przenikalny od dołu
export interface Span extends Run { ceil: number; oneWay: boolean }
// Odcinek grafu przejść
export interface Segment extends Span { id: number }
export type EdgeKind = 'jump' | 'climb' | 'link';
export interface Graph {
  segs: Segment[];
  edges: Map<number, EdgeKind>[];   // [id] → id celu → rodzaj przejścia
  at: Map<string, Segment>;         // 'x,y' → odcinek
  stuck?: Segment[];                // osiągalne, ale bez powrotu (dla testów)
  unreachable?: Segment[];          // nieosiągalne (dla testów)
}
// Postacie zapisane w planszy (widok zamienia je na obiekty z pozycją w pikselach)
export type EntitySpec =
  | { kind: 'npc'; id: string; tx: number; ty: number }
  | { kind: 'creature'; type: string; tx: number; ty: number }
  | { kind: 'frog'; tx: number; ty: number; feet?: number };
export interface ItemSpec { id: ItemId; tx: number; ty: number; key?: string }
export interface Decor { icon: string; tx: number; ty: number; size: number; dy: number }
export interface Stairs { xb: number; floor: number; dir: number; rise: number }
// Ozdoba do losowania: [ikona, rozmiar, przesunięcie w dół]
export type DecorSpec = [icon: string, size: number, dy: number];
export interface Level {
  id: string;
  name: string;
  w: number;
  h: number;
  grid: Grid;
  bg: Grid;
  entities: EntitySpec[];
  items: ItemSpec[];
  decor: Decor[];
  areas: Record<string, [number, number]>;   // nazwa obszaru → zakres kolumn
  exits: Partial<Record<Side, string>>;      // strona → id sąsiedniej planszy
  entry: Partial<Record<Side, number>>;      // strona → wiersz, w którym stoi się w drzwiach
  links: [Point, Point][];                   // ręczne połączenia (np. przez wodę)
  sky: [string, string];
  hills: [string, string];
  playerStart?: { tx: number; ty: number };
  stairs?: Stairs[];
  problems?: string[];
  graph?: Graph;
  oak?: { tx: number; ty: number };
  digSpot?: { tx: number; ty: number };
  mapRow?: number;
  back?: boolean[][];
}
export interface HouseOpts {
  wall?: string;
  roof?: 'red' | 'grey' | 'green';
  base?: string | null;
  door?: number | null;
  sign?: string | null;
}
export interface FloorsOpts { len?: [number, number]; gap?: [number, number]; tile?: string | string[]; minLen?: number }
export interface SpotsOpts { minLen?: number; tiles?: string[] }
export interface PopulateOpts { decor?: DecorSpec[]; creatures?: string[]; count?: number; decorChance?: number }
export interface Builder {
  L: Level;
  put(x: number, y: number, c: string): void;
  fill(x0: number, y0: number, x1: number, y1: number, c: string): void;
  bput(x: number, y: number, c: string): void;
  bfill(x0: number, y0: number, x1: number, y1: number, c: string): void;
  ri(a: number, b: number): number;
  rng(): number;
  pickr<T>(arr: T[]): T;
  npc(id: string, tx: number, ty: number): void;
  creature(type: string, tx: number, ty: number): void;
  frog(tx: number, ty: number, feet?: number): void;
  item(id: ItemId, tx: number, ty: number, key?: string): void;
  need(tx: number, ty: number): void;
  decor(icon: string, tx: number, ty: number, size: number, dy?: number): void;
  reserve(x0: number, y0: number, x1: number, y1: number): void;
  frame(opts?: { left?: number | null; right?: number | null }): void;
  start(tx: number, ty: number): void;
  plat(x0: number, x1: number, y: number, c?: string): Run;
  ground(): void;
  walls(opts?: { count?: number; minDist?: number }): void;
  island(x0: number, x1: number, y: number, thick?: number): Run;
  house(x0: number, floor: number, wid: number, hgt: number, opts?: HouseOpts): { x0: number; x1: number; floor: number; roof: number; door: number };
  tree(x: number, floor: number, height: number): { x: number; floor: number; top: number };
  ladder(x: number, yTop: number, yBottom: number): void;
  bridge(x0: number, x1: number, y: number): void;
  stairs(xb: number, floor: number, dir: number, rise: number): void;
  connectors(opts?: { stairChance?: number; jumpable?: number }): void;
  floors(x0: number, y0: number, x1: number, y1: number, opts?: FloorsOpts): void;
  furnish(opts?: { houses?: number; trees?: number; treeMax?: number }): void;
  connect(): Builder;
  stepTowards(segs: Segment[], bad: Segment[], isGood: (s: Segment) => boolean): boolean;
  spots(opts?: SpotsOpts): Segment[];
  far(opts?: SpotsOpts): Point;
  populate(opts?: PopulateOpts): Builder;
  flowers(seg: Run, chance?: number): void;
  finish(): Level;
}

export const TILE = 32;
export const SOLID = new Set(['#', 'B', 'W']);
export const ONE_WAY = new Set(['o', 's', '=', 'p', 'L', 'r', 'R', 'g', '1', '2']);
export const CLIMB = new Set(['H', 'I']);
export const SLOPES = new Set(['/', '\\']);
export const HOOKABLE = new Set(['#', 'B', 'W', 'L', '=', 'o', 's', 'r', 'R', 'g', '1', '2']);
export const WALLS = new Set(['w', 'v', 'u', 'z', 'n', 'd']);
export const PAD_FEET_OFFSET = 26; // stopy na liściu lilii (od góry kafelka)
// Platformy, w które od dołu uderza się głową (lilia na wodzie nie — wypływa się spod niej)
export const CEILING = new Set(['o', 's', '=']);
export const PLANK = 12;            // grubość platformy: od dołu głowa zatrzymuje się 12 px pod jej wierzchem
const blocksHead = (c: string): boolean => SOLID.has(c) || CEILING.has(c);

function mulberry32(a: number): () => number {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ===== Graf przejść: które platformy da się osiągnąć z których =====
// Opiera się na zasięgu skoku (ok. 3,5 kafelka w górę, 4,5 w bok) z zapasem — przeskoki mają być wygodne, nie na styk.

function standable(g: Grid, x: number, y: number): boolean {
  const c = g[y][x], above = y > 0 ? g[y - 1][x] : ' ';
  if (SOLID.has(above)) return false;
  return SOLID.has(c) || ONE_WAY.has(c) || (CLIMB.has(c) && !CLIMB.has(above));
}

// Odcinki, na których można stać: { x0, x1, y } — stopy na górnej krawędzi wiersza y
export function segmentsOf(L: Pick<Level, 'grid' | 'w' | 'h'>): Segment[] {
  const g = L.grid, segs: Segment[] = [];
  for (let y = 0; y < L.h; y++) {
    let x = 0;
    while (x < L.w) {
      if (!standable(g, x, y)) { x++; continue; }
      const x0 = x;
      while (x < L.w && standable(g, x, y)) x++;
      const tiles = g[y].slice(x0, x);
      // Ile wolnych wierszy jest nad odcinkiem — niski sufit (skała albo platforma) skraca skok
      let ceil = 6;
      for (let xx = Math.max(0, x0 - 1); xx <= Math.min(L.w - 1, x); xx++) {
        for (let k = 1; k <= 6; k++) if (y - k < 0 || blocksHead(g[y - k][xx])) { ceil = Math.min(ceil, k - 1); break; }
      }
      segs.push({ x0, x1: x - 1, y, id: segs.length, ceil, oneWay: tiles.every(c => !SOLID.has(c)) });
    }
  }
  return segs;
}

function jumpReach(A: Span, B: Span): boolean {
  const d = Math.max(B.x0 - A.x1 - 1, A.x0 - B.x1 - 1);   // puste kolumny między odcinkami (<0 — nachodzą)
  const dy = B.y - A.y;
  if (dy > 0) {
    // pod niskim sufitem nie da się podskoczyć — tylko zejść z krawędzi, więc w bok leci się niedaleko
    if (d >= 0) return d <= (A.ceil < 5 ? (dy >= 4 ? 2 : 1) : Math.min(6, 3 + (dy >> 1)));
    return B.x0 < A.x0 || B.x1 > A.x1 || A.oneWay;          // zejście z krawędzi albo zeskok przez półkę
  }
  const low = A.ceil < 5;                                   // niski sufit (głowa ok. 4,5 kafelka nad stopami w szczycie skoku)
  if (dy === 0) return d >= 0 && d <= (low ? 0 : 3);       // pod niskim sufitem przerwy się nie przeskoczy
  const rise = -dy;
  if (rise > (low ? Math.max(0, A.ceil - 2) : 3)) return false;
  if (low) return d >= 0 && d <= 1;
  if (d >= 0) return d <= (rise === 3 ? 1 : rise === 2 ? 2 : 3);
  return false;                                             // od dołu przez platformę się nie przeskoczy
}

// Czy po drodze skoku nic nie stoi: ściana między odcinkami, a przy zeskoku — platforma, która złapie spadającego
const passable = (c: string): boolean => !(SOLID.has(c) || ONE_WAY.has(c) || SLOPES.has(c));
function pathClear(g: Grid, A: Span, B: Span): boolean {
  const tile = (x: number, y: number): string => g[y]?.[x] ?? '#';
  const colClear = (x: number, y0: number, y1: number): boolean => { for (let y = y0; y <= y1; y++) if (!passable(tile(x, y))) return false; return true; };
  const noWall = (xa: number, xb: number, y0: number, y1: number): boolean => {
    for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) for (let y = y0; y <= y1; y++) if (SOLID.has(tile(x, y))) return false;
    return true;
  };
  const d = Math.max(B.x0 - A.x1 - 1, A.x0 - B.x1 - 1);
  const dir = B.x0 > A.x1 ? 1 : -1;
  const edge = dir > 0 ? A.x1 : A.x0;                       // ostatnia kolumna odcinka A w stronę B
  if (B.y <= A.y) {
    // skok w bok albo w górę: między odcinkami nie może stać ściana
    return d < 0 || noWall(edge + dir, edge + dir * (d + 1), B.y - 3, A.y);
  }
  if (d < 0) {
    // zeskok przez własną półkę albo zejście z krawędzi tam, gdzie B wystaje poza A
    if (A.oneWay) for (let x = Math.max(A.x0, B.x0); x <= Math.min(A.x1, B.x1); x++) if (colClear(x, A.y + 1, B.y - 1)) return true;
    for (const x of [B.x1 > A.x1 ? A.x1 + 1 : null, B.x0 < A.x0 ? A.x0 - 1 : null]) {
      if (x !== null && colClear(x, A.y - 1, B.y - 1)) return true;
    }
    return false;
  }
  // zeskok na odcinek obok: gdzieś między krawędzią A a bliskim końcem B da się spaść prosto na B
  for (let k = 1; k <= d + 2; k++) {
    const x = edge + dir * k;
    if (x < B.x0 - (dir > 0 ? d : 0) - 1 || !noWall(edge + dir, x, A.y - 2, A.y - 1)) break;
    const over = x >= B.x0 && x <= B.x1;
    if (colClear(x, A.y - 1, B.y - 1) && (over || colClear(x, B.y, B.y))) {
      if (over || Math.abs(x - (dir > 0 ? B.x0 : B.x1)) <= 1) return true;
    }
  }
  return false;
}

// Zwraca odcinki i krawędzie (skoki, drabiny/pnie, ręczne połączenia np. przez wodę)
export function graphOf(L: Pick<Level, 'grid' | 'w' | 'h' | 'links'>): Graph {
  const segs = segmentsOf(L);
  const at = new Map<string, Segment>();
  for (const s of segs) for (let x = s.x0; x <= s.x1; x++) at.set(x + ',' + s.y, s);
  const edges = segs.map(() => new Map<number, EdgeKind>()); // id → kind
  const add = (a: Segment | undefined, b: Segment | undefined, kind: EdgeKind): void => { if (a && b && a !== b && !edges[a.id].has(b.id)) edges[a.id].set(b.id, kind); };
  for (const A of segs) for (const B of segs) {
    if (A !== B && Math.abs(A.y - B.y) <= 12 && jumpReach(A, B) && pathClear(L.grid, A, B)) add(A, B, 'jump');
  }
  // Drabiny i pnie łączą wszystko, czego dotykają
  for (let x = 0; x < L.w; x++) {
    let y = 0;
    while (y < L.h) {
      if (!CLIMB.has(L.grid[y][x])) { y++; continue; }
      const yt = y;
      while (y < L.h && CLIMB.has(L.grid[y][x])) y++;
      const yb = y - 1;
      const touched: Segment[] = [];
      for (let yy = yt; yy <= yb + 1; yy++) {
        for (const xx of [x, x - 1, x + 1]) {
          const s = at.get(xx + ',' + yy);
          if (s && !touched.includes(s) && (xx === x || yy <= yb)) touched.push(s);
        }
      }
      for (const a of touched) for (const b of touched) add(a, b, 'climb');
    }
  }
  for (const [[ax, ay], [bx, by]] of L.links) {
    const a = at.get(ax + ',' + ay), b = at.get(bx + ',' + by);
    add(a, b, 'link'); add(b, a, 'link');
  }
  return { segs, edges, at };
}

function reach(edges: Map<number, EdgeKind>[], starts: number[], reverse = false): number[] {
  const n = edges.length;
  let adj = edges;
  if (reverse) {
    adj = Array.from({ length: n }, () => new Map<number, EdgeKind>());
    edges.forEach((m, a) => m.forEach((k, b) => adj[b].set(a, k)));
  }
  const dist: number[] = new Array(n).fill(-1);
  const q = [...starts];
  for (const s of starts) dist[s] = 0;
  while (q.length) {
    const a = q.shift()!;                                  // kolejka niepusta (warunek pętli)
    for (const b of adj[a].keys()) if (dist[b] < 0) { dist[b] = dist[a] + 1; q.push(b); }
  }
  return dist;
}

// ===== Budowanie planszy =====
function builder(id: string, name: string, w: number, h: number, seed: number): Builder {
  const g: Grid = Array.from({ length: h }, () => Array(w).fill(' '));
  const bg: Grid = Array.from({ length: h }, () => Array(w).fill(' '));   // tło: domy i drzewa, bez kolizji
  const reserved: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false));
  const rng = mulberry32(seed);
  const L: Level = {
    id, name, w, h, grid: g, bg, entities: [], items: [], decor: [], areas: {}, exits: {}, entry: {}, links: [],
    sky: ['#7ec8f0', '#cfeefa'], hills: ['#a8d5a2', '#8cc084'],
  };
  const inb = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h;
  const put = (x: number, y: number, c: string): void => { if (inb(x, y)) g[y][x] = c; };
  const fill = (x0: number, y0: number, x1: number, y1: number, c: string): void => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
  const bput = (x: number, y: number, c: string): void => { if (inb(x, y)) bg[y][x] = c; };
  const bfill = (x0: number, y0: number, x1: number, y1: number, c: string): void => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bput(x, y, c); };
  const ri = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
  const pickr = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const reserve = (x0: number, y0: number, x1: number, y1: number): void => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y)) reserved[y][x] = true; };
  const free = (x: number, y: number): boolean => inb(x, y) && g[y][x] === ' ' && !reserved[y][x];
  const roots: Point[] = [];        // miejsca, z których gracz zaczyna (drzwi, start)
  const required: Point[] = [];     // miejsca, które muszą być osiągalne (postacie, przedmioty, drzwi)
  let graph: Graph | null = null, good: boolean[] | null = null, dist: number[] | null = null;
  const farPicks: Point[] = [];

  const b: Builder = {
    L, put, fill, bput, bfill, ri, rng, pickr,
    // Postać stoi na wierzchu wiersza ty + 1 (stopy = (ty + 1) * TILE), chyba że podano feet.
    // Tuż nad postacią fabularną nie ma platformy, żeby było ją dobrze widać.
    npc(id, tx, ty) { L.entities.push({ kind: 'npc', id, tx, ty }); required.push([tx, ty + 1]); reserve(tx - 1, ty - 1, tx + 1, ty); },
    creature(type, tx, ty) { L.entities.push({ kind: 'creature', type, tx, ty }); },
    frog: (tx, ty, feet) => L.entities.push({ kind: 'frog', tx, ty, feet }),
    // key — wspólny klucz z widokiem z góry (podniesiony w jednym widoku znika w drugim)
    item(id, tx, ty, key) { L.items.push({ id, tx, ty, key }); required.push([tx, ty + 1]); },
    // Miejsce, do którego musi dać się dojść (np. kopanie)
    need(tx, ty) { required.push([tx, ty + 1]); },
    decor: (icon, tx, ty, size, dy = 0) => L.decor.push({ icon, tx, ty, size, dy }),
    reserve,

    // Ściany boczne ze skały i „drzwi” do sąsiednich plansz (floor — wiersz, na którym się stoi w drzwiach)
    frame({ left = null, right = null } = {}) {
      fill(0, 0, 0, h - 1, 'B');
      fill(w - 1, 0, w - 1, h - 1, 'B');
      for (const [side, floor] of [['left', left], ['right', right]] as const) {
        if (floor === null) continue;
        const x = side === 'left' ? 0 : w - 1;
        fill(x, floor - 3, x, floor - 1, ' ');
        const lx0 = side === 'left' ? 0 : w - 6, lx1 = lx0 + 5;
        fill(lx0, floor, lx1, floor, '#');
        fill(side === 'left' ? 0 : w - 3, floor + 1, side === 'left' ? 2 : w - 1, floor + 1, '#');
        reserve(lx0 - 1, floor - 4, lx1 + 2, floor + 2);
        L.entry[side] = floor - 1;
        roots.push([side === 'left' ? 2 : w - 3, floor]);
        b.decor('🚪', side === 'left' ? 1 : w - 2, floor - 1, 26, 2);
      }
    },
    start(tx, ty) { L.playerStart = { tx, ty }; roots.unshift([tx, ty + 1]); },

    plat(x0, x1, y, c = 'o') { fill(x0, y, x1, y, c); return { x0, x1, y }; },
    // Podłoże na samym dole planszy: z niego nie da się spaść
    ground() { fill(1, h - 2, w - 2, h - 1, '#'); },
    // Ściany zagradzające przejście między dwiema platformami w jednym rzędzie (w przerwie między nimi).
    // Sięgają do platformy powyżej albo są wyższe niż skok — trzeba obejść górą lub dołem.
    walls({ count = 8, minDist = 10 } = {}) {
      const PLAT = new Set(['o', '=', 's']);
      const put2: Point[] = [];
      for (let tries = 0; tries < 2000 && put2.length < count; tries++) {
        const y = ri(8, h - 4), x = ri(3, w - 4);
        if (g[y][x] !== ' ' || !PLAT.has(g[y][x - 1]) || reserved[y][x]) continue;
        let xr = x + 1;
        if (g[y][xr] === ' ') xr++;
        if (!PLAT.has(g[y][xr])) continue;
        if (put2.some(([px, py]) => Math.abs(px - x) + Math.abs(py - y) < minDist)) continue;
        // w górę do platformy wyżej (albo 4 wiersze — wyżej niż skok)
        let top = y - 1, ok = true;
        while (ok && top > y - 4 && g[top - 1]?.[x] === ' ') top--;
        for (let yy = top; yy <= y && ok; yy++) {
          if (g[yy][x] !== ' ' || reserved[yy][x]) ok = false;
          for (const xx of [x - 1, x + 1]) if (CLIMB.has(g[yy][xx]) || SLOPES.has(g[yy][xx])) ok = false;
        }
        if (!ok) continue;
        fill(x, top, x, y, 'B');
        put2.push([x, y]);
      }
    },
    // Latająca wyspa ziemi; spód zwęża się ku krawędziom
    island(x0, x1, y, thick = 3) {
      for (let x = x0; x <= x1; x++) {
        const edge = Math.min(x - x0, x1 - x);
        const t = Math.max(1, thick - Math.max(0, 2 - edge));
        fill(x, y, x, y + t - 1, '#');
      }
      reserve(x0 - 1, y - 1, x1 + 1, y + thick);   // wiersz nad wyspą i wiersz pod nią bez platform
      return { x0, x1, y };
    },
    // Dom w tle (floor — wiersz, na którym stoi). Bez kolizji: platformy biegną przed nim.
    house(x0, floor, wid, hgt, { wall = 'w', roof = 'red', base = null, door = null, sign = null } = {}) {
      const x1 = x0 + wid - 1;
      if (base) fill(x0 - 1, floor, x1 + 1, floor, base);
      bfill(x0, floor - hgt, x1, floor - 1, wall);
      for (let y = floor - hgt + 1; y <= floor - 2; y += 2) {
        for (let x = x0 + 1; x <= x1 - 1; x += 3) bput(x, y, 'n');
      }
      const dx = door ?? x0 + Math.floor(wid / 2);
      bfill(dx, floor - 2, dx, floor - 1, 'd');
      bfill(x0 - 1, floor - hgt - 1, x1 + 1, floor - hgt - 1, { red: '^', grey: 'K', green: 'G' }[roof]);
      bfill(x0, floor - hgt - 2, x1, floor - hgt - 2, { red: 'r', grey: 'R', green: 'g' }[roof]);
      if (sign) bput(x0 + Math.floor(wid / 2), floor - hgt - 2, sign);
      return { x0, x1, floor, roof: floor - hgt - 2, door: dx };
    },
    // Drzewo w tle: pień i korona, bez kolizji
    tree(x, floor, height) {
      const top = floor - height;
      bfill(x - 2, top, x + 2, top, 'L');
      bfill(x - 3, top + 1, x + 3, top + 1, 'L');
      bfill(x - 2, top + 2, x + 2, top + 2, 'L');
      for (let y = top + 3; y < floor; y++) bput(x, y, 'I');
      return { x, floor, top };
    },
    ladder(x, yTop, yBottom) { fill(x, yTop, x, yBottom, 'H'); },
    bridge(x0, x1, y) { fill(x0, y, x1, y, '='); reserve(x0, y - 1, x1, y + 1); },

    // Schody z dolnej platformy na koniec górnej. dir 1 — w górę w prawo ('/'), -1 — w górę w lewo ('\').
    // xb — kolumna najniższego stopnia, floor — wiersz dolnej platformy, rise — ile kafelków w górę.
    // Z drugiej strony schodów po dolnej platformie po prostu się przechodzi.
    stairs(xb, floor, dir, rise) {
      for (let i = 0; i < rise; i++) put(xb + dir * i, floor - 1 - i, dir > 0 ? '/' : '\\');
      L.links.push([[xb, floor], [xb + dir * rise, floor - rise]]);
      (L.stairs ||= []).push({ xb, floor, dir, rise });
    },

    // Łączniki między rzędami: tu i ówdzie schody albo drabina tam, gdzie platformy na siebie nachodzą.
    // Rzędy są blisko (2 kafelki), więc zwykle wystarczy skok — łączników jest niewiele, dla urozmaicenia.
    connectors({ stairChance = 0.5, jumpable = 0.75 } = {}) {
      const PLAT = new Set(['o', '=', 's']);
      const isPlat = (x: number, y: number): boolean => inb(x, y) && PLAT.has(g[y][x]);
      const segs: Run[] = [];
      const segAt = new Map<string, Run>();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!isPlat(x, y) || isPlat(x - 1, y)) continue;
        let e = x;
        while (isPlat(e + 1, y)) e++;
        const sg = { x0: x, x1: e, y };
        segs.push(sg);
        for (let k = x; k <= e; k++) segAt.set(k + ',' + y, sg);
      }
      const nearH = (x: number, y0: number, y1: number): boolean => { for (let y = y0; y <= y1; y++) if (g[y][x - 1] === 'H' || g[y][x + 1] === 'H' || g[y][x] !== ' ' && y > y0) return true; return false; };
      for (const U of segs) {
        // Najbliższa platforma pod każdą kolumną górnej
        const under = new Map<Run, number[]>();
        for (let x = U.x0; x <= U.x1; x++) {
          for (let k = 2; k <= 7 && U.y + k < h; k++) {
            const c = g[U.y + k][x];
            if (c === ' ') continue;
            if (isPlat(x, U.y + k)) { const D = segAt.get(x + ',' + (U.y + k))!; if (!under.has(D)) under.set(D, []); under.get(D)!.push(x); }
            break;
          }
        }
        for (const [D, cols] of under) {
          const rise = D.y - U.y;
          if (cols.length < 3) continue;
          if (rise <= 3 && rng() < jumpable) continue;
          const n = cols.length > 28 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            let done = false;
            if (rng() < stairChance) {
              // Schody kończą się przy końcu górnej platformy; dolna musi być pod całymi schodami
              const opts: [number, number][] = [];
              const okRun = (xa: number, xb2: number): boolean => { for (let x = xa; x <= xb2; x++) if (!isPlat(x, D.y) || segAt.get(x + ',' + D.y) !== D) return false; return true; };
              const okCells = (xb: number, dir: number): boolean => { for (let i = 0; i < rise; i++) { const x = xb + dir * i, y = D.y - 1 - i; if (!inb(x, y) || g[y][x] !== ' ' || reserved[y][x]) return false; } return true; };
              // (przed pierwszym stopniem jeszcze 2 kafelki dolnej platformy, żeby dało się na schody wejść)
              if (okRun(U.x0 - rise - 2, U.x0 - 1) && okCells(U.x0 - rise, 1)) opts.push([U.x0 - rise, 1]);
              if (okRun(U.x1 + 1, U.x1 + rise + 2) && okCells(U.x1 + rise, -1)) opts.push([U.x1 + rise, -1]);
              if (opts.length) { const [xb, dir] = pickr(opts); b.stairs(xb, D.y, dir, rise); done = true; }
            }
            if (!done) {
              const inner = cols.filter(x => x > U.x0 && x < U.x1 && x > D.x0 && x < D.x1 && !nearH(x, U.y, D.y - 1)
                && !CLIMB.has(g[U.y - 1]?.[x]) && g[D.y][x] !== 'H');
              if (inner.length) { const x = pickr(inner); b.ladder(x, U.y, D.y - 1); }
            }
          }
        }
      }
    },

    // Gęsta siatka platform: rzędy co 2 kafelki (parzyste wiersze — odstęp ok. 1,5–2 wysokości gracza),
    // w rzędzie dość długie odcinki z przerwami 1–2 kafelki. Przerwa wypada nad platformą z rzędu niżej,
    // więc nie powstają wysokie pionowe dziury i zawsze jest gdzie wskoczyć wyżej albo zeskoczyć niżej.
    floors(x0, y0, x1, y1, { len = [5, 12], gap = [1, 2], tile = 'o', minLen = 2 }: FloorsOpts = {}) {
      // Platforma potrzebuje wolnego wiersza nad sobą (miejsce na gracza) i nie może leżeć tuż na innej
      const ok = (x: number, y: number): boolean => free(x, y) && free(x, y - 1) && (!inb(x, y + 1) || g[y + 1][x] === ' ');
      for (let y = y1 - (y1 & 1); y >= y0; y -= 2) {
        const below = (x: number): boolean => inb(x, y + 2) && g[y + 2][x] !== ' ';
        let x = x0 - ri(0, 3);
        while (x <= x1) {
          // Spośród kilku losowań długości i przerwy wybieramy to, w którym przerwa jest najlepiej podparta od dołu
          let pick: { n: number; gp: number; cover: number } | null = null;
          for (let k = 0; k < 8; k++) {
            const n = ri(...len), gp = ri(...gap);
            let cover = 0;
            for (let i = 1; i <= gp; i++) if (below(x + n - 1 + i)) cover++;
            if (!pick || cover > pick.cover) pick = { n, gp, cover };
            if (cover === gp) break;
          }
          const xe = Math.min(x1, x + pick!.n - 1);   // pętla wyżej zawsze coś wybiera
          const t = Array.isArray(tile) ? pickr(tile) : tile;
          let a = Math.max(x0, x);
          while (a <= xe) {
            if (!ok(a, y)) { a++; continue; }
            let e = a;
            while (e + 1 <= xe && ok(e + 1, y)) e++;
            if (e - a + 1 >= minLen) b.plat(a, e, y, t);
            a = e + 1;
          }
          x = xe + 1 + pick!.gp;
        }
      }
    },

    // Domy i drzewa w tle — stoją na którymś rzędzie platform, platformy biegną przed nimi
    furnish({ houses = 0, trees = 0, treeMax = 10 } = {}) {
      const PLAT = new Set(['o', '=', 's', '#']);
      const bgFree = (x0: number, y0: number, x1: number, y1: number): boolean => {
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!inb(x, y) || bg[y][x] !== ' ') return false;
        return true;
      };
      const platCount = (x0: number, x1: number, y: number): number => { let n = 0; for (let x = x0; x <= x1; x++) if (PLAT.has(g[y]?.[x])) n++; return n; };
      const place = (wid: number, hgt: number, put: (x: number, y: number) => void): boolean => {
        for (let tries = 0; tries < 300; tries++) {
          const x = ri(2, w - wid - 3), y = ri(hgt + 4, h - 3);
          if (platCount(x, x + wid - 1, y) * 2 < wid) continue;
          if (!bgFree(x - 2, y - hgt - 2, x + wid + 1, y - 1)) continue;
          put(x, y);
          return true;
        }
        return false;
      };
      for (let n = 0; n < houses; n++) {
        const wid = ri(5, 8), hgt = ri(3, 5);
        if (!place(wid, hgt + 2, (x, y) => b.house(x, y, wid, hgt, { wall: pickr(['w', 'v', 'u']), roof: pickr(['red', 'grey']) }))) break;
      }
      for (let n = 0; n < trees; n++) {
        const hgt = ri(6, treeMax);
        if (!place(7, hgt, (x, y) => b.tree(x + 3, y, hgt))) break;
      }
    },

    // Dba, żeby z każdego miejsca, na które da się wejść, dało się też wrócić (i żeby ważne miejsca były osiągalne).
    // Brakujące połączenia uzupełnia drabinami; niepotrzebne półki, do których nie da się dojść, usuwa.
    connect() {
      const ERASABLE = new Set(['o', 's', '=']);
      for (let round = 0; round < 400; round++) {
        graph = graphOf(L);
        const { segs, edges, at } = graph;
        const rootIds = roots.map(([x, y]) => at.get(x + ',' + y)).filter((s): s is Segment => Boolean(s)).map(s => s.id);
        if (!rootIds.length) throw new Error(`${id}: brak punktu startu`);
        const fwd = reach(edges, [rootIds[0]]), back = reach(edges, [rootIds[0]], true);
        good = segs.map(s => fwd[s.id] >= 0 && back[s.id] >= 0);
        dist = fwd;
        const bad = segs.filter(s => !good![s.id]);
        if (!bad.length) break;
        // Drabina do miejsca „dobrego” (osiągalnego w obie strony), a jeśli się nie da — choć osiągalnego
        let fixed = false;
        for (const pass of [(s: Segment) => good![s.id], (s: Segment) => fwd[s.id] >= 0]) for (const U of bad) {
          if (fixed) break;
          let best: { x: number; y0: number; y1: number; len: number } | null = null;
          for (const G of segs) {
            if (!pass(G) || G === U) continue;
            const lo = Math.max(U.x0, G.x0), hi = Math.min(U.x1, G.x1);
            if (lo > hi || G.y === U.y) continue;
            const [top, bottom] = G.y < U.y ? [G, U] : [U, G];
            if (bottom.y - top.y > 16) continue;
            for (let x = lo; x <= hi; x++) {
              // Drabina może też przebić wyspę ziemi (jak szyb)
              if (!ERASABLE.has(g[top.y][x]) && g[top.y][x] !== '#') continue;
              // drabina nad drabiną zrobiłaby dziurę w platformie
              if ((top.y > 0 && CLIMB.has(g[top.y - 1][x])) || CLIMB.has(g[bottom.y][x])) continue;
              let ok = true;
              for (let y = top.y; y < bottom.y; y++) {
                if (y > top.y && g[y][x] !== ' ' && g[y][x] !== '#') { ok = false; break; }
                if (g[y][x - 1] === 'H' || g[y][x + 1] === 'H') { ok = false; break; }   // bez drabin obok siebie
              }
              if (ok && (!best || bottom.y - top.y < best.len)) best = { x, y0: top.y, y1: bottom.y - 1, len: bottom.y - top.y };
            }
          }
          if (best) { b.ladder(best.x, best.y0, best.y1); fixed = true; }
        }
        if (fixed) continue;
        // Brak miejsca na drabinę: dokładamy półkę-schodek od osiągalnego miejsca w stronę nieosiągalnego
        if (b.stepTowards(segs, bad, s => good![s.id])) continue;
        // Nie da się połączyć: usuń zbędne półki; ważnych miejsc nie ruszamy
        const isReq = (s: Segment): boolean => required.some(([x, y]) => y === s.y && x >= s.x0 && x <= s.x1)
          || roots.some(([x, y]) => y === s.y && x >= s.x0 && x <= s.x1);
        let erased = false;
        for (const U of bad) {
          if (isReq(U)) continue;
          if (g[U.y].slice(U.x0, U.x1 + 1).every(c => ERASABLE.has(c))) { fill(U.x0, U.y, U.x1, U.y, ' '); erased = true; }
        }
        if (!erased) {
          const missing = bad.filter(isReq);
          if (missing.length) {
            L.problems = missing.map(s => `${s.x0}-${s.x1}@${s.y}`);
            console.error(`${id}: nieosiągalne ważne miejsca ${L.problems.join(', ')}`);
          }
          break; // zostały tylko nieosiągalne ozdoby (np. szczyt dachu) — nie szkodzą
        }
      }
      return b;
    },

    stepTowards(segs, bad, isGood) {
      const gapOf = (A: Run, B: Run): number => Math.max(0, B.x0 - A.x1 - 1, A.x0 - B.x1 - 1) + Math.abs(A.y - B.y);
      const empty = (x: number, y: number): boolean => inb(x, y) && g[y][x] === ' ';
      // (as: bez tego zawężenie do null nie przetrwa pętli z continue/break i best staje się never)
      let best = null as { score: number; P: Span } | null;
      for (const U of bad) {
        for (const G of segs) {
          if (!isGood(G)) continue;
          const dGU = gapOf(G, U);
          if (dGU > 24) continue;
          for (let y = Math.max(6, Math.min(G.y, U.y) - 3); y <= Math.min(h - 2, Math.max(G.y, U.y) + 3); y++) {
            for (let x0 = Math.min(G.x0, U.x0) - 5; x0 <= Math.max(G.x1, U.x1) + 3; x0++) {
              const x1 = x0 + 2;
              let ok = true;
              for (let x = x0 - 1; x <= x1 + 1 && ok; x++) for (let yy = y - 3; yy <= y + 1; yy++) if (!empty(x, yy) && !(yy < 0)) { ok = false; break; }
              if (!ok) continue;
              const P: Span = { x0, x1, y, ceil: 6, oneWay: true };
              for (let k = 1; k <= 6; k++) if (y - k < 0 || blocksHead(g[y - k]?.[x0])) { P.ceil = k - 1; break; }
              if (!jumpReach(G, P) || !jumpReach(P, G)) continue;
              const both = jumpReach(P, U) && jumpReach(U, P);
              const score = both ? -1 : gapOf(P, U);
              if (score >= dGU) continue;
              if (!best || score < best.score) best = { score, P };
            }
          }
        }
        if (best && best.score < 0) break;
      }
      if (!best) return false;
      b.plat(best.P.x0, best.P.x1, best.P.y);
      return true;
    },
    // Dobre (osiągalne w obie strony) wolne odcinki; filtr np. tylko półki ziemi
    spots({ minLen = 3, tiles = ['o', '#', '='] } = {}) {
      const taken = new Set([...L.entities, ...L.items].map(e => e.tx + ',' + (e.ty + 1)));
      // wywoływane dopiero po connect(), więc graf i „dobre” odcinki już są
      return graph!.segs.filter(s => good![s.id] && s.x1 - s.x0 + 1 >= minLen
        && tiles.includes(g[s.y][s.x0]) && tiles.includes(g[s.y][s.x1])
        && ![...Array(s.x1 - s.x0 + 1).keys()].some(i => taken.has((s.x0 + i) + ',' + s.y)));
    },
    // Najdalsze (w liczbie skoków od startu) wolne miejsce — na przedmioty schowane na uboczu
    // (kolejne takie przedmioty leżą z dala od siebie)
    far(opts) {
      const list = b.spots(opts).sort((p, q) => dist![q.id] - dist![p.id]);
      if (!list.length) throw new Error(`${id}: brak wolnego miejsca na przedmiot`);
      const mid = (s: Segment): Point => [Math.floor((s.x0 + s.x1) / 2), s.y - 1];
      const s = list.find(c => farPicks.every(([x, y]) => Math.hypot(mid(c)[0] - x, mid(c)[1] - y) > 18)) || list[0];
      farPicks.push(mid(s));
      return mid(s);
    },
    // Zaludnia planszę: ozdoby i postacie na wolnych odcinkach
    populate({ decor = [], creatures = [], count = 0, decorChance = 0.9 } = {}) {
      const spots = b.spots({ minLen: 4 });
      for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
      let placed = 0;
      for (const s of spots) {
        if (placed < count && creatures.length) {
          b.creature(pickr(creatures), ri(s.x0 + 1, s.x1 - 1), s.y - 1);
          placed++;
        }
        if (decor.length && rng() < decorChance) {
          const n = Math.max(1, Math.floor((s.x1 - s.x0 + 1) / 4));
          for (let k = 0; k < n; k++) {
            const x = ri(s.x0, s.x1);
            if (g[s.y - 1][x] !== ' ') continue;
            const [icon, size, dy] = pickr(decor);
            b.decor(icon, x, s.y - 1, size, dy);
          }
        }
      }
      return b;
    },
    flowers(seg, chance = 0.4) {
      for (let x = seg.x0; x <= seg.x1; x++) if (rng() < chance && g[seg.y - 1][x] === ' ') put(x, seg.y - 1, '*');
    },
    // Dla testów: graf gotowej planszy
    finish() {
      L.graph = graphOf(L);
      const r = L.graph.segs.find(s => roots.length && s.y === roots[0][1] && roots[0][0] >= s.x0 && roots[0][0] <= s.x1);
      if (r) {
        const fwd = reach(L.graph.edges, [r.id]), back = reach(L.graph.edges, [r.id], true);
        L.graph.stuck = L.graph.segs.filter(s => fwd[s.id] >= 0 && back[s.id] < 0);
        L.graph.unreachable = L.graph.segs.filter(s => fwd[s.id] < 0);
      }
      return L;
    },
  };
  return b;
}

// Ozdoby: [ikona, rozmiar, przesunięcie w dół]
const D = (icon: string, size = 22, dy = 2): DecorSpec => [icon, size, dy];
const VILLAGE_DECOR = [D('🌻'), D('🚲', 26), D('🗑️', 20), D('📦', 20), D('🛒', 24), D('🏮', 20, 0), D('🪑', 22, 4), D('🧺', 18), D('📮', 24), D('🌼', 16, 1), D('🐈', 18)];
const MEADOW_DECOR = [D('🍄', 16, 1), D('🌾', 22), D('🦋', 16, -14), D('🐞', 12, 1), D('🌷', 16, 1), D('🐝', 12, -12)];
const POND_DECOR = [D('🌾', 22), D('🦆', 20), D('🐌', 14, 1), D('🌿', 18), D('🍀', 14, 1)];
const FOREST_DECOR = [D('🍄', 16, 1), D('🌿', 20), D('🍂', 16, 1), D('🐿️', 18), D('🦔', 18), D('🌰', 12, 1), D('🕸️', 22, -18)];
const CLIFF_DECOR = [D('🌿', 18), D('🌵', 22), D('🦴', 16, 1), D('⛏️', 18), D('🦅', 22, -20)];

// ===== 1. Wioska: gęste platformy, domy w tle =====
function wioska() {
  // Plansza zwarta: ważne miejsca blisko siebie, mało pustego biegania
  const b = builder('wioska', 'Wioska', 72, 42, 101);
  const { L, bfill, bput } = b;
  b.frame({ right: 22 });
  // Kościół na dole po lewej — tu zaczynamy (dom i wieża to tło)
  b.plat(1, 14, 36);
  b.house(6, 36, 13, 6, { door: 12, sign: '1' });
  bfill(8, 24, 10, 27, 'w');            // wieża
  bput(9, 25, 'n');
  bfill(7, 23, 11, 23, '^');
  bfill(8, 22, 10, 22, 'r');
  b.start(3, 35);
  b.npc('capten', 6, 35);
  b.npc('capone', 10, 35);
  b.creature('mops', 13, 35);
  // Żabka
  b.plat(24, 38, 30, '=');
  b.house(26, 30, 9, 4, { door: 29, sign: '2', wall: 'z', roof: 'green' });
  b.npc('zabka', 32, 29);
  b.creature('menel', 37, 29);
  b.decor('🛒', 25, 29, 24, 2);
  // Chata Haliny
  b.plat(44, 53, 24);
  b.house(43, 24, 7, 4, { door: 45, wall: 'u' });
  b.npc('halina', 48, 23);
  b.decor('🌻', 52, 23, 22, 2);
  b.decor('🐈', 45, 23, 18, 2);
  // Ławka z alternatywką
  b.plat(13, 23, 14);
  b.decor('🪑', 18, 13, 22, 4);
  b.npc('alternatywka', 18, 13);
  b.npc('foliarz', 15, 13);
  b.decor('🏮', 14, 13, 20, 0);
  b.creature('kibol', 22, 13);
  b.ground();
  b.floors(1, 6, 70, 39, { tile: ['o', 'o', '='] });
  b.connectors({ stairChance: 0.7, jumpable: 0.88 });
  b.walls({ count: 5 });
  b.furnish({ houses: 6, trees: 4 });
  b.connect();
  b.populate({ decor: VILLAGE_DECOR, creatures: ['janusz', 'grazyna', 'seba', 'karyna', 'listonosz', 'zjeb'], count: 9 });
  b.item('kamien', ...b.far());
  b.item('kij', ...b.far());
  L.exits = { right: 'laka' };
  return b.finish();
}

// ===== 2. Łąka: latające wyspy z czarodziejskimi istotami, wokół gęste platformy =====
function laka() {
  const b = builder('laka', 'Łąka', 78, 36, 202);
  const { L } = b;
  b.frame({ left: 24, right: 12 });
  // Duża wyspa łąki
  b.island(28, 52, 20, 5);
  b.tree(32, 20, 9);
  b.tree(48, 20, 10);
  b.flowers({ x0: 35, x1: 45, y: 20 }, 0.5);
  L.areas = { meadow: [29, 51] };
  for (const [type, x, y] of <[string, number, number][]>[['duch', 36, 16], ['wampir', 39, 19], ['wilkolak', 43, 19], ['poroniec', 45, 14], ['dynia', 37, 19], ['dynia', 42, 19]]) b.creature(type, x, y);
  b.item('kamien', 40, 19);
  // Kilka latających wysp, reszta to piętra platform
  const isles = [[8, 19, 26, 3], [18, 26, 8, 2], [55, 67, 28, 3], [58, 67, 8, 2]];
  for (const [x0, x1, y, t] of isles) {
    const s = b.island(x0, x1, y, t);
    b.flowers(s, 0.3);
    if (x1 - x0 >= 11) b.tree(Math.floor((x0 + x1) / 2) + 2, y, 7);
  }
  b.ground();
  b.floors(1, 6, 76, 33);
  b.connectors({ stairChance: 0.7, jumpable: 0.88 });
  b.walls({ count: 5 });
  b.furnish({ trees: 5, treeMax: 10 });
  b.connect();
  b.populate({ decor: MEADOW_DECOR, creatures: ['dynia', 'wilkolak'], count: 3 });
  b.item('gowno', ...b.far(), 'gowno1');
  b.item('kij', ...b.far());
  b.item('patyk', ...b.far());
  b.npc('iluminata', ...b.far());
  b.frog(...b.far());
  L.exits = { left: 'wioska', right: 'staw' };
  L.hills = ['#b5dca0', '#93c886'];
  return b.finish();
}

// ===== 3. Staw: niecka z wodą, nad nią gęste platformy =====
function staw() {
  const b = builder('staw', 'Staw', 76, 38, 303);
  const { L, fill, put } = b;
  b.frame({ left: 14, right: 20 });
  // Niecka: brzegi, dno i woda
  const S = 28;                        // poziom wody
  fill(14, S, 19, 35, '#');            // lewy brzeg
  fill(52, S, 58, 35, '#');            // prawy brzeg
  fill(20, S + 6, 51, 35, '#');        // dno
  fill(20, S, 51, S + 5, '~');
  b.reserve(12, S - 1, 60, 37);
  for (const x of [26, 27, 33, 34, 40, 45]) put(x, S - 1, 'p');
  b.plat(20, 23, S - 1, '=');          // pomosty
  b.plat(48, 51, S - 1, '=');
  b.creature('wedkarz', 21, S - 2);
  b.creature('wedkarz', 50, S - 2);
  b.item('gowno', 37, S + 5, 'gowno2');  // na dnie stawu
  b.item('kamien', 29, S + 5);
  for (const x of [15, 18, 53, 57]) b.decor('🌾', x, S - 1, 22, 2);
  // Z wody wychodzi się na brzegi i lilie
  const floor: Point = [24, S + 6];
  for (const p of <Point[]>[[16, S], [55, S], [21, S - 1], [49, S - 1], [26, S - 1], [33, S - 1], [40, S - 1], [45, S - 1]]) L.links.push([floor, p]);
  // Nad stawem
  b.ground();
  b.floors(1, 6, 74, 35, { tile: ['o', '='] });
  b.connectors({ stairChance: 0.7, jumpable: 0.88 });
  b.walls({ count: 5 });
  b.furnish({ houses: 2, trees: 5 });
  b.connect();
  b.populate({ decor: POND_DECOR, creatures: ['wedkarz'], count: 2 });
  b.item('kamien', ...b.far());
  // Żaby siedzą na uboczu, z dala od siebie — nie da się na nie trafić przypadkiem
  b.frog(...b.far());
  b.frog(...b.far());
  L.exits = { left: 'laka', right: 'las' };
  L.sky = ['#8fd0f2', '#e0f4fb'];
  return b.finish();
}

// ===== 4. Las: olbrzymie drzewa w tle, kładki i gęste platformy =====
function las() {
  const b = builder('las', 'Las', 64, 54, 404);
  const { L, bfill, bput } = b;
  b.frame({ left: 44, right: 28 });
  // Olbrzymie drzewa w tle: wyspa ziemi u korzeni, pień przez całą wysokość, co kilka wierszy kępa liści
  const giant = (x: number, root: number, top: number): void => {
    b.island(x - 4, x + 4, root, 3);
    for (let y = top + 2; y < root; y++) bput(x, y, 'I');
    bfill(x - 3, top, x + 3, top, 'L');
    bfill(x - 4, top + 1, x + 4, top + 1, 'L');
    for (let y = top + 9, k = 0; y < root - 5; y += 8, k++) {
      const half = 3 + (k % 2);
      bfill(x - half, y, x + half, y, 'L');
    }
  };
  giant(11, 48, 16);
  giant(26, 40, 8);
  giant(41, 50, 4);
  giant(55, 34, 14);
  b.bridge(15, 22, 30);
  b.bridge(30, 37, 20);
  b.bridge(45, 51, 34);
  // Porzucony obóz wysoko po lewej, przy nim lina z hakiem
  b.island(3, 12, 8, 2);
  b.decor('⛺', 5, 7, 34, 2);
  b.decor('🔥', 10, 7, 20, 2);
  b.item('lina', 8, 7, 'lina');
  b.ground();
  b.floors(1, 6, 62, 50, { tile: ['o', 'o', '='] });
  b.connectors({ stairChance: 0.7, jumpable: 0.88 });
  b.walls({ count: 6 });
  b.furnish({ trees: 5, treeMax: 10 });
  b.connect();
  b.populate({ decor: FOREST_DECOR, creatures: ['grzybiarz'], count: 4 });
  b.item('gowno', ...b.far(), 'gowno3');
  b.item('gowno', ...b.far(), 'gowno4');
  b.item('galez', ...b.far(), 'galez');   // jedyna gałąź w grze
  b.item('patyk', ...b.far());
  b.item('kamien', ...b.far());
  b.frog(...b.far());
  L.exits = { left: 'staw', right: 'klif' };
  L.sky = ['#6fae9a', '#c6e3c8'];
  L.hills = ['#5f9a62', '#4b8550'];
  return b.finish();
}

// ===== 5. Klif: wspinaczka po półkach na szczyt ze Starym Dębem =====
function klif() {
  const b = builder('klif', 'Klif', 46, 40, 505);
  const { L, fill } = b;
  b.frame({ left: 34 });
  const TOP = 14;                          // szczyt klifu (mapa wyrównuje go z przepaścią — nie zmieniać)
  const C = 26;                            // pierwsza kolumna klifu
  fill(C, TOP, 44, TOP + 2, '#');
  fill(C, TOP + 3, 44, 39, 'B');
  b.reserve(C - 2, TOP - 1, 45, 39);
  // Wystające ze ściany klifu skalne półki
  for (const y of [22, 30, 36]) fill(C - 4 + (y % 16 === 6 ? 1 : 0), y, C - 1, y, 's');
  // Skała z przejściem w prawo — zasłoniętym fałszywą skałą
  fill(C + 14, 2, 45, TOP - 4, 'B');
  fill(C + 14, TOP - 3, 45, TOP - 1, 'W');
  L.entry.right = TOP - 1;
  L.oak = { tx: C + 4, ty: TOP - 1 };
  L.digSpot = { tx: C + 9, ty: TOP - 1 };
  L.mapRow = TOP;
  b.need(L.digSpot.tx, L.digSpot.ty);
  // Ściana skalna: skalne występy i ziemne półki, nierówno
  b.ground();
  b.floors(1, 6, C - 2, 36, { tile: ['s', 's', 'o'] });
  b.floors(C, 6, C + 12, TOP - 2);
  b.connectors({ stairChance: 0.7, jumpable: 0.88 });
  b.walls({ count: 3 });
  b.furnish({ trees: 3, treeMax: 8 });
  b.connect();
  b.populate({ decor: CLIFF_DECOR, decorChance: 1 });
  // Skalna ściana w tle (bez kolizji), z nierówną lewą krawędzią
  L.back = Array.from({ length: L.h }, (_, y) => {
    const edge = 6 + Math.round(4 * Math.sin(y / 5) + 2 * Math.sin(y / 1.7));
    return Array.from({ length: L.w }, (_, x) => y >= TOP - 2 && x >= edge && x < C);
  });
  b.item('kamien', ...b.far());
  L.exits = { left: 'las', right: 'przepasc' };
  L.sky = ['#79bde8', '#d7eef8'];
  return b.finish();
}

// ===== 6. Przepaść i kryjówka Kurta =====
// Przez przepaść prowadzą chwiejne kładki i schody na drugą krawędź. Hak (zaczepy u góry) to tylko skrót.
function przepasc() {
  const b = builder('przepasc', 'Przepaść', 50, 24, 606);
  const { L, fill } = b;
  fill(0, 9, 5, 23, '#');
  fill(0, 0, 5, 2, 'B');
  fill(10, 1, 10, 2, 'B');
  fill(16, 1, 16, 2, 'B');
  fill(21, 1, 21, 2, 'B');
  fill(24, 9, 49, 23, '#');
  b.plat(8, 10, 10, '=');
  b.plat(13, 15, 11, '=');
  b.plat(18, 23, 11, '=');
  b.stairs(22, 11, 1, 2);
  // Dno przepaści: kto spadnie, wychodzi drabiną na lewą krawędź albo na kładkę
  b.ground();
  b.ladder(6, 9, 21);
  b.ladder(19, 11, 21);
  fill(49, 0, 49, 8, 'B');
  L.entities.push({ kind: 'npc', id: 'kurt', tx: 32, ty: 8 });
  b.decor('🔥', 29, 8, 28);
  b.decor('🏚️', 38, 8, 64, 2);
  b.decor('🎸', 34, 8, 22, 2);
  L.exits = { left: 'klif' };
  L.entry = { left: 8 };
  L.mapRow = 9;
  L.sky = ['#f2a65a', '#fbe3c0'];
  L.hills = ['#c98b6b', '#a86f55'];
  return b.finish();
}

export const LEVELS = [wioska, laka, staw, las, klif, przepasc];
export const FIRST_LEVEL = 'wioska';
