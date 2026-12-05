// Poziomy platformówki. Każdy poziom to osobna plansza; wychodzisz krawędzią do sąsiedniej.
// Poziomy składają się głównie z wielu krótkich, gęsto rozstawionych platform nad przepaściami.
// Spadnięcie w przepaść cofa na ostatnie miejsce, na którym stałeś.
//
// Znaki kafelków:
//  ' ' powietrze      '#' ziemia          'B' skała           'W' fałszywa skała (znika po przeczytaniu mapy)
//  'o' półka ziemi (przenikalna od dołu)  '=' kładka (przenikalna od dołu)    'p' liść lilii
//  'L' liście (przenikalne od dołu)       'H' drabina        'I' pień (można się wspinać)        '~' woda
//  '/' schody w górę w prawo              '\' schody w górę w lewo            '%' wypełnienie pod schodami
//  'r' szczyt dachu (przenikalny od dołu, można po nim chodzić); '1' / '2' — znak kościoła / sklepu na szczycie dachu
//  dekoracje (bez kolizji): 'w' ściana domu, '^' dach, 'd' drzwi, '*' kwiat

export const TILE = 32;
export const LEVEL_H = 24;
export const SOLID = new Set(['#', 'B', 'W']);
export const ONE_WAY = new Set(['o', '=', 'p', 'L', 'r', '1', '2']);
export const CLIMB = new Set(['H', 'I']);
export const SLOPES = new Set(['/', '\\']);
export const HOOKABLE = new Set(['#', 'B', 'W', 'L', '=', 'o', 'r', '1', '2']);
export const PAD_FEET_OFFSET = 26; // stopy na liściu lilii (od góry kafelka)

