# Decyzje projektowe

Spis decyzji podjętych przez autora gry. Bez szczegółów implementacji.

## Ogólne
- Gra nazywa się „Gejm”, a nie „Mapa do Kurta”.
- Główne zadanie nazywa się po prostu „Pogłoska”.
- O Kurcie Cobainie zawsze mówi się imieniem i nazwiskiem, nigdy samo „Kurt”.
- W rzemiośle każda potrzebna rzecz ma osobne miejsce: jeśli trzeba dwóch, widać dwa miejsca obok siebie. Bez liczników typu 1/1 czy 0/2. Widać, które rzeczy gracz już ma, a których brakuje.
- Opis różdżki bylejakości w rzemiośle: po prostu „Zaawansowane rzemiosło”.
- W rzemiośle przycisk to po prostu „Zrób”, bez numerów. Nie da się robić rzeczy klawiszami z numerami.
- Gałęzi nie może być za dużo. Z drzew wypada „fajny kij”. Opis: „Wygląda jak zajebisty miecz. Można nim machać i w ogóle.”
- Czasem zamiast fajnego kija znajduje się zwykły „patyk”. Opis: „Taki se.”
- W całej grze jest tylko jedna „gałęź”, schowana w mało widocznym miejscu. Przyda się później.
- Mapy nie robi się w rzemiośle. Gdy gracz ma obie połówki, łączą się same.
- Instrukcje sterowania są tylko w „Pomocy”. Nie wiszą stale na ekranie.
- Przycisk „Mapa” widać dopiero wtedy, gdy gracz ma mapę.
- Kamień ma wyglądać jak kamień: kanciasty i płaski, nie jak piłka.

## Zasady projektowania (game design)
Trzy filary: **player – communication – appeal**.
- **Player (gracz):** gracz musi mieć w grze swoją rolę i wpływać na to, co się dzieje.
- **Communication (komunikacja):** gra ma jasno pokazywać graczowi, co powinien zrobić.
- **Appeal (atrakcyjność):** gra musi spełniać oczekiwania gracza.

## Styl i humor
- Żartów i gier słownych nie tłumaczy się w grze (np. „gałęź”, „Cap One”, „Cap Ten”). Postacie używają ich normalnie, gracz ma sam wyłapać żart.
- „Cap One” pojawia się tylko jako ksywka postaci. W rozmowach i zadaniach mówi się o nim „kapłan”.

## Rozmowy
- Didaskalia nie są w nawiasach ani kursywą. Pisze się je mniej kontrastowym kolorem.
- Opcje dialogowe też nie są kursywą.
- Rozmowa pokazuje jeden akapit naraz. Żeby zobaczyć następny, gracz musi kliknąć przycisk „Dalej”. Kliknięcie w samo okno rozmowy nic nie robi: rozmowa idzie dalej albo się kończy tylko przyciskiem.
- Żaden tekst w grze (opcja ani kwestia) nie zaczyna się od wielokropka.
- Wampira można zapytać, jak ma na imię. Odpowiada: „Edward”.
- Okno rozmowy ma stałą szerokość, nie kurczy się przy krótkim tekście.
- Opcja, która kończy rozmowę, jest wyraźnie oznaczona. Ma się rzucać w oczy (napis „koniec rozmowy”), ale nie na czerwono.
- W sklepie każdy towar to osobna opcja rozmowy, wyglądająca inaczej niż zwykłe odpowiedzi. Cena jest w tym samym kolorze co złoto.
- Kwestie postaci nie są losowe. Każda postać zaczyna zawsze tym samym tekstem, a kolejne idą w stałej kolejności, takiej samej w każdej nowej grze.
- Grzybiarz zaczyna od „Gdzie rosną?”.
- Gejmer zaczyna od „Grafika jest słaba”. Nie mówi, o jaką grę chodzi.
- Foliarz na powitanie drapie się po ramieniu, tam gdzie inni mają szczepionkę. Potem: „Oglądam youtube'a, dlatego myślę samodzielnie.” (szczepionka pada tylko raz). Gracz odpowiada „No dobra.” i dopiero wtedy foliarz pyta „Czego?”.
- Foliarz po otrzymaniu prezentu: „Na odwal się, tak jak miało być. W sam raz dla niego.”
- Foliarz o prezencie: „Taki chuj z pracy ma urodziny, muszę mu dać prezent. On na moje dał mi grzebień.”
- Didaskalia, które dopowiadają kwestię, są na tej samej stronie co ona (np. grzebień i łysina foliarza).
- Opcje, które są czynnością, a nie kwestią do powiedzenia (np. „Oddaj…”, „Daj…”, „Kup…”), są wyraźnie oznaczone inaczej niż zwykłe odpowiedzi.
- Przycisk „Dalej” ma taki sam rozmiar jak opcje dialogowe.
- Babka Halina o alternatywce mówi na dwie strony: „Ta czarna od Nowaków znowu siedzi na ławce w samograjach.” i po „Dalej”: „Całymi dniami słucha tej szatańskiej muzyki.”
- Gdy gracz wykopie połowę mapy, nie czyta się „Ktoś tu był przed tobą”. Zamiast przycisku „OK” jest odpowiedź gracza: „Ktoś tu był przede mną”.

