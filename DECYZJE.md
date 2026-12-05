# Decyzje projektowe

Spis decyzji podjętych przez autora gry. Bez szczegółów implementacji.

## Ogólne
- Gra nazywa się „Gejm”, a nie „Mapa do Kurta”.
- Główne zadanie nazywa się po prostu „Pogłoska”.
- O Kurcie Cobainie zawsze mówi się imieniem i nazwiskiem, nigdy samo „Kurt”.
- W rzemiośle każda potrzebna rzecz ma osobne miejsce: jeśli trzeba dwóch, widać dwa miejsca obok siebie. Bez liczników typu 1/1 czy 0/2. Widać, które rzeczy gracz już ma, a których brakuje.
- Opis różdżki bylejakości w rzemiośle: po prostu „Zaawansowane rzemiosło”.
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
- Didaskalia nie są w nawiasach. Pisze się je kursywą, mniej kontrastowym kolorem.
- Rozmowa pokazuje jeden akapit naraz. Żeby zobaczyć następny, gracz musi kliknąć.
- Wampira można zapytać, jak ma na imię. Odpowiada: „Edward”.
- Okno rozmowy ma stałą szerokość, nie kurczy się przy krótkim tekście.
- Opcja, która kończy rozmowę, jest wyraźnie oznaczona.
- Didaskalia, które dopowiadają kwestię, są na tej samej stronie co ona (np. grzebień i łysina kapłana).

## Widok i sterowanie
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

## Żaba
- Do oferty żaby używamy obrazka `toad.webp` („Toad hands you a hundo. Do you accept?”). Obrazek sam zadaje pytanie, więc nie dublujemy go tekstem.
- Z żabą nie wchodzi się w interakcję. Żaba sama ofiaruje hundo, kiedy przechodzisz obok niej.
- Nikt w grze nie mówi graczowi o żabach. Gracz ma się na nie natknąć sam.
- Żaby siedzą dalej, na uboczu, żeby nie dało się ich łatwo znaleźć.
- Każda żaba ofiaruje hundo tylko raz.

## Zadanie „Pogłoska” (mapa do Kurta Cobaina)
- Zadanie prowadzące do Kurta Cobaina ma być dłuższe.
- Gracz nie mówi postaciom, że szuka Kurta Cobaina. To ktoś w rozmowie mówi graczowi, że istnieją mapy do Kurta, a gracz w to nie dowierza.
- Mapa do Kurta to plotka. Mało kto o niej wie, nikt nie mówi, że „wszyscy jej szukają”.
- O mapie wspomina przypadkiem jedna z postaci, mimochodem, w zwykłej rozmowie. Cap Ten nic o mapie nie mówi.
- Cap Ten nikogo nie zatrzymuje i nie pilnuje wejścia do kapłana. Z kapłanem można pogadać od razu.
- Plotkę o mapie rzuca ktoś, kto słucha muzyki: alternatywka (edgy, w słuchawkach). Nie babka Halina.
- Alternatywka nie mówi o mapie od razu ani nie powołuje się na żadnego dziadka. Gracz pyta, co tu robi. Ona odpowiada, że tu najwyżej można posłuchać muzyki, ale kibole i tak słuchają prosto z telefonu.
- Gracz może zaproponować: „To możemy się całować, jak chcesz”. Ona: „Ew, nie”. Ale jak gracz przyniesie jej linę, na której może się powiesić, to sprzeda mu pogłoskę.
- Dopiero za linę mówi: „Na Reddicie mówią, że gdzieś w lesie jest zakopana mapa do prawdziwego miejsca pobytu Kurta Cobaina”. Mówi to tak, jakby sama w to nie wierzyła, bo wie, że to kit.
- Lina zostaje u alternatywki. Gracz jej nie odzyskuje.

## Gówno z gównem
- Gówna ma być mało. Gracz nie trafia na nie przypadkiem: leżą rozrzucone gdzieś dalej, na uboczu.
- Gówno z gównem wygląda jak coś przyrządzonego: dwie warstwy, jak podkład i polewa.
- Zadanie na gówno z gównem: kapłan potrzebuje prezentu na urodziny „takiego chuja z pracy”, który na jego urodziny dał mu grzebień (kapłan uchyla czapkę, a pod nią łysina). Gracz pyta, co on mu da. Kapłan: „Wymyślę coś. Pewnie gówno z gównem, niech ma. Przynieś mi”.
