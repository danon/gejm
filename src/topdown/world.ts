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
  BRIDGE: 17,  // most nad rzeką
  GRAVE: 18,   // nagrobek na cmentarzyku
  STONE: 19,   // głaz w kamiennym kręgu
};
export type Tile = (typeof T)[keyof typeof T];
export const SOLID_TILES = new Set<number>([T.TREE, T.WATER, T.WALL, T.OAK, T.HIDDEN, T.CABIN, T.FIRE, T.ROOF, T.DOOR, T.FENCE, T.WELL, T.GRAVE, T.STONE]);

export interface Area { x0: number; y0: number; x1: number; y1: number }

// Obszary, po których chodzą postacie (nazwy jak w CHARACTER_TYPES[...].home)
export const AREAS: Record<string, Area> = {
  meadow:    { x0: 27, y0: 10, x1: 36, y1: 22 },  // łąka czarodziejskich istot, za rzeką
  village:   { x0: 3, y0: 14, x1: 20, y1: 23 },   // wioska (za płotem)
  shopFront: { x0: 12, y0: 13, x1: 19, y1: 16 },  // pod sklepem
  pond:      { x0: 6, y0: 25, x1: 16, y1: 25 },   // północny brzeg stawu
  forest:    { x0: 9, y0: 3, x1: 16, y1: 8 },     // okolice Starego Dębu
};
const MEADOW = AREAS.meadow;

// Babka Halina stoi na środku wioski, na placu; reszta obchodzi ją dookoła
export const HALINA_SPOT = { x: 12, y: 16 };
export const HALINA_CLEAR = 2.2;   // promień wolnego miejsca wokół niej (w kafelkach)

export const GOWNO_SPOTS: [number, number][] = [[34, 3], [35, 32], [3, 33], [20, 3]];

const SPAWNS: [string, number, number][] = [
  ['duch', 29, 12], ['wampir', 34, 11], ['wilkolak', 28, 19], ['poroniec', 35, 21], ['dynia', 30, 15], ['dynia', 35, 15],
  ['zjeb', 4, 21], ['menel', 17, 14], ['kibol', 6, 20], ['gejmer', 17, 23], ['mops', 8, 16],
  ['janusz', 9, 20], ['grazyna', 13, 19], ['seba', 7, 18], ['karyna', 16, 16], ['listonosz', 3, 18],
  ['wedkarz', 13, 25], ['grzybiarz', 10, 7],
];

