// Fabuła i rozmowy — wspólne dla obu wersji gry.
// Etapy głównego zadania (S.quests.main):
//   0 — wioska (plotka o mapie, Cap Ten, Cap One)   1 — dowód pokory
//   2 — kopanie pod Starym Dębem                     3 — druga połowa mapy
//   4 — droga do Kurta                               5 — mops Kurta
//   6 — koniec

import { ITEMS, SHOP } from './items.js';
import { NPCS, CHARACTER_TYPES } from './characters.js';
import { pick } from './util.js';

export function createStory(game) {
  const { S, has, count, addItem, takeItem, addGold, setMain, log, showDialog } = game;
  const places = game.world.places;
  const sayAs = id => (text, opts) => showDialog(game.nameOf({ kind: 'npc', id }), NPCS[id].icon, text, opts);

  // ===== Zadania (panel boczny) =====
  function mainQuestText() {
    switch (S.quests.main) {
      case 0:
        if (S.capTenMet) return 'Cap Ten wpuszcza cię do Cap One (kościół).';
        if (S.rumor) return 'Babka Halina wspomniała o jakiejś mapie do Kurta Cobaina. Bzdura. Ale podobno Cap One coś o niej wie, tylko Cap Ten nikogo do niego nie wpuszcza.';
        return 'Rozejrzyj się po wiosce.';
      case 1: return 'Cap One chce dowodu pokory, zanim zdradzi, gdzie jest mapa.';
      case 2: return `Wykop mapę spod Starego Dębu (${places.oak}). Potrzebna łopata.`;
      case 3:
        if (has('mapa')) return 'Mapa jest cała. Przeczytaj ją [M].';
        if (has('mapa2')) return 'Masz obie połówki. Złóż je [C].';
        if (S.menelAsked) return 'Menel odda drugą połówkę mapy za flaszkę.';
        return 'Pod dębem była tylko połowa mapy. Kto ma drugą?';
      case 4: return `Podążaj za mapą: ${places.route}.`;
      case 5: return S.mopsFollowing ? 'Zaprowadź mopsa do Kurta.' : 'Kurt nie zagra bez swojego mopsa. Mops uciekł do wioski.';
      default: return 'Kurt żyje. Cicho sza.';
    }
  }

  function questTexts() {
    const q = S.quests, out = [];
    out.push({ title: 'Mapa do Kurta', text: mainQuestText(), done: q.main >= 6 });
    if (q.pokora >= 1) {
      out.push({
        title: 'Dowód pokory',
        text: q.pokora >= 2 ? 'Cap One przyjął ofiarę.'
          : `Zbierz gówna po czarodziejskich istotach ${places.meadow} (${Math.min(count('gowno'), 2)}/2), połącz je [C] w gówno z gównem i zanieś Cap One.`,
        done: q.pokora >= 2,
      });
    }
    return out;
  }

  // ===== Babka Halina — plotka o mapie pada mimochodem =====
  const HALINA_LINES = [
    'Jak potrzebujesz gałęzi, to szukaj w drzewach. Tylko nie w każdym siedzi gałęź.',
    'Cap One to dobry człowiek. Tylko te jego zachcianki...',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Te czarodziejskie istoty na łące są nawet milutkie. Tylko sprzątać po nich nikt nie chce.',
    'Mops się tu pałęta od paru dni. Nie wiadomo czyj. Na pewno nie wiejski, za mądrze patrzy.',
    'Seba znowu kuca pod sklepem. Grażyna mówi, że to przez Karynę. Janusz mówi, że przez kebab.',
    ...(game.world.gossip || []),
  ];
  function talkHalina() {
    const say = sayAs('halina');
    if (!S.rumor) {
      S.rumor = true;
      S.hudDirty = true;
      return say('A, ktoś nowy! Ty to nawet nie wiesz, co się tu wyprawia.\n\nGrażyna pokłóciła się z Januszem o sandały. Listonosz znowu zgubił paczkę. Zdzichu od Kowalskich do reszty zbzikował, gada, że jest jakaś mapa do Kurta Cobaina, tego od gitary, i że Cap One coś o niej wie.\n\nA u Zenka znowu podrożało masło.', [
        {
          label: 'Czekaj. Mapa do Kurta Cobaina?',
          action: () => say('No tak gadał. Ale on też gada, że ryby w stawie się z nim kłócą.\n\nCap One by wiedział, tylko że do niego Cap Ten nikogo nie wpuszcza.', [
            { label: 'Kurt Cobain nie żyje. Od lat.', action: () => say('No właśnie mówię, że zbzikował.') },
          ]),
        },
        { label: 'Masło, mówi pani...', action: () => say('Masło, dziecko. Wszystko w górę. Tylko renta w dół.') },
      ]);
    }
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      return say('Papier jakiś? Ten spod sklepu wszystko zbiera. Butelki, papiery, wspomnienia.');
    }
    say(HALINA_LINES[S.halinaLine++ % HALINA_LINES.length]);
  }

  // ===== Cap Ten — tylko pilnuje =====
  function talkCapTen(e) {
    const say = sayAs('capten');
    if (S.capTenMet) return say(pick(['Spokój w wiosce. Tak ma zostać.', 'Cap One jest w środku. Nie hałasuj.', 'Odmaszerować.']));
    const letIn = () => say('Babka Halina mówi dużo rzeczy. W zeszłym tygodniu mówiła, że widziała nad stawem UFO.\n\n...Dobra. Wejdź. Tylko krótko.', [{
      label: 'Dzięki.',
      action: () => { S.capTenMet = true; S.hudDirty = true; game.world.stepAside(e); log('Cap Ten robi krok w bok.'); },
    }]);
    say('Stój! Cap Ten, straż wiejska. Nie widziałem cię tu wcześniej.', [
      {
        label: 'Chcę pogadać z Cap One.', when: () => S.rumor,
        action: () => say('W jakiej sprawie?', [
          { label: 'Babka Halina mówi, że on coś wie o mapie do Kurta Cobaina.', action: letIn },
          { label: 'Nieważne.' },
        ]),
      },
      { label: 'Co tu pilnujesz?', when: () => !S.rumor, action: () => say('Kościoła. I Cap One. Obcych bez sprawy nie wpuszczam.') },
      { label: 'Niczego, tylko przechodzę.', action: () => say('To przechodź. Wolnym krokiem.') },
    ]);
  }

  // ===== Cap One =====
  function talkCapOne() {
    const q = S.quests;
    const say = sayAs('capone');
    if (q.main === 0) {
      if (!S.capTenMet) return say('Hm? Nie znamy się. Obcych przyjmuję tylko wtedy, gdy wpuści ich Cap Ten.');
      return say('Witaj, wędrowcze. Jestem Cap One. Co cię sprowadza?', [{
        label: 'Babka Halina gada coś o mapie do Kurta Cobaina.',
        action: () => say('Ciszej... Mało kto o tym wie i niech tak zostanie.\n\nLegendy i anegdoty mówią, że Kurt żyje. A mapa istnieje. Wiem, gdzie jest.', [{
          label: 'Jasne. A Elvis sprzedaje frytki nad morzem.',
          action: () => say('Wierz, w co chcesz. Mapa i tak tam jest.\n\nAle nie powiem tego byle komu. Najpierw dowód pokory.', [{
            label: 'Niech będzie. Jaki dowód?',
            action: () => say(`Przynieś mi gówno z gównem.\n\nCzarodziejskie istoty ${places.meadow}... zostawiają po sobie pewne rzeczy. Zbierz dwa gówna i połącz je ze sobą [C — rzemiosło]. To będzie twoja ofiara.`, [{
              label: '...Dobra.',
              action: () => { q.main = 1; q.pokora = 1; S.hudDirty = true; log('Nowe zadanie: Dowód pokory.'); },
            }]),
          }]),
        }]),
      }]);
    }
    if (q.main === 1) {
      if (has('gzg')) {
        return say('Czy to jest to, o czym myślę?', [
          {
            label: 'Oddaj gówno z gównem',
            action: () => {
              takeItem('gzg');
              q.pokora = 2; setMain(2);
              log('Zadanie ukończone: Dowód pokory.');
              say(`(Cap One ogląda dar z namaszczeniem.)\n\nTak... Bylejakość w najczystszej postaci. Gorzej już się nie dało. Test pokory zaliczony.\n\nMapa jest zakopana pod Starym Dębem, ${places.oak}. Szukaj znaku X. Potrzebna ci będzie łopata: zrób ją z kija i kamienia albo kup u Zenka.`, [{ label: 'Dzięki, Cap One!' }]);
            },
          },
          { label: 'Jeszcze nie teraz' },
        ]);
      }
      if (has('gowno', 2)) return say('Masz dwa gówna, ale osobno. Połącz je [C]. Gówno Z gównem. To ważne.');
      return say(`Dwa gówna. Połączone. Gówno z gównem. Nie komplikuj tego.\n\nIstoty są ${places.meadow}.`);
    }
    if (q.main === 2) return say(`Stary Dąb, ${places.oak}. Znak X. Kop.`);
    if (q.main === 3) {
      return say(has('mapa') || has('mapa2')
        ? 'Obie połówki? Szybki jesteś. Złóż je i czytaj.'
        : 'Tylko połowa?\n\n...Ostatni, kto kręcił się pod dębem z łopatą, to ten spod sklepu. Mówił, że szuka skarbu. Znalazł, jak widać.');
    }
    if (q.main <= 5) return say('Masz mapę? Niech cię prowadzi. Pozdrów go ode mnie... jeśli żyje.');
    say('Więc to prawda... Nie mów nikomu. Ja też nie powiem. Tajemnica spowiedzi.');
  }

  // ===== Zenek =====
  function talkZenek() {
    const say = sayAs('zenek');
    const back = { label: 'Wróć', action: talkZenek };
    const buy = (id, price) => {
      if (S.gold < price) return say('Za darmo to w kościele. U Cap One.', [back]);
      addGold(-price); addItem(id);
      log(`Kupujesz: ${ITEMS[id].name} (-${price}g).`);
      talkZenek();
    };
    const sell = (id, price) => {
      takeItem(id); addGold(price);
      log(`Sprzedajesz: ${ITEMS[id].name} (+${price}g).`);
      talkZenek();
    };
    say(`Zenek, handel i usługi. Czego?\n\n(Masz ${S.gold}g)`, [
      ...SHOP.buy.map(o => ({ label: `Kup: ${ITEMS[o.item].name} (${o.price}g)`, action: () => buy(o.item, o.price) })),
      ...SHOP.sell.map(o => ({ label: `Sprzedaj: ${ITEMS[o.item].name} (${o.price}g)`, when: () => has(o.item), action: () => sell(o.item, o.price) })),
      {
        label: 'Sprzedaj: Gówno z gównem', when: () => has('gzg'),
        action: () => say('Gówno z gównem? Nie. Nawet ja mam jakieś standardy. To najgorszej jakości towar, jaki w życiu widziałem.', [back]),
      },
      { label: 'Jakieś plotki?', action: () => say('Plotki to u Haliny. U mnie się kupuje.', [back]) },
      { label: 'Do widzenia' },
    ]);
  }

  // ===== Menel — ma drugą połowę mapy =====
  function talkMenel() {
    const say = (text, opts) => showDialog('Menel', CHARACTER_TYPES.menel.icon, text, opts);
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      if (has('jabol')) {
        return say('O... to jest to, o czym myślę?', [
          {
            label: 'Daj mu jabola',
            action: () => {
              takeItem('jabol');
              addItem('mapa2');
              log('Menel oddaje ci drugą połowę mapy.');
              say('(Menel wyciąga z kieszeni zmięty papier.)\n\nMasz. Trzymałem na czarną godzinę. Ale ta godzina właśnie wybiła.', [{ label: 'Dzięki.' }]);
            },
          },
          { label: 'Jeszcze nie' },
        ]);
      }
      S.menelAsked = true;
      S.hudDirty = true;
      return say('Mapa? Połowa? ...Może mam, może nie mam.\n\nZa darmo to nic nie ma. Flaszka. Wtedy pogadamy.', [
        { label: 'Skąd wezmę flaszkę?', action: () => say('U Zenka, a skąd. Jabol, pięć dych. Nie mów, że dla mnie.') },
        { label: 'Zobaczymy.' },
      ]);
    }
    say(pick(CHARACTER_TYPES.menel.lines));
  }

  // ===== Mops Kurta =====
  function talkMops() {
    if (S.quests.main === 5 && !S.mopsFollowing) {
      S.mopsFollowing = true;
      S.hudDirty = true;
      return log('Słyszysz „Kurt” i mops od razu nadstawia uszu. Idzie za tobą.');
    }
    if (S.mopsFollowing) return log('Mops dyszy. Idzie za tobą. Jest zadowolony.');
    log(`Mops: ${pick(CHARACTER_TYPES.mops.lines)}`);
  }

  // ===== Kurt =====
  function talkKurt() {
    const q = S.quests;
    const say = (text, opts) => sayAs('kurt')(text, opts);
    if (q.main >= 6) return say('Cicho sza, pamiętasz? 🎸');

    const finale = () => say('Dobra. Zagram ci coś. Ale nikomu ani słowa, umowa?', [{
      label: 'Umowa.',
      action: () => { setMain(6); log('Zadanie ukończone: Mapa do Kurta.'); game.showEnding(); },
    }]);
    const wand = () => has('rozdzka')
      ? say('Czekaj... to różdżka bylejakości? Stary... to jest bardziej grunge niż wszystko, co kiedykolwiek nagrałem.', [{ label: 'Dzięki?', action: finale }])
      : finale();

    if (q.main === 5) {
      if (S.mopsFollowing) {
        return say('(Mops rzuca się Kurtowi na kolana i chrząka jak lokomotywa.)\n\nStary... Przyprowadziłeś go. Nie wiem, co powiedzieć.', [{ label: 'Nie ma sprawy.', action: wand }]);
      }
      return say('Bez mopsa nie gram. Uciekł do wioski. Ma na obroży literkę K.');
    }

    const askMops = () => say('Słuchaj... chętnie bym ci coś zagrał, ale mam problem.\n\nMój mops uciekł. Trzy dni temu poszedł do wioski i nie wrócił. Bez niego nie gram.\n\nPrzyprowadź go, to pogadamy.', [{
      label: 'Przyprowadzę.',
      action: () => { setMain(5); log('Nowe zadanie: przyprowadź mopsa Kurta.'); },
    }]);

    say('...O kurczę. Ktoś mnie znalazł.', [{
      label: 'Kurt? Kurt Cobain?!',
      action: () => {
        S.kurtKnown = true;
        say('Ciii. Nie tak głośno. Tak, to ja.\n\nWszyscy myślą, że... no wiesz. A ja tu siedzę, stroję gitarę i karmię czarodziejskie istoty.', [
          { label: 'Ale jak to możliwe?', action: () => say('Legendy i anegdoty, stary. Ludzie wierzą w to, w co chcą. A Cap One trzyma gębę na kłódkę. Dobry chłop.', [{ label: 'Dalej', action: askMops }]) },
          { label: 'Mam mapę!', action: () => say('Widzę. Ta mapa miała zostać pod dębem na zawsze. Połowa, przynajmniej. No ale trudno.', [{ label: 'Dalej', action: askMops }]) },
        ]);
      },
    }]);
  }

  // ===== Kopanie pod Starym Dębem =====
  function dig() {
    if (!has('lopata')) { log('Ziemia jest tu miękka. Gdyby tylko mieć łopatę...'); return; }
    S.dug = true;
    addItem('mapa1');
    setMain(3);
    showDialog('Stary Dąb', '🌳', 'Kopiesz... Łopata (która jest kilofem) uderza w coś twardego.\n\nSkrzynka! W środku: mapa. A raczej jej połowa. Druga jest oderwana.\n\nKtoś tu już był przed tobą.');
  }
  const canDig = () => S.quests.main >= 2 && !S.dug;

  // ===== Rozmowa z dowolną postacią =====
  const NPC_TALK = { capone: talkCapOne, capten: talkCapTen, zenek: talkZenek, halina: talkHalina, kurt: talkKurt };
  function talkTo(e) {
    if (e.kind === 'npc') return NPC_TALK[e.id](e);
    if (e.type === 'menel') return talkMenel();
    if (e.type === 'mops') return talkMops();
    const t = CHARACTER_TYPES[e.type];
    log(`${t.name}${t.rodzaj ? ` (${t.rodzaj})` : ''}: ${pick(t.lines)}`);
  }

  return { questTexts, talkTo, dig, canDig };
}
