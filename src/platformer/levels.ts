// Plansze widoku z boku. Każda plansza to duży świat 2D: chodzi się w lewo i w prawo, ale też w górę i w dół.
// Świat to ciasne piętra półek: rzędy co 3 kafelki (2 wolne wiersze — ok. 1,5–2 wysokości ludka), wyżej, niż sięga
// skok. W rzędzie długie półki; przerwy między nimi albo są szerokie (dalej, niż się doskoczy), albo nie ma ich wcale. Na wyższe piętro prowadzą TYLKO drabiny i schody,
// w dół schodzi się też z krawędzi półki albo zeskokiem przez półkę (S + skok). Skakać można, ale nic to nie daje.
// Na samym dole jest podłoże, z którego nie da się spaść. Na platformę nie da się wskoczyć od dołu (głowa się odbija).
// Domy i drzewa to tylko tło (L.bg): nie mają kolizji, nie zajmują miejsca platformom, nie da się po nich chodzić.
// Każda plansza ma inny charakter (wioska, latające wyspy łąki, staw, olbrzymie drzewa lasu, wspinaczka na klif).
// Plansze łączą się „drzwiami” w bocznych ścianach. Wyjątki fabularne: w stawie się pływa, nad przepaścią — lina z hakiem.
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
// Odcinek, na którym się stoi: wolne wiersze nad nim i czy jest przenikalny od dołu
export interface Span extends Run { ceil: number; oneWay: boolean }
// Odcinek grafu przejść
export interface Segment extends Span { id: number }
// Przejścia bez skakania: zejście w dół (z krawędzi albo przez półkę), drabina/pień, schody i inne ręczne połączenia
export type EdgeKind = 'fall' | 'climb' | 'link';
export interface Graph {
  segs: Segment[];
  edges: Map<number, EdgeKind>[];   // [id] → id celu → rodzaj przejścia
  at: Map<string, Segment>;         // 'x,y' → odcinek
  stuck?: Segment[];                // osiągalne, ale bez powrotu (dla testów)
  unreachable?: Segment[];          // nieosiągalne (dla testów)
  hops?: string[];                  // półki, na które da się wskoczyć „na skróty” z osiągalnych (dla testów)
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
  links: [Point, Point][];                   // ręczne połączenia (schody, pływanie w stawie)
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
export interface PopulateOpts { decor?: DecorSpec[]; creatures?: string[]; count?: number; every?: number; decorChance?: number }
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
  keepOpen(x0: number, y0: number, x1: number, y1: number): void;
  frame(opts?: { left?: number | null; right?: number | null }): void;
  start(tx: number, ty: number): void;
  plat(x0: number, x1: number, y: number, c?: string): Run;
  ground(): void;
  island(x0: number, x1: number, y: number, thick?: number): Run;
  house(x0: number, floor: number, wid: number, hgt: number, opts?: HouseOpts): { x0: number; x1: number; floor: number; roof: number; door: number };
  tree(x: number, floor: number, height: number): { x: number; floor: number; top: number };
  ladder(x: number, yTop: number, yBottom: number): void;
  bridge(x0: number, x1: number, y: number): void;
  stairs(xb: number, floor: number, dir: number, rise: number): void;
  connectors(opts?: { stairChance?: number }): void;
  floors(x0: number, y0: number, x1: number, y1: number, opts?: FloorsOpts): void;
  tidy(): void;
  furnish(opts?: { houses?: number; trees?: number; treeMax?: number }): void;
  connect(): Builder;
  spots(opts?: SpotsOpts): Segment[];
  far(opts?: SpotsOpts): Point;
  populate(opts?: PopulateOpts): Builder;
  flowers(seg: Run, chance?: number): void;
  finish(): Level;
}

export const TILE = 32;
export const ROW = 3;               // odstęp pięter: wyżej, niż sięga skok (ok. 1,6 kafelka)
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
const ERASABLE = new Set(['o', 's', '=']);
const blocksHead = (c: string): boolean => SOLID.has(c) || CEILING.has(c);

function mulberry32(a: number): () => number {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// ===== Graf przejść: które platformy da się osiągnąć z których — bez skakania =====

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
      // Ile wolnych wierszy jest nad odcinkiem (niski sufit: skała albo platforma)
      let ceil = 6;
      for (let xx = Math.max(0, x0 - 1); xx <= Math.min(L.w - 1, x); xx++) {
        for (let k = 1; k <= 6; k++) if (y - k < 0 || blocksHead(g[y - k][xx])) { ceil = Math.min(ceil, k - 1); break; }
      }
      segs.push({ x0, x1: x - 1, y, id: segs.length, ceil, oneWay: tiles.every(c => !SOLID.has(c)) });
    }
  }
  return segs;
}

