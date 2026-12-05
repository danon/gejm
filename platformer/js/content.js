'use strict';

// ===== Stałe =====
const TILE = 32;
const LEVEL_W = 170;
const LEVEL_H = 24;

// Znaki kafelków:
//  ' ' powietrze      '#' ziemia          'B' skała           'W' fałszywa skała (znika po przeczytaniu mapy)
//  '=' kładka (przenikalna od dołu)       'p' liść lilii      'L' liście (przenikalne od dołu)
//  'H' drabina        'I' pień (można się wspinać)            '~' woda
//  '/' schody w górę w prawo              '\' schody w górę w lewo        '%' wypełnienie pod schodami
//  dekoracje (bez kolizji): 'w' ściana domu, '^' dach, 'd' drzwi, '1' znak kościoła, '2' znak sklepu, '*' kwiat
const SOLID = new Set(['#', 'B', 'W']);
const ONE_WAY = new Set(['=', 'p', 'L']);
const CLIMB = new Set(['H', 'I']);
const SLOPES = new Set(['/', '\\']);
const HOOKABLE = new Set(['#', 'B', 'W', 'L', '=']);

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

const RECIPES = [
  { out: 'gzg',     needs: { gowno: 2 },          note: 'Dwa gówna. Połączone. Nie pytaj jak.' },
  { out: 'kij',     needs: { galez: 2 },          note: 'Podstawowe narzędzie cywilizacji.' },
  { out: 'lopata',  needs: { kij: 1, kamien: 1 }, note: 'Kij + kamień = łopata. Tak działa fizyka.' },
  { out: 'rozdzka', needs: { kij: 1, gzg: 1 },    note: 'Zaawansowane rzemiosło. Bardzo zaawansowane.' },
];

const SHOP = {
  buy:  [{ item: 'lopata', price: 100 }, { item: 'kamien', price: 15 }],
  sell: [{ item: 'gowno', price: 2 }, { item: 'galez', price: 3 }],
};

