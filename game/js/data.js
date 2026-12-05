'use strict';

// ===== Stałe świata =====
const TILE = 32;
const MAP_W = 48;
const MAP_H = 36;

const T = {
  GRASS: 0, TREE: 1, WATER: 2, WALL: 3, PATH: 4, FLOWER: 5,
  OAK: 6, HIDDEN: 7, CABIN: 8, FIRE: 9, ROOF: 10, DOOR: 11,
};
const SOLID_TILES = new Set([T.TREE, T.WATER, T.WALL, T.OAK, T.HIDDEN, T.CABIN, T.FIRE, T.ROOF, T.DOOR]);

// Łąka, po której chodzą czarodziejskie istoty
const MEADOW = { x0: 21, y0: 10, x1: 36, y1: 22 };

// ===== Przedmioty =====
const ITEMS = {
  galez:   { name: 'Gałęź', icon: '🌿', desc: 'Sucha, prosta gałęź. Przyda się do rzemiosła.' },
  gowno:   { name: 'Gówno', icon: '💩', desc: 'Pozostałość po czarodziejskiej istocie. Lekko się mieni. Lekko śmierdzi.' },
  gzg:     { name: 'Gówno z gównem', icon: '💩💩', desc: 'Synonim bylejakości. Jakość: tragiczna. Zrobione na odwal się, a jednak istnieje.' },
  kamien:  { name: 'Kamień', icon: '🌑', desc: 'Zwykły kamień. Twardy. Okrągławy.' },
  kij:     { name: 'Kij', icon: '🦯', desc: 'Dwie gałęzie związane trawą. Solidne jak polska budowlanka.' },
  lopata:  { name: 'Łopata', icon: '⛏️', desc: 'Technicznie to kilof. Ale kopie.' },
  rozdzka: { name: 'Różdżka bylejakości', icon: '✨', desc: 'Kij z gównem z gównem na czubku. Czaruje wyłącznie byle jak.' },
  mapa:    { name: 'Mapa do Kurta', icon: '🗺️', desc: 'Pożółkła mapa. W rogu ktoś napisał: „on żyje”.', usable: true },
};

// ===== Rzemiosło =====
const RECIPES = [
  { out: 'gzg',     needs: { gowno: 2 },          note: 'Dwa gówna. Połączone. Nie pytaj jak.' },
  { out: 'kij',     needs: { galez: 2 },          note: 'Podstawowe narzędzie cywilizacji.' },
  { out: 'lopata',  needs: { kij: 1, kamien: 1 }, note: 'Kij + kamień = łopata. Tak działa fizyka.' },
  { out: 'rozdzka', needs: { kij: 1, gzg: 1 },    note: 'Zaawansowane rzemiosło. Bardzo zaawansowane.' },
];

// ===== Sklep Zenka =====
const SHOP = {
  buy:  [{ item: 'lopata', price: 100 }, { item: 'kamien', price: 15 }],
  sell: [{ item: 'gowno', price: 2 }, { item: 'galez', price: 3 }],
};