// Zasięg skoku (w kafelkach), na którym opiera się generator platform.
// Skok: ok. 3,5 kafelka w górę i 4,5 w bok, więc przy przerwie 3 kafelki wznosimy się najwyżej o 2.
const MAX_GAP = 3;
const maxRise = gap => (gap >= 3 ? 2 : 3);

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Pomocnik do budowania jednego poziomu
function builder(id, name, w, seed) {
  const g = Array.from({ length: LEVEL_H }, () => Array(w).fill(' '));
  const rng = mulberry32(seed);
  const L = {
    id, name, w, grid: g, entities: [], items: [], decor: [], areas: {}, exits: {}, entry: {}, runs: [],
    sky: ['#7ec8f0', '#cfeefa'], hills: ['#a8d5a2', '#8cc084'],
  };
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < LEVEL_H) g[y][x] = c; };
  const fill = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, c); };
  const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
  // Czy wokół platformy (kolumna obok, wiersz nad i pod) jest pusto
  const clear = (x0, x1, y) => {
    for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x0 - 1; xx <= x1 + 1; xx++) {
      if (yy >= 0 && yy < LEVEL_H && xx >= 0 && xx < w && g[yy][xx] !== ' ') return false;
    }
    return true;
  };
  const b = {
    L, put, fill,
    // Pozycje w kafelkach; postać stoi na dole kafelka (stopy = (ty + 1) * TILE), chyba że podano feet
    npc: (id, tx, ty) => L.entities.push({ kind: 'npc', id, tx, ty }),
    creature: (type, tx, ty) => L.entities.push({ kind: 'creature', type, tx, ty }),
    frog: (tx, ty, feet) => L.entities.push({ kind: 'frog', tx, ty, feet }),
    // key — wspólny klucz z widokiem z góry (podniesiony w jednym widoku znika w drugim)
    item: (id, tx, ty, key) => L.items.push({ id, tx, ty, key }),
    decor: (icon, tx, ty, size, dy = 0) => L.decor.push({ icon, tx, ty, size, dy }),
    // Wyspa ziemi od `top` aż do dna
    island: (x0, x1, top) => fill(x0, top, x1, LEVEL_H - 1, '#'),
    plat(x0, x1, y, c = 'o') { fill(x0, y, x1, y, c); return { x0, x1, y }; },
    /**
     * Ciąg krótkich platform od krawędzi: xFrom — pierwsza wolna kolumna, yFrom — wysokość, z której startujemy;
     * xTo — ostatnia wolna kolumna przed celem, yTo — wysokość celu (null = ślepy zaułek, np. z nagrodą).
     * Każdy krok mieści się w zasięgu skoku w obie strony.
     */
    run(xFrom, yFrom, xTo, yTo, yMin, yMax, { minW = 2, maxW = 3 } = {}) {
      const out = [];
      const deadEnd = yTo === null;
      let x = xFrom, y = yFrom;
      for (;;) {
        const free = xTo + 1 - x;
        if (free <= (deadEnd ? minW : MAX_GAP)) break;
        const wantGap = ri(1, MAX_GAP), wantW = ri(minW, maxW);
        // Próbujemy wylosowaną przerwę, potem inne; wysokość: wylosowana, potem najbliższe wolne
        let placed = null;
        for (const g0 of [wantGap, 1, 2, 3].filter((v, i, a) => a.indexOf(v) === i)) {
          const gap = Math.min(g0, free - minW - (deadEnd ? 0 : 1));
          if (gap < 1) continue;
          const wid = Math.min(wantW, free - gap - (deadEnd ? 0 : 1));
          if (wid < 1) continue;
          const nx = x + gap, r = maxRise(gap);
          const lo = clamp(yMin, y - r, y + r), hi = clamp(yMax, y - r, y + r);
          let ny = clamp(y + ri(-r, r), lo, hi);
          // Pod koniec ciągu zbliżamy się do wysokości celu
          if (!deadEnd && xTo + 1 - (nx + wid) <= 10) ny = y + clamp(yTo - y, -r, r);
          const heights = [];
          for (let yy = lo; yy <= hi; yy++) heights.push(yy);
          heights.sort((p, q) => Math.abs(p - ny) - Math.abs(q - ny));
          if (!heights.includes(ny)) heights.unshift(ny);
          // Nie wciskamy platformy tuż nad/pod inną
          const ok = heights.find(yy => clear(nx, nx + wid - 1, yy));
          if (ok !== undefined) { placed = { nx, wid, ny: ok }; break; }
          if (!deadEnd && g0 === wantGap) placed = placed || { nx, wid, ny, fallback: true };
        }
        if (!placed) break;
        out.push(b.plat(placed.nx, placed.nx + placed.wid - 1, placed.ny));
        x = placed.nx + placed.wid;
        y = placed.ny;
      }
      L.runs.push({ from: [xFrom - 1, yFrom], to: deadEnd ? null : [xTo + 1, yTo], plats: out });
      return out;
    },
    // Kolumna na środku platformy i wiersz nad nią — do stawiania postaci i przedmiotów
    on: p => [Math.floor((p.x0 + p.x1) / 2), p.y - 1],
    // Platforma z ciągu wybrana proporcjonalnie (0 — pierwsza, 1 — ostatnia)
    at: (plats, frac) => plats[Math.round(frac * (plats.length - 1))],
    tree(x, ground, top, branch) {
      fill(x - 2, top, x + 2, top, 'L');
      fill(x - 3, top + 1, x + 3, top + 1, 'L');
      fill(x - 2, top + 2, x + 2, top + 2, 'L');
      for (let y = top + 2; y < ground; y++) put(x, y, 'I');
      if (branch) b.item('galez', x, top + 1);
    },
    building(x0, x1, roofTop, ground, doorX, sign, signX) {
      fill(x0 + 1, roofTop, x1 - 1, roofTop, 'r');
      fill(x0, roofTop + 1, x1, roofTop + 1, '^');
      fill(x0, roofTop + 2, x1, ground - 1, 'w');
      if (sign) put(signX, roofTop, sign);
      fill(doorX, ground - 2, doorX, ground - 1, 'd');
    },
    flowers: (xs, row) => { for (const x of xs) put(x, row, '*'); },
  };
  return b;
}

