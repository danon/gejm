// Świat w wersji z góry: kafelki, obszary i rozmieszczenie postaci.
import type { ItemId } from '../shared/items';

export const TILE = 32;
export const MAP_W = 48;
export const MAP_H = 36;

export const T = {
  GRASS: 0, TREE: 1, WATER: 2, WALL: 3, PATH: 4, FLOWER: 5,
  OAK: 6, HIDDEN: 7, CABIN: 8, FIRE: 9, ROOF: 10, DOOR: 11,
  SAND: 12,    // piaszczysty brzeg stawu
  PIER: 13,    // drewniany pomost nad wodą
  FIELD: 14,   // pole z rzędami upraw
  FENCE: 15,   // płot wokół wioski
  WELL: 16,    // studnia na placu
};
export type Tile = (typeof T)[keyof typeof T];
export const SOLID_TILES = new Set<number>([T.TREE, T.WATER, T.WALL, T.OAK, T.HIDDEN, T.CABIN, T.FIRE, T.ROOF, T.DOOR, T.FENCE, T.WELL]);

export interface Area { x0: number; y0: number; x1: number; y1: number }

// Obszary, po których chodzą postacie (nazwy jak w CHARACTER_TYPES[...].home)
export const AREAS: Record<string, Area> = {
  meadow:    { x0: 21, y0: 10, x1: 36, y1: 22 },  // łąka czarodziejskich istot
  village:   { x0: 3, y0: 16, x1: 19, y1: 22 },   // wioska (za płotem)
  shopFront: { x0: 12, y0: 15, x1: 19, y1: 17 },  // pod sklepem
  pond:      { x0: 5, y0: 31, x1: 22, y1: 32 },   // południowy brzeg stawu
  forest:    { x0: 10, y0: 6, x1: 17, y1: 8 },    // okolice Starego Dębu
};
const MEADOW = AREAS.meadow;

export const GOWNO_SPOTS: [number, number][] = [[34, 3], [35, 32], [3, 33], [20, 3]];

const SPAWNS: [string, number, number][] = [
  ['duch', 24, 12], ['wampir', 30, 14], ['wilkolak', 27, 19], ['poroniec', 33, 20], ['dynia', 25, 16], ['dynia', 34, 12],
  ['zjeb', 4, 19], ['menel', 17, 16], ['kibol', 12, 20], ['gejmer', 15, 22], ['mops', 7, 19],
  ['janusz', 5, 21], ['grazyna', 14, 21], ['seba', 12, 18], ['karyna', 16, 20], ['listonosz', 3, 18],
  ['wedkarz', 12, 31], ['grzybiarz', 12, 7],
];

