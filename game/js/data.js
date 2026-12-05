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

// Obszary, po których chodzą postacie
const MEADOW = { x0: 21, y0: 10, x1: 36, y1: 22 };   // łąka czarodziejskich istot
const VILLAGE = { x0: 3, y0: 16, x1: 20, y1: 22 };   // wioska
const SHOP_FRONT = { x0: 12, y0: 15, x1: 19, y1: 17 }; // pod sklepem

// ===== Rodzaje postaci =====
const MAGICAL = 'czarodziejska istota';
const CREATURE_TYPES = {
  duch: { name: 'Duch', icon: '👻', rodzaj: MAGICAL, motion: 'float', speed: 1.2, home: MEADOW, lines: [
    'Duch przenika przez ciebie. Zimno.',
    'Duch pyta, czy nie widziałeś jego drugiej skarpetki.',
    '„Buuu.” Bez przekonania.',
  ] },
  wampir: { name: 'Wampir', icon: '🧛', rodzaj: MAGICAL, motion: 'walk', speed: 1.5, home: MEADOW, lines: [
    'Wampir mruży oczy. Słońce mu nie służy.',
    '„Nie, dziękuję. Nie piję... wina.”',
    'Wampir pyta, czy masz czosnek. Ma nadzieję, że nie.',
  ] },
  wilkolak: { name: 'Wilkołak', icon: '🐺', rodzaj: MAGICAL, motion: 'walk', speed: 2.2, home: MEADOW, lines: [
    'Wilkołak drapie się za uchem. Nogą.',
    'Dziś nie ma pełni. Wilkołak jest raczej łagodny.',
    'Wilkołak obwąchuje twoje buty i kicha.',
  ] },
  poroniec: { name: 'Poroniec', icon: '👹', rodzaj: MAGICAL, motion: 'float', speed: 1.0, home: MEADOW, lines: [
    'Poroniec zawodzi cicho w trawie. Lepiej się nie przyglądać.',
    'Poroniec patrzy na ciebie. Długo.',
    'Coś chichocze i płacze naraz. Poroniec odpływa dalej.',
  ] },
  dynia: { name: 'Skacząca dynia', icon: '🎃', rodzaj: MAGICAL, motion: 'hop', speed: 1.8, home: MEADOW, lines: [
    'Dynia podskakuje w miejscu. Cieszy się, że cię widzi. Chyba.',
    'Skacząca dynia. Skacze. Nic więcej nie wiadomo.',
    'Z dyni dobiega chichot.',
  ] },
  zjeb: { name: 'Zjeb', icon: '🤪', rodzaj: null, motion: 'walk', speed: 1.6, home: VILLAGE, lines: [
    '„Ej, a wiesz, że jak się szybko kręcisz, to świat się kręci?”',
    'Zjeb liże kamień. Patrzy na ciebie. Liże dalej.',
    '„Byłem kiedyś na łące. Fajnie było.”',
  ] },
  menel: { name: 'Menel', icon: '🥴', rodzaj: null, motion: 'walk', speed: 0.6, home: SHOP_FRONT, lines: [
    '„Szefie, poratuj złotówką.”',
    'Menel opowiada, że kiedyś był muzykiem. Grał na garach.',
    '„Ja tu tylko stoję. Od dziewięćdziesiątego czwartego.”',
  ] },
  kibol: { name: 'Kibol', icon: '😤', rodzaj: null, motion: 'walk', speed: 1.8, home: VILLAGE, lines: [
    '„Ty, z jakiej dzielnicy jesteś?”',
    'Kibol śpiewa coś o wiosce. Fałszuje z pasją.',
    '„Zenek? Zenek jest nasz.”',
  ] },
  gejmer: { name: 'Gejmer', icon: '🤓', rodzaj: null, motion: 'walk', speed: 0.5, home: VILLAGE, lines: [
    '„Nie przeszkadzaj, mam rankeda.”',
    'Gejmer mówi, że grafika jest słaba. Nie wiadomo, o której grze mówi.',
    '„Ta wioska to typowy tutorial. Zaufaj mi.”',
  ] },
  mops: { name: 'Mops', icon: '🐶', rodzaj: null, motion: 'walk', speed: 1.4, home: VILLAGE, lines: [
    'Mops chrząka.',
    'Mops patrzy na ciebie wyłupiastymi oczami. Mops ocenia.',
    'Mops ma na obroży literkę K.',
  ] },
};
const CREATURE_SPAWNS = [
  ['duch', 24, 12], ['wampir', 30, 14], ['wilkolak', 27, 19], ['poroniec', 33, 20], ['dynia', 25, 16], ['dynia', 34, 12],
  ['zjeb', 4, 19], ['menel', 17, 16], ['kibol', 12, 20], ['gejmer', 19, 21], ['mops', 7, 19],
];