// Puste kolumny między odcinkami (<0 — nachodzą na siebie)
const gapOf = (A: Run, B: Run): number => Math.max(B.x0 - A.x1 - 1, A.x0 - B.x1 - 1);

// Zejście w dół bez skoku: z krawędzi (spadając, w bok leci się najwyżej o kafelek) albo przez własną półkę (S + skok)
function fallReach(A: Span, B: Span): boolean {
  if (B.y <= A.y) return false;
  const d = gapOf(A, B);
  if (d >= 0) return d <= 1;
  return B.x0 < A.x0 || B.x1 > A.x1 || A.oneWay;
}

// Czy po drodze w dół nic nie stoi: ściana obok krawędzi albo platforma, która złapie spadającego
const passable = (c: string): boolean => !(SOLID.has(c) || ONE_WAY.has(c) || SLOPES.has(c));
function fallClear(g: Grid, A: Span, B: Span): boolean {
  const tile = (x: number, y: number): string => g[y]?.[x] ?? '#';
  const colClear = (x: number, y0: number, y1: number): boolean => { for (let y = y0; y <= y1; y++) if (!passable(tile(x, y))) return false; return true; };
  const noWall = (xa: number, xb: number, y0: number, y1: number): boolean => {
    for (let x = Math.min(xa, xb); x <= Math.max(xa, xb); x++) for (let y = y0; y <= y1; y++) if (SOLID.has(tile(x, y))) return false;
    return true;
  };
  const d = gapOf(A, B);
  const dir = B.x0 > A.x1 ? 1 : -1;
  const edge = dir > 0 ? A.x1 : A.x0;                       // ostatnia kolumna odcinka A w stronę B
  if (d < 0) {
    // zeskok przez własną półkę albo zejście z krawędzi tam, gdzie B wystaje poza A
    if (A.oneWay) for (let x = Math.max(A.x0, B.x0); x <= Math.min(A.x1, B.x1); x++) if (colClear(x, A.y + 1, B.y - 1)) return true;
    for (const x of [B.x1 > A.x1 ? A.x1 + 1 : null, B.x0 < A.x0 ? A.x0 - 1 : null]) {
      if (x !== null && colClear(x, A.y - 1, B.y - 1)) return true;
    }
    return false;
  }
  // zejście z krawędzi na odcinek obok: gdzieś tuż za krawędzią A da się spaść prosto na B
  for (let k = 1; k <= d + 2; k++) {
    const x = edge + dir * k;
    if (!noWall(edge + dir, x, A.y - 2, A.y - 1)) break;
    const over = x >= B.x0 && x <= B.x1;
    if (colClear(x, A.y - 1, B.y - 1) && (over || colClear(x, B.y, B.y))) {
      if (over || Math.abs(x - (dir > 0 ? B.x0 : B.x1)) <= 1) return true;
    }
  }
  return false;
}

// ===== Prawdziwy zasięg skoku (fizyka jak w mode.ts, z biegiem i „kojotem”) =====
// Służy do sprawdzenia, że skokiem nie da się niczego skrócić: piętra są dalej, niż sięga skok.
const JUMP = { v: 445, g: 1900, run: 210 * 1.6, coyote: 0.1, overhang: 19 };
// Najszersza przerwa (w kafelkach), którą da się przeskoczyć, lądując rise wierszy wyżej; -1 — za wysoko
export function jumpGap(rise: number): number {
  const disc = JUMP.v ** 2 - 2 * JUMP.g * rise * TILE;
  if (disc < 0) return -1;
  const t = (JUMP.v + Math.sqrt(disc)) / JUMP.g + JUMP.coyote;
  return Math.floor((JUMP.run * t + 2 * JUMP.overhang - 0.001) / TILE);
}
const JUMP_ROWS = (() => { let r = 0; while (jumpGap(r + 1) >= 0) r++; return r; })();

// Pary odcinków [skąd, dokąd], między którymi da się przeskoczyć w bok albo wskoczyć wyżej.
// Pomija liście lilii (staw: tam się skacze po liściach i pływa) i przerwy zagrodzone ścianą wyższą niż skok.
export function jumpShortcuts(L: Pick<Level, 'grid' | 'w' | 'h'>, segs: Segment[] = segmentsOf(L), from: (s: Segment) => boolean = () => true): [Segment, Segment][] {
  const g = L.grid;
  const lily = (s: Run): boolean => g[s.y].slice(s.x0, s.x1 + 1).every(c => c === 'p');
  const wallBetween = (A: Run, B: Run): boolean => {
    const [l, r] = A.x1 < B.x0 ? [A, B] : [B, A];
    for (let x = l.x1 + 1; x < r.x0; x++) {
      let all = true;
      for (let k = 1; k <= JUMP_ROWS + 1 && all; k++) if (!SOLID.has(g[A.y - k]?.[x] ?? 'B')) all = false;
      if (all) return true;
    }
    return false;
  };
  const out: [Segment, Segment][] = [];
  for (const A of segs) {
    if (lily(A) || !from(A)) continue;
    for (const B of segs) {
      const rise = A.y - B.y;
      if (A === B || rise < 0 || rise > JUMP_ROWS || lily(B)) continue;
      const d = gapOf(A, B);
      if (d < 0) { if (B.x0 <= A.x0 && B.x1 >= A.x1) continue; }   // B nakrywa całe A: głowa uderza w spód
      else if (d > jumpGap(rise) || wallBetween(A, B)) continue;
      out.push([A, B]);
    }
  }
  return out;
}

