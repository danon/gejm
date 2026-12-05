// Fabuła i rozmowy — wspólne dla obu wersji gry.
// Etapy głównego zadania (S.quests.main):
//   0 — wioska (plotka o mapie, straż, kapłan)       1 — prezent urodzinowy dla kolegi kapłana
//   2 — kopanie pod Starym Dębem                     3 — druga połowa mapy
//   4 — droga do Kurta                               5 — mops Kurta
//   6 — koniec

import {ITEMS, SHOP, type ItemId} from './items';
import {NPCS, CHARACTER_TYPES} from './characters';
import type {GameCore} from './game';
import type {DialogOption, EntityRef, Places, QuestText} from './types';

type Say = (text: string, opts?: DialogOption[]) => void;

export interface Story {
  questTexts(): QuestText[];
  talkTo(e: EntityRef): void;
  dig(): void;
  canDig(): boolean;
}

// Kwestie postaci idą zawsze w tej samej kolejności, od pierwszej, i zapętlają się.
// lineIdx — licznik kwestii dla każdej postaci (część stanu gry)
export function nextLine(lineIdx: Record<string, number>, key: string, lines: readonly string[]): string {
  const i = lineIdx[key] ?? 0;
  lineIdx[key] = i + 1;
  return lines[i % lines.length];
}

