// Przedmioty, rzemiosło i sklep — wspólne dla obu wersji gry.

export const ITEMS = {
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
  mapa:    { name: 'Mapa do Kurta', icon: '🗺️', desc: 'Pożółkła mapa, sklejona z dwóch połówek. W rogu ktoś napisał: „on żyje”.' },
};

export const RECIPES = [
  { out: 'gzg',     needs: { gowno: 2 },           note: 'Dwa gówna. Połączone. Nie pytaj jak.' },
  { out: 'kij',     needs: { galez: 2 },           note: 'Podstawowe narzędzie cywilizacji.' },
  { out: 'lopata',  needs: { kij: 1, kamien: 1 },  note: 'Kij + kamień = łopata. Tak działa fizyka.' },
  { out: 'rozdzka', needs: { kij: 1, gzg: 1 },     note: 'Zaawansowane rzemiosło. Bardzo zaawansowane.' },
  { out: 'mapa',    needs: { mapa1: 1, mapa2: 1 }, note: 'Klej nie jest potrzebny. Wystarczy ślina.' },
];

export const SHOP = {
  buy:  [{ item: 'lopata', price: 100 }, { item: 'kamien', price: 15 }, { item: 'jabol', price: 50 }],
  sell: [{ item: 'gowno', price: 2 }, { item: 'galez', price: 3 }],
};