## Widok i sterowanie
- Gra ma być w pełni grywalna na telefonie: sterowanie dotykiem (gałka i przyciski) w obu widokach, układ dopasowany do ekranu w pionie i w poziomie.
- Parametr `dev` w adresie włącza tryb developerski: widać listę zmian, a na start gracz ma 150g, dwa gówna, linę, łopatę i małpkę.
- Komunikaty (dawny dziennik na dole) pokazują się jako dymki w lewym dolnym rogu planszy. Ostatni widać zawsze. Każdy jest widoczny co najmniej 15 sekund, więc gdy kilka przyjdzie szybko po sobie, widać je razem.
- Dymki nie migają przy zmianie: nowy wjeżdża, stary odjeżdża.
- Naraz widać najwyżej 3 dymki.
- Na telefonie dymki są u góry planszy, żeby nie zasłaniały gałki.
- Nazwa gry „Gejm” nie jest pokazywana na ekranie. Złoto widać zawsze w górnym pasku.
- Nie ma stałego panelu bocznego. Energia jest nakładką na planszy, a rzemiosło, pomoc, zadania i zmiana widoku to przyciski w górnym pasku.
- Ekwipunek nie jest pokazywany na dole planszy. Przycisk „Ekwipunek” w górnym pasku otwiera boczny panel z ekwipunkiem, który można schować.
- Okna (rozmowy, sklep itd.) zaczynają się zawsze na tej samej wysokości od góry. Gdy zmienia się wysokość okna, przesuwa się tylko dolna krawędź. Górna przesuwa się w górę tylko wtedy, gdy okno nie zmieściłoby się na ekranie.
- Na telefonie okno z żabą i hundo mieści się na ekranie w całości, razem z przyciskami.
- Na telefonie gałka jest w prawym dolnym rogu, a przyciski (akcja, bieg, skok, hak) po lewej.
- Na telefonie dymek z opisem postaci (imię, rodzaj, czy można pogadać) pokazuje się sam, gdy stoisz przy postaci — bo nie da się najechać na nią myszą.
- Okno pomocy jest małe i opisuje tylko sterowanie w aktualnym widoku (bez sekcji „Zawsze”).
- Na telefonie świat jest przybliżony 1,5 raza, żeby widzieć z bliska.
- Na telefonie naciśnięcie „Akcja” nie może od razu wybrać opcji w rozmowie, która się właśnie otworzyła.
- Niektóre komunikaty są mało ważne (np. że w drzewie nic nie ma). Mało ważny dymek może być widoczny tylko wtedy, gdy jest jedyny.
- Na telefonie gra mieści się na jednym ekranie, bez przewijania, najlepiej na pełnym ekranie. Gra jest pozioma: w pionie widać tylko komunikat „Obróć telefon.”.
- Na telefonie sterowanie dotykiem nie zasłania opcji rozmowy.
- Na telefonie nie pokazuje się skrótów klawiszowych (H, E, F, C, M…), tylko przyciski, które są na ekranie.
- Gra ma widok z góry (top-down).
- Chodzenie jest swobodne, w dowolnym kierunku (360°).
- Jest też widok z boku (platformówka): skakanie, drabiny i hak z liną.
- To jedna gra, nie dwie wersje. Gracz w każdej chwili przełącza się między widokiem z góry a widokiem z boku.
- Po zmianie widoku postęp zadań, przedmioty i rozmowy zostają takie same. Przedmiot podniesiony w jednym widoku znika też w drugim.
- Widok z boku ma od razu kilka plansz (5–6), a nie jedną.
- Świat w widoku z boku ma być naprawdę dwuwymiarowy: chodzi się w lewo i w prawo, ale też w górę i w dół. Plansze są wysokie i szerokie.
- Świat to wiele platform rozrzuconych w pionie i w poziomie, trochę jak konstrukcje w Teeworlds.
- Na samym dole każdej planszy jest podłoże: najniższy poziom, z którego nie da się spaść.
- Platformy są dość długie i jest ich bardzo dużo.
- Układ jak na szkicu autora (map.bmp): długie platformy jedna nad drugą, mocno na siebie nachodzące. Między nimi przechodzi się małym kosztem: drabiną, schodami albo krótkim skokiem.
- Po schodach wchodzi się na wyższą platformę. Idąc po dolnej platformie z drugiej strony schodów, po prostu się pod nimi przechodzi.
- Od strony podnóża schodów gracz sam wybiera: może wejść na schody albo je minąć i iść dalej.
- Na platformę nie da się wskoczyć od dołu. Gracz odbija się od niej głową. W górę prowadzą drabiny, schody i skoki z boku.
- Niektóre przejścia są zablokowane, np. ściana między dwiema platformami. Trzeba je obejść górą albo dołem.
- Odstęp między platformami to najwyżej 1,5–2 wysokości gracza.
- Na planszach nie ma pustych, nudnych przestrzeni.
- Domy i drzewa w widoku z boku są tylko dekoracją w tle. Nie da się po nich chodzić ani wspinać i nie zabierają miejsca platformom.
- Platformy nie są puste: są na nich postacie i drobne rzeczy, a za nimi widać domy i drzewa.
- Każda plansza ma własny charakter i wygląd, nie jeden szablon dla wszystkich (np. tarasy wioski, latające wyspy łąki, staw, olbrzymie drzewa w lesie, wspinaczka po klifie).
- Hak z liną działa dopiero wtedy, gdy gracz znajdzie przedmiot „lina”.
- Każdą planszę w widoku z boku da się przejść bez haka: schodami, drabinami i skokami. Hak jest tylko pomocą.
- Linę można znaleźć także w widoku z góry, ale tam nie da się z niej strzelać hakiem. Działa tylko w widoku z boku.
- Shift to bieg. Bieg zużywa energię, która jest ograniczona.
- Oba widoki mają wspólne przedmioty, postacie i fabułę. Różnią się tylko sposobem chodzenia i wyglądem mapy.