export function createStory(game: GameCore): Story {
  const {S, has, count, addItem, takeItem, addGold, setMain, log, showDialog} = game;
  // Opisy miejsc zależą od aktualnego widoku (z góry / z boku), więc czytamy je za każdym razem
  const places = new Proxy({} as Places, {get: (_, k) => game.world.places[k as keyof Places]});
  const sayAs = (id: string): Say => (text, opts) => showDialog(game.nameOf({kind: 'npc', id}), NPCS[id].icon, text, opts);
  const inOrder = (key: string, lines: readonly string[]) => nextLine(S.lineIdx, key, lines);

  // ===== Zadania (panel boczny) =====
  // „Cap One” pada tylko jako ksywka nad postacią; w tekstach to „kapłan”. O mapie wie foliarz.
  function mainQuestText(): string {
    switch (S.quests.main) {
      case 0:
        if (S.rumor) return 'Alternatywka z ławki sprzedała ci pogłoskę z Reddita: gdzieś w lesie jest zakopana mapa do prawdziwego miejsca pobytu Kurta Cobaina. Foliarz podobno wie więcej.';
        if (S.altRope) return has('lina') ? 'Masz linę. Zanieś ją alternatywce z ławki.' : 'Alternatywka z ławki sprzeda ci pogłoskę za linę. Lina musi gdzieś leżeć poza wioską.';
        return 'Rozejrzyj się po wiosce i pogadaj z ludźmi.';
      case 1:
        return 'Foliarz powie, gdzie jest mapa, jak dostanie prezent urodzinowy dla kolegi z pracy.';
      case 2:
        return `Wykop mapę spod Starego Dębu (${places.oak}). Potrzebna łopata.`;
      case 3:
        if (has('mapa')) return 'Mapa jest cała. Przeczytaj ją [M].';
        if (S.menelAsked) return has('malpka') ? 'Masz małpkę. Zanieś ją menelowi.' : 'Menel odda drugą połówkę mapy za małpkę z Żabki.';
        return 'Pod dębem była tylko połowa mapy. Kto ma drugą?';
      case 4:
        return `Podążaj za mapą: ${places.route}.`;
      case 5:
        return S.mopsFollowing ? 'Zaprowadź mopsa do Kurta Cobaina.' : 'Kurt Cobain nie zagra bez swojego mopsa. Mops uciekł do wioski.';
      default:
        return 'Kurt Cobain żyje. Cicho sza.';
    }
  }

  function questTexts(): QuestText[] {
    const q = S.quests, out: QuestText[] = [];
    out.push({title: 'Pogłoska', text: mainQuestText(), done: q.main >= 6});
    if (q.prezent >= 1) {
      out.push({
        title: 'Prezent urodzinowy',
        text: q.prezent >= 2 ? 'Foliarz ma prezent. Niech tamten się cieszy.'
          : `Gówno z gównem dla kolegi foliarza. Gówna leżą ${places.gowno} (${Math.min(count('gowno'), 2)}/2). Połóż jedno na drugim [C] i zanieś foliarzowi.`,
        done: q.prezent >= 2,
      });
    }
    return out;
  }

  // ===== Alternatywka — za linę sprzedaje pogłoskę o mapie, w którą sama nie wierzy =====
  function talkAlternatywka() {
    const say = sayAs('alternatywka');
    const q = S.quests;
    if (!S.rumor) {
      const rumor = () => {
        takeItem('lina');
        S.rumor = true;
        S.hudDirty = true;
        log('Oddajesz linę z hakiem.');
        say('(Ogląda linę. Sprawdza węzeł. Chowa ją do plecaka.)\n\nDobra. Umowa to umowa. Na Reddicie mówią, że gdzieś w lesie jest zakopana mapa do prawdziwego miejsca pobytu Kurta Cobaina.\n\nFoliarz podobno wie więcej.\n\n(Wzrusza ramionami.)\n\nKit totalny. Ale pogłoska jest pogłoska.', [
          {label: 'Co za scam. Oddawaj linę.', action: () => say('(Patrzy na ciebie bez wyrazu.)', [{label: 'Żal.', end: true}])},
        ]);
      };
      const giveRope: DialogOption = {label: 'Daj linę', act: true, when: () => has('lina'), action: rumor};
      const offer = () => {
        S.altRope = true;
        S.hudDirty = true;
        say('Fuj! Nie.\n\nAle jak mi przyniesiesz linę, na której mogę się powiesić, to sprzedam ci pogłoskę.', [
          giveRope,
          {label: 'Zobaczę, co się da zrobić.'},
        ]);
      };
      if (S.altRope) {
        return say(has('lina') ? 'Masz linę?' : 'Bez liny nie gadamy.', [giveRope, {label: has('lina') ? 'Jeszcze nie.' : 'Dobra.'}]);
      }
      return say('(Siedzi na ławce ze słuchawkami na uszach.)\n\n(Muzykę słychać aż tutaj: dużo przesteru, mało radości.)', [
        {
          label: 'Co tu robisz?',
          action: () => say('Nic. Tu najwyżej można posłuchać muzyki.\n\nAle kibole i tak słuchają prosto z telefonu.', [
            {label: 'To możemy się całować, jak chcesz.', action: offer},
            {label: 'Aha. To nie przeszkadzam.'},
          ]),
        },
        {label: 'Nic, nic.'},
      ]);
    }
    if (q.main >= 6) return say('Wyglądasz, jakbyś coś wiedział. ...Nie, nie mów. Nie chcę wiedzieć.');
    if (q.main >= 4) return say('Masz tę mapę? Serio? ...Nie, nie pokazuj. Kit to kit.');
    say(inOrder('alternatywka', [
      'To nie jest faza.',
      'Nie lubię ludzi. Ciebie trochę mniej nie lubię.',
      '(Nie zdejmuje słuchawek. Kiwa głową do rytmu.)',
      'Foliarz? Ten w czapce z folii. Ciągle gada o nich.',
    ]));
  }

  // ===== Babka Halina =====
  const HALINA_LINES = [
    'Ta czarna od Nowaków znowu siedzi na ławce w samograjach.\n\nCałymi dniami słucha tej szatańskiej muzyki.',
    'Jak potrzebujesz kija, to szukaj w drzewach. Tylko nie w każdym coś siedzi.',
    'Nasz kapłan to dobry człowiek. A foliarz... też człowiek.',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Te czarodziejskie istoty na łące są nawet milutkie. Ale wstydliwe: za potrzebą chodzą daleko, na sam koniec świata.',
    'Mops się tu pałęta od paru dni. Nie wiadomo czyj. Na pewno nie wiejski, za mądrze patrzy.',
    'Seba znowu kuca pod sklepem. Grażyna mówi, że to przez Karynę. Janusz mówi, że przez kebab.',
  ];

  function talkHalina() {
    const say = sayAs('halina');
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      return say('Papier jakiś? Ten spod Żabki wszystko zbiera. Butelki, papiery, wspomnienia.');
    }
    const lines = [...HALINA_LINES, ...(game.world.gossip || [])];
    say(lines[S.halinaLine++ % lines.length]);
  }

  // ===== Cap Ten — tylko pilnuje =====
  function talkCapTen() {
    sayAs('capten')(inOrder('capten', ['Spokój w wiosce. Tak ma zostać.', 'Straż wiejska. Pilnuję.', 'Kapłan jest w środku. Nie hałasuj.', 'Odmaszerować.']));
  }

  // ===== Kapłan (ksywka: Cap One) =====
  function talkCapOne() {
    sayAs('capone')(inOrder('capone', [
      'Szczęść Boże, wędrowcze.',
      'Kościół otwarty dla wszystkich. Nawet dla foliarza.',
      'Taca w niedzielę. Bez paragonu.',
      '(Kapłan błogosławi cię z przyzwyczajenia i wraca do swoich spraw.)',
    ]));
  }

  // ===== Foliarz (ważny agent) — wie, gdzie jest mapa =====
  function talkFoliarz() {
    const q = S.quests;
    const say = sayAs('foliarz');
    if (q.main === 0) {
      const where = `Gówna po prostu leżą. Poszukaj ${places.gowno}.\n\nDwa gówna, jedno na drugim [C — rzemiosło]. Podkład i polewa. Ma wyglądać porządnie.`;
      // Po „myślę samodzielnie” gracz odpowiada, dopiero potem foliarz pyta „Czego?”
      return say('(Drapie się po ramieniu, tam gdzie inni mają szczepionkę.)\n\nOglądam youtube\'a, dlatego myślę samodzielnie.', [{label: 'No dobra.', action: () => say('Czego?', [{
        label: 'Mówią, że wiesz coś o mapie do Kurta Cobaina.', when: () => S.rumor,
        action: () => say('Ciszej... Mało kto o tym wie i niech tak zostanie.\n\nLegendy i anegdoty mówią, że Kurt Cobain żyje. A mapa istnieje. Wiem, gdzie jest.', [{
          label: 'Jasne. A Doda zrobiła cycki na ul. Płaskiej.',
          action: () => say('Wierz, w co chcesz. Mapa i tak tam jest.\n\nAle nic za darmo. Mam teraz na głowie inny problem.', [{
            label: 'Jaki problem?',
            action: () => say('Taki chuj z pracy ma urodziny, muszę mu dać prezent. On na moje dał mi grzebień.\n(Uchyla czapkę z folii. Pod spodem łysina.)', [{
              label: 'To co ty mu dasz?',
              action: () => say('Wymyślę coś. Pewnie gówno z gównem, niech ma. Przynieś mi.', [{
                label: 'Gówno z gównem?',
                action: () => say(where, [{
                  label: 'Dobra.', end: true,
                  action: () => {
                    q.main = 1;
                    q.prezent = 1;
                    S.hudDirty = true;
                    log('Nowe zadanie: Prezent urodzinowy.');
                  },
                }]),
              }]),
            }]),
          }]),
        }]),
      }, {label: 'Nic, tylko się rozglądam.'}])}]);
    }
    if (q.main === 1) {
      if (has('gzg')) {
        return say('Czy to jest to, o czym myślę?', [
          {
            label: 'Oddaj gówno z gównem', act: true,
            action: () => {
              takeItem('gzg');
              q.prezent = 2;
              setMain(2);
              log('Zadanie ukończone: Prezent urodzinowy.');
              say(`(Foliarz ogląda prezent z każdej strony.)\n\nNa odwal się, tak jak miało być. W sam raz dla niego.\n\nUmowa to umowa. Mapa jest zakopana pod Starym Dębem, ${places.oak}. Szukaj znaku X. Potrzebna ci będzie łopata: zrób ją z kija i kamienia albo kup w Żabce.`, [{label: 'Dzięki!'}]);
            },
          },
          {label: 'Jeszcze nie teraz'},
        ]);
      }
      if (has('gowno', 2)) return say('Masz dwa, ale osobno. Jedno na drugie [C]. Ma wyglądać porządnie.');
      return say(`Gówno z gównem. Dwa gówna, jedno na drugim. Szukaj ${places.gowno}.`);
    }
    if (q.main === 2) return say(`Stary Dąb, ${places.oak}. Znak X. Kop.`);
    if (q.main === 3) {
      return say(has('mapa')
        ? 'Cała mapa? Szybki jesteś. Czytaj.'
        : 'Tylko połowa?\n\nOstatni, kto kręcił się pod dębem z łopatą, to ten spod Żabki. Mówił, że szuka skarbu. Znalazł, jak widać.');
    }
    if (q.main <= 5) return say('Masz mapę? Niech cię prowadzi. Pozdrów go ode mnie... jeśli żyje.\n\nA tamten z pracy nawet nie podziękował. Ale prezent postawił na półce.');
    say('Więc to prawda... Wiedziałem. Nikomu ani słowa. Oni słuchają.');
  }

  // ===== Iluminata (ważny agent) =====
  function talkIluminata() {
    sayAs('iluminata')(inOrder('iluminata', [
      'Nie rozmawiamy. Nigdy się nie spotkaliśmy.',
      '(Patrzy na ciebie jednym okiem. Drugie ma zasłonięte grzywką.)',
      'Foliarz? Niech gada. Nikt mu nie wierzy. I o to chodzi.',
      'Ładna dziś pogoda. Zamówiona na wtorek.',
    ]));
  }

  // ===== Żabka (sklep) =====
  function talkZabka() {
    const say = sayAs('zabka');
    const back: DialogOption = {label: 'Wróć', action: talkZabka};
    const buy = (id: ItemId, price: number) => {
      if (S.gold < price) return say('Za darmo to w kościele.', [back]);
      addGold(-price);
      addItem(id);
      log(`Kupujesz: ${ITEMS[id].name} (-${price}g).`);
      talkZabka();
    };
    const sell = (id: ItemId, price: number) => {
      takeItem(id);
      addGold(price);
      log(`Sprzedajesz: ${ITEMS[id].name} (+${price}g).`);
      talkZabka();
    };
    say(`Dzień dobry w Żabce. Czego?\n(${S.gold ? `Masz ${S.gold}g` : '0g. Jesteś biedakiem.'})`, [
      ...SHOP.buy.map(o => ({label: `Kup: ${ITEMS[o.item].name}`, price: o.price, action: () => buy(o.item, o.price)})),
      ...SHOP.sell.map(o => ({label: `Sprzedaj: ${ITEMS[o.item].name}`, price: o.price, icon: '💰', when: () => has(o.item), action: () => sell(o.item, o.price)})),
      {
        label: 'Sprzedaj: Gówno z gównem', act: true, when: () => has('gzg'),
        action: () => say('Gówno z gównem? Nie. Nawet ja mam jakieś standardy. To najgorszej jakości towar, jaki w życiu widziałem.', [back]),
      },
      {label: 'Jakieś plotki?', action: () => say('Plotki to u Haliny. W Żabce się kupuje.', [back])},
      {label: 'Do widzenia'},
    ]);
  }

  // ===== Menel — ma drugą połowę mapy =====
  function talkMenel() {
    const say: Say = (text, opts) => showDialog('Menel', CHARACTER_TYPES.menel.icon, text, opts);
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      if (has('malpka')) {
        return say('O... to jest to, o czym myślę?', [
          {
            label: 'Daj mu małpkę', act: true,
            action: () => {
              takeItem('malpka');
              log('Menel oddaje ci drugą połowę mapy.');
              addItem('mapa2');
              say('(Menel wyciąga z kieszeni zmięty papier.)\n\nMasz. Trzymałem na czarną godzinę. Ale ta godzina właśnie wybiła.', [{label: 'Dzięki.'}]);
            },
          },
          {label: 'Jeszcze nie'},
        ]);
      }
      S.menelAsked = true;
      S.hudDirty = true;
      return say('Mapa? Może małpka?\n\nPołowa mapy? Może mam, może nie mam. Przynieś małpkę z Żabki, to pogadamy.', [
        {label: 'Skąd wezmę małpkę?', action: () => say('Z Żabki, a skąd. Pięć dych. Nie mów, że dla mnie.')},
        {label: 'Zobaczymy.'},
      ]);
    }
    say(inOrder('menel', CHARACTER_TYPES.menel.lines));
  }

  // ===== Mops Kurta =====
  function talkMops() {
    if (S.quests.main === 5 && !S.mopsFollowing) {
      S.mopsFollowing = true;
      S.hudDirty = true;
      return log('Mówisz „Kurt Cobain” i mops od razu nadstawia uszu. Idzie za tobą.');
    }
    if (S.mopsWithKurt) return log('Mops leży u stóp Kurta Cobaina. Ani myśli się stąd ruszać.', { minor: true });
    if (S.mopsFollowing) return log('Mops dyszy. Idzie za tobą. Jest zadowolony.', { minor: true });
    log(`Mops: ${inOrder('mops', CHARACTER_TYPES.mops.lines)}`);
  }

  // ===== Wampir =====
  function talkWampir() {
    const t = CHARACTER_TYPES.wampir;
    const say: Say = (text, opts) => showDialog(t.name, t.icon, text, opts);
    say(inOrder('wampir', [
      '(Wampir mruży oczy. Słońce mu nie służy.)',
      '(Wampir patrzy na ciebie spod grzywki. Długo.)',
      'Nie, dziękuję. Nie piję... wina.',
    ]), [
      {label: 'Jak masz na imię?', action: () => say('Edward.')},
      {label: 'Nic, nic.'},
    ]);
  }

  // ===== Kurt =====
  function talkKurt() {
    const q = S.quests;
    const say = sayAs('kurt');
    if (q.main >= 6) return say('Cicho sza, pamiętasz? 🎸');

    const finale = () => say('Dobra. Zagram ci coś. Ale nikomu ani słowa, umowa?', [{
      label: 'Umowa.', end: true,
      action: () => {
        setMain(6);
        log('Zadanie ukończone: Pogłoska.');
        game.showEnding();
      },
    }]);
    const wand = () => has('rozdzka')
      ? say('Czekaj... to różdżka bylejakości? Stary... to jest bardziej grunge niż wszystko, co kiedykolwiek nagrałem.', [{label: 'Dzięki?', action: finale}])
      : finale();

    if (q.main === 5) {
      if (S.mopsFollowing) {
        S.mopsFollowing = false;
        S.mopsWithKurt = true;   // mops zostaje u Kurta Cobaina
        return say('(Mops rzuca się Kurtowi Cobainowi na kolana i chrząka jak lokomotywa.)\n\nStary... Przyprowadziłeś go. Nie wiem, co powiedzieć.', [{label: 'Nie ma sprawy.', action: wand}]);
      }
      return say('Bez mopsa nie gram. Uciekł do wioski. Ma na obroży literkę K.');
    }

    const askMops = () => say('Słuchaj... chętnie bym ci coś zagrał, ale mam problem.\n\nMój mops uciekł. Trzy dni temu poszedł do wioski i nie wrócił. Bez niego nie gram.\n\nPrzyprowadź go, to pogadamy.', [{
      label: 'Przyprowadzę.', end: true,
      action: () => {
        setMain(5);
        log('Nowe zadanie: przyprowadź mopsa Kurta Cobaina.');
      },
    }]);

    say('O kurczę. Ktoś mnie znalazł.', [{
      label: 'Kurt Cobain?!',
      action: () => {
        S.kurtKnown = true;
        say('Ciii. Nie tak głośno. Tak, to ja.\n\nWszyscy myślą, że... no wiesz. A ja tu siedzę, stroję gitarę i karmię czarodziejskie istoty.', [
          {label: 'Ale jak to możliwe?', action: () => say('Legendy i anegdoty, stary. Ludzie wierzą w to, w co chcą. A foliarz trzyma gębę na kłódkę. Dobry chłop.', [{label: 'Dalej', action: askMops}])},
          {label: 'Lubię „Smells Like Teen Spirit”.', action: () => say('Jezu, kolejny. Nienawidziłem tego gówna. Zrobiliśmy to na odwal się.', [{label: 'Dalej', action: askMops}])},
        ]);
      },
    }]);
  }

  // ===== Kopanie pod Starym Dębem =====
  function dig() {
    if (!has('lopata')) {
      log('Ziemia jest tu miękka. Gdyby tylko mieć łopatę...');
      return;
    }
    S.dug = true;
    addItem('mapa1');
    setMain(3);
    showDialog('Stary Dąb', '🌳', '(Kopiesz. Łopata, która jest kilofem, uderza w coś twardego.)\n\n(Skrzynka. W środku mapa, a raczej jej połowa. Druga jest oderwana.)',
      [{label: 'Ktoś tu był przede mną.'}]);
  }

  const canDig = () => S.quests.main >= 2 && !S.dug;

  // ===== Rozmowa z dowolną postacią =====
  const NPC_TALK: Record<string, () => void> = {
    capone: talkCapOne,
    capten: talkCapTen,
    zabka: talkZabka,
    halina: talkHalina,
    alternatywka: talkAlternatywka,
    kurt: talkKurt,
    foliarz: talkFoliarz,
    iluminata: talkIluminata,
  };

  function talkTo(e: EntityRef): void {
    if (e.kind === 'npc') return NPC_TALK[e.id]();
    if (e.kind === 'frog') return;
    if (e.type === 'menel') return talkMenel();
    if (e.type === 'mops') return talkMops();
    if (e.type === 'wampir') return talkWampir();
    const t = CHARACTER_TYPES[e.type];
    log(`${t.name}: ${inOrder(e.type, t.first ? [t.first, ...t.lines] : t.lines)}`);
  }

  return {questTexts, talkTo, dig, canDig};
}
