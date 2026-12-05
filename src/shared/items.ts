// Przedmioty, rzemiosło i sklep — wspólne dla obu wersji gry.
// icon — emoji; img (opcjonalnie) — własny obrazek zamiast emoji (w ekwipunku i oknach).

// Gówno z gównem: podkład, polewa, świeczka. Na talerzyku.
const GZG_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <ellipse cx="32" cy="54" rx="29" ry="7" fill="#eceef3" stroke="#8a90a0" stroke-width="2"/>
  <path d="M9 51 Q6 41 17 39 Q13 31 23 29 Q21 20 32 19 Q43 20 41 29 Q51 31 47 39 Q58 41 55 51 Z" fill="#6b3e1e" stroke="#3a200d" stroke-width="2"/>
  <path d="M14 39 Q12 31 23 30 Q21 22 32 21 Q43 22 41 30 Q52 31 50 39 Q48 45 45 39 Q41 44 38 38 Q34 46 30 38 Q26 44 23 38 Q19 44 14 39 Z" fill="#c99be6" stroke="#7b4fa6" stroke-width="1.5"/>
  <circle cx="25" cy="31" r="1.6" fill="#fff"/><circle cx="38" cy="27" r="1.2" fill="#fff"/><circle cx="43" cy="35" r="1" fill="#fff"/>
  <rect x="30" y="8" width="4" height="13" rx="1" fill="#fdfdfd" stroke="#c0392b" stroke-width="1.2"/>
  <path d="M32 1 Q36 6 32 9 Q28 6 32 1 Z" fill="#ffb300" stroke="#e65100" stroke-width="0.8"/>
</svg>`;

// Kamień: płaski, kanciasty, ze ściankami i rysą — żeby nie wyglądał jak piłka
const STONE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <ellipse cx="33" cy="53" rx="25" ry="4" fill="#000" opacity="0.25"/>
  <path d="M7 47 L13 33 L25 25 L41 24 L53 31 L58 44 L51 52 L17 54 Z" fill="#8d939c" stroke="#43474f" stroke-width="2" stroke-linejoin="round"/>
  <path d="M13 33 L25 25 L41 24 L37 34 L20 38 Z" fill="#b8bdc5"/>
  <path d="M41 24 L53 31 L58 44 L45 41 L37 34 Z" fill="#737982"/>
  <path d="M7 47 L20 38 L37 34 L45 41 L51 52 L17 54 Z" fill="#858b94"/>
  <path d="M27 31 L31 37 L29 44" fill="none" stroke="#4f545c" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M16 34 L24 29" stroke="#dfe2e7" stroke-width="2" stroke-linecap="round"/>
</svg>`;

// Fajny kij: prosty, z sękiem i rękojeścią — wygląda jak miecz
const STICK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <path d="M14 52 L50 12" stroke="#4a2f17" stroke-width="7" stroke-linecap="round"/>
  <path d="M14 52 L50 12" stroke="#9c6b3c" stroke-width="4.5" stroke-linecap="round"/>
  <path d="M19 40 L27 48" stroke="#4a2f17" stroke-width="5" stroke-linecap="round"/>
  <path d="M19 40 L27 48" stroke="#7a5230" stroke-width="2.8" stroke-linecap="round"/>
  <circle cx="36" cy="28" r="2" fill="#5a3a1e"/>
  <path d="M40 20 L46 15" stroke="#c99a66" stroke-width="1.5" stroke-linecap="round"/>
</svg>`;

export interface Item {
  name: string;
  icon: string;          // emoji
  img?: string;          // własny obrazek zamiast emoji (data URL)
  desc: string;
}

export const ITEMS = {
  galez:   { name: 'Gałęź', icon: '🌿', desc: 'Sucha, prosta gałęź. Przyda się do rzemiosła.' },
  gowno:   { name: 'Gówno', icon: '💩', desc: 'Pozostałość po czarodziejskiej istocie. Lekko się mieni. Lekko śmierdzi.' },
  gzg:     { name: 'Gówno z gównem', icon: '💩', img: 'data:image/svg+xml,' + encodeURIComponent(GZG_SVG),
             desc: 'Podkład i polewa. Synonim bylejakości. Zrobione na odwal się, a jednak z sercem.' },
  kamien:  { name: 'Kamień', icon: '🪨', img: 'data:image/svg+xml,' + encodeURIComponent(STONE_SVG),
             desc: 'Zwykły kamień. Twardy. Kanciasty.' },
  kij:     { name: 'Fajny kij', icon: '🦯', img: 'data:image/svg+xml,' + encodeURIComponent(STICK_SVG),
             desc: 'Wygląda jak zajebisty miecz. Można nim machać i w ogóle.' },
  patyk:   { name: 'Patyk', icon: '🥢', desc: 'Taki se.' },
  lopata:  { name: 'Łopata', icon: '⛏️', desc: 'Technicznie to kilof. Ale kopie.' },
  rozdzka: { name: 'Różdżka bylejakości', icon: '✨', desc: 'Kij z gównem z gównem na czubku. Czaruje wyłącznie byle jak.' },
  mapa1:   { name: 'Połowa mapy', icon: '📜', desc: 'Lewa połowa jakiejś mapy. Prawej brakuje. Ktoś ją oderwał. Krzywo.' },
  mapa2:   { name: 'Druga połowa mapy', icon: '📃', desc: 'Prawa połowa mapy. Pachnie małpką.' },
  lina:    { name: 'Lina z hakiem', icon: '➰', desc: 'Porządna lina z hakiem na końcu. Rzucasz, zaczepiasz, bujasz się.' },
  malpka:  { name: 'Małpka', icon: '🍶', desc: 'Małpka z Żabki. Na jeden raz.' },
  mapa:    { name: 'Mapa do Kurta Cobaina', icon: '🗺️', desc: 'Pożółkła mapa, sklejona z dwóch połówek. W rogu ktoś napisał: „on żyje”.' },
} satisfies Record<string, Item>;

export type ItemId = keyof typeof ITEMS;

export interface Recipe {
  out: ItemId;
  needs: Partial<Record<ItemId, number>>;
  note: string;
}

export interface ShopOffer { item: ItemId; price: number }


export const RECIPES: Recipe[] = [
  { out: 'gzg',     needs: { gowno: 2 },           note: 'Jedno na drugim. Klasyka gatunku.' },
  { out: 'lopata',  needs: { kij: 1, kamien: 1 },  note: 'Kij + kamień = łopata. Tak działa fizyka.' },
  { out: 'rozdzka', needs: { kij: 1, gzg: 1 },     note: 'Zaawansowane rzemiosło.' },
];

export const SHOP: { buy: ShopOffer[]; sell: ShopOffer[] } = {
  buy:  [{ item: 'lopata', price: 100 }, { item: 'kamien', price: 15 }, { item: 'malpka', price: 50 }],
  sell: [],
};
