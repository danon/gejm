// Poziomy platformówki. Każdy poziom to osobna plansza; wychodzisz krawędzią do sąsiedniej.
//
// Znaki kafelków:
//  ' ' powietrze      '#' ziemia          'B' skała           'W' fałszywa skała (znika po przeczytaniu mapy)
//  '=' kładka (przenikalna od dołu)       'p' liść lilii      'L' liście (przenikalne od dołu)
//  'H' drabina        'I' pień (można się wspinać)            '~' woda
//  '/' schody w górę w prawo              '\' schody w górę w lewo        '%' wypełnienie pod schodami
//  'r' szczyt dachu (przenikalny od dołu, można po nim chodzić); '1' / '2' — znak kościoła / sklepu na szczycie dachu
//  dekoracje (bez kolizji): 'w' ściana domu, '^' dach, 'd' drzwi, '*' kwiat

export const TILE = 32;
export const LEVEL_H = 24;
export const SOLID = new Set(['#', 'B', 'W']);
export const ONE_WAY = new Set(['=', 'p', 'L', 'r', '1', '2']);
export const CLIMB = new Set(['H', 'I']);
export const SLOPES = new Set(['/', '\\']);
export const HOOKABLE = new Set(['#', 'B', 'W', 'L', '=', 'r', '1', '2']);
export const PAD_FEET_OFFSET = 26; // stopy na liściu lilii (od góry kafelka)

// Pomocnik do budowania jednego poziomu
function builder(id, name, w) {
  const g = Array.from({ length: LEVEL_H }, () => Array(w).fill(' '));
  const L = {
    id, name, w, grid: g, entities: [], items: [], decor: [], areas: {}, exits: {}, entry: {},
    sky: ['#7ec8f0', '#cfeefa'], hills: ['#a8d5a2', '#8cc084'],
  };
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < LEVEL_H) g[y][x] = c; };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
  const b = {
    L, put, fill,
    // Pozycje w kafelkach; postać stoi na dole kafelka (stopy = (ty + 1) * TILE), chyba że podano feet
    npc: (id, tx, ty = 20) => L.entities.push({ kind: 'npc', id, tx, ty }),
    creature: (type, tx, ty = 20) => L.entities.push({ kind: 'creature', type, tx, ty }),
    frog: (tx, ty = 20, feet) => L.entities.push({ kind: 'frog', tx, ty, feet }),
    item: (id, tx, ty = 20) => L.items.push({ id, tx, ty }),
    decor: (icon, tx, ty, size, dy = 0) => L.decor.push({ icon, tx, ty, size, dy }),
    ground: () => fill(0, 21, w - 1, 23, '#'),
    tree(x, ground, top, branch) {
      fill(x - 2, top, x + 2, top, 'L');
      fill(x - 3, top + 1, x + 3, top + 1, 'L');
      fill(x - 2, top + 2, x + 2, top + 2, 'L');
      for (let y = top + 2; y < ground; y++) put(x, y, 'I');
      if (branch) b.item('galez', x, top + 1);
    },
    ladder: (x, y0, y1) => fill(x, y0, x, y1, 'H'),
    // Schody w górę w prawo: zaczynają się na podłodze `floor`, wznoszą o n kafelków
    stairsUp(x, floor, n) {
      for (let i = 0; i < n; i++) { put(x + i, floor - 1 - i, '/'); fill(x + i, floor - i, x + i, floor - 1, '%'); }
    },
    // Schody w dół w prawo: zaczynają się na wysokości `top`, schodzą o n kafelków
    stairsDown(x, top, n) {
      for (let i = 0; i < n; i++) { put(x + i, top + i, '\\'); fill(x + i, top + i + 1, x + i, top + n - 1, '%'); }
    },
    building(x0, x1, roofTop, doorX, sign, signX) {
      fill(x0 + 1, roofTop, x1 - 1, roofTop, 'r');
      fill(x0, roofTop + 1, x1, roofTop + 1, '^');
      fill(x0, roofTop + 2, x1, 20, 'w');
      if (sign) put(signX, roofTop, sign);
      fill(doorX, 19, doorX, 20, 'd');
    },
    flowers: xs => { for (const x of xs) put(x, 20, '*'); },
  };
  return b;
}

// ===== 1. Wioska =====
function wioska() {
  const b = builder('wioska', 'Wioska', 72);
  const { L, fill } = b;
  b.ground();
  fill(0, 0, 0, 23, 'B');
  // Od razu kilka pięter do skakania: ziemia (21) → rusztowanie (18, 15) → dachy (15, 12) → wieża (9) → półka (6)
  b.building(3, 13, 12, 8, '1', 8);    // kościół
  fill(7, 10, 9, 11, 'w');             // wieża kościoła
  fill(7, 9, 9, 9, 'r');
  fill(10, 6, 13, 6, '=');             // półka nad wieżą
  b.item('kamien', 11, 5);
  fill(14, 18, 16, 18, '=');           // rusztowanie między kościołem a sklepem
  fill(14, 15, 16, 15, '=');
  b.building(17, 25, 15, 21, '2', 21); // sklep Zenka
  b.building(29, 35, 15, 32);          // chata Haliny
  b.npc('capten', 6);
  b.npc('capone', 10);
  b.npc('zenek', 19);
  b.npc('halina', 34);
  b.decor('🪑', 39, 20, 22, 4);
  b.npc('alternatywka', 39);
  b.decor('🚲', 27, 20, 24, 2);
  b.tree(44, 21, 11, true);
  b.tree(52, 21, 15, true);
  b.stairsUp(57, 21, 3);
  fill(60, 18, 64, 20, '#');
  b.stairsDown(65, 18, 3);
  b.item('galez', 62, 17);
  b.decor('🪧', 69, 20, 24, 2);
  L.areas = { village: [2, 55], shopFront: [17, 27] };
  for (const [type, x] of [['zjeb', 40], ['menel', 22], ['kibol', 46], ['gejmer', 27], ['mops', 14], ['janusz', 37],
    ['grazyna', 31], ['seba', 24], ['karyna', 50], ['listonosz', 54]]) b.creature(type, x);
  L.exits = { right: 'laka' };
  L.entry = { right: 20 };
  L.playerStart = { tx: 2, ty: 20 };
  return L;
}