// ===== Generator świata =====
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function buildWorld(seed = 1994) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(MAP_W * MAP_H);
  const inb = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
  const set = (x, y, t) => { if (inb(x, y)) tiles[y * MAP_W + x] = t; };
  const rect = (x, y, w, h, t) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, t); };
  const scatter = (x, y, w, h, t, p) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (rng() < p) set(i, j, t); };

  scatter(0, 0, MAP_W, MAP_H, T.TREE, 0.06);   // rzadkie drzewa wszędzie
  scatter(2, 2, 28, 8, T.TREE, 0.3);           // północny las
  rect(37, 0, MAP_W - 37, MAP_H, T.TREE);      // gęsty las na wschodzie
  rect(2, 10, 19, 13, T.GRASS);                // wioska
  rect(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.GRASS); // łąka
  scatter(MEADOW.x0, MEADOW.y0, MEADOW.x1 - MEADOW.x0 + 1, MEADOW.y1 - MEADOW.y0 + 1, T.FLOWER, 0.08);

  // Staw
  rect(4, 22, 22, 12, T.GRASS);
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const dx = (x - 14) / 6, dy = (y - 27) / 3.5;
    if (dx * dx + dy * dy < 1) set(x, y, T.WATER);
  }

  // Polana ze Starym Dębem
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy <= 5) set(14 + dx, 5 + dy, T.GRASS);
  set(14, 5, T.OAK);
  const digSpot = { x: 15, y: 6 };

  // Ścieżki
  for (let y = 7; y <= 23; y++) set(10, y, T.PATH);
  for (let x = 10; x <= 13; x++) set(x, 7, T.PATH);
  for (let x = 2; x <= 36; x++) set(x, 17, T.PATH);

  // Kościół (Cap One) i sklep (Zenek)
  rect(4, 12, 5, 2, T.ROOF); rect(4, 14, 5, 1, T.WALL); set(6, 14, T.DOOR); set(6, 15, T.PATH); set(6, 16, T.PATH);
  rect(13, 12, 5, 2, T.ROOF); rect(13, 14, 5, 1, T.WALL); set(15, 14, T.DOOR); set(15, 15, T.PATH); set(15, 16, T.PATH);

  // Kryjówka Kurta
  rect(39, 3, 6, 6, T.GRASS);
  set(42, 4, T.CABIN);
  set(41, 6, T.FIRE);

  // Ukryta ścieżka (wygląda jak drzewa, dopóki nie przeczytasz mapy)
  const hidden = [];
  for (let x = 37; x <= 40; x++) hidden.push(15 * MAP_W + x);
  for (let y = 9; y <= 14; y++) hidden.push(y * MAP_W + 40);
  for (const i of hidden) tiles[i] = T.HIDDEN;

  // Granica świata
  rect(0, 0, MAP_W, 2, T.TREE); rect(0, MAP_H - 2, MAP_W, 2, T.TREE);
  rect(0, 0, 2, MAP_H, T.TREE); rect(MAP_W - 2, 0, 2, MAP_H, T.TREE);

  const clearUnder = (x, y) => { if (SOLID_TILES.has(tiles[y * MAP_W + x])) set(x, y, T.GRASS); };

  const npcs = [
    { kind: 'npc', id: 'capone', name: 'Cap One', icon: '🧙', x: 6, y: 15 },
    { kind: 'npc', id: 'capten', name: 'Cap Ten', icon: '💂', x: 6, y: 16 },
    { kind: 'npc', id: 'zenek', name: 'Zenek', icon: '🧔', x: 15, y: 15 },
    { kind: 'npc', id: 'halina', name: 'Babka Halina', icon: '👵', x: 9, y: 21 },
    { kind: 'npc', id: 'kurt', name: '???', icon: '👱', x: 43, y: 6 },
  ];
  const frogs = [[7, 27], [21, 28], [13, 31], [19, 24]].map(([x, y]) => ({ kind: 'frog', x, y, phase: rng() * 6 }));
  const istoty = [[24, 12], [30, 14], [27, 19], [33, 20]].map(([x, y]) => ({
    kind: 'istota', x, y, wait: rng() * 2, poop: 3 + rng() * 8, phase: rng() * 6,
  }));
  const entities = [...npcs, ...frogs, ...istoty];
  for (const e of entities) { e.fromX = e.x; e.fromY = e.y; e.t = 1; e.moving = false; clearUnder(e.x, e.y); }

  // Przedmioty na ziemi
  const items = new Map();
  const place = (x, y, id) => { clearUnder(x, y); items.set(x + ',' + y, id); };
  for (const [x, y] of [[3, 24], [24, 31], [6, 32], [19, 21], [33, 11], [28, 21]]) place(x, y, 'kamien');
  place(26, 15, 'gowno');
  place(31, 18, 'gowno');

  // Część drzew ma gałęzie
  const branchTrees = new Set();
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.TREE && rng() < 0.3) branchTrees.add(i);

  return { tiles, hidden, digSpot, entities, items, branchTrees, playerStart: { x: 10, y: 18 } };
}