## Postacie
- „Czarodziejska istota” to **rodzaj** postaci.
- Postacie w świecie: duch, wampir, wilkołak, poroniec, skacząca dynia, zjeb (to osobna postać), menel, kibol, gejmer, mops.
- Rodzaj „czarodziejska istota” mają tylko postacie związane z fantastyką: duch, wampir, wilkołak, poroniec, skacząca dynia.
- Postacie nie są półprzezroczyste.
- Postacie mają animacje całego ciała.
- Najechanie myszą na postać pokazuje jej imię, rodzaj i to, czy można z nią wejść w interakcję.
- Foliarz to nowa postać, rodzaj „ważny agent”. To on ma cały wątek o mapie do Kurta Cobaina i prezencie, który wcześniej miał Cap One.
- Iluminata to druga postać o rodzaju „ważny agent”. Stoi gdzieś na uboczu.
- Cap One zostaje w grze jako zwykły kapłan, już bez wątku o mapie.
- Gracz zaczyna grę z 50g.
- Gdy w Żabce masz 0g, zamiast stanu konta jest napisane „0g. Jesteś biedakiem.”.
- Sklep to „Żabka” (zamiast Zenka). Kupuje się w Żabce. Żabka to sklep, nie człowiek: budynek jest zielony i ma szyld z logo Żabki, a w środku stoi „Sprzedawca z Żabki”.
- Po tym, jak mops dotrze do Kurta Cobaina, zostaje z nim i już nie chodzi za graczem.