// ===== Rodzaje postaci (jak w wersji z góry) =====
// home: zakres kafelków X, po którym postać się porusza
// motion: walk — chodzi po ziemi, float — unosi się w powietrzu, hop — skacze
const MEADOW = [63, 88];
const VILLAGE = [2, 33];
const SHOP_FRONT = [19, 29];
const MAGICAL = 'czarodziejska istota';
const CREATURE_TYPES = {
  duch: { name: 'Duch', icon: '👻', rodzaj: MAGICAL, motion: 'float', speed: 40, home: MEADOW, lines: [
    'Duch przenika przez ciebie. Zimno.',
    'Duch pyta, czy nie widziałeś jego drugiej skarpetki.',
    '„Buuu.” Bez przekonania.',
  ] },
  wampir: { name: 'Wampir', icon: '🧛', rodzaj: MAGICAL, motion: 'walk', speed: 50, home: MEADOW, lines: [
    'Wampir mruży oczy. Słońce mu nie służy.',
    '„Nie, dziękuję. Nie piję... wina.”',
    'Wampir pyta, czy masz czosnek. Ma nadzieję, że nie.',
  ] },
  wilkolak: { name: 'Wilkołak', icon: '🐺', rodzaj: MAGICAL, motion: 'walk', speed: 75, home: MEADOW, lines: [
    'Wilkołak drapie się za uchem. Nogą.',
    'Dziś nie ma pełni. Wilkołak jest raczej łagodny.',
    'Wilkołak obwąchuje twoje buty i kicha.',
  ] },
  poroniec: { name: 'Poroniec', icon: '👹', rodzaj: MAGICAL, motion: 'float', speed: 30, home: MEADOW, lines: [
    'Poroniec zawodzi cicho w trawie. Lepiej się nie przyglądać.',
    'Poroniec patrzy na ciebie. Długo.',
    'Coś chichocze i płacze naraz. Poroniec odpływa dalej.',
  ] },
  dynia: { name: 'Skacząca dynia', icon: '🎃', rodzaj: MAGICAL, motion: 'hop', speed: 60, home: MEADOW, lines: [
    'Dynia podskakuje w miejscu. Cieszy się, że cię widzi. Chyba.',
    'Skacząca dynia. Skacze. Nic więcej nie wiadomo.',
    'Z dyni dobiega chichot.',
  ] },
  zjeb: { name: 'Zjeb', icon: '🤪', rodzaj: null, motion: 'walk', speed: 55, home: VILLAGE, lines: [
    '„Ej, a wiesz, że jak się szybko kręcisz, to świat się kręci?”',
    'Zjeb liże kamień. Patrzy na ciebie. Liże dalej.',
    '„Byłem kiedyś na łące. Fajnie było.”',
  ] },
  menel: { name: 'Menel', icon: '🥴', extra: '🍾', rodzaj: null, motion: 'walk', speed: 20, home: SHOP_FRONT, lines: [
    '„Szefie, poratuj złotówką.”',
    'Menel opowiada, że kiedyś był muzykiem. Grał na garach.',
    '„Ja tu tylko stoję. Od dziewięćdziesiątego czwartego.”',
  ] },
  kibol: { name: 'Kibol', icon: '😤', extra: '⚽', rodzaj: null, motion: 'walk', speed: 60, home: VILLAGE, lines: [
    '„Ty, z jakiej dzielnicy jesteś?”',
    'Kibol śpiewa coś o wiosce. Fałszuje z pasją.',
    '„Zenek? Zenek jest nasz.”',
  ] },
  gejmer: { name: 'Gejmer', icon: '🤓', extra: '🎮', rodzaj: null, motion: 'walk', speed: 15, home: VILLAGE, lines: [
    '„Nie przeszkadzaj, mam rankeda.”',
    'Gejmer mówi, że grafika jest słaba. Nie wiadomo, o której grze mówi.',
    '„Ta wioska to typowy tutorial. Zaufaj mi.”',
  ] },
  mops: { name: 'Mops', icon: '🐶', rodzaj: null, motion: 'walk', speed: 45, home: VILLAGE, lines: [
    'Mops chrząka.',
    'Mops patrzy na ciebie wyłupiastymi oczami. Mops ocenia.',
    'Mops ma na obroży literkę K.',
  ] },
};
const CREATURE_SPAWNS = [
  ['duch', 67, 17], ['wampir', 72, 20], ['wilkolak', 78, 20], ['poroniec', 84, 18], ['dynia', 65, 20], ['dynia', 86, 20],
  ['zjeb', 13, 20], ['menel', 26, 20], ['kibol', 18, 20], ['gejmer', 30, 20], ['mops', 15, 20],
];