// ===== Generator świata =====
export function mulberry32(a: number): () => number {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Ciało w świecie (pozycja w kafelkach, środek) i to, czego potrzeba do rysowania
export interface Body {
  x: number; y: number;
  phase: number;
  face?: number;          // 1 w prawo, -1 w lewo
  walking?: boolean;
  side?: boolean; back?: boolean;
}
export interface NpcEntity extends Body { kind: 'npc'; id: string }
export interface FrogEntity extends Body { kind: 'frog'; readyAt: number; offered?: boolean }
export interface CreatureEntity extends Body {
  kind: 'creature'; type: string;
  wait: number;
  target: { x: number; y: number } | null;
}
export type Entity = NpcEntity | FrogEntity | CreatureEntity;
export interface GroundItem { id: ItemId; key?: string }
// Ozdoba rysowana na mapie (nie przeszkadza w chodzeniu): emoji w kafelku x, y
export interface Decor { icon: string; x: number; y: number; size: number }

export interface TopdownWorld {
  tiles: Uint8Array;
  hidden: number[];                 // ukryta ścieżka (indeksy kafelków)
  digSpot: { x: number; y: number };
  entities: Entity[];
  items: Map<string, GroundItem>;   // 'x,y' → przedmiot
  branchTrees: Set<number>;         // drzewa z fajnym kijem
  stickTrees: Set<number>;          // drzewa z patykiem
  playerStart: { x: number; y: number };
  decor: Decor[];
  revealed?: boolean;               // ukryta ścieżka już odsłonięta
}

export function buildWorld(seed = 1994): TopdownWorld {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(MAP_W * MAP_H);
  const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
  const set = (x: number, y: number, t: number) => { if (inb(x, y)) tiles[y * MAP_W + x] = t; };
  const rect = (x: number, y: number, w: number, h: number, t: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); };
  const scatter = (x: number, y: number, w: number, h: number, t: number, p: number) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (rng() < p) set(i, j, t); };

  const tileAt = (x: number, y: number) => (inb(x, y) ? tiles[y * MAP_W + x] : T.TREE);
  const decor: Decor[] = [];
  const deco = (icon: string, x: number, y: number, size = 20) => decor.push({ icon, x, y, size });
  // Ścieżka w lesie: wycina drzewa po linii łamanej (najpierw w poziomie, potem w pionie — da się nią przejść)
  const trail = (pts: [number, number][]) => {
    for (let i = 1; i < pts.length; i++) {
      let [x, y] = pts[i - 1];
      const [x1, y1] = pts[i];
      while (x !== x1) { set(x, y, T.GRASS); x += Math.sign(x1 - x); }
      while (y !== y1) { set(x, y, T.GRASS); y += Math.sign(y1 - y); }
      set(x, y, T.GRASS);
    }
  };

  // ===== Lasy =====
  scatter(0, 0, MAP_W, MAP_H, T.TREE, 0.04);   // pojedyncze drzewa wszędzie
  scatter(2, 2, 35, 7, T.TREE, 0.5);           // gęsty las na północy
  scatter(2, 9, 35, 1, T.TREE, 0.2);           // skraj lasu
  rect(37, 0, MAP_W - 37, MAP_H, T.TREE);      // nieprzebyty las na wschodzie
  scatter(2, 30, 35, 4, T.TREE, 0.12);         // zarośla na południu

  // ===== Wioska (za płotem), łąka, okolice stawu i pole =====
  rect(2, 10, 19, 13, T.GRASS);
  rect(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.GRASS);
  scatter(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.FLOWER, 0.14);
  rect(4, 22, 22, 10, T.GRASS);
  rect(23, 23, 14, 8, T.GRASS);

  // Polana ze Starym Dębem i ścieżki przez las: do dębu i dalej w głąb, aż po rogi okolicy
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) set(14 + dx, 6 + dy, T.GRASS);
  set(14, 5, T.OAK);
  const digSpot = { x: 15, y: 6 };
  trail([[16, 5], [18, 5], [18, 3], [22, 3], [22, 4], [27, 4], [27, 3], [31, 3], [31, 4], [34, 4], [34, 3]]);
  trail([[24, 4], [24, 8], [26, 8], [26, 9]]);    // skrót z lasu na łąkę

  // ===== Staw: nieregularny brzeg, piasek, pomost =====
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const a = ((x - 13) / 6) ** 2 + ((y - 26.8) / 3.3) ** 2;
    const b = ((x - 18) / 3.2) ** 2 + ((y - 28.3) / 2.2) ** 2;
    if (a < 1 || b < 1) set(x, y, T.WATER);
  }
  for (let y = 21; y <= 32; y++) for (let x = 4; x <= 23; x++) {
    if (tileAt(x, y) === T.WATER) continue;
    const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => tileAt(x + dx, y + dy) === T.WATER);
    if (nearWater) set(x, y, T.SAND);
  }
  for (let y = 28; y <= 30; y++) set(16, y, T.PIER);   // pomost wędkarzy od południowego brzegu

  // ===== Pole za łąką: rzędy upraw i strach na wróble =====
  rect(24, 25, 10, 5, T.FIELD);
  deco('🧑‍🌾', 28, 27, 22);

  // ===== Drogi =====
  for (let y = 7; y <= 23; y++) set(10, y, T.PATH);
  for (let x = 10; x <= 13; x++) set(x, 7, T.PATH);
  for (let x = 2; x <= 36; x++) set(x, 17, T.PATH);
  rect(8, 16, 5, 3, T.PATH);                     // plac na środku wioski

  // ===== Budynki: kościół (Cap One) i Żabka =====
  rect(4, 12, 5, 2, T.ROOF); rect(4, 14, 5, 1, T.WALL); set(6, 14, T.DOOR); set(6, 15, T.PATH); set(6, 16, T.PATH);
  rect(13, 12, 5, 2, T.ROOF); rect(13, 14, 5, 1, T.WALL); set(15, 14, T.DOOR); set(15, 15, T.PATH); set(15, 16, T.PATH);
  set(11, 15, T.WELL);

  // ===== Płot wokół wioski, z przejściami na drogach =====
  for (let x = 2; x <= 20; x++) { if (x !== 10) set(x, 10, T.FENCE); if (x !== 10) set(x, 23, T.FENCE); }
  for (let y = 10; y <= 23; y++) if (y !== 17) set(20, y, T.FENCE);

  // ===== Ozdoby =====
  deco('🪑', 19, 21, 18);       // ławka alternatywki
  deco('🏮', 8, 15, 16); deco('🏮', 13, 19, 16);
  deco('🚲', 17, 15, 20); deco('🗑️', 12, 15, 16);
  deco('🌻', 3, 15, 18); deco('🌻', 9, 13, 18); deco('🌻', 18, 13, 18);
  deco('🧺', 4, 21, 16); deco('🪧', 21, 18, 20);
  // Czarodziejski krąg grzybów na łące
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    deco('🍄', 29 + Math.cos(a) * 2.2, 15.5 + Math.sin(a) * 1.8, 14);
  }
  // Trzciny przy brzegu i kamienie na łące
  for (let i = 0; i < tiles.length; i++) {
    const x = i % MAP_W, y = Math.floor(i / MAP_W);
    if (tiles[i] === T.SAND && rng() < 0.18) deco('🌾', x, y, 16);
    if (tiles[i] === T.FLOWER || tiles[i] === T.GRASS) { if (x > 21 && x < 36 && y > 10 && y < 22 && rng() < 0.015) deco('🪨', x, y, 12); }
  }

  // Kryjówka Kurta
  rect(39, 3, 6, 6, T.GRASS);
  set(42, 4, T.CABIN);
  set(41, 6, T.FIRE);

  // Ukryta ścieżka (wygląda jak drzewa, dopóki nie przeczytasz mapy)
  const hidden: number[] = [];
  for (let x = 37; x <= 40; x++) hidden.push(15 * MAP_W + x);
  for (let y = 9; y <= 14; y++) hidden.push(y * MAP_W + 40);
  for (const i of hidden) tiles[i] = T.HIDDEN;

  // Granica świata
  rect(0, 0, MAP_W, 2, T.TREE); rect(0, MAP_H - 2, MAP_W, 2, T.TREE);
  rect(0, 0, 2, MAP_H, T.TREE); rect(MAP_W - 2, 0, 2, MAP_H, T.TREE);

  const clearUnder = (x: number, y: number) => { if (SOLID_TILES.has(tiles[y * MAP_W + x])) set(x, y, T.GRASS); };

  const npcs: NpcEntity[] = [
    { kind: 'npc', id: 'capone', x: 6, y: 15, phase: 0 },
    { kind: 'npc', id: 'capten', x: 8.3, y: 16.5, phase: 0 },
    { kind: 'npc', id: 'zabka', x: 15, y: 15, phase: 0 },
    { kind: 'npc', id: 'foliarz', x: 22, y: 16, phase: 0 },
    { kind: 'npc', id: 'iluminata', x: 30, y: 9, phase: 0 },
    { kind: 'npc', id: 'halina', x: 9, y: 21, phase: 0 },
    { kind: 'npc', id: 'alternatywka', x: 19, y: 20, phase: 0 },
    { kind: 'npc', id: 'kurt', x: 43, y: 6, phase: 0 },
  ];
  // Żaby siedzą na uboczu, z dala od wioski i od siebie — nie da się na nie trafić przypadkiem
  const frogs = [[3, 29], [33, 31], [35, 25], [24, 33]].map(([x, y]): FrogEntity => ({ kind: 'frog', x, y, phase: rng() * 6, readyAt: 0 }));
  const creatures = SPAWNS.map(([type, x, y]): CreatureEntity => ({
    kind: 'creature', type, x, y, wait: rng() * 2, phase: rng() * 6, target: null,
  }));
  const entities: Entity[] = [...npcs, ...frogs, ...creatures];
  // Pozycje postaci to środki kafelków; dalej poruszają się swobodnie
  for (const e of entities) { clearUnder(e.x, e.y); e.x += 0.5; e.y += 0.5; }

  // Przedmioty na ziemi: 'x,y' → { id, key }. key łączy przedmiot z jego odpowiednikiem w platformówce.
  const items = new Map<string, GroundItem>();
  const place = (x: number, y: number, id: ItemId, key?: string) => { clearUnder(x, y); items.set(x + ',' + y, { id, key }); };
  for (const [x, y] of [[3, 24], [24, 31], [6, 32], [19, 21], [33, 11], [28, 21]]) place(x, y, 'kamien');
  // Gówna leżą na uboczu, w rogach okolicy — z dala od wioski i ścieżek
  GOWNO_SPOTS.forEach(([x, y], i) => place(x, y, 'gowno', `gowno${i + 1}`));
  place(11, 8, 'lina', 'lina');      // przy ścieżce do Starego Dębu
  place(36, 33, 'galez', 'galez');   // jedyna gałąź w grze, w zakamarku przy granicy świata

  // W niektórych drzewach siedzi fajny kij, w innych zwykły patyk
  const branchTrees = new Set<number>(), stickTrees = new Set<number>();
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== T.TREE) continue;
    const r = rng();
    if (r < 0.08) branchTrees.add(i);
    else if (r < 0.18) stickTrees.add(i);
  }

  return { tiles, hidden, digSpot, entities, items, branchTrees, stickTrees, decor, playerStart: { x: 10.5, y: 18.5 } };
}