## Żaba
- Do oferty żaby używamy obrazka `toad.webp` („Toad hands you a hundo. Do you accept?”). Obrazek sam zadaje pytanie, więc nie dublujemy go tekstem.
- Z żabą nie wchodzi się w interakcję. Żaba sama ofiaruje hundo, kiedy przechodzisz obok niej.
- Nikt w grze nie mówi graczowi o żabach. Gracz ma się na nie natknąć sam.
- Żaby siedzą dalej, na uboczu, żeby nie dało się ich łatwo znaleźć.
- Każda żaba ofiaruje hundo tylko raz. Hundo od żaby można dostać tylko raz w całej grze: po przyjęciu żadna żaba już go nie oferuje.

## Zadanie „Pogłoska” (mapa do Kurta Cobaina)
- Zadanie prowadzące do Kurta Cobaina ma być dłuższe.
- Gracz nie mówi postaciom, że szuka Kurta Cobaina. To ktoś w rozmowie mówi graczowi, że istnieją mapy do Kurta, a gracz w to nie dowierza.
- Mapa do Kurta to plotka. Mało kto o niej wie, nikt nie mówi, że „wszyscy jej szukają”.
- O mapie wspomina przypadkiem jedna z postaci, mimochodem, w zwykłej rozmowie. Cap Ten nic o mapie nie mówi.
- Cap Ten nikogo nie zatrzymuje. Z foliarzem można pogadać od razu.
- Gdy foliarz mówi, że mapa istnieje, gracz odpowiada: „Jasne. A Doda zrobiła cycki na ul. Płaskiej”.
- Menel na pytanie o mapę odpowiada „Mapa? Może małpka?” i chce za połowę mapy małpkę z Żabki.
- Plotkę o mapie rzuca ktoś, kto słucha muzyki: alternatywka (edgy, w słuchawkach). Nie babka Halina.
- Alternatywka nie mówi o mapie od razu ani nie powołuje się na żadnego dziadka. Gracz pyta, co tu robi. Ona odpowiada, że tu najwyżej można posłuchać muzyki, ale kibole i tak słuchają prosto z telefonu.
- Gracz może zaproponować: „To możemy się całować, jak chcesz”. Ona: „Fuj! Nie”. Ale jak gracz przyniesie jej linę, na której może się powiesić, to sprzeda mu pogłoskę.
- Dopiero za linę mówi: „Na Reddicie mówią, że gdzieś w lesie jest zakopana mapa do prawdziwego miejsca pobytu Kurta Cobaina”. Mówi to tak, jakby sama w to nie wierzyła, bo wie, że to kit.
- Lina zostaje u alternatywki. Gracz jej nie odzyskuje.
- Opcja „Nic, nic.” u alternatywki od razu kończy rozmowę.
- Gracz nie mówi Kurtowi Cobainowi „Mam mapę!” (Kurt Cobain nie mógł wiedzieć, że połowa mapy została pod dębem). Zamiast tego może powiedzieć: „Lubię »Smells Like Teen Spirit«”. Kurt Cobain: „Jezu, kolejny. Nienawidziłem tego gówna. Zrobiliśmy to na odwal się”.
- Po pogłosce gracz może powiedzieć: „Co za scam. Oddawaj linę”. Alternatywka nic nie mówi, tylko patrzy bez wyrazu. Gracz odpowiada „Żal” i rozmowa się kończy.
- Opis alternatywki na ławce jest w dwóch częściach: najpierw, że siedzi w słuchawkach, a po kliknięciu „Dalej”, że muzykę słychać aż tutaj.