// Zwraca odcinki i krawędzie (zejścia w dół, drabiny/pnie, schody i ręczne połączenia np. przez wodę)
export function graphOf(L: Pick<Level, 'grid' | 'w' | 'h' | 'links'>): Graph {
  const segs = segmentsOf(L);
  const at = new Map<string, Segment>();
  for (const s of segs) for (let x = s.x0; x <= s.x1; x++) at.set(x + ',' + s.y, s);
  const edges = segs.map(() => new Map<number, EdgeKind>()); // id → kind
  const add = (a: Segment | undefined, b: Segment | undefined, kind: EdgeKind): void => { if (a && b && a !== b && !edges[a.id].has(b.id)) edges[a.id].set(b.id, kind); };
  for (const A of segs) for (const B of segs) {
    if (A !== B && B.y - A.y <= 16 && fallReach(A, B) && fallClear(L.grid, A, B)) add(A, B, 'fall');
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
  const open: boolean[][] = Array.from({ length: h }, () => Array(w).fill(false));   // bez półek i bez drabin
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
  // Odcinek z ważnym miejscem (postać, przedmiot, drzwi, start) — tego nie wolno usunąć
  const isReq = (s: Run): boolean => required.some(([x, y]) => y === s.y && x >= s.x0 && x <= s.x1)
    || roots.some(([x, y]) => y === s.y && x >= s.x0 && x <= s.x1);
  const erasable = (s: Run): boolean => !isReq(s) && g[s.y].slice(s.x0, s.x1 + 1).every(c => ERASABLE.has(c));
  // Miejsce na półce wiersza y (stopy) wolne od postaci i przedmiotów w promieniu gap kafelków, nie na drabinie
  const spotFree = (x: number, y: number, gap: number): boolean => !CLIMB.has(g[y][x]) && !CLIMB.has(g[y - 1]?.[x]) && !SOLID.has(g[y - 1]?.[x])
    && ![...L.entities, ...L.items].some(e => e.ty + 1 === y && Math.abs(e.tx - x) < gap);
  // Ile kafelków ma kawałek półki, po którym postać będzie chodzić (jak supportRange w mode.ts)
  const walkRange = (x: number, y: number): number => {
    const ok = (xx: number): boolean => inb(xx, y) && (SOLID.has(g[y][xx]) || ONE_WAY.has(g[y][xx])) && !SOLID.has(g[y - 1]?.[xx]);
    if (!ok(x)) return 0;
    let a = x, c = x;
    while (ok(a - 1)) a--;
    while (ok(c + 1)) c++;
    return c - a + 1;
  };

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
    // Miejsce, przez które nie biegnie ani półka, ani drabina (np. korona Starego Dębu)
    keepOpen(x0, y0, x1, y1) { reserve(x0, y0, x1, y1); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inb(x, y)) open[y][x] = true; },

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
    // Stopnie wchodzi się bez skakania (stopy „przyklejają się” do schodów, patrz snapSlope w mode.ts).
    // Z drugiej strony schodów po dolnej platformie po prostu się przechodzi.
    stairs(xb, floor, dir, rise) {
      for (let i = 0; i < rise; i++) put(xb + dir * i, floor - 1 - i, dir > 0 ? '/' : '\\');
      L.links.push([[xb, floor], [xb + dir * rise, floor - rise]]);
      (L.stairs ||= []).push({ xb, floor, dir, rise });
    },

    // Łączniki między piętrami: każda półka dostaje drabinę albo schody na każdą półkę tuż pod sobą.
    connectors({ stairChance = 0.4 } = {}) {
      const PLAT = new Set(['o', '=', 's']);
      const isPlat = (x: number, y: number): boolean => inb(x, y) && PLAT.has(g[y][x]);
      // na dole może też być ziemia (wyspa, podłoże)
      const isFloor = (x: number, y: number): boolean => isPlat(x, y) || (inb(x, y) && g[y][x] === '#' && !SOLID.has(g[y - 1]?.[x]));
      const runs = (test: (x: number, y: number) => boolean): { list: Run[]; at: Map<string, Run> } => {
        const list: Run[] = [], at = new Map<string, Run>();
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (!test(x, y) || test(x - 1, y)) continue;
          let e = x;
          while (test(e + 1, y)) e++;
          const sg = { x0: x, x1: e, y };
          list.push(sg);
          for (let k = x; k <= e; k++) at.set(k + ',' + y, sg);
        }
        return { list, at };
      };
      const ups = runs(isPlat), downs = runs(isFloor);
      const nearH = (x: number, y0: number, y1: number): boolean => { for (let y = y0; y <= y1; y++) if (g[y][x - 1] === 'H' || g[y][x + 1] === 'H' || (g[y][x] !== ' ' || open[y][x]) && y > y0) return true; return false; };
      for (const U of ups.list) {
        // Najbliższa platforma pod każdą kolumną górnej
        const under = new Map<Run, number[]>();
        for (let x = U.x0; x <= U.x1; x++) {
          for (let k = 2; k <= 2 * ROW && U.y + k < h; k++) {
            const c = g[U.y + k][x];
            if (c === ' ') continue;
            const D = downs.at.get(x + ',' + (U.y + k));
            if (D) { if (!under.has(D)) under.set(D, []); under.get(D)!.push(x); }
            break;
          }
        }
        for (const [D, cols] of under) {
          const rise = D.y - U.y;
          if (cols.length < 3) continue;
          const n = cols.length > 24 ? 2 : 1;
          for (let k = 0; k < n; k++) {
            let done = false;
            if (rise <= ROW && rng() < stairChance) {
              // Schody kończą się przy końcu górnej platformy; dolna musi być pod całymi schodami
              const opts: [number, number][] = [];
              const okRun = (xa: number, xb2: number): boolean => { for (let x = xa; x <= xb2; x++) if (downs.at.get(x + ',' + D.y) !== D) return false; return true; };
              const okCells = (xb: number, dir: number): boolean => {
                for (let i = 0; i < rise; i++) {
                  const x = xb + dir * i, y = D.y - 1 - i;
                  if (!inb(x, y) || g[y][x] !== ' ' || reserved[y][x] || SOLID.has(g[y - 1]?.[x])) return false;
                }
                // Obok schodów górny rząd jest pusty tak daleko, żeby ze stopni nie dało się doskoczyć do innej półki
                for (let i = -2 * ROW; i < rise; i++) { const x = xb + dir * i; if (inb(x, U.y) && g[U.y][x] !== ' ') return false; }
                return true;
              };
              // (przed pierwszym stopniem jeszcze 2 kafelki dolnej platformy, żeby dało się na schody wejść)
              if (okRun(U.x0 - rise - 2, U.x0 - 1) && okCells(U.x0 - rise, 1)) opts.push([U.x0 - rise, 1]);
              if (okRun(U.x1 + 1, U.x1 + rise + 2) && okCells(U.x1 + rise, -1)) opts.push([U.x1 + rise, -1]);
              if (opts.length) { const [xb, dir] = pickr(opts); b.stairs(xb, D.y, dir, rise); done = true; }
            }
            if (!done) {
              const inner = cols.filter(x => x > U.x0 && x < U.x1 && x > D.x0 && x < D.x1 && !nearH(x, U.y, D.y - 1)
                && !CLIMB.has(g[U.y - 1]?.[x]) && !SLOPES.has(g[U.y - 1]?.[x]) && g[D.y][x] !== 'H');
              if (inner.length) { const x = pickr(inner); b.ladder(x, U.y, D.y - 1); }
            }
          }
        }
      }
    },

    // Piętra półek co ROW wierszy, od wiersza y1 w górę do y0 (y1 — rząd tuż nad podłożem).
    // W rzędzie długie półki z rzadkimi przerwami — przez przerwę spada się piętro niżej, ale się jej nie przeskoczy.
    floors(x0, y0, x1, y1, { len = [14, 30], gap = [8, 10], tile = 'o', minLen = 3 }: FloorsOpts = {}) {
      // Platforma potrzebuje wolnego wiersza nad sobą (miejsce na gracza) i nie może leżeć tuż na innej
      const ok = (x: number, y: number): boolean => free(x, y) && free(x, y - 1) && (!inb(x, y + 1) || g[y + 1][x] === ' ');
      for (let y = y1; y >= y0; y -= ROW) {
        let x = x0 - ri(0, 8);
        while (x <= x1) {
          const xe = Math.min(x1, x + ri(...len) - 1);
          const t = Array.isArray(tile) ? pickr(tile) : tile;
          let a = Math.max(x0, x);
          while (a <= xe) {
            if (!ok(a, y)) { a++; continue; }
            let e = a;
            while (e + 1 <= xe && ok(e + 1, y)) e++;
            if (e - a + 1 >= minLen) b.plat(a, e, y, t);
            a = e + 1;
          }
          x = xe + 1 + ri(...gap);
        }
      }
    },

    // Porządki: skok nie może być drogą na skróty. Wąskie przerwy w rzędzie zamyka kładką,
    // a półkę, na którą dałoby się wskoczyć z sąsiedniej (za blisko w pionie), usuwa — ważnych miejsc nie rusza.
    tidy() {
      for (let round = 0; round < 500; round++) {
        let done = false;
        for (const [A, B] of jumpShortcuts(L)) {
          if (A.y === B.y) {
            const [l, r] = A.x0 < B.x0 ? [A, B] : [B, A];
            let ok = true;
            for (let x = l.x1 + 1; x < r.x0 && ok; x++) if (g[A.y][x] !== ' ' || SOLID.has(g[A.y - 1]?.[x])) ok = false;
            if (ok) { fill(l.x1 + 1, A.y, r.x0 - 1, A.y, ERASABLE.has(g[l.y][l.x1]) ? g[l.y][l.x1] : '='); done = true; break; }
          }
          const victim = [A, B].filter(erasable).sort((p, q) => (p.x1 - p.x0) - (q.x1 - q.x0))[0];
          if (victim) { fill(victim.x0, victim.y, victim.x1, victim.y, ' '); done = true; break; }
        }
        if (!done) return;   // zostało coś, czego nie da się poprawić — wyłapie to test (graph.hops)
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

    // Dba, żeby z każdego miejsca, na które da się wejść, dało się też wrócić (i żeby ważne miejsca były osiągalne) —
    // bez skakania. Brakujące połączenia uzupełnia drabinami; niepotrzebne półki, do których nie da się dojść, usuwa.
    connect() {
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
              if ((top.y > 0 && (CLIMB.has(g[top.y - 1][x]) || SLOPES.has(g[top.y - 1][x]))) || CLIMB.has(g[bottom.y][x])) continue;
              let ok = true;
              for (let y = top.y; y < bottom.y; y++) {
                if (y > top.y && g[y][x] !== ' ' && g[y][x] !== '#') { ok = false; break; }
                if (y > top.y && open[y][x]) { ok = false; break; }   // np. miejsce nad Starym Dębem
                if (g[y][x - 1] === 'H' || g[y][x + 1] === 'H') { ok = false; break; }   // bez drabin obok siebie
              }
              if (ok && (!best || bottom.y - top.y < best.len)) best = { x, y0: top.y, y1: bottom.y - 1, len: bottom.y - top.y };
            }
          }
          if (best) { b.ladder(best.x, best.y0, best.y1); fixed = true; }
        }
        if (fixed) continue;
        // Nie da się połączyć: usuń zbędne półki; ważnych miejsc nie ruszamy
        let erased = false;
        for (const U of bad) if (erasable(U)) { fill(U.x0, U.y, U.x1, U.y, ' '); erased = true; }
        if (!erased) {
          const missing = bad.filter(isReq);
          if (missing.length) {
            L.problems = missing.map(s => `${s.x0}-${s.x1}@${s.y}`);
            console.error(`${id}: nieosiągalne ważne miejsca ${L.problems.join(', ')}`);
          }
          break; // zostały tylko nieosiągalne ozdoby (np. szczyt skały) — nie szkodzą
        }
      }
      return b;
    },

    // Dobre (osiągalne w obie strony) odcinki; filtr np. tylko półki ziemi
    spots({ minLen = 3, tiles = ['o', '#', '='] } = {}) {
      // wywoływane dopiero po connect(), więc graf i „dobre” odcinki już są
      return graph!.segs.filter(s => good![s.id] && s.x1 - s.x0 + 1 >= minLen
        && tiles.includes(g[s.y][s.x0]) && tiles.includes(g[s.y][s.x1]));
    },
    // Najdalsze (w liczbie przejść od startu) wolne miejsce — na przedmioty schowane na uboczu
    // (kolejne takie przedmioty leżą z dala od siebie)
    far(opts) {
      const list = b.spots(opts).sort((p, q) => dist![q.id] - dist![p.id]);
      const pick = (near: number): Point | null => {
        for (const s of list) {
          const mid = Math.floor((s.x0 + s.x1) / 2);
          const xs = [...Array(s.x1 - s.x0 + 1).keys()].map(i => s.x0 + i).sort((a, c) => Math.abs(a - mid) - Math.abs(c - mid));
          for (const x of xs) {
            if (!spotFree(x, s.y, 2) || farPicks.some(([px, py]) => Math.hypot(x - px, s.y - 1 - py) <= near)) continue;
            return [x, s.y - 1];
          }
        }
        return null;
      };
      const p = pick(10) ?? pick(0);
      if (!p) throw new Error(`${id}: brak wolnego miejsca na przedmiot`);
      farPicks.push(p);
      return p;
    },
    // Zaludnia planszę: postacie co ok. every kafelków na półkach (nie przy samej drabinie) i ozdoby
    populate({ decor = [], creatures = [], count = 0, every = 7, decorChance = 0.9 } = {}) {
      const spots = b.spots({ minLen: 4 });
      const cands: Point[] = [];
      for (const s of spots) for (let x = s.x0 + 1 + ri(0, 2); x < s.x1; x += every) cands.push([x, s.y]);
      for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
      // Każda postać występuje tylko raz: bez kopii tego samego Janusza czy Seby
      const present = new Set(L.entities.map(e => (e.kind === 'creature' ? e.type : e.kind === 'npc' ? e.id : '')));
      const todo = [...new Set(creatures)].filter(t => !present.has(t)).slice(0, count);
      for (const [x, y] of cands) {
        if (!todo.length) break;
        if (!spotFree(x, y, every - 3) || walkRange(x, y) < 4) continue;
        b.creature(todo.shift()!, x, y - 1);
      }
      for (const s of spots) {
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
      // punkt startu; plansza bez drzwi w ramie (przepaść) zaczyna się przy lewym wejściu
      const root: Point | undefined = roots[0] ?? (L.entry.left !== undefined ? [1, L.entry.left + 1] : undefined);
      const r = root && L.graph.segs.find(s => s.y === root[1] && root[0] >= s.x0 && root[0] <= s.x1);
      if (r) {
        const fwd = reach(L.graph.edges, [r.id]), back = reach(L.graph.edges, [r.id], true);
        L.graph.stuck = L.graph.segs.filter(s => fwd[s.id] >= 0 && back[s.id] < 0);
        L.graph.unreachable = L.graph.segs.filter(s => fwd[s.id] < 0);
      }
      const fwd = r ? reach(L.graph.edges, [r.id]) : null;
      L.graph.hops = jumpShortcuts(L, L.graph.segs, s => !fwd || fwd[s.id] >= 0)
        .map(([A, B]) => `${A.x0}-${A.x1}@${A.y} → ${B.x0}-${B.x1}@${B.y}`);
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

// Wszystkie półki planszy leżą w wierszach podłoże − k·ROW (podłoże: wiersz h − 2)

// ===== 1. Wioska: ciasne piętra półek, domy w tle, dużo ludzi =====
function wioska() {
  // Plansza zwarta: ważne miejsca blisko siebie, mało pustego biegania. Piętra: 27, 24, 21, 18, 15, 12, 9, 6
  const b = builder('wioska', 'Wioska', 50, 32, 101);
  const { L, bfill, bput } = b;
  b.frame({ right: 18 });
  // Kościół na dole po lewej — tu zaczynamy (dom i wieża to tło)
  b.plat(1, 12, 27);
  b.house(4, 27, 9, 4, { door: 9, sign: '1' });
  bfill(5, 17, 7, 20, 'w');             // wieża
  bput(6, 18, 'n');
  bfill(4, 16, 8, 16, '^');
  bfill(5, 15, 7, 15, 'r');
  b.npc('capten', 5, 26);
  b.npc('capone', 8, 26);
  b.creature('mops', 11, 26);
  // Żabka
  b.plat(15, 27, 24, '=');
  b.house(17, 24, 8, 3, { door: 20, sign: '2', wall: 'z', roof: 'green' });
  b.npc('zabka', 22, 23);
  b.creature('menel', 26, 23);
  b.decor('🛒', 16, 23, 24, 2);
  // Chata Haliny
  b.plat(30, 39, 18);
  b.house(30, 18, 6, 3, { door: 32, wall: 'u' });
  b.npc('halina', 36, 17);
  b.start(38, 17);                      // gra zaczyna się przy babce Halinie — od niej zaczyna się zadanie
  b.decor('🌻', 39, 17, 22, 2);
  b.decor('🐈', 31, 17, 18, 2);
  // Ławka z alternatywką
  b.plat(8, 18, 12);
  b.decor('🪑', 13, 11, 22, 4);
  b.npc('alternatywka', 13, 11);
  b.npc('foliarz', 10, 11);
  b.decor('🏮', 9, 11, 20, 0);
  b.creature('kibol', 17, 11);
  b.ground();
  b.floors(1, 6, 48, 27, { tile: ['o', 'o', '='] });
  b.tidy();
  b.connectors({ stairChance: 0.5 });
  b.furnish({ houses: 4, trees: 3 });
  b.connect();
  b.populate({ decor: VILLAGE_DECOR, creatures: ['janusz', 'grazyna', 'seba', 'karyna', 'listonosz', 'zjeb', 'gejmer'], count: 7, every: 6 });
  b.item('kamien', ...b.far());
  b.item('kij', ...b.far());
  L.exits = { right: 'laka' };
  return b.finish();
}

// ===== 2. Łąka: latające wyspy z czarodziejskimi istotami, wokół piętra półek =====
function laka() {
  // Piętra: 25, 22, 19, 16, 13, 10, 7
  const b = builder('laka', 'Łąka', 54, 30, 202);
  const { L } = b;
  b.frame({ left: 22, right: 13 });
  // Duża wyspa łąki
  b.island(18, 36, 19, 4);
  b.tree(22, 19, 7);
  b.tree(33, 19, 8);
  b.flowers({ x0: 23, x1: 31, y: 19 }, 0.5);
  L.areas = { meadow: [19, 35] };
  for (const [type, x, y] of <[string, number, number][]>[['duch', 24, 15], ['wampir', 26, 18], ['wilkolak', 30, 18], ['poroniec', 32, 14], ['dynia', 21, 18]]) b.creature(type, x, y);
  b.item('kamien', 28, 18);
  // Kilka latających wysp, reszta to piętra platform
  const isles = [[3, 11, 25, 2], [42, 51, 25, 2], [8, 15, 10, 2], [40, 48, 10, 2]];
  for (const [x0, x1, y, t] of isles) {
    const s = b.island(x0, x1, y, t);
    b.flowers(s, 0.3);
    if (x1 - x0 >= 8) b.tree(Math.floor((x0 + x1) / 2) + 1, y, 6);
  }
  b.ground();
  b.floors(1, 6, 52, 25);
  b.tidy();
  b.connectors({ stairChance: 0.5 });
  b.furnish({ trees: 3, treeMax: 8 });
  b.connect();
  b.populate({ decor: MEADOW_DECOR, creatures: [], every: 6 });
  b.item('gowno', ...b.far(), 'gowno1');
  b.item('kij', ...b.far());
  b.item('patyk', ...b.far());
  b.npc('iluminata', ...b.far());
  b.frog(...b.far());
  L.exits = { left: 'wioska', right: 'staw' };
  L.hills = ['#b5dca0', '#93c886'];
  return b.finish();
}

// ===== 3. Staw: niecka z wodą, nad nią piętra półek =====
function staw() {
  // Piętra: 25, 22 (brzegi stawu), 19, 16, 13, 10, 7
  const b = builder('staw', 'Staw', 54, 30, 303);
  const { L, fill, put } = b;
  b.frame({ left: 16, right: 19 });
  // Niecka: brzegi, dno i woda
  const S = 22;                        // poziom brzegów i pomostów; woda od tego wiersza w dół
  fill(8, S, 12, 27, '#');             // lewy brzeg
  fill(40, S, 45, 27, '#');            // prawy brzeg
  fill(13, S + 5, 39, 27, '#');        // dno
  fill(13, S, 39, S + 4, '~');
  b.reserve(6, S - 1, 47, 29);
  for (const x of [18, 19, 24, 25, 30, 34]) put(x, S - 1, 'p');
  b.plat(13, 15, S, '=');              // pomosty — równo z brzegiem, wchodzi się na nie prosto z lądu
  b.plat(37, 39, S, '=');
  b.creature('wedkarz', 14, S - 1);
  b.item('gowno', 27, S + 4, 'gowno2');  // na dnie stawu
  b.item('kamien', 21, S + 4);
  for (const x of [9, 11, 41, 44]) b.decor('🌾', x, S - 1, 22, 2);
  // Z wody wychodzi się (wypływa) na brzegi, pomosty i lilie
  const floor: Point = [16, S + 5];
  for (const p of <Point[]>[[10, S], [42, S], [14, S], [38, S], [18, S - 1], [24, S - 1], [30, S - 1], [34, S - 1]]) L.links.push([floor, p]);
  // Nad stawem
  b.ground();
  b.floors(1, 6, 52, 25, { tile: ['o', '='] });
  b.tidy();
  b.connectors({ stairChance: 0.5 });
  b.furnish({ houses: 2, trees: 3 });
  b.connect();
  b.populate({ decor: POND_DECOR, creatures: [], every: 6 });
  b.item('kamien', ...b.far());
  // Żaby siedzą na uboczu, z dala od siebie — nie da się na nie trafić przypadkiem
  b.frog(...b.far());
  b.frog(...b.far());
  L.exits = { left: 'laka', right: 'las' };
  L.sky = ['#8fd0f2', '#e0f4fb'];
  return b.finish();
}

// ===== 4. Las: olbrzymie drzewa w tle, kładki i piętra półek =====
function las() {
  // Piętra: 35, 32, 29, …, 11, 8
  const b = builder('las', 'Las', 46, 40, 404);
  const { L, bfill, bput } = b;
  b.frame({ left: 32, right: 20 });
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
  giant(10, 35, 12);
  giant(21, 29, 6);
  giant(31, 35, 4);
  giant(39, 26, 10);
  b.bridge(25, 30, 17);
  b.bridge(10, 15, 23);
  // Porzucony obóz wysoko po lewej, przy nim lina z hakiem
  b.island(2, 9, 8, 2);
  b.decor('⛺', 3, 7, 34, 2);
  b.decor('🔥', 8, 7, 20, 2);
  b.item('lina', 6, 7, 'lina');
  b.ground();
  b.floors(1, 6, 44, 35, { tile: ['o', 'o', '='] });
  b.tidy();
  b.connectors({ stairChance: 0.5 });
  b.furnish({ trees: 3, treeMax: 8 });
  b.connect();
  b.populate({ decor: FOREST_DECOR, creatures: ['grzybiarz'], count: 1, every: 7 });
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

// ===== 5. Klif: wspinaczka po drabinach i schodach na szczyt ze Starym Dębem =====
function klif() {
  // Piętra: 26, 23, 20, 17, 14 (szczyt), 11, 8
  const b = builder('klif', 'Klif', 38, 31, 505);
  const { L, fill } = b;
  const { w, h } = L;
  b.frame({ left: 26 });
  const TOP = 14;                          // szczyt klifu (mapa wyrównuje go z przepaścią — nie zmieniać)
  const C = 18;                            // pierwsza kolumna klifu
  fill(C, TOP, w - 2, TOP + 2, '#');
  fill(C, TOP + 3, w - 2, h - 1, 'B');
  b.reserve(C - 2, TOP - 1, w - 1, h - 1);
  // Wystające ze ściany klifu skalne półki; na wysokości szczytu występ, na który wchodzi się drabiną
  for (const y of [TOP, 20, 26]) fill(C - 4, y, C - 1, y, 's');
  // Skała z przejściem w prawo — zasłoniętym fałszywą skałą
  fill(C + 14, 2, w - 1, TOP - 4, 'B');
  fill(C + 14, TOP - 3, w - 1, TOP - 1, 'W');
  L.entry.right = TOP - 1;
  L.oak = { tx: C + 4, ty: TOP - 1 };
  L.digSpot = { tx: C + 9, ty: TOP - 1 };
  L.mapRow = TOP;
  b.need(L.digSpot.tx, L.digSpot.ty);
  b.keepOpen(C, TOP - 5, C + 8, TOP - 1);   // nad Starym Dębem bez półek (korona ma ok. 4 kafelki)
  // Ściana skalna: skalne występy i ziemne półki, nierówno
  b.ground();
  b.floors(1, 6, C - 2, 26, { tile: ['s', 's', 'o'] });
  b.floors(C, 6, C + 12, TOP - ROW);
  b.tidy();
  b.connectors({ stairChance: 0.5 });
  b.furnish({ trees: 2, treeMax: 7 });
  b.connect();
  b.populate({ decor: CLIFF_DECOR, decorChance: 1 });
  // Skalna ściana w tle (bez kolizji), z nierówną lewą krawędzią
  L.back = Array.from({ length: L.h }, (_, y) => {
    const edge = 5 + Math.round(3 * Math.sin(y / 5) + 2 * Math.sin(y / 1.7));
    return Array.from({ length: L.w }, (_, x) => y >= TOP - 2 && x >= edge && x < C);
  });
  b.item('kamien', ...b.far());
  L.exits = { left: 'las', right: 'przepasc' };
  L.sky = ['#79bde8', '#d7eef8'];
  return b.finish();
}

// ===== 6. Przepaść i kryjówka Kurta =====
// Most się zawalił: z obu krawędzi zostały kikuty kładek, środek za szeroki na skok. Na drugą stronę schodzi się
// drabiną na dno przepaści i wychodzi drabiną po drugiej stronie. Hak (zaczepy u góry) to tylko skrót górą.
function przepasc() {
  const b = builder('przepasc', 'Przepaść', 50, 24, 606);
  const { L, fill } = b;
  fill(0, 9, 5, 23, '#');
  fill(0, 0, 5, 2, 'B');
  fill(10, 1, 10, 2, 'B');
  fill(16, 1, 16, 2, 'B');
  fill(21, 1, 21, 2, 'B');
  fill(24, 9, 49, 23, '#');
  b.plat(7, 9, 9, '=');
  b.plat(20, 22, 9, '=');
  // Dno przepaści: drabiny przy obu ścianach
  b.ground();
  b.ladder(6, 9, 21);
  b.ladder(23, 9, 21);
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
