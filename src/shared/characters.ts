// Postacie — wspólne dla obu wersji gry.
// Każdy świat sam decyduje, gdzie leżą obszary (home) i gdzie postacie stoją.

export const MAGICAL = 'czarodziejska istota';
export const HUMAN = 'człowiek';
export const ANIMAL = 'zwierzę';
export const AGENT = 'ważny agent';
export type Rodzaj = typeof MAGICAL | typeof HUMAN | typeof ANIMAL | typeof AGENT;

export interface NpcInfo { name: string; icon: string; rodzaj: Rodzaj; hiddenName?: string }

export type Motion = 'walk' | 'float' | 'hop';
export interface CharacterType {
  name: string;
  icon: string;
  rodzaj: Rodzaj;
  motion: Motion;
  speed: number;       // kafelki na sekundę
  home: string;        // nazwa obszaru
  first?: string;      // kwestia przy pierwszej rozmowie
  lines: string[];
}

// Wygląd postaci do rysowania (sprites). Wszystkie pola opcjonalne — rysuje się tylko to, co jest.
export interface Look {
  kind?: 'ghost' | 'poroniec' | 'pumpkin' | 'dog' | 'frog';
  head?: 'wolf';
  skin?: string; fur?: string; snout?: string;
  hair?: 'short' | 'bun' | 'long' | 'slick' | 'messy' | 'bald'; hairColor?: string; streak?: string;
  shirt?: string; pants?: string; skirt?: string; robe?: string; cape?: string; apron?: string;
  collar?: string; buttons?: string; stripes?: string; scarf?: string[]; belly?: boolean;
  shoes?: string; sandals?: string;
  hat?: string; hatColor?: string;
  eyes?: 'cross' | 'glasses'; eyeColor?: string; nose?: 'red'; mouth?: 'fangs' | 'tongue'; lips?: string;
  mustache?: string; beard?: string; stubble?: string;
  hold?: string; bagColor?: string;
}

// Postacie fabularne (stoją w miejscu, mają własne rozmowy)
// „Cap One” to tylko ksywka; w rozmowach i zadaniach mówi się o nim „kapłan”.
export const NPCS: Record<string, NpcInfo> = {
  capone:       { name: 'Cap One', icon: '🧙', rodzaj: HUMAN },
  capten:       { name: 'Cap Ten', icon: '💂', rodzaj: HUMAN },
  zabka:        { name: 'Sprzedawca z Żabki', icon: '🧑', rodzaj: HUMAN },
  foliarz:      { name: 'Foliarz', icon: '📡', rodzaj: AGENT },
  iluminata:    { name: 'Iluminata', icon: '🔺', rodzaj: AGENT },
  halina:       { name: 'Babka Halina', icon: '👵', rodzaj: HUMAN },
  alternatywka: { name: 'Alternatywka', icon: '🎧', rodzaj: HUMAN },
  kurt:         { name: 'Kurt Cobain', hiddenName: '???', icon: '👱', rodzaj: HUMAN },
};

// Żaby nie rozmawiają — same zaczepiają gracza
export const FROG: { name: string; rodzaj: Rodzaj } = { name: 'Żaba', rodzaj: ANIMAL };