## Gówno z gównem
- Foliarz nie tłumaczy, skąd są gówna. Mówi tylko, że po prostu leżą.
- Gówna ma być mało. Gracz nie trafia na nie przypadkiem: leżą rozrzucone gdzieś dalej, na uboczu.
- Gówno z gównem wygląda jak coś przyrządzonego: dwie warstwy, jak podkład i polewa.
- Zadanie na gówno z gównem: foliarz potrzebuje prezentu na urodziny „takiego chuja z pracy”, który na jego urodziny dał mu grzebień (foliarz uchyla czapkę, a pod nią łysina). Gracz pyta, co on mu da. Foliarz: „Wymyślę coś. Pewnie gówno z gównem, niech ma. Przynieś mi”.
- Okno rzemiosła jest zwarte: tak szerokie jak jego zawartość, bez pustego miejsca na środku.
- Energia, dymki i ekwipunek nigdy nie są nad oknami.
- Mapa w widoku z góry ma wyglądać jak wieś: wioska za płotem z placem i studnią, staw z piaszczystym brzegiem, trzcinami i pomostem, pole ze strachem na wróble za łąką, krąg grzybów na łące i leśne ścieżki na północy. Położenie postaci, budynków, Starego Dębu i kryjówki Kurta Cobaina się nie zmienia.
- Poziomy w widoku z boku są mniejsze i gęstsze: postacie i przedmioty są bliżej siebie, żeby nie biegać długo po pustym terenie.
- Na telefonie w widoku z góry plansza zajmuje całą szerokość ekranu, bez ramki, i widać więcej świata po bokach.
- Gdy menel daje drugą połowę mapy, najpierw pojawia się „Menel oddaje ci drugą połowę mapy”, a dopiero potem „Połówki pasują”.
- Chodzące postacie omijają się nawzajem i gracza, nie wchodzą jedna na drugą.
- Postać staje, gdy gracz jest tak blisko, że może z nią pogadać, i patrzy na niego.
- Podwójne kliknięcie, gdy stoisz przy postaci, zaczyna rozmowę tak samo jak E.
- W trakcie rozmowy inne postacie chodzą dalej; stoi tylko gracz i ten, z kim rozmawia.
- W widoku z boku na wyższe półki wchodzi się tylko po drabinach albo schodach. Skokiem nie da się dostać wyżej ani przeskoczyć na sąsiednią półkę; skok zostaje, ale nie służy do przechodzenia poziomów. Wyjątek: przez przepaść można przelecieć na linie z hakiem.
- Mapa z góry: przez środek płynie rzeka z mostem na głównej drodze i kładką na leśnej ścieżce. We wsi za płotem są kościół, Żabka, plac ze studnią, boisko, dom Haliny, blok i przystanek z ławką alternatywki. Za rzeką jest łąka z cmentarzykiem, kamiennym kręgiem Iluminaty i kręgiem grzybów. Na południu są staw z pomostem na końcu drogi, działki i pole ze strachem na wróble.
- Babka Halina stoi na środku wioski (na placu). Nad nią wisi pytajnik, który pokazuje początek zadania; znika, gdy się z nią zagada.
- Inne postacie obchodzą środek wioski dookoła, nie wchodzą na plac koło Haliny.
- Furtki do wioski są szerokie (trzy kafelki), żeby łatwo się przez nie chodziło.
- Na telefonie widok jest bardziej przybliżony (dwukrotnie).
- Postać ma animację chodzenia tylko wtedy, gdy naprawdę idzie; nikt nie drepcze w miejscu.
- Gdy znajdujesz linę z hakiem w widoku z góry, komunikat nie wspomina o bujaniu; o bujaniu mówi tylko widok z boku.
- W widoku z boku piętra są ciasno: między półką a półką nad nią jest miejsce na 1,5–2 wysokości ludka. Postacie stoją gęsto, co kilka kroków. Skok jest niski — przeskoczy małą dziurę, ale na wyższe piętro nie sięga.
- W widoku z boku każda postać występuje tylko raz: bez kopii tego samego Janusza, Seby, wędkarza czy dyni.
- Gra zaczyna się tuż przy babce Halinie (w obu widokach), bo od niej zaczyna się zadanie.
- Na telefonie plansza zajmuje całą szerokość ekranu, bez ramki, w obu widokach.
- Na telefonie dymki nie zasłaniają gry: są małe, półprzezroczyste, w lewym górnym rogu, najwyżej dwa naraz i znikają po kilku sekundach.