// ===== 1. Wioska =====
function wioska() {
  const b = builder('wioska', 'Wioska', 86, 101);
  const { L, fill } = b;
  fill(0, 0, 0, 23, 'B');
  // Plac z kościołem i sklepem
  b.island(0, 26, 21);
  b.building(3, 13, 12, 21, 8, '1', 8);    // kościół
  fill(7, 10, 9, 11, 'w');                 // wieża
  fill(7, 9, 9, 9, 'r');
  b.plat(10, 13, 6, '=');                  // półka nad wieżą
  b.item('kamien', 11, 5);
  b.plat(14, 16, 18, '=');                 // rusztowanie
  b.plat(14, 16, 15, '=');
  b.building(17, 25, 15, 21, 21, '2', 21); // sklep Zenka
  b.npc('capten', 6, 20);
  b.npc('capone', 10, 20);
  b.npc('zenek', 19, 20);
  for (const [type, x] of [['gejmer', 2], ['mops', 15], ['menel', 22], ['seba', 24]]) b.creature(type, x, 20);
  // Dół między placem a chatą Haliny
  b.plat(28, 29, 19);
  b.plat(28, 29, 15);
  // Chata Haliny i ławka
  b.island(31, 46, 21);
  b.building(32, 38, 15, 21, 35);
  b.npc('halina', 36, 20);
  b.decor('🪑', 43, 20, 22, 4);
  b.npc('alternatywka', 43, 20);
  for (const [type, x] of [['janusz', 33], ['grazyna', 39], ['kibol', 41]]) b.creature(type, x, 20);
  b.plat(40, 42, 17);
  b.plat(44, 45, 14);
  // Pole platform do następnej planszy, nad nim drugie piętro platform
  const main = b.run(47, 21, 79, 18, 14, 19);
  const high = b.run(46, 14, 78, null, 7, 11);   // górą, od półki nad ławką
  b.item('galez', ...b.on(b.at(high, 1)));
  b.item('galez', ...b.on(b.at(main, 0.5)));
  b.creature('zjeb', ...b.on(b.at(main, 0.35)));
  b.creature('listonosz', ...b.on(b.at(main, 0.65)));
  b.creature('karyna', ...b.on(b.at(main, 0.9)));
  b.island(80, 85, 18);
  b.decor('🪧', 83, 17, 24, 2);
  L.exits = { right: 'laka' };
  L.entry = { right: 17 };
  L.playerStart = { tx: 4, ty: 20 };
  return L;
}

// ===== 2. Łąka czarodziejskich istot =====
function laka() {
  const b = builder('laka', 'Łąka', 78, 202);
  const { L } = b;
  b.island(0, 6, 18);
  const a = b.run(7, 18, 26, 19, 14, 19);
  b.run(a[0].x1 + 1, a[0].y, 25, null, 8, 12);
  b.item('kamien', ...b.on(b.at(a, 0.5)));
  // Łąka
  b.island(27, 48, 19);
  b.tree(31, 19, 11, true);
  b.tree(44, 19, 10, true);
  b.flowers([28, 30, 34, 37, 39, 42, 46], 18);
  b.plat(35, 37, 15);
  b.plat(39, 40, 13);
  L.areas = { meadow: [28, 47] };
  for (const [type, x, y] of [['duch', 30, 15], ['wampir', 35, 18], ['wilkolak', 40, 18], ['poroniec', 46, 16], ['dynia', 33, 18], ['dynia', 42, 18]]) b.creature(type, x, y);
  // Dalej: dolne pole do wyjścia i górny ślepy zaułek z gównem
  const low = b.run(49, 19, 71, 17, 14, 19);
  const high = b.run(low[0].x1 + 1, low[0].y, 70, null, 7, 11);
  b.item('gowno', ...b.on(b.at(high, 1)), 'gowno1');
  b.island(72, 77, 17);
  L.exits = { left: 'wioska', right: 'staw' };
  L.entry = { left: 17, right: 16 };
  L.hills = ['#b5dca0', '#93c886'];
  return L;
}