// Postacie, które chodzą po swoim obszarze.
// speed — kafelki na sekundę; home — nazwa obszaru;
// motion: walk — chodzi, float — unosi się, hop — skacze
export const CHARACTER_TYPES: Record<string, CharacterType> = {
  duch: { name: 'Duch', icon: '👻', rodzaj: MAGICAL, motion: 'float', speed: 1.2, home: 'meadow', lines: [
    'Duch przenika przez ciebie. Zimno.',
    'Duch pyta, czy nie widziałeś jego drugiej skarpetki.',
    '„Buuu.” Bez przekonania.',
  ] },
  wampir: { name: 'Wampir', icon: '🧛', rodzaj: MAGICAL, motion: 'walk', speed: 1.5, home: 'meadow', lines: [
    'Wampir mruży oczy. Słońce mu nie służy.',
    '„Nie, dziękuję. Nie piję... wina.”',
    'Wampir pyta, czy masz czosnek. Ma nadzieję, że nie.',
  ] },
  wilkolak: { name: 'Wilkołak', icon: '🐺', rodzaj: MAGICAL, motion: 'walk', speed: 2.2, home: 'meadow', lines: [
    'Wilkołak drapie się za uchem. Nogą.',
    'Dziś nie ma pełni. Wilkołak jest raczej łagodny.',
    'Wilkołak obwąchuje twoje buty i kicha.',
  ] },
  poroniec: { name: 'Poroniec', icon: '👹', rodzaj: MAGICAL, motion: 'float', speed: 1.0, home: 'meadow', lines: [
    'Poroniec zawodzi cicho w trawie. Lepiej się nie przyglądać.',
    'Poroniec patrzy na ciebie. Długo.',
    'Coś chichocze i płacze naraz. Poroniec odpływa dalej.',
  ] },
  dynia: { name: 'Skacząca dynia', icon: '🎃', rodzaj: MAGICAL, motion: 'hop', speed: 1.8, home: 'meadow', lines: [
    'Dynia podskakuje w miejscu. Cieszy się, że cię widzi. Chyba.',
    'Skacząca dynia. Skacze. Nic więcej nie wiadomo.',
    'Z dyni dobiega chichot.',
  ] },
  zjeb: { name: 'Zjeb', icon: '🤪', rodzaj: HUMAN, motion: 'walk', speed: 1.6, home: 'village', lines: [
    '„Ej, a wiesz, że jak się szybko kręcisz, to świat się kręci?”',
    'Zjeb liże kamień. Patrzy na ciebie. Liże dalej.',
    '„Byłem kiedyś na łące. Fajnie było.”',
  ] },
  menel: { name: 'Menel', icon: '🥴', rodzaj: HUMAN, motion: 'walk', speed: 0.6, home: 'shopFront', lines: [
    '„Szefie, poratuj złotówką.”',
    'Menel opowiada, że kiedyś był muzykiem. Grał na garach.',
    '„Ja tu tylko stoję. Od dziewięćdziesiątego czwartego.”',
  ] },
  kibol: { name: 'Kibol', icon: '😤', rodzaj: HUMAN, motion: 'walk', speed: 1.8, home: 'village', lines: [
    '„Ty, z jakiej dzielnicy jesteś?”',
    'Kibol śpiewa coś o wiosce. Fałszuje z pasją.',
    '„Żabka? Żabka jest nasza.”',
  ] },
  gejmer: { name: 'Gejmer', icon: '🤓', rodzaj: HUMAN, motion: 'walk', speed: 0.5, home: 'village',
    first: '„Grafika jest słaba.” Nie mówi, o jaką grę chodzi.', lines: [
    '„Nie przeszkadzaj, mam rankeda.”',
    '„Ta wioska to typowy tutorial. Zaufaj mi.”',
  ] },
  mops: { name: 'Mops', icon: '🐶', rodzaj: ANIMAL, motion: 'walk', speed: 1.4, home: 'village', lines: [
    'Mops chrząka.',
    'Mops patrzy na ciebie wyłupiastymi oczami. Mops ocenia.',
    'Mops ma na obroży literkę K.',
  ] },
  janusz: { name: 'Janusz', icon: '👨', rodzaj: HUMAN, motion: 'walk', speed: 0.8, home: 'village', lines: [
    '„Panie, kiedyś to było. Teraz to nie ma.”',
    'Janusz poprawia skarpety w sandałach.',
    '„Ile pan dał za te buty? Przepłacił pan.”',
  ] },
  grazyna: { name: 'Grażyna', icon: '👩', rodzaj: HUMAN, motion: 'walk', speed: 1.1, home: 'village', lines: [
    '„Ja chcę rozmawiać z kierownikiem tej wioski.”',
    'Grażyna mierzy cię wzrokiem od butów do fryzury. Nie jest pod wrażeniem.',
    '„Mój Janusz by to zrobił lepiej. Gdyby mu się chciało.”',
  ] },
  seba: { name: 'Seba', icon: '🧢', rodzaj: HUMAN, motion: 'walk', speed: 1.3, home: 'village', lines: [
    '„Byku, masz może szluga?”',
    'Seba kuca. Seba zawsze kuca.',
    '„Siłka, kebab, spanko.”',
  ] },
  karyna: { name: 'Karyna', icon: '💅', rodzaj: HUMAN, motion: 'walk', speed: 1.2, home: 'village', lines: [
    '„Ej, nagrywasz mnie? Bo jak nagrywasz, to z lepszej strony.”',
    'Karyna pisze coś w telefonie. Dużo emotek.',
    '„Seba, chodź, idziemy.” Seba nie idzie.',
  ] },
  listonosz: { name: 'Listonosz', icon: '📮', rodzaj: HUMAN, motion: 'walk', speed: 1.7, home: 'village', lines: [
    '„Awizo. Nikogo nie było w domu.” Stoisz tuż przed nim.',
    'Listonosz niesie paczkę. Paczka jest otwarta.',
    '„List do Mikołaja? Doręczę. Kiedyś.”',
  ] },
  wedkarz: { name: 'Wędkarz', icon: '🎣', rodzaj: HUMAN, motion: 'walk', speed: 0.3, home: 'pond', lines: [
    '„Ciii. Płoszysz.”',
    'Wędkarz siedzi tu od świtu. Nic nie złowił. Jest szczęśliwy.',
    '„Taka była. Taka!” Rozkłada ręce coraz szerzej.',
  ] },
  grzybiarz: { name: 'Grzybiarz', icon: '🍄', rodzaj: HUMAN, motion: 'walk', speed: 0.9, home: 'forest',
    first: '„Gdzie rosną?”', lines: [
    '„Nie powiem. Nawet żonie nie powiedziałem.”',
    'Grzybiarz ma pełny koszyk. Nie wiadomo, czy jadalnych.',
    '„Kania. Albo muchomor. Jedno z dwóch.”',
  ] },
};