// Rzeka płynie z północy na południe, lekko meandrując; ma dwa kafelki szerokości
export const riverX = (y: number): number => 24 + Math.round(Math.sin(y * 0.35) * 1.2);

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
  bestD?: number;   // najmniejsza odległość od celu do tej pory
  stuck?: number;   // ile sekund nie zbliża się do celu
}
export type Entity = NpcEntity | FrogEntity | CreatureEntity;
export interface GroundItem { id: ItemId; key?: string }
// Ozdoba rysowana na mapie (nie przeszkadza w chodzeniu): emoji w kafelku x, y
export interface Decor { icon: string; x: number; y: number; size: number }
// Budynek: dach (roofH rzędów), pod nim ściana; drzwi w dolnym rzędzie ściany
export type BuildingKind = 'church' | 'shop' | 'house' | 'blok';
export interface Building { kind: BuildingKind; x: number; y: number; w: number; h: number; roofH: number; door: { x: number; y: number } }
export interface Rect { x0: number; y0: number; x1: number; y1: number }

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
  buildings: Building[];
  pitch: Rect;                      // boisko (rysowane linie, chodzi się po nim normalnie)
  oak: { x: number; y: number };
  route: [number, number][];        // ukryta ścieżka na mapie skarbu (środki kafelków)
  camp: { x: number; y: number };   // kryjówka Kurta Cobaina (X na mapie)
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
  // Przejście (droga, ścieżka): nad wodą zamienia się w most
  const pave = (x: number, y: number, t: number) => set(x, y, tileAt(x, y) === T.WATER || tileAt(x, y) === T.BRIDGE ? T.BRIDGE : t);
  // Ścieżka w lesie: wycina drzewa po linii łamanej (najpierw w poziomie, potem w pionie — da się nią przejść)
  const trail = (pts: [number, number][]) => {
    for (let i = 1; i < pts.length; i++) {
      let [x, y] = pts[i - 1];
      const [x1, y1] = pts[i];
      while (x !== x1) { pave(x, y, T.GRASS); x += Math.sign(x1 - x); }
      while (y !== y1) { pave(x, y, T.GRASS); y += Math.sign(y1 - y); }
      pave(x, y, T.GRASS);
    }
  };
  const buildings: Building[] = [];
  const building = (kind: BuildingKind, x: number, y: number, w: number, h: number, roofH: number, doorX: number) => {
    rect(x, y, w, roofH, T.ROOF);
    rect(x, y + roofH, w, h - roofH, T.WALL);
    const door = { x: doorX, y: y + h - 1 };
    set(door.x, door.y, T.DOOR);
    buildings.push({ kind, x, y, w, h, roofH, door });
  };

  // ===== Lasy =====
  scatter(0, 0, MAP_W, MAP_H, T.TREE, 0.04);   // pojedyncze drzewa wszędzie
  scatter(2, 2, 35, 7, T.TREE, 0.55);          // gęsty las na północy
  scatter(2, 9, 35, 1, T.TREE, 0.25);          // skraj lasu
  rect(37, 0, MAP_W - 37, MAP_H, T.TREE);      // nieprzebyty las na wschodzie
  scatter(2, 31, 35, 3, T.TREE, 0.14);         // zarośla na południu

  // ===== Otwarte tereny: wioska, pas nad rzeką, łąka, okolice stawu, działki i pole =====
  rect(2, 9, 20, 16, T.GRASS);
  rect(21, 9, 3, 23, T.GRASS);
  rect(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.GRASS);
  scatter(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.FLOWER, 0.12);
  rect(3, 25, 20, 7, T.GRASS);
  rect(26, 23, 11, 9, T.GRASS);

  // ===== Polana ze Starym Dębem =====
  const oak = { x: 12, y: 5 };
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= 10) set(oak.x + dx, oak.y + dy, T.GRASS);
  set(oak.x, oak.y, T.OAK);
  const digSpot = { x: oak.x + 1, y: oak.y + 1 };

  // ===== Rzeka =====
  for (let y = 0; y < MAP_H; y++) { const x = riverX(y); set(x, y, T.WATER); set(x + 1, y, T.WATER); }

  // ===== Staw: nieregularny brzeg, piasek =====
  for (let y = 0; y < MAP_H; y++) for (let x = 2; x <= 20; x++) {
    const a = ((x - 9.5) / 5.5) ** 2 + ((y - 28.6) / 2.6) ** 2;
    const c = ((x - 14) / 2.6) ** 2 + ((y - 30) / 1.6) ** 2;
    if (a < 1 || c < 1) set(x, y, T.WATER);
  }
  for (let y = 24; y <= 33; y++) for (let x = 2; x <= 20; x++) {
    if (tileAt(x, y) === T.WATER) continue;
    const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
      .some(([dx, dy]) => tileAt(x + dx, y + dy) === T.WATER && x + dx < 21);
    if (nearWater) set(x, y, T.SAND);
  }

  // ===== Leśne ścieżki: od dębu na wschód (kładką przez rzekę) aż po róg okolicy; skrót na łąkę =====
  trail([[oak.x + 2, 5], [18, 5], [18, 3], [21, 3], [21, 5], [28, 5], [28, 3], [31, 3], [31, 4], [34, 4], [34, 3]]);
  trail([[30, 5], [30, 9]]);

  // ===== Drogi =====
  for (let x = 2; x <= 37; x++) pave(x, 17, T.PATH);    // główna droga przez most aż pod las
  for (let y = 7; y <= 25; y++) set(11, y, T.PATH);     // od dębu przez wieś nad staw
  for (let x = 11; x <= 13; x++) set(x, 7, T.PATH);
  rect(9, 15, 5, 4, T.PATH);                            // plac na środku wioski
  for (let y = 26; y <= 27; y++) set(11, y, T.PIER);    // pomost na końcu drogi

  // ===== Budynki =====
  building('church', 3, 10, 5, 3, 2, 5);
  for (let y = 13; y <= 16; y++) set(5, y, T.PATH);
  building('shop', 13, 10, 5, 3, 2, 15);
  for (let y = 13; y <= 14; y++) set(15, y, T.PATH);
  building('house', 14, 19, 4, 3, 2, 15);               // dom Haliny
  set(15, 22, T.PATH);
  building('blok', 18, 19, 3, 4, 1, 19);                // blok z wielkiej płyty
  set(19, 23, T.PATH);
  set(9, 15, T.WELL);

  // ===== Boisko (kibol trenuje doping) =====
  const pitch: Rect = { x0: 3, y0: 19, x1: 8, y1: 22 };
  rect(pitch.x0, pitch.y0, pitch.x1 - pitch.x0 + 1, pitch.y1 - pitch.y0 + 1, T.GRASS);
  deco('🥅', 3, 20.5, 18); deco('🥅', 8, 20.5, 18); deco('⚽', 5.5, 20.5, 12);

  // ===== Płot wokół wioski, z szerokimi bramami na drogach (po trzy kafelki) =====
  for (let x = 2; x <= 21; x++) { if (Math.abs(x - 11) > 1) { set(x, 9, T.FENCE); set(x, 24, T.FENCE); } }
  for (let y = 9; y <= 24; y++) if (Math.abs(y - 17) > 1) set(21, y, T.FENCE);

  // ===== Za rzeką: cmentarzyk, kamienny krąg Iluminaty, krąg grzybów =====
  for (const [x, y] of [[28, 11], [30, 11], [32, 11], [28, 13], [30, 13], [32, 13]]) set(x, y, T.GRAVE);
  deco('🕯️', 29, 12, 12); deco('💐', 31, 12, 14);
  const circle = { x: 32, y: 20 };
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + 0.3;
    set(circle.x + Math.round(Math.cos(a) * 2), circle.y + Math.round(Math.sin(a) * 2), T.STONE);
  }
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * Math.PI * 2;
    deco('🍄', 34 + Math.cos(a) * 1.6, 13.5 + Math.sin(a) * 1.3, 14);
  }

  // ===== Na południu: działki i pole ze strachem na wróble =====
  rect(16, 26, 2, 3, T.FIELD); rect(19, 26, 2, 3, T.FIELD);
  deco('🏠', 18, 30, 22); deco('🥕', 16.5, 29.2, 14); deco('🌽', 20.5, 29.2, 14);
  rect(28, 25, 8, 5, T.FIELD);
  deco('🧑‍🌾', 31, 27, 22);

  // ===== Ozdoby we wsi =====
  deco('🪑', 18, 15, 18);       // ławka alternatywki, przy przystanku
  deco('🚏', 20, 16, 20);
  deco('🏮', 8, 14, 16); deco('🏮', 14, 18, 16);
  deco('🚲', 18, 13, 20); deco('🗑️', 12, 14, 16);
  deco('🌻', 3, 14, 18); deco('🌻', 7, 14, 18); deco('🌻', 17, 22, 18);
  deco('🧺', 13, 23, 16);
  deco('🍄', 19, 6, 14); deco('🍄', 33, 5, 14);
  // Trzciny przy stawie i rzece
  for (let i = 0; i < tiles.length; i++) {
    const x = i % MAP_W, y = Math.floor(i / MAP_W);
    if (tiles[i] === T.SAND && rng() < 0.16) deco('🌾', x, y, 16);
    const nearRiver = y > 9 && y < 33 && (x === riverX(y) - 1 || x === riverX(y) + 2);
    if (nearRiver && tiles[i] === T.GRASS && rng() < 0.2) deco('🌾', x, y, 16);
  }

  // Kryjówka Kurta
  rect(39, 3, 6, 6, T.GRASS);
  set(42, 4, T.CABIN);
  set(41, 6, T.FIRE);
  const camp = { x: 43, y: 6 };

  // Ukryta ścieżka (wygląda jak drzewa, dopóki nie przeczytasz mapy)
  const hidden: number[] = [];
  for (let x = 37; x <= 40; x++) hidden.push(15 * MAP_W + x);
  for (let y = 9; y <= 14; y++) hidden.push(y * MAP_W + 40);
  for (const i of hidden) tiles[i] = T.HIDDEN;
  const route: [number, number][] = [[36, 15.5], [40.5, 15.5], [40.5, 7]];

  // Granica świata
  rect(0, 0, MAP_W, 2, T.TREE); rect(0, MAP_H - 2, MAP_W, 2, T.TREE);
  rect(0, 0, 2, MAP_H, T.TREE); rect(MAP_W - 2, 0, 2, MAP_H, T.TREE);

  const clearUnder = (x: number, y: number) => { if (SOLID_TILES.has(tiles[y * MAP_W + x])) set(x, y, T.GRASS); };

  const npcs: NpcEntity[] = [
    { kind: 'npc', id: 'capone', x: 5, y: 14, phase: 0 },
    { kind: 'npc', id: 'capten', x: 7.3, y: 15.5, phase: 0 },
    { kind: 'npc', id: 'zabka', x: 15, y: 14, phase: 0 },
    { kind: 'npc', id: 'foliarz', x: 22, y: 12, phase: 0 },
    { kind: 'npc', id: 'iluminata', x: circle.x, y: circle.y, phase: 0 },
    { kind: 'npc', id: 'halina', x: HALINA_SPOT.x, y: HALINA_SPOT.y, phase: 0 },
    { kind: 'npc', id: 'alternatywka', x: 19, y: 15, phase: 0 },
    { kind: 'npc', id: 'kurt', x: 43, y: 6, phase: 0 },
  ];
  // Żaby siedzą na uboczu, z dala od wioski i od siebie — nie da się na nie trafić przypadkiem
  const frogs = [[3, 29], [33, 31], [36, 24], [21, 33]].map(([x, y]): FrogEntity => ({ kind: 'frog', x, y, phase: rng() * 6, readyAt: 0 }));
  const creatures = SPAWNS.map(([type, x, y]): CreatureEntity => ({
    kind: 'creature', type, x, y, wait: rng() * 2, phase: rng() * 6, target: null,
  }));
  const entities: Entity[] = [...npcs, ...frogs, ...creatures];
  // Pozycje postaci to środki kafelków; dalej poruszają się swobodnie
  for (const e of entities) { clearUnder(e.x, e.y); e.x += 0.5; e.y += 0.5; }

  // Przedmioty na ziemi: 'x,y' → { id, key }. key łączy przedmiot z jego odpowiednikiem w platformówce.
  const items = new Map<string, GroundItem>();
  const place = (x: number, y: number, id: ItemId, key?: string) => { clearUnder(x, y); items.set(x + ',' + y, { id, key }); };
  for (const [x, y] of [[3, 26], [29, 31], [7, 33], [20, 23], [35, 11], [27, 22]]) place(x, y, 'kamien');
  // Gówna leżą na uboczu, w rogach okolicy — z dala od wioski i ścieżek
  GOWNO_SPOTS.forEach(([x, y], i) => place(x, y, 'gowno', `gowno${i + 1}`));
  place(12, 8, 'lina', 'lina');      // przy ścieżce do Starego Dębu
  place(36, 33, 'galez', 'galez');   // jedyna gałąź w grze, w zakamarku przy granicy świata

  // W niektórych drzewach siedzi fajny kij, w innych zwykły patyk
  const branchTrees = new Set<number>(), stickTrees = new Set<number>();
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] !== T.TREE) continue;
    const r = rng();
    if (r < 0.08) branchTrees.add(i);
    else if (r < 0.18) stickTrees.add(i);
  }

  return { tiles, hidden, digSpot, entities, items, branchTrees, stickTrees, decor, buildings, pitch, oak, route, camp, playerStart: { x: HALINA_SPOT.x + 0.5, y: HALINA_SPOT.y + 2.3 } };   // tuż przy babce Halinie, od niej zaczyna się zadanie
}