// ===== Poziom =====
function buildLevel() {
  const g = Array.from({ length: LEVEL_H }, () => Array(LEVEL_W).fill(' '));
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < LEVEL_W && y < LEVEL_H) g[y][x] = c; };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };

  const entities = [];
  const items = [];
  // Pozycje w kafelkach; postać stoi na dole kafelka (feet = (ty + 1) * TILE), chyba że podano feet
  const npc = (id, name, icon, tx, ty) => entities.push({ kind: 'npc', id, name, icon, tx, ty });
  const item = (id, tx, ty) => items.push({ id, tx, ty });

  const tree = (x, ground, top, branch) => {
    fill(x - 2, top, x + 2, top, 'L');
    fill(x - 3, top + 1, x + 3, top + 1, 'L');
    fill(x - 2, top + 2, x + 2, top + 2, 'L');
    for (let y = top + 2; y < ground; y++) put(x, y, 'I');
    if (branch) item('galez', x, top + 1);
  };
  const ladder = (x, y0, y1) => fill(x, y0, x, y1, 'H');
  // Schody w górę w prawo: zaczynają się na podłodze `floor`, wznoszą o n kafelków
  const stairsUp = (x, floor, n) => {
    for (let i = 0; i < n; i++) { put(x + i, floor - 1 - i, '/'); fill(x + i, floor - i, x + i, floor - 1, '%'); }
  };
  // Schody w dół w prawo: zaczynają się na wysokości `top`, schodzą o n kafelków
  const stairsDown = (x, top, n) => {
    for (let i = 0; i < n; i++) { put(x + i, top + i, '\\'); fill(x + i, top + i + 1, x + i, top + n - 1, '%'); }
  };
  const building = (x0, x1, roofTop, sign, signX, doorX) => {
    fill(x0 + 1, roofTop, x1 - 1, roofTop, '^');
    fill(x0, roofTop + 1, x1, roofTop + 1, '^');
    fill(x0, roofTop + 2, x1, 20, 'w');
    put(signX, roofTop, sign);
    fill(doorX, 19, doorX, 20, 'd');
  };

  // Podłoże i granice
  fill(0, 21, LEVEL_W - 1, 23, '#');
  fill(0, 0, 0, 23, 'B');
  fill(LEVEL_W - 1, 0, LEVEL_W - 1, 23, 'B');

  // --- Wioska (x 1–49) ---
  building(4, 14, 13, '1', 9, 9);
  building(20, 28, 14, '2', 24, 24);
  npc('capten', 'Cap Ten', '💂', 7, 20);
  npc('capone', 'Cap One', '🧙', 11, 20);
  npc('halina', 'Babka Halina', '👵', 17, 20);
  npc('zenek', 'Zenek', '🧔', 22, 20);
  item('kamien', 31, 20);
  tree(36, 21, 10, true);
  tree(45, 21, 17, true);

  // --- Wzniesienie ze schodami (x 50–61) ---
  stairsUp(50, 21, 3);
  fill(53, 18, 58, 20, '#');
  stairsDown(59, 18, 3);
  fill(54, 15, 57, 15, '=');
  item('galez', 56, 14);

  // --- Łąka (x 62–88) ---
  tree(70, 21, 13, true);
  ladder(80, 15, 20);
  fill(76, 15, 79, 15, '=');
  fill(81, 15, 83, 15, '=');
  item('kamien', 82, 14);
  for (const x of [64, 67, 73, 77, 84, 87]) put(x, 20, '*');
  for (const [type, tx, ty] of CREATURE_SPAWNS) entities.push({ kind: 'creature', type, tx, ty });
  item('gowno', 75, 20);

  // --- Staw (x 89–108) ---
  fill(91, 21, 106, 22, '~');
  for (const x of [95, 96, 101, 102]) put(x, 20, 'p');
  item('kamien', 99, 22);
  const PAD_FEET = 20 * TILE + 26;
  entities.push({ kind: 'frog', tx: 89, ty: 20 });
  entities.push({ kind: 'frog', tx: 95.5, ty: 20, feet: PAD_FEET });
  entities.push({ kind: 'frog', tx: 101.5, ty: 20, feet: PAD_FEET });
  entities.push({ kind: 'frog', tx: 108, ty: 20 });

  // --- Klif ze Starym Dębem (x 109–131) ---
  fill(112, 9, 131, 23, '#');
  ladder(111, 9, 20);
  const oak = { tx: 117, ty: 8 };
  const digSpot = { tx: 121, ty: 8 };
  fill(126, 0, 131, 2, 'B');      // sklepienie nad fałszywą ścianą
  fill(128, 3, 129, 8, 'W');      // fałszywa skała

  // --- Przepaść (x 132–149): tylko z hakiem ---
  fill(132, 0, 149, 23, ' ');
  fill(136, 1, 136, 2, 'B');
  fill(142, 1, 142, 2, 'B');
  fill(147, 1, 147, 2, 'B');
  fill(140, 11, 141, 11, 'B');    // półka do odpoczynku

  // --- Kryjówka Kurta (x 150–168) ---
  fill(150, 9, LEVEL_W - 2, 23, '#');
  const cabin = { tx: 161, ty: 8 };
  const fire = { tx: 156, ty: 8 };
  npc('kurt', '???', '👱', 158, 8);

  return {
    grid: g, entities, items, digSpot, oak, cabin, fire,
    playerStart: { tx: 2, ty: 20 },
  };
}