// ===== 3. Staw z żabami =====
function staw() {
  const b = builder('staw', 'Staw', 80, 303);
  const { L, fill, put } = b;
  b.island(0, 5, 17);
  b.run(6, 17, 17, 21, 14, 20);
  // Staw: brzegi i woda, nad wodą gęsto rozstawione półki
  b.island(18, 55, 21);
  fill(23, 21, 50, 22, '~');
  for (const x of [27, 28, 34, 35, 41, 42, 47]) put(x, 20, 'p');
  for (const [x0, x1, y] of [[24, 25, 17], [30, 32, 16], [36, 37, 18], [39, 41, 15], [44, 45, 17], [48, 49, 15], [33, 34, 12], [42, 43, 11]]) b.plat(x0, x1, y);
  b.item('kamien', 30, 22);
  b.item('gowno', 37, 22, 'gowno2');     // na dnie stawu
  const padFeet = 20 * TILE + PAD_FEET_OFFSET;
  b.frog(21, 20);
  b.frog(27.5, 20, padFeet);
  b.frog(34.5, 20, padFeet);
  b.frog(53, 20);
  b.creature('wedkarz', 20, 20);
  b.decor('🪨', 54, 20, 22, 4);
  const out = b.run(56, 21, 73, 18, 14, 20);
  b.run(out[0].x1 + 1, out[0].y, 72, null, 9, 12);
  b.island(74, 79, 18);
  b.item('kamien', 76, 17);
  L.exits = { left: 'laka', right: 'las' };
  L.entry = { left: 16, right: 17 };
  L.sky = ['#8fd0f2', '#e0f4fb'];
  return L;
}

// ===== 4. Las =====
function las() {
  const b = builder('las', 'Las', 80, 404);
  const { L } = b;
  b.island(0, 5, 18);
  // Wysepki z drzewami, między nimi krótkie platformy
  b.island(9, 15, 20); b.tree(12, 20, 9, true);
  b.run(16, 20, 23, 19, 14, 20);
  b.island(24, 29, 19); b.tree(26, 19, 11, false);
  b.run(30, 19, 37, 20, 14, 20);
  b.island(38, 44, 20); b.tree(41, 20, 5, true);
  b.item('gowno', 39, 4, 'gowno3');      // na czubku najwyższego drzewa
  b.run(45, 20, 52, 19, 14, 20);
  b.island(53, 58, 19); b.tree(55, 19, 10, true);
  b.run(59, 19, 65, 18, 14, 19);
  // Górą, między koronami: ślepy zaułek z gównem
  const high = b.run(16, 10, 36, null, 6, 11);
  b.item('gowno', ...b.on(b.at(high, 1)), 'gowno4');
  // Porzucony namiot, przy nim lina z hakiem
  b.island(66, 79, 18);
  b.decor('⛺', 69, 17, 34, 2);
  b.item('lina', 71, 17, 'lina');
  b.creature('grzybiarz', 25, 18);
  for (const [x, y] of [[11, 19], [14, 19], [27, 18], [40, 19], [43, 19], [56, 18], [74, 17]]) b.decor('🍄', x, y, 14, 1);
  b.item('kamien', 57, 18);
  L.exits = { left: 'staw', right: 'klif' };
  L.entry = { left: 17, right: 17 };
  L.sky = ['#6fae9a', '#c6e3c8'];
  L.hills = ['#5f9a62', '#4b8550'];
  return L;
}

// ===== 5. Klif ze Starym Dębem =====
function klif() {
  const b = builder('klif', 'Klif', 48, 505);
  const { L, fill } = b;
  b.island(0, 5, 18);
  b.item('kamien', 3, 17);
  // Schodki z krótkich półek na szczyt klifu (i kilka bocznych)
  for (const [x0, x1, y] of [[7, 8, 16], [10, 11, 14], [13, 14, 12], [16, 17, 10], [3, 4, 14], [8, 9, 10], [12, 13, 7]]) b.plat(x0, x1, y);
  b.island(19, 47, 9);
  b.plat(33, 35, 6);
  b.plat(37, 38, 4);
  fill(40, 0, 47, 2, 'B');   // sklepienie nad fałszywą ścianą
  fill(42, 3, 43, 8, 'W');   // fałszywa skała
  L.oak = { tx: 25, ty: 8 };
  L.digSpot = { tx: 30, ty: 8 };
  L.exits = { left: 'las', right: 'przepasc' };
  L.entry = { left: 17, right: 8 };
  L.sky = ['#79bde8', '#d7eef8'];
  return L;
}

// ===== 6. Przepaść i kryjówka Kurta =====
function przepasc() {
  const b = builder('przepasc', 'Przepaść', 50, 606);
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