// ===== Wygląd postaci =====
// Każda postać ma całe ciało (nogi, ręce, tułów, głowa) i jest w pełni nieprzezroczysta.
export const LOOKS: Record<string, Look> = {
  player:  { skin: '#f1c27d', hair: 'short', hairColor: '#5a3a1e', shirt: '#3b6fd6', pants: '#2d3a55', shoes: '#222' },
  capone:  { skin: '#f1c27d', hair: 'bald', robe: '#1d1d22', collar: '#fff', beard: '#d8d8d8', shoes: '#111',
             hat: 'biretta', hatColor: '#151515' },
  capten:  { skin: '#e8b88a', hair: 'short', hairColor: '#4a3020', shirt: '#4b5d2f', pants: '#3c4a25', shoes: '#111',
             hat: 'peaked', hatColor: '#2f3b1d', mustache: '#4a3020', buttons: '#e0c060' },
  foliarz: { skin: '#eab58e', hair: 'bald', shirt: '#7d7b5a', pants: '#4a4a3a', shoes: '#2a2a2a', stubble: '#777',
             hat: 'foil', eyes: 'glasses' },
  iluminata: { skin: '#f3e2d8', hair: 'long', hairColor: '#2a1a10', robe: '#2b1f3d', collar: '#d4af37', shoes: '#111',
             hat: 'pyramid' },
  zabka:   { skin: '#e8b88a', hair: 'short', hairColor: '#2b1d14', shirt: '#2e8b3d', pants: '#34495e', shoes: '#222',
             apron: '#f1f1f1', mustache: '#2b1d14' },
  halina:  { skin: '#f0c8a0', hair: 'bun', hairColor: '#cfcfcf', shirt: '#7b4f9e', skirt: '#a0522d', pants: '#f0c8a0', shoes: '#3a2a1a',
             hat: 'kerchief', hatColor: '#d35400' },
  kurt:    { skin: '#f3d0b0', hair: 'long', hairColor: '#e6c25a', shirt: '#6b7d3a', pants: '#7fa2c9', shoes: '#333',
             stubble: '#b89a50', hold: 'guitar' },
  duch:    { kind: 'ghost' },
  wampir:  { skin: '#e4e4ee', hair: 'slick', hairColor: '#111', shirt: '#1a1a1a', pants: '#111', shoes: '#000',
             cape: '#111', collar: '#a01020', mouth: 'fangs', eyeColor: '#c0102a' },
  wilkolak:{ head: 'wolf', skin: '#7a5c3e', fur: '#7a5c3e', snout: '#b8a080', shirt: '#6e7f8f', pants: '#3d4b6b', shoes: '#7a5c3e' },
  poroniec:{ kind: 'poroniec' },
  dynia:   { kind: 'pumpkin' },
  zjeb:    { skin: '#f1c27d', hair: 'short', hairColor: '#c0392b', shirt: '#f1c40f', pants: '#e67e22', shoes: '#27ae60',
             hat: 'propeller', eyes: 'cross', mouth: 'tongue' },
  menel:   { skin: '#d9a07a', hair: 'messy', hairColor: '#6b6b6b', shirt: '#6d5a3a', pants: '#4a4a4a', shoes: '#3a2a1a',
             stubble: '#555', nose: 'red', hold: 'bottle' },
  kibol:   { skin: '#f0c090', hair: 'bald', shirt: '#2c3e50', stripes: '#fff', pants: '#2c3e50', shoes: '#fff',
             scarf: ['#c0392b', '#fff'] },
  gejmer:  { skin: '#f5e1d0', hair: 'short', hairColor: '#3b2a1a', shirt: '#6c3483', pants: '#2c2c2c', shoes: '#e74c3c',
             eyes: 'glasses', hat: 'headphones', hold: 'controller' },
  janusz:  { skin: '#eab58e', hair: 'bald', shirt: '#f2f2f2', pants: '#c9b48a', shoes: '#f7f7f7', sandals: '#6b4423',
             mustache: '#5a3a1e', belly: true, hold: 'bag', bagColor: '#e8e8e8' },
  grazyna: { skin: '#f0c8a0', hair: 'short', hairColor: '#b5402a', shirt: '#2a9d8f', skirt: '#264653', pants: '#f0c8a0', shoes: '#222',
             hold: 'bag', bagColor: '#8e44ad' },
  seba:    { skin: '#f0c090', hair: 'bald', shirt: '#1a1a1a', stripes: '#fff', pants: '#1a1a1a', shoes: '#fff',
             hat: 'cap', hatColor: '#111' },
  karyna:  { skin: '#f3c9a8', hair: 'long', hairColor: '#f3d36b', shirt: '#ff69b4', skirt: '#222', pants: '#f3c9a8', shoes: '#fff',
             hold: 'phone' },
  listonosz: { skin: '#e8b88a', hair: 'short', hairColor: '#6b4a2a', shirt: '#1f4e9c', pants: '#1f3a6b', shoes: '#111',
             hat: 'peaked', hatColor: '#1f4e9c', mustache: '#6b4a2a', hold: 'bag', bagColor: '#8b5a2b' },
  wedkarz: { skin: '#e0a882', hair: 'short', hairColor: '#9a9a9a', shirt: '#556b2f', pants: '#3b4a2a', shoes: '#2a2a2a',
             hat: 'bucket', hatColor: '#8a9a5b', stubble: '#777', hold: 'rod' },
  grzybiarz: { skin: '#eab58e', hair: 'short', hairColor: '#7a7a7a', shirt: '#8b5a2b', pants: '#3d4b2a', shoes: '#3a2a1a',
             beard: '#9a9a9a', hat: 'cap', hatColor: '#4a6b2a', hold: 'basket' },
  alternatywka: { skin: '#f3e2d8', hair: 'long', hairColor: '#141414', streak: '#8e44ad', shirt: '#1b1b1b', skirt: '#4a2350',
             pants: '#2a2a2a', shoes: '#111', lips: '#5b1a3a', hat: 'headphones' },
  mops:    { kind: 'dog' },
  frog:    { kind: 'frog' },
};
