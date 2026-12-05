// Fabuła i rozmowy — wspólne dla obu wersji gry.
// Etapy głównego zadania (S.quests.main):
//   0 — wioska (plotka o mapie, straż, kapłan)       1 — prezent urodzinowy dla kolegi kapłana
//   2 — kopanie pod Starym Dębem                     3 — druga połowa mapy
//   4 — droga do Kurta                               5 — mops Kurta
//   6 — koniec

import { ITEMS, SHOP } from './items.js';
import { NPCS, CHARACTER_TYPES } from './characters.js';
import { pick } from './util.js';

export function createStory(game) {
  const { S, has, count, addItem, takeItem, addGold, setMain, log, showDialog } = game;
  // Opisy miejsc zależą od aktualnego widoku (z góry / z boku), więc czytamy je za każdym razem
  const places = new Proxy({}, { get: (_, k) => game.world.places[k] });
  const sayAs = id => (text, opts) => showDialog(game.nameOf({ kind: 'npc', id }), NPCS[id].icon, text, opts);

  // ===== Zadania (panel boczny) =====
  // „Cap One” pada tylko jako ksywka nad postacią; w tekstach to „kapłan”.
  function mainQuestText() {
    switch (S.quests.main) {
      case 0:
        if (S.capTenMet) return 'Straż wpuszcza cię do kapłana. Kościół jest w wiosce.';
        if (S.rumor) return 'Alternatywka z ławki sprzedała ci pogłoskę: gdzieś jest mapa do Kurta Cobaina, a kapłan wie, gdzie. Sama w to nie wierzy. Przed kościołem stoi straż.';
        if (S.altRope) return has('lina') ? 'Masz linę. Zanieś ją alternatywce z ławki.' : 'Alternatywka z ławki sprzeda ci pogłoskę za linę. Lina musi gdzieś leżeć poza wioską.';
        return 'Rozejrzyj się po wiosce i pogadaj z ludźmi.';
      case 1: return 'Kapłan powie, gdzie jest mapa, jak dostanie prezent urodzinowy dla kolegi z pracy.';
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
    if (q.prezent >= 1) {
      out.push({
        title: 'Prezent urodzinowy',
        text: q.prezent >= 2 ? 'Kapłan ma prezent. Niech tamten się cieszy.'
          : `Gówno z gównem dla kolegi kapłana. Gówna leżą ${places.gowno} (${Math.min(count('gowno'), 2)}/2). Połóż jedno na drugim [C] i zanieś kapłanowi.`,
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
        say('(Ogląda linę. Sprawdza węzeł. Chowa ją do plecaka.)\n\nDobra. Umowa to umowa. Gdzieś tam jest mapa do Kurta.\n\nTak, tego Kurta. Podobno kapłan wie, gdzie ona jest.\n\n(Wzrusza ramionami.)\n\nKit totalny. Ale pogłoska jest pogłoska.', [
          { label: 'Kurt Cobain nie żyje. Od lat.', action: () => say('No. Mówię przecież, że kit.\n\n(Zakłada słuchawki z powrotem.)') },
          { label: 'Mapa do Kurta. Jasne.', action: () => say('Ja ci tylko sprzedaję. Nie mówię, że masz kupować.\n\n(Zakłada słuchawki z powrotem.)') },
        ]);
      };
      const giveRope = { label: 'Daj linę', when: () => has('lina'), action: rumor };
      const offer = () => {
        S.altRope = true;
        S.hudDirty = true;
        say('Ew, nie.\n\nAle jak mi przyniesiesz linę, na której mogę się powiesić, to sprzedam ci pogłoskę.', [
          giveRope,
          { label: 'Zobaczę, co się da zrobić.' },
        ]);
      };
      if (S.altRope) {
        return say(has('lina') ? 'Masz linę?' : 'Bez liny nie gadamy.', [giveRope, { label: has('lina') ? 'Jeszcze nie.' : 'Dobra.' }]);
      }
      return say('(Siedzi na ławce ze słuchawkami na uszach. Muzykę słychać aż tutaj: dużo przesteru, mało radości.)', [
        {
          label: 'Co tu robisz?',
          action: () => say('Nic. Tu najwyżej można posłuchać muzyki.\n\nAle kibole i tak słuchają prosto z telefonu.', [
            { label: 'To możemy się całować, jak chcesz.', action: offer },
            { label: 'Aha. To nie przeszkadzam.' },
          ]),
        },
        { label: 'Nic, nic.', action: () => say('(Nawet nie zdjęła słuchawek.)') },
      ]);
    }
    if (q.main >= 6) return say('Wyglądasz, jakbyś coś wiedział. ...Nie, nie mów. Nie chcę wiedzieć.');
    if (q.main >= 4) return say('Masz tę mapę? Serio? ...Nie, nie pokazuj. Kit to kit.');
    say(pick([
      'To nie jest faza.',
      'Nie lubię ludzi. Ciebie trochę mniej nie lubię.',
      '(Nie zdejmuje słuchawek. Kiwa głową do rytmu.)',
      'Kapłan? Kościół jest tam. Tylko straż nikogo nie wpuszcza bez powodu.',
    ]));
  }

  // ===== Babka Halina =====
  const HALINA_LINES = [
    'Ta czarna od Nowaków znowu siedzi na ławce w tych słuchawkach. Całymi dniami słucha tego swojego wycia.',
    'Jak potrzebujesz gałęzi, to szukaj w drzewach. Tylko nie w każdym siedzi gałęź.',
    'Nasz kapłan to dobry człowiek. Tylko w pracy go nie lubią.',
    'Cap Ten pilnuje wioski od trzydziestu lat. Wcześniej pływał. Albo latał. Nikt już nie pamięta.',
    'Te czarodziejskie istoty na łące są nawet milutkie. Ale wstydliwe: za potrzebą chodzą daleko, na sam koniec świata.',
    'Mops się tu pałęta od paru dni. Nie wiadomo czyj. Na pewno nie wiejski, za mądrze patrzy.',
    'Seba znowu kuca pod sklepem. Grażyna mówi, że to przez Karynę. Janusz mówi, że przez kebab.',
  ];
  function talkHalina() {
    const say = sayAs('halina');
    if (S.quests.main === 3 && !has('mapa2') && !has('mapa')) {
      return say('Papier jakiś? Ten spod sklepu wszystko zbiera. Butelki, papiery, wspomnienia.');
    }
    const lines = [...HALINA_LINES, ...(game.world.gossip || [])];
    say(lines[S.halinaLine++ % lines.length]);
  }

  // ===== Cap Ten — tylko pilnuje =====
  function talkCapTen(e) {
    const say = sayAs('capten');
    if (S.capTenMet) return say(pick(['Spokój w wiosce. Tak ma zostać.', 'Kapłan jest w środku. Nie hałasuj.', 'Odmaszerować.']));
    const letIn = () => say('Ta w słuchawkach? Ona słucha muzyki, od której kwiaty więdną.\n\n...Dobra. Wejdź. Tylko krótko.', [{
      label: 'Dzięki.',
      action: () => { S.capTenMet = true; S.hudDirty = true; game.world.stepAside(e); log('Cap Ten robi krok w bok.'); },
    }]);
    say('Stój! Straż wiejska. Nie widziałem cię tu wcześniej.', [
      {
        label: 'Chcę pogadać z kapłanem.', when: () => S.rumor,
        action: () => say('W jakiej sprawie?', [
          {
            label: 'Podobno wie coś o mapie do Kurta Cobaina.',
            action: () => say('Kto tak mówi?', [{ label: 'Alternatywka z ławki.', action: letIn }]),
          },
          { label: 'Nieważne.' },
        ]),
      },
      { label: 'Co tu pilnujesz?', when: () => !S.rumor, action: () => say('Kościoła. I kapłana. Obcych bez sprawy nie wpuszczam.') },
      { label: 'Niczego, tylko przechodzę.', action: () => say('To przechodź. Wolnym krokiem.') },
    ]);
  }

  // ===== Kapłan (ksywka: Cap One) =====
  function talkCapOne() {
    const q = S.quests;
    const say = sayAs('capone');
    if (q.main === 0) {
      if (!S.capTenMet) return say('Hm? Nie znamy się. Obcych przyjmuję tylko wtedy, gdy wpuści ich straż.');
      const where = `Czarodziejskie istoty to i owo po sobie zostawiają. Tylko wstydliwe są, przy ludziach tego nie robią. Poszukaj ${places.gowno}.\n\nDwa gówna, jedno na drugim [C — rzemiosło]. Podkład i polewa. Ma wyglądać porządnie.`;
      return say('Witaj, wędrowcze. Co cię sprowadza?', [{
        label: 'Mówią, że wiesz coś o mapie do Kurta Cobaina.',
        action: () => say('Ciszej... Mało kto o tym wie i niech tak zostanie.\n\nLegendy i anegdoty mówią, że Kurt żyje. A mapa istnieje. Wiem, gdzie jest.', [{
          label: 'Jasne. A Elvis sprzedaje frytki nad morzem.',
          action: () => say('Wierz, w co chcesz. Mapa i tak tam jest.\n\nAle nic za darmo. Mam teraz na głowie inny problem.', [{
            label: 'Jaki problem?',
            action: () => say('Taki chuj z pracy ma urodziny. Na moje dał mi grzebień.\n\n(Uchyla czapkę. Pod spodem łysina.)', [{
              label: 'To co ty mu dasz?',
              action: () => say('Wymyślę coś. Pewnie gówno z gównem, niech ma. Przynieś mi.', [{
                label: '...Gówno z gównem?',
                action: () => say(where, [{
                  label: 'Dobra.',
                  action: () => { q.main = 1; q.prezent = 1; S.hudDirty = true; log('Nowe zadanie: Prezent urodzinowy.'); },
                }]),
              }]),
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
              q.prezent = 2; setMain(2);
              log('Zadanie ukończone: Prezent urodzinowy.');
              say(`(Kapłan ogląda prezent z każdej strony.)\n\nPodkład, polewa... Na odwal się, ale z sercem. W sam raz dla niego.\n\nUmowa to umowa. Mapa jest zakopana pod Starym Dębem, ${places.oak}. Szukaj znaku X. Potrzebna ci będzie łopata: zrób ją z kija i kamienia albo kup u Zenka.`, [{ label: 'Dzięki!' }]);
            },
          },
          { label: 'Jeszcze nie teraz' },
        ]);
      }
      if (has('gowno', 2)) return say('Masz dwa, ale osobno. Jedno na drugie [C]. Ma wyglądać porządnie.');
      return say(`Gówno z gównem. Dwa gówna, jedno na drugim. Szukaj ${places.gowno}.`);
    }
    if (q.main === 2) return say(`Stary Dąb, ${places.oak}. Znak X. Kop.`);
    if (q.main === 3) {
      return say(has('mapa') || has('mapa2')
        ? 'Obie połówki? Szybki jesteś. Złóż je i czytaj.'
        : 'Tylko połowa?\n\n...Ostatni, kto kręcił się pod dębem z łopatą, to ten spod sklepu. Mówił, że szuka skarbu. Znalazł, jak widać.');
    }
    if (q.main <= 5) return say('Masz mapę? Niech cię prowadzi. Pozdrów go ode mnie... jeśli żyje.\n\nA tamten z pracy nawet nie podziękował. Ale prezent postawił na półce.');
    say('Więc to prawda... Nie mów nikomu. Ja też nie powiem. Tajemnica spowiedzi.');
  }

  // ===== Zenek =====
  function talkZenek() {
    const say = sayAs('zenek');
    const back = { label: 'Wróć', action: talkZenek };
    const buy = (id, price) => {
      if (S.gold < price) return say('Za darmo to w kościele.', [back]);
      addGold(-price); addItem(id);
      log(`Kupujesz: ${ITEMS[id].name} (-${price}g).`);
      talkZenek();
    };
    const sell = (id, price) => {
      takeItem(id); addGold(price);
      log(`Sprzedajesz: ${ITEMS[id].name} (+${price}g).`);
      talkZenek();
    };
    say(`Zenek, handel i usługi. Czego?\n(Masz ${S.gold}g)`, [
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

  // ===== Wampir =====
  function talkWampir() {
    const t = CHARACTER_TYPES.wampir;
    const say = (text, opts) => showDialog(t.name, t.icon, text, opts);
    say(pick([
      '(Wampir mruży oczy. Słońce mu nie służy.)',
      '(Wampir patrzy na ciebie spod grzywki. Długo.)',
      'Nie, dziękuję. Nie piję... wina.',
    ]), [
      { label: 'Jak masz na imię?', action: () => say('Edward.') },
      { label: 'Nic, nic.' },
    ]);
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
          { label: 'Ale jak to możliwe?', action: () => say('Legendy i anegdoty, stary. Ludzie wierzą w to, w co chcą. A kapłan trzyma gębę na kłódkę. Dobry chłop.', [{ label: 'Dalej', action: askMops }]) },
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
  const NPC_TALK = { capone: talkCapOne, capten: talkCapTen, zenek: talkZenek, halina: talkHalina, alternatywka: talkAlternatywka, kurt: talkKurt };
  function talkTo(e) {
    if (e.kind === 'npc') return NPC_TALK[e.id](e);
    if (e.type === 'menel') return talkMenel();
    if (e.type === 'mops') return talkMops();
    if (e.type === 'wampir') return talkWampir();
    const t = CHARACTER_TYPES[e.type];
    log(`${t.name}: ${pick(t.lines)}`);
  }

  return { questTexts, talkTo, dig, canDig };
}
