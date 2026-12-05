// Lista zmian pokazywana w panelu bocznym. Jeden wpis = jeden commit, najnowszy na górze.
// Służy autorowi do zapamiętania, co sprawdzić w grze.
export interface ChangelogEntry { date: string; title: string; items: string[] }

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-12-05 20:45', title: 'Telefon: szeroka plansza i dyskretne dymki',
    items: [
      'Telefon poziomo: widok z boku też zajmuje całą szerokość ekranu, bez ramki.',
      'Telefon: dymki są mniejsze i półprzezroczyste, najwyżej dwa naraz, znikają po 6 s — także ostatni.',
    ],
  },
  {
    date: '2026-12-05 20:42', title: 'Bez kopii postaci, start przy Halinie',
    items: [
      'Widok z boku: każda postać jest tylko raz — przejdź poziomy i poszukaj powtórek (nie powinno ich być).',
      'Nowa gra zaczyna się tuż przy babce Halinie z pytajnikiem, w obu widokach.',
    ],
  },
  {
    date: '2026-12-05 20:35', title: 'Ciasne piętra w widoku z boku',
    items: [
      'Widok z boku: półki są dużo bliżej siebie (piętro to 1,5–2 wysokości ludka), poziomy mniejsze, a postacie stoją co kilka kroków.',
      'Skok jest niższy: przeskoczysz dziurę w półce, ale na piętro wyżej tylko drabiną albo schodami.',
      'Przepaść: lina z hakiem dalej przenosi na drugą stronę.',
      'Widok z góry: po znalezieniu liny komunikat nie mówi o bujaniu (w widoku z boku mówi).',
    ],
  },
  {
    date: '2026-12-05 20:24', title: 'Halina na środku wioski, szersze furtki',
    items: [
      'Babka Halina stoi na placu na środku wioski, z pytajnikiem nad głową. Zagadaj do niej — pytajnik znika. W widoku z boku też.',
      'Inne postacie obchodzą plac koło Haliny dookoła, nie pchają się na środek.',
      'Furtki w płocie wioski są szersze (trzy kafelki) — przejdź przez każdą.',
      'Telefon: widok jest bardziej przybliżony.',
      'Postacie nie dreptają już w miejscu z animacją chodzenia: kto rusza nogami, ten idzie. Popatrz chwilę na wioskę i łąkę.',
    ],
  },
  {
    date: '2026-12-05 20:17', title: 'Drabiny i schody zamiast skakania, wieś nad rzeką',
    items: [
      'Widok z boku: na wyższe półki wchodzi się tylko po drabinach i schodach (schody: W + kierunek). Spróbuj doskoczyć wyżej albo na sąsiednią półkę — nie powinno się dać.',
      'Przepaść: przejście po drabinie w dół i drugą w górę; lina z hakiem dalej przenosi na drugą stronę.',
      'Widok z góry: przez środek płynie rzeka — przejdź mostem na łąkę i kładką w lesie na północy.',
      'We wsi: boisko, dom Haliny, blok, przystanek z ławką alternatywki. Za rzeką: cmentarzyk z duchem, kamienny krąg Iluminaty, krąg grzybów. Na południu: pomost na końcu drogi, działki.',
      'Obejrzyj nagrobek i głaz z kręgu (E).',
    ],
  },
  {
    date: '2026-12-05 20:01', title: 'Świat nie zamiera w trakcie rozmowy',
    items: [
      'Zacznij z kimś rozmowę w wiosce albo na łące: inne postacie chodzą dalej, stoi tylko twój rozmówca. W obu widokach.',
    ],
  },
  {
    date: '2026-12-05 19:59', title: 'Postacie się omijają i stają przy tobie',
    items: [
      'Daj menelowi małpkę: najpierw „Menel oddaje ci drugą połowę mapy”, potem „Połówki pasują”.',
      'Postacie omijają się nawzajem i ciebie, nie wchodzą jedna na drugą (popatrz na tłum w wiosce i na łące).',
      'Podejdź do chodzącej postaci tak blisko, żeby dało się pogadać: staje i patrzy na ciebie. Odejdź — rusza dalej.',
      'Stojąc przy postaci, kliknij dwa razy na planszy: zaczyna się rozmowa, tak samo jak po E. W obu widokach.',
    ],
  },
  {
    date: '2026-12-05 19:56', title: 'Nowa mapa wsi, gęstsze poziomy, zwarte rzemiosło',
    items: [
      'Rzemiosło: okno jest tak szerokie jak przepisy, bez pustej dziury na środku.',
      'Energia i dymki są pod oknem rzemiosła (i każdym innym), a nie na nim.',
      'Widok z góry: nowa mapa — wioska za płotem z placem i studnią, staw z piaskiem, trzcinami i pomostem, pole ze strachem na wróble, krąg grzybów na łące, leśne ścieżki na północy. Zajrzyj do studni.',
      'Widok z boku: poziomy są mniejsze, a postacie i przedmioty bliżej siebie. Przejdź wszystkie poziomy i sprawdź, czy da się wszystko znaleźć i zebrać.',
      'Telefon poziomo, widok z góry: plansza na całą szerokość ekranu, bez ramki; widać więcej świata po bokach.',
    ],
  },
  {
    date: '2026-12-05 19:49', title: 'Ekwipunek w panelu, okna od stałej wysokości',
    items: [
      'Ekwipunek nie wisi już na dole planszy. Przycisk „🎒 Ekwipunek” (albo [I]) otwiera panel z prawej; chowa go ten sam przycisk albo ✕.',
      'Okna zaczynają się zawsze na tej samej wysokości: przeklikaj rozmowę na kilka stron i sklep — górna krawędź ma stać w miejscu, rusza się tylko dolna.',
      'Na niskim ekranie (telefon poziomo) długie okno, np. sklep, podjeżdża w górę tylko na tyle, żeby się zmieścić.',
      'Telefon: okno z żabą i hundo mieści się w całości, razem z przyciskami Tak/Nie.',
      'Okna są nad energią, dymkami i ekwipunkiem (wcześniej te nakładki prześwitywały przez okno rozmowy).',
    ],
  },
  {
    date: '2026-12-05 19:42', title: 'Bez panelu bocznego',
    items: [
      'Panel boczny zniknął. Przyciski (Zadania, Rzemiosło, Mapa, Zmień widok, Pomoc) są w górnym pasku obok złota; na telefonie same ikony.',
      'Zadania są w oknie pod przyciskiem „📜 Zadania”. Lista zmian (?dev) — pod przyciskiem „📝 Zmiany”.',
      'Energia to mały pasek w prawym górnym rogu planszy.',
      'Ekwipunek to pasek przedmiotów na dole planszy (kliknij przedmiot — opis). Pusty jest schowany; dymki przesuwają się nad niego.',
      'Telefon: gałka w prawym dolnym rogu ekranu, Akcja/Bieg/Skok/Hak po lewej.',
      'Telefon: podejdź do postaci — dymek z imieniem i „✋ porozmawiaj” pokazuje się sam (w obu widokach).',
    ],
  },
  {
    date: '2026-12-05 19:37', title: 'Złoto w górnym pasku, przybliżenie na telefonie',
    items: [
      'Nie ma już napisu „Gejm”. Złoto jest w pasku na górze i widać je zawsze.',
      'Pomoc [H]: tylko sterowanie w aktualnym widoku, bez sekcji „Zawsze”; okno jest mniejsze.',
      'Telefon: dymki są u góry planszy, nie zasłaniają gałki.',
      'Telefon: świat jest przybliżony 1,5 raza. Sprawdź oba widoki i rzucanie haka stuknięciem w planszę (czy leci tam, gdzie stukasz).',
      'Telefon: „Akcja” przy postaci otwiera rozmowę i nie wybiera od razu odpowiedzi.',
    ],
  },
  {
    date: '2026-12-05 19:25', title: 'Dymki jeżdżą, telefon na pełnym ekranie, poprawki rozmów',
    items: [
      'Dymki z komunikatami są w lewym dolnym rogu planszy. Nowy wjeżdża, stary odjeżdża — podnieś kilka rzeczy po kolei i sprawdź, czy nic nie miga.',
      'Naraz widać najwyżej 3 dymki.',
      'Mało ważne dymki (puste drzewo, woda, drzwi, Stary Dąb, zadyszka, zmiana widoku, mops) pokazują się tylko, gdy nie ma innego świeżego dymka, i znikają przy następnym — poklikaj drzewa zaraz po podniesieniu czegoś.',
      'Babka Halina: „Ta czarna od Nowaków znowu siedzi na ławce w samograjach.”, po „Dalej”: „Całymi dniami słucha tej szatańskiej muzyki.”',
      'Foliarz: po „Oglądam youtube\'a, dlatego myślę samodzielnie.” jest odpowiedź „No dobra.”, dopiero potem „Czego?”.',
      'Przycisk „Dalej” jest tak samo szeroki jak opcje rozmowy.',
      '?dev — na start 150g.',
      'Telefon poziomo: wszystko na jednym ekranie, bez przewijania; po dotknięciu gra przechodzi na pełny ekran (nie na iPhonie).',
      'Telefon pionowo: tylko „Obróć telefon.”.',
      'Telefon: w rozmowie gałka i przyciski znikają, nie zasłaniają odpowiedzi.',
      'Telefon: zamiast klawiszy [C], [M], [E], [H], [F] teksty pokazują przyciski (🔨 Rzemiosło, 🗺️ Mapa, ✋…); nad postacią ✋ zamiast E.',
    ],
  },
  {
    date: '2026-12-05 19:19', title: 'Przepisanie na TypeScript, testy',
    items: [
      'Cały kod jest teraz w TypeScripcie. Gra powinna działać dokładnie tak samo — przejdź oba widoki i przełącz się kilka razy [Tab].',
      'Platformówka: sprawdź hak na linie, drabiny, przejścia między planszami i mopsa idącego za tobą.',
      'Widok z góry: sprawdź podnoszenie przedmiotów, drzewa z kijem/patykiem, żabę z hundo i mapę [M].',
      'Testy: pnpm test (przechodzą też całe główne zadanie od alternatywki do Kurta Cobaina). Sprawdzanie typów: pnpm typecheck.',
    ],
  },
  {
    date: '2026-12-05 19:03', title: 'Wdrażanie na GitHub Pages',
    items: [
      'Po pushu na master GitHub sam buduje grę i wystawia najnowszy build na GitHub Pages (zakładka Actions).',
      'Sprawdź, czy gra działa pod adresem Pages, także z ?dev i na telefonie.',
    ],
  },
  {
    date: '2026-12-05 19:00', title: 'Tryb developerski, komunikaty jako dymki',
    items: [
      '?dev — tryb developerski: lista zmian + na start dwa gówna, lina, łopata i małpka (sprawdź ekwipunek).',
      'Komunikaty nie są już w okienku pod planszą. Pokazują się jako dymki u góry planszy.',
      'Ostatni dymek widać zawsze. Każdy wcześniejszy zostaje co najmniej 15 s — podnieś kilka rzeczy szybko po sobie i zobacz, czy widać wszystkie.',
    ],
  },
  {
    date: '2026-12-05 18:57', title: 'Gra na telefonie',
    items: [
      'Lista zmian widoczna tylko z ?dev w adresie (bez ?dev ma jej nie być).',
      'Na telefonie: gałka do chodzenia i przyciski Bieg / Akcja, a z boku też Skok / Hak.',
      'Widok z góry: przytrzymanie palca na planszy prowadzi postać w tę stronę.',
      'Widok z boku: stuknięcie w planszę rzuca hak (gdy masz linę); gałka w dół + Skok — zeskok; gałka w górę przy schodach — wejście.',
      'Telefon pionowo: plansza na górze, pod nią sterowanie, niżej dziennik i panel.',
      'Telefon poziomo: plansza na całą wysokość, gałka i przyciski po bokach.',
      'Rzemiosło, mapa i pomoc mają przycisk ✕ (na telefonie nie ma Esc). Rozmowy wysuwają się z dołu.',
      'Pomoc pokazuje sterowanie dotykiem. Na komputerze można je wymusić przez ?touch.',
    ],
  },
  {
    date: '2026-12-05 18:48', title: 'Start z 50g, foliarz, bez wielokropków',
    items: [
      'Gra zaczyna się z 50g (panel „Złoto”).',
      'Foliarz na powitanie: „Telewizora nie mam od dziewięćdziesiątego ósmego. Dlatego jeszcze myślę samodzielnie.”',
      'Foliarz po prezencie: „Na odwal się, tak jak miało być. W sam raz dla niego.”',
      'Żabka przy 0g: „0g. Jesteś biedakiem.” (wydaj wszystko i zagadaj jeszcze raz).',
      'Bez wielokropka na początku: foliarz „Tylko połowa?”, menel „Połowa mapy?”, Kurt Cobain „O kurczę.”.',
    ],
  },
  {
    date: '2026-12-05 18:42', title: 'Lista zmian, alternatywka, gówna, jedno hundo',
    items: [
      'W panelu bocznym jest małe okno „Zmiany”: każdy commit to osobny wpis z listą tego, co sprawdzić.',
      'Alternatywka: „Nic, nic.” od razu kończy rozmowę.',
      'Alternatywka: „Fuj! Nie.” zamiast „Ew, nie.”.',
      'Foliarz o gównach: „Gówna po prostu leżą. Poszukaj…”.',
      'Hundo od żaby tylko raz w grze: po przyjęciu żadna żaba już nie oferuje (sprawdź w obu widokach).',
    ],
  },
  {
    date: '2026-12-05 18:38', title: 'Gejmer, opcje bez kursywy',
    items: [
      'Gejmer przy pierwszej rozmowie: „Grafika jest słaba.” Nie mówi, o jaką grę chodzi.',
      'Opcje-czynności („Daj…”, „Oddaj…”) nie są już kursywą.',
    ],
  },
  {
    date: '2026-12-05 18:37', title: 'Żabka jako sklep, rozmowy tylko przyciskami',
    items: [
      'Klik w okno rozmowy nic nie robi. Dalej / koniec tylko przyciskiem.',
      'Żabka: zielony budynek z szyldem w obu widokach, w środku „Sprzedawca z Żabki”.',
      'Po wykopaniu połowy mapy zamiast „OK” jest odpowiedź „Ktoś tu był przede mną.”.',
      'Opcja „Gówno z gównem?” u foliarza bez wielokropka na początku.',
      'Kurt Cobain: nie ma opcji „Mam mapę!”. Jest „Lubię »Smells Like Teen Spirit«” i jego odpowiedź.',
    ],
  },
  {
    date: '2026-12-05 18:30', title: 'Foliarz: powitanie i prezent',
    items: [
      'Powitanie foliarza na trzech stronach: didaskalia, „Nie szczepiłem się…”, po „Dalej” — „Czego?”.',
      'Foliarz: „Taki chuj z pracy ma urodziny, muszę mu dać prezent. On na moje dał mi grzebień.”',
    ],
  },
  {
    date: '2026-12-05 18:27', title: 'Wygląd rozmów, scam z liną',
    items: [
      'Opcja kończąca rozmowę nie jest czerwona (szara, przerywana ramka).',
      'Didaskalia bez kursywy.',
      'Opis alternatywki na ławce na dwóch stronach.',
      'Po pogłosce: „Co za scam. Oddawaj linę.” → patrzy bez wyrazu → „Żal.” kończy.',
      'Nie ma opcji „Na Reddicie. No to pewne.”.',
    ],
  },
  {
    date: '2026-12-05 18:25', title: 'Foliarz, iluminata, Żabka, kije, kolejność kwestii',
    items: [
      'Foliarz (ważny agent) ma wątek o mapie i prezencie. Kapłan ma już tylko krótkie kwestie.',
      'Iluminata (ważny agent) na uboczu: z góry na północy, z boku na łące.',
      'Odpowiedź o frytkach zamieniona na „Jasne. A Doda zrobiła cycki na ul. Płaskiej.”.',
      'Sklep Żabka zamiast Zenka. Menel chce małpkę z Żabki („Mapa? Może małpka?”).',
      'Z drzew: „Fajny kij” albo „Patyk” („Taki se.”). Jedna gałąź w całej grze, schowana.',
      'Rzemiosło: przyciski „Zrób” bez numerów.',
      'Sklep: towary jako osobne opcje, cena w kolorze złota.',
      'Mops zostaje z Kurtem Cobainem.',
      'Kwestie postaci w stałej kolejności (grzybiarz zaczyna od „Gdzie rosną?”).',
    ],
  },
  {
    date: '2026-12-05 18:09', title: 'Podłoże i blokujące platformy',
    items: [
      'Na dole każdej planszy z boku jest ziemia, nie da się spaść.',
      'Od dołu głowa odbija się od platform. W górę: drabiny, schody, skoki z boku.',
      'Kamienne ściany blokują niektóre przejścia.',
      'Schody: W przy podnóżu, żeby wejść. Bez W przechodzisz obok.',
      'Połówki mapy łączą się same. Żaby na uboczu, każda daje hundo raz.',
    ],
  },
  {
    date: '2026-12-05 17:55', title: 'Zadanie „Pogłoska”, rozmowy, rzemiosło',
    items: [
      'Okno rozmowy ma stałą szerokość. Opcje kończące są oznaczone.',
      'Główne zadanie nazywa się „Pogłoska”. Kurt Cobain zawsze z nazwiskiem.',
      'Pogłoska alternatywki pochodzi z Reddita.',
      'Cap Ten nie pilnuje wejścia do kapłana.',
      'Rzemiosło: osobne miejsce na każdą potrzebną rzecz.',
    ],
  },
  {
    date: '2026-12-05 17:50', title: 'Tytuł „Gejm”, pomoc, mapa',
    items: [
      'Gra nazywa się „Gejm”.',
      'Sterowanie schowane w „Pomoc” [H].',
      'Przycisk mapy widać dopiero, gdy ją masz. Nowy obrazek kamienia.',
    ],
  },
  {
    date: '2026-12-05 17:43', title: 'Rozmowy akapitami, nowa pogłoska',
    items: [
      'Rozmowa pokazuje jeden akapit naraz.',
      'Nowa rozmowa z alternatywką (lina za pogłoskę). Wampir ma na imię Edward.',
      'Plansze z boku da się przejść bez haka.',
    ],
  },
  {
    date: '2026-12-05 17:33', title: 'Gęstsze platformy, osobne buildy',
    items: ['Więcej platform w widoku z boku.', 'Każdy build w osobnym folderze dist/rc.<czas>/.'],
  },
  {
    date: '2026-12-05 17:20', title: 'Długie platformy warstwami',
    items: ['Plansze z boku zbudowane z długich, nachodzących na siebie platform.'],
  },
  {
    date: '2026-12-05 16:37', title: 'Jedna gra, dwa widoki',
    items: [
      'Widok z góry i z boku w jednej grze (przełączanie Tab / przycisk).',
      'Wspólne zadania, przedmioty, złoto i rozmowy.',
    ],
  },
  {
    date: '2026-12-05 16:19', title: 'Wstęp, zadanie z gównem, poruszanie',
    items: [
      'Pogłoskę rzuca alternatywka. Gówno z gównem jako prezent urodzinowy.',
      'Mniej gówien, na uboczu. Sprint z paskiem energii.',
      'Najechanie na postać pokazuje imię i rodzaj.',
    ],
  },
  {
    date: '2026-12-05 15:43', title: 'Wersja platformowa',
    items: ['Pierwsza wersja widoku z boku.'],
  },
  {
    date: '2026-12-05 15:22', title: 'Pierwszy prototyp',
    items: ['Pierwsza grywalna wersja gry z widokiem z góry.'],
  },
];