// ===== Przedmioty =====
const ITEMS = {
  galez:   { name: 'Gałęź', icon: '🌿', desc: 'Sucha, prosta gałęź. Przyda się do rzemiosła.' },
  gowno:   { name: 'Gówno', icon: '💩', desc: 'Pozostałość po czarodziejskiej istocie. Lekko się mieni. Lekko śmierdzi.' },
  gzg:     { name: 'Gówno z gównem', icon: '💩💩', desc: 'Synonim bylejakości. Jakość: tragiczna. Zrobione na odwal się, a jednak istnieje.' },
  kamien:  { name: 'Kamień', icon: '🌑', desc: 'Zwykły kamień. Twardy. Okrągławy.' },
  kij:     { name: 'Kij', icon: '🦯', desc: 'Dwie gałęzie związane trawą. Solidne jak polska budowlanka.' },
  lopata:  { name: 'Łopata', icon: '⛏️', desc: 'Technicznie to kilof. Ale kopie.' },
  rozdzka: { name: 'Różdżka bylejakości', icon: '✨', desc: 'Kij z gównem z gównem na czubku. Czaruje wyłącznie byle jak.' },
  mapa1:   { name: 'Połowa mapy', icon: '📜', desc: 'Lewa połowa jakiejś mapy. Prawej brakuje. Ktoś ją oderwał. Krzywo.' },
  mapa2:   { name: 'Druga połowa mapy', icon: '📃', desc: 'Prawa połowa mapy. Pachnie jabolem.' },
  jabol:   { name: 'Jabol', icon: '🍾', desc: 'Wino owocowe. Owoc nieznany.' },
  mapa:    { name: 'Mapa do Kurta', icon: '🗺️', desc: 'Pożółkła mapa, sklejona z dwóch połówek. W rogu ktoś napisał: „on żyje”.', usable: true },
};

// ===== Rzemiosło =====
const RECIPES = [
  { out: 'gzg',     needs: { gowno: 2 },          note: 'Dwa gówna. Połączone. Nie pytaj jak.' },
  { out: 'kij',     needs: { galez: 2 },          note: 'Podstawowe narzędzie cywilizacji.' },
  { out: 'lopata',  needs: { kij: 1, kamien: 1 }, note: 'Kij + kamień = łopata. Tak działa fizyka.' },
  { out: 'rozdzka', needs: { kij: 1, gzg: 1 },    note: 'Zaawansowane rzemiosło. Bardzo zaawansowane.' },
  { out: 'mapa',    needs: { mapa1: 1, mapa2: 1 }, note: 'Klej nie jest potrzebny. Wystarczy ślina.' },
];

// ===== Sklep Zenka =====
const SHOP = {
  buy:  [{ item: 'lopata', price: 100 }, { item: 'kamien', price: 15 }, { item: 'jabol', price: 50 }],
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
  const frogs = [[7, 27], [21, 28], [13, 31], [19, 24]].map(([x, y]) => ({ kind: 'frog', x, y, phase: rng() * 6, readyAt: 0 }));
  const creatures = CREATURE_SPAWNS.map(([type, x, y]) => ({
    kind: 'creature', type, x, y, home: CREATURE_TYPES[type].home,
    wait: rng() * 2, poop: 3 + rng() * 8, phase: rng() * 6, target: null, following: false,
  }));
  const entities = [...npcs, ...frogs, ...creatures];
  // Pozycje postaci to środki kafelków; dalej poruszają się swobodnie
  for (const e of entities) { clearUnder(e.x, e.y); e.x += 0.5; e.y += 0.5; }

  // Przedmioty na ziemi
  const items = new Map();
  const place = (x, y, id) => { clearUnder(x, y); items.set(x + ',' + y, id); };
  for (const [x, y] of [[3, 24], [24, 31], [6, 32], [19, 21], [33, 11], [28, 21]]) place(x, y, 'kamien');
  place(26, 15, 'gowno');
  place(31, 18, 'gowno');

  // Część drzew ma gałęzie
  const branchTrees = new Set();
  for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.TREE && rng() < 0.3) branchTrees.add(i);

  return { tiles, hidden, digSpot, entities, items, branchTrees, playerStart: { x: 10.5, y: 18.5 } };
}