// ===== 2. Łąka czarodziejskich istot =====
function laka() {
  const b = builder('laka', 'Łąka', 60);
  const { L, fill } = b;
  b.ground();
  b.tree(10, 21, 13, true);
  b.ladder(28, 15, 20);
  fill(24, 15, 27, 15, '=');
  fill(29, 15, 31, 15, '=');
  b.item('kamien', 30, 14);
  b.item('gowno', 25, 14);      // na kładce, z dala od ścieżki
  b.tree(46, 21, 12, true);
  b.flowers([4, 7, 15, 19, 23, 33, 37, 41, 50, 55]);
  L.areas = { meadow: [3, 56] };
  for (const [type, x, y] of [['duch', 14, 17], ['wampir', 20], ['wilkolak', 34], ['poroniec', 40, 18], ['dynia', 16], ['dynia', 52]]) b.creature(type, x, y);
  L.exits = { left: 'wioska', right: 'staw' };
  L.entry = { left: 20, right: 20 };
  L.hills = ['#b5dca0', '#93c886'];
  return L;
}

// ===== 3. Staw z żabami =====
function staw() {
  const b = builder('staw', 'Staw', 56);
  const { L, fill, put } = b;
  b.ground();
  fill(15, 21, 34, 22, '~');
  for (const x of [19, 20, 25, 26, 30, 31]) put(x, 20, 'p');
  b.item('kamien', 25, 22);
  b.item('gowno', 21, 22);      // na dnie stawu
  const padFeet = 20 * TILE + PAD_FEET_OFFSET;
  b.frog(13);
  b.frog(19.5, 20, padFeet);
  b.frog(25.5, 20, padFeet);
  b.frog(37);
  b.decor('🪨', 5, 20, 22, 4);
  b.tree(46, 21, 13, true);
  b.item('kamien', 51);
  L.areas = { pond: [3, 12] };
  b.creature('wedkarz', 9);
  L.exits = { left: 'laka', right: 'las' };
  L.entry = { left: 20, right: 20 };
  L.sky = ['#8fd0f2', '#e0f4fb'];
  return L;
}

// ===== 4. Las =====
function las() {
  const b = builder('las', 'Las', 64);
  const { L, fill } = b;
  b.ground();
  b.tree(7, 21, 12, false);
  b.tree(15, 21, 8, true);
  fill(18, 11, 21, 11, '=');
  b.item('gowno', 20, 10);      // na kładce między drzewami
  b.tree(24, 21, 13, false);
  b.tree(33, 21, 6, true);
  b.item('gowno', 31, 5);       // na czubku najwyższego drzewa
  b.tree(43, 21, 10, true);
  b.tree(53, 21, 14, false);
  b.item('kamien', 47);
  b.decor('⛺', 57, 20, 34, 2);  // porzucony namiot, przy nim lina z hakiem
  b.item('lina', 59);
  for (const x of [4, 11, 20, 29, 38, 49, 58]) b.decor('🍄', x, 20, 14, 1);
  L.areas = { forest: [3, 60] };
  b.creature('grzybiarz', 28);
  L.exits = { left: 'staw', right: 'klif' };
  L.entry = { left: 20, right: 20 };
  L.sky = ['#6fae9a', '#c6e3c8'];
  L.hills = ['#5f9a62', '#4b8550'];
  return L;
}

// ===== 5. Klif ze Starym Dębem =====
function klif() {
  const b = builder('klif', 'Klif', 40);
  const { L, fill } = b;
  b.ground();
  fill(10, 9, 39, 23, '#');
  b.ladder(9, 9, 20);
  b.item('kamien', 4);
  fill(34, 0, 39, 2, 'B');   // sklepienie nad fałszywą ścianą
  fill(36, 3, 37, 8, 'W');   // fałszywa skała
  L.oak = { tx: 17, ty: 8 };
  L.digSpot = { tx: 22, ty: 8 };
  L.exits = { left: 'las', right: 'przepasc' };
  L.entry = { left: 20, right: 8 };
  L.sky = ['#79bde8', '#d7eef8'];
  return L;
}

// ===== 6. Przepaść i kryjówka Kurta =====
function przepasc() {
  const b = builder('przepasc', 'Przepaść', 50);
  const { L, fill } = b;
  fill(0, 9, 5, 23, '#');
  fill(0, 0, 5, 2, 'B');
  // Przepaść: tylko z hakiem
  fill(10, 1, 10, 2, 'B');
  fill(16, 1, 16, 2, 'B');
  fill(21, 1, 21, 2, 'B');
  fill(14, 11, 15, 11, 'B');   // półka do odpoczynku
  fill(24, 9, 49, 23, '#');
  fill(49, 0, 49, 8, 'B');
  b.npc('kurt', 32, 8);
  b.decor('🔥', 29, 8, 28);
  b.decor('🏚️', 38, 8, 64, 2);
  L.exits = { left: 'klif' };
  L.entry = { left: 8 };
  L.sky = ['#f2a65a', '#fbe3c0'];
  L.hills = ['#c98b6b', '#a86f55'];
  return L;
}

export const LEVELS = [wioska, laka, staw, las, klif, przepasc];
export const FIRST_LEVEL = 'wioska';
