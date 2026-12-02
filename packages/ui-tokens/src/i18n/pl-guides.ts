// Poradniki informacyjne (/poradniki/…): własny tekst, źródła, zastrzeżenie, bez porad medycznych.

export const plGuides = {
  hub: {
    name: "Poradniki biegowe",
    title: "Poradniki biegowe — od pierwszego biegu do startu",
    description:
      "Darmowe poradniki dla biegaczy: jak zacząć, pierwszy start na 5 km, 10 km i półmaraton, interwały, taper, regeneracja, buty i ubiór.",
    lead: "Praktyczne poradniki dla biegaczy: od pierwszego biegu po start w zawodach. Wszystkie za darmo i bez zakładania konta.",
    more: "Zobacz też:",
    plans: "plany treningowe",
    calculators: "kalkulatory",
    glossary: "słownik biegacza",
  },
  home: "Strona główna",
  tapering: {
    name: "Tapering przed maratonem i innymi startami",
    title: "Tapering przed maratonem: ile tygodni",
    description:
      "Czym jest tapering, ile trwa przed 10 km, półmaratonem i maratonem oraz o ile zwykle zmniejsza się kilometraż. Tabela z przykładami, źródła i kalkulator.",
    lead: "Tapering to świadome zmniejszenie objętości treningu tuż przed głównym startem, żeby na linię stanąć wypoczętym, a nie zmęczonym. Poniżej: jak to zwykle wygląda i skąd się to bierze.",
    disclaimer:
      "To informacja ogólna o treningu, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    whatTitle: "Na czym polega tapering",
    whatBody:
      "W ostatnich dniach przed startem skracasz treningi i zmniejszasz łączny kilometraż, ale nie rezygnujesz z biegania ani z krótkich, żwawych fragmentów. Chodzi o to, żeby organizm zdążył się zregenerować po wielu tygodniach pracy, zanim stanie na starcie. Zmęczenie schodzi szybciej niż kondycja, dlatego odpoczynek przed startem zwykle się opłaca.",
    whatStays:
      "W większości opracowań przeglądowych zmniejsza się objętość, a intensywność i częstotliwość treningów zostają zbliżone do poprzednich. Nie ma sensu nagle zaczynać nowych rzeczy: innych butów, nowych ćwiczeń czy nietypowego jedzenia.",
    lengthTitle: "Ile trwa tapering",
    lengthBody:
      "Im dłuższy dystans, tym dłuższy tapering. Poniższe zakresy to typowe wartości opisywane w literaturze i poradnikach; to nie reguła i każdy reaguje inaczej.",
    lengthCaption: "Typowa długość taperingu wg dystansu",
    colDistance: "Dystans",
    colLength: "Typowy tapering",
    distance10k: "10 km i krócej",
    distanceHalf: "Półmaraton",
    distanceMarathon: "Maraton",
    days: "{min}–{max} dni",
    amountTitle: "O ile mniej biegać",
    amountBody:
      "W przeglądzie badań Bosqueta i współpracowników (2007) najlepsze efekty opisano przy około dwóch tygodniach taperingu, z objętością zmniejszoną łącznie o 40–60%, bez zmiany intensywności i częstotliwości. W kalkulatorze Wydolni stosujemy prosty, orientacyjny schemat trzech tygodni: ok. 80%, 60% i 40% szczytowego tygodnia, liczone wstecz od startu.",
    exampleCaption: "Przykład: tapering trzytygodniowy przed maratonem (kilometry w tygodniu)",
    colPeak: "Szczytowy tydzień",
    colWeek: "{n} tyg. przed startem",
    colRaceWeek: "Tydzień startu",
    km: "{n} km",
    exampleNote: "Wartości liczy ten sam moduł co kalkulator. To widełki, nie plan treningowy.",
    mistakesTitle: "Najczęstsze pułapki",
    mistakes: {
      m1: "Zbyt radykalne cięcie: całkowity brak biegania na tydzień przed startem często daje „ciężkie nogi”.",
      m2: "Nadrabianie: ostatni mocny trening na 3–4 dni przed startem nic nie doda, a może zmęczyć.",
      m3: "Nowości w tygodniu startu: buty, odżywki i strój sprawdzaj wcześniej, na treningu.",
    },
    sourcesTitle: "Źródła",
    sourcesBody:
      "Bosquet L. i in., Effects of tapering on performance: a meta-analysis, Medicine & Science in Sports & Exercise 2007; Mujika I., Padilla S., Scientific bases for precompetition tapering strategies, Medicine & Science in Sports & Exercise 2003. Streszczenie własne, bez kopiowania tekstów.",
    toolsTitle: "Policz swój tapering",
    toolTaper: "Kalkulator: taper przed startem",
    toolPredict: "Prognoza wyniku",
    toolMarathon: "Kalkulator maratonu",
    toolRecovery: "Poradnik: regeneracja po zawodach",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile tygodni tapering przed maratonem?",
      a1: "Najczęściej dwa do trzech tygodni z coraz mniejszym kilometrażem. Dla krótszych startów wystarczy zwykle kilka dni do tygodnia.",
      q2: "Czy w taperingu przestać biegać?",
      a2: "Nie. Zmniejsza się objętość, ale zwykle zostają krótkie biegi w rytmie startowym, żeby nogi nie „zasnęły”.",
      q3: "Czy tapering jest taki sam dla każdego?",
      a3: "Nie. To ogólny schemat. Doświadczenie, wiek, historia treningowa i samopoczucie wpływają na to, ile odpoczynku potrzebujesz.",
    },
  },
  firstRace5k: {
    name: "Pierwszy start na 5 km — ostatni tydzień przed biegiem",
    title: "Pierwszy start na 5 km: tydzień przed biegiem",
    description:
      "Checklista na ostatni tydzień przed pierwszym biegiem na 5 km: lżejsze treningi, sprzęt, plan dnia startu i spokojne tempo. Z linkami do karty startu i torby.",
    lead: "Pierwszy bieg to głównie nerwy i organizacja, nie forma — tej w ostatnim tygodniu już nie zbudujesz. Poniżej prosta checklista dzień po dniu, żeby na linii startu było mniej niespodzianek.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą przed startem.",
    weekTitle: "Checklista na ostatni tydzień",
    weekBody:
      "To propozycja układu, nie reguła. Dostosuj ją do swoich dni treningowych i regulaminu biegu, w którym startujesz.",
    weekCaption: "Ostatni tydzień przed pierwszym startem na 5 km",
    colWhen: "Kiedy",
    colWhat: "Co zrobić",
    rows: {
      d7When: "7–5 dni przed",
      d7What:
        "Biegaj spokojnie, krócej niż zwykle. Przeczytaj regulamin: godzina startu, odbiór pakietu, limit czasu, szatnie.",
      d4When: "4–3 dni przed",
      d4What:
        "Jeden lekki trening z kilkoma żwawszymi minutami albo samym marszem. Zaplanuj dojazd i miejsce parkingowe lub połączenie komunikacją.",
      d2When: "2 dni przed",
      d2What:
        "Odpoczynek lub krótki, spokojny trucht. Spakuj torbę startową i sprawdź obuwie oraz strój w pogodzie z prognozy.",
      d1When: "Dzień przed",
      d1What:
        "Odbierz pakiet startowy, jeśli to możliwe. Przygotuj numer startowy, ubranie i plan wyjścia z domu. Połóż się o zwykłej porze.",
      d0When: "Dzień startu",
      d0What:
        "Zjedz coś, co znasz i dobrze tolerujesz. Bądź na miejscu z zapasem czasu, rozgrzej się marszem i kilkoma spokojnymi krokami biegu.",
    },
    paceTitle: "Tempo na pierwszym starcie",
    paceBody:
      "Najczęstszy błąd debiutantów to zbyt szybki początek. Zacznij w tempie, w którym dało się biegać na treningach, i dopiero w drugiej połowie dystansu dołóż, jeśli czujesz zapas. Dopuszczalne jest przejście w marsz — wielu biegaczy tak robi, a plan marszobiegu jest dobrym punktem wyjścia.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Układ checklisty to nasze uproszczenie, oparte na ogólnej zasadzie zmniejszania obciążenia przed startem opisanej w przeglądzie Bosqueta i współpracowników (2007) oraz na zwykłej praktyce organizacyjnej biegów masowych. Nie jest to program medyczny.",
    toolsTitle: "Przydatne narzędzia",
    toolCard: "Karta startu do wydruku",
    toolBag: "Torba startowa — lista rzeczy",
    toolPlan: "Plan od zera do 5 km",
    toolPace: "Kalkulator tempa",
    toolPredict: "Prognoza wyniku",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile razy trenować w ostatnim tygodniu przed 5 km?",
      a1: "Zwykle jeden do dwóch lekkich treningów i dzień lub dwa odpoczynku. Cel to wypoczęcie, nie dodatkowa forma.",
      q2: "Czy mogę iść w marsz na pierwszym starcie?",
      a2: "Tak. Marszobieg jest na biegach popularny, a ukończenie dystansu we własnym tempie to dobry cel na debiut.",
      q3: "W jakim tempie zacząć?",
      a3: "W tempie, w którym dało się mówić pełnymi zdaniami na treningach. Zbyt szybki początek zwykle mści się na końcu dystansu.",
    },
  },
  riegel: {
    name: "Wzór Riegela — jak przewidzieć czas na innym dystansie",
    title: "Wzór Riegela: przewidywany czas na innym dystansie",
    description:
      "Wzór Riegela T2 = T1 × (D2/D1)^1,06: jak z wyniku na 10 km policzyć czas półmaratonu i maratonu, przykłady w tabeli, ograniczenia i darmowy kalkulator.",
    lead: "Wzór Riegela przelicza czas z jednego dystansu na inny. Poniżej: jak go czytać, przykład dla 10 km w 50:00, tabela kilku wyników i to, kiedy przewidywanie przestaje być wiarygodne.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Prognoza jest orientacyjna i nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    whatTitle: "Jak działa wzór",
    whatBody:
      "Wzór ma postać T2 = T1 × (D2 / D1)^1,06, gdzie T1 to czas na dystansie D1, a T2 to przewidywany czas na dystansie D2. Gdyby tempo było stałe, wykładnik wynosiłby 1; wartość 1,06 oznacza, że wraz z dystansem tempo zwykle trochę zwalnia. Użyty wykładnik pochodzi z publikacji Petera Riegela z 1981 roku.",
    exampleTitle: "Przykład: 10 km w 50:00",
    exampleBody:
      "Biegacz, który niedawno przebiegł 10 km w {time10}, według wzoru może spodziewać się około {timeHm} w półmaratonie i około {timeM} w maratonie. To przykład liczbowy dla dobrze przygotowanego biegu na danym dystansie, a nie obietnica wyniku.",
    tableTitle: "Kilka przykładowych przeliczeń",
    tableBody:
      "Liczby w tabeli liczy ten sam moduł co kalkulator prognozy wyniku, więc możesz je sprawdzić dla własnego czasu.",
    tableCaption: "Przewidywany czas wg wzoru Riegela",
    colResult: "Wynik wyjściowy",
    colHm: "Półmaraton",
    colMarathon: "Maraton",
    resultLabel: "{km} km w {time}",
    limitsTitle: "Ograniczenia wzoru",
    limitsBody:
      "Im bardziej różnią się dystanse, tym mniej dokładna prognoza. Z 5 km na maraton wzór zwykle daje wynik zbyt optymistyczny, bo maraton wymaga innego przygotowania (długie wybiegania, tempo, zapasy energii), a 5 km tego nie sprawdza. Najbezpieczniej przeliczać między dystansami różniącymi się maksymalnie dwukrotnie, np. 10 km → półmaraton. Wynik zależy też od trasy, pogody i formy w dniu startu.",
    useTitle: "Jak z tego korzystać",
    useBody:
      "Traktuj wynik jako widełki do ustalenia tempa startowego, a nie jako cel, który trzeba zrealizować. Wybierz wynik z niedawnego, równego biegu lub zawodów, a na pierwszy raz w nowym dystansie wybieraj raczej wolniejszą część przedziału. Drugi wzór (Danielsa–Gilberta) w kalkulatorze daje drugą, niezależną prognozę.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Riegel P. S. (1981), „Athletic Records and Human Endurance”, American Scientist 69(3), 285–290 oraz „Time Predictions for Marathon Training and Racing”, Runner's World (1977). Wykładnik 1,06 to wartość uśredniona z wyników zawodników; w praktyce różni się u poszczególnych osób.",
    toolsTitle: "Przydatne narzędzia",
    toolPredict: "Prognoza wyniku",
    toolMarathon: "Prognoza maratonu",
    toolPaces: "Tempa treningowe",
    toolHalf: "Pierwszy półmaraton — poradnik",
    toolConversion: "Tabela przeliczeń wyników",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy wzór Riegela jest dokładny?",
      a1: "To przybliżenie. Działa najlepiej dla dobrze przygotowanego biegacza i dystansów różniących się najwyżej dwukrotnie; przy dużych różnicach bywa zbyt optymistyczny.",
      q2: "Jaki wykładnik stosować?",
      a2: "Standardowo 1,06. Niektórzy autorzy podają nieco inne wartości dla dłuższych dystansów lub wolniejszych biegaczy, dlatego wynik traktuj jako orientacyjny.",
      q3: "Z jakiego wyniku najlepiej liczyć?",
      a3: "Z niedawnego, równo przebiegniętego startu lub testu na dystansie jak najbliższym docelowemu. Wynik z przypadkowego, wolnego treningu zaniży prognozę.",
    },
  },
  intervals: {
    name: "Interwały biegowe — jak zacząć",
    title: "Interwały biegowe: jak zacząć, przykładowe odcinki",
    description:
      "Czym są interwały biegowe, cztery przykładowe zestawy odcinków (200, 400, 1000, 1600 m), czasy odcinków przy różnym tempie i linki do stopera interwałów.",
    lead: "Interwały to szybsze odcinki przedzielone przerwami na trucht lub marsz. Poniżej: co to jest, cztery przykładowe zestawy, ile trwa odcinek przy danym tempie i jak podejść do tego na początku.",
    disclaimer:
      "To informacja ogólna o treningu, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia (także przed wprowadzeniem szybszych odcinków) skonsultuj się ze specjalistą.",
    whatTitle: "Czym są interwały",
    whatBody:
      "Zamiast biec jednym tempem, dzielisz część treningu na powtórzenia szybszego biegu, między którymi zwalniasz do truchtu albo marszu. Dzięki przerwom łączny dystans w szybszym tempie bywa dłuższy, niż dałoby się przebiec bez przerwy. Zestaw zapisuje się jako liczba powtórzeń × długość odcinka, np. 6 × 400 m.",
    setsTitle: "Cztery przykładowe zestawy",
    setsBody:
      "To przykłady spotykane w opisach treningów, nie plan. Przerwa to zwykle trucht lub marsz na dystansie ok. 200 m przy krótkich odcinkach albo 2–3 minuty przy dłuższych (dokładnie jak w tabeli); zawsze poprzedzona spokojną rozgrzewką i zakończona schłodzeniem.",
    setsCaption: "Przykładowe zestawy interwałów",
    colSet: "Zestaw",
    colReps: "Powtórzenia",
    colSegment: "Odcinek",
    colFast: "Razem szybko",
    colRest: "Przerwa",
    set1: "Krótkie odcinki",
    set2: "Odcinki stadionowe",
    set3: "Kilometrowe",
    set4: "Długie",
    segmentMeters: "{m} m",
    totalKm: "{km} km",
    restShort: "trucht lub marsz ok. 200 m",
    restMedium: "trucht lub marsz ok. 200 m",
    restLong: "trucht lub marsz 2–3 min",
    restXLong: "trucht lub marsz 3 min",
    timesTitle: "Ile trwa odcinek przy danym tempie",
    timesBody:
      "Czas odcinka to tempo razy długość odcinka w kilometrach. Poniższe wartości liczy ten sam moduł co kalkulator czasów odcinków, więc możesz je sprawdzić dla własnego tempa.",
    timesCaption: "Czas odcinka przy tempie na kilometr",
    colPace: "Tempo",
    col200: "200 m",
    col400: "400 m",
    col1000: "1000 m",
    col1600: "1600 m",
    paceUnit: "{pace} /km",
    whenTitle: "Kiedy wprowadzać interwały",
    whenBody:
      "Zwykle dodaje się je dopiero wtedy, gdy ciągły bieg przez 30 minut jest już spokojnym, regularnym nawykiem od kilku tygodni, i najwyżej raz w tygodniu, z dniami lżejszymi dookoła. Szybsze odcinki zaczyna się od kilku powtórzeń i krótszych odcinków. Jeśli coś boli, zwolnij albo zrezygnuj z treningu tego dnia i poradź się specjalisty.",
    howTitle: "Jak dobrać tempo odcinków",
    howBody:
      "Na początku nie potrzebujesz zegarka: odcinki mają być żwawe, ale takie, żeby ostatnie powtórzenie wyglądało podobnie jak pierwsze. Jeśli ostatnie jest wyraźnie wolniejsze, początek był za szybki. Do liczenia temp z wyniku zawodów służą tempa treningowe z kalkulatora.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Zapis zestawów (powtórzenia × odcinek) i podział na odcinki to powszechna praktyka biegowa opisywana w podręcznikach treningu, m.in. w pracy Jacka Danielsa „Daniels' Running Formula”. Czasy odcinków to prosta arytmetyka. Przykłady są nasze i nie zastępują planu od trenera.",
    toolsTitle: "Przydatne narzędzia",
    toolTimer: "Stoper interwałów",
    toolTimes: "Czasy odcinków",
    toolPaces: "Tempa treningowe",
    toolTrack: "Okrążenia bieżni",
    toolRunWalk: "Planer marszobiegu",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile razy w tygodniu robić interwały?",
      a1: "W opisach treningu dla początkujących zwykle jeden raz w tygodniu, z lżejszymi dniami dookoła. To nie reguła; skonsultuj plan z trenerem.",
      q2: "Czy interwały można robić bez bieżni?",
      a2: "Tak. Odcinek można mierzyć czasem (np. 2 minuty szybciej, 1 minuta truchtu) albo na znanej pętli; do tego służy stoper interwałów.",
      q3: "Czym różni się interwał od fartleku?",
      a3: "Interwał ma z góry ustalone odcinki i przerwy, a fartlek to swobodna zabawa tempem według własnego odczucia, bez sztywnego schematu.",
    },
  },
  firstHalf: {
    name: "Pierwszy półmaraton — tempo i podział trasy",
    title: "Pierwszy półmaraton: tempo i podział trasy",
    description:
      "Jak wybrać realny cel na pierwszy półmaraton z wyniku na 10 km, jak rozłożyć tempo i jakie międzyczasy 5, 10, 15 i 20 km mieć na kartce. Tabele i narzędzia.",
    lead: "Na pierwszym półmaratonie najwięcej zależy od rozsądnego celu i równego tempa. Poniżej: jak przeliczyć wynik z 10 km na orientacyjny czas półmaratonu, jak go podzielić na odcinki i czym różni się równe tempo od negative splitu.",
    disclaimer:
      "To informacja ogólna o tempie i organizacji startu, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą przed startem.",
    goalTitle: "Wybierz cel z wyniku na 10 km",
    goalBody:
      "Wynik z niedawnego biegu na 10 km to najlepszy punkt wyjścia. Poniższa tabela przelicza go na półmaraton dwoma wzorami (Riegela i Danielsa–Gilberta) i podaje przedział. Traktuj go jak widełki dla wyspecjalizowanego, dobrze przepracowanego treningu, a na pierwszy raz wybieraj raczej drugą, wolniejszą połowę przedziału.",
    goalCaption: "Orientacyjny czas półmaratonu z wyniku na 10 km",
    colTenK: "Wynik na 10 km",
    colHalfRange: "Półmaraton (przedział)",
    splitTitle: "Międzyczasy dla trzech przykładowych celów",
    splitBody:
      "Przy równym tempie czas na każdym punkcie to po prostu tempo razy kilometry. Wartości liczy ten sam moduł co kalkulatory i opaska tempa, więc możesz je porównać z własnym celem.",
    splitCaption: "Równe tempo: międzyczasy na półmaratonie",
    colGoal: "Cel",
    colPace: "Tempo",
    colKm5: "5 km",
    colKm10: "10 km",
    colKm15: "15 km",
    colKm20: "20 km",
    colFinish: "Meta",
    paceUnit: "{pace} /km",
    evenTitle: "Równe tempo czy negative split",
    evenBody:
      "Dla debiutanta najbezpieczniejsze jest równe tempo, a przy dobrym samopoczuciu dopiero na ostatnich kilometrach przyspieszenie. Negative split to bieg drugiej połowy odrobinę szybciej niż pierwszej. Poniżej przykład dla celu 2:00:00 z różnicą ok. 2% między połowami; to nie zalecenie, tylko ilustracja.",
    negativeCaption: "Przykład negative splitu 2% dla czasu 2:00:00 (odcinki po 5 km)",
    colSegment: "Odcinek",
    segmentRange: "{from}–{to} km",
    startMistakeTitle: "Najczęstszy błąd: zbyt szybki początek",
    startMistakeBody:
      "Pierwsze kilometry w tłumie wydają się łatwe, bo masz świeże nogi i dużo emocji. Jeśli pobiegniesz je szybciej niż plan, tę różnicę zwykle oddaje się z nawiązką na końcu. Sprawdź tempo po pierwszym kilometrze i nie goń grupy, która biegnie szybciej niż Twój cel.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Przeliczenia między dystansami opierają się na powszechnie opisywanej zależności Riegela (1981) oraz na wzorach Danielsa i Gilberta (1979); ich dokładność zależy od treningu i trasy. Podział na odcinki to prosta arytmetyka, a zalecenie ostrożnego początku to powszechna praktyka biegów masowych, nie program medyczny. Na koniec zawsze sprawdź trasę i profil u organizatora.",
    toolsTitle: "Przydatne narzędzia",
    toolPredict: "Prognoza wyniku",
    toolHalfPace: "Czas półmaratonu z tempa",
    toolBand: "Opaska tempa do druku",
    toolSplit: "Negative split",
    toolCard: "Karta startu do wydruku",
    toolBag: "Torba startowa — lista rzeczy",
    toolGoalPlan: "Plan na cel (kalendarz .ics)",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jaki czas na półmaraton wybrać, jeśli biegam 10 km w 55 minut?",
      a1: "Wzory dają orientacyjny przedział widoczny w tabeli. Na pierwszy raz wybierz wolniejszy koniec przedziału albo cel „ukończyć w spokojnym tempie” i oceń po biegu, czy był zapas.",
      q2: "Czy na półmaratonie lepiej biec równo, czy przyspieszać?",
      a2: "Równe tempo jest prostsze i zwykle bezpieczniejsze na debiut. Przyspieszenie na ostatnich kilometrach to opcja, gdy czujesz zapas, nie plan na sztywno.",
      q3: "Czy muszę mieć zegarek z GPS, żeby trzymać tempo?",
      a3: "Nie. Można użyć zegarka bez GPS i punktów kilometrowych na trasie albo opaski tempa wydrukowanej z kalkulatora. Oznaczenia organizatora bywają jednak nieidealne, więc traktuj je orientacyjnie.",
    },
  },
  startRunning: {
    name: "Jak zacząć biegać od zera",
    title: "Zacznij biegać od stycznia: plan od zera",
    description:
      "Postanowienie noworoczne: jak zacząć biegać od zera — marszobieg, ile razy w tygodniu, jaki sprzęt, typowe błędy i 4-tygodniowe wyzwanie.",
    lead: "Na początek wystarczą buty, spokojne tempo i cierpliwość. Poniżej: jak wygląda pierwszy miesiąc, ile razy w tygodniu ćwiczyć, jaki sprzęt wystarczy i czego unikać.",
    disclaimer:
      "To informacja ogólna o treningu, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy chorobach przewlekłych, bólu albo wątpliwościach co do zdrowia skonsultuj się z lekarzem przed rozpoczęciem biegania.",
    runWalkTitle: "Zacznij od marszobiegu",
    runWalkBody:
      "Najłatwiej zacząć od przeplatania krótkich odcinków biegu marszem, np. minuta truchtu i dwie minuty marszu. Z tygodnia na tydzień odcinki biegu robią się dłuższe, a marszu krótsze. Nie chodzi o to, żeby pokonać dystans, tylko żeby po treningu czuć, że dałoby się zrobić trochę więcej.",
    freqTitle: "Ile razy w tygodniu",
    freqBody:
      "W opisach treningu dla początkujących zwykle pojawiają się trzy krótkie treningi w tygodniu (około 20–30 minut) z dniem przerwy pomiędzy nimi. Dni wolne to część planu: w tym czasie organizm się adaptuje.",
    weeksCaption: "Przykładowy układ pierwszego miesiąca (orientacyjny)",
    colWeek: "Tydzień",
    colSession: "Typowy trening",
    week1: "Tydzień 1",
    week2: "Tydzień 2",
    week3: "Tydzień 3",
    week4: "Tydzień 4",
    session1: "krótki trucht naprzemiennie z marszem, więcej marszu niż biegu",
    session2: "odcinki biegu i marszu mniej więcej po równo",
    session3: "dłuższe odcinki biegu, marsz tylko na odpoczynek",
    session4: "biegi bez marszu lub z jedną krótką przerwą, jeśli samopoczucie na to pozwala",
    weeksNote: "To przykład, nie plan do wykonania na siłę. Jeśli tydzień był trudny, powtórz go.",
    gearTitle: "Jaki sprzęt wystarczy",
    gearBody:
      "Na początek potrzebujesz wygodnych butów do biegania (dopasowanych do stopy, nie za ciasnych), oddychającego stroju i miejsca do biegania. Zegarek, pas ani specjalne gadżety nie są konieczne; czas możesz mierzyć zwykłym stoperem w telefonie.",
    paceTitle: "Jakie tempo",
    paceBody:
      "Tempo ma być takie, żeby dało się mówić pełnymi zdaniami. Jeśli brakuje Ci tchu, zwolnij albo przejdź do marszu. Początkujący najczęściej biegają za szybko, dlatego zatrzymują się po kilku minutach.",
    mistakesTitle: "Najczęstsze błędy początkujących",
    mistakes: {
      m1: "Za szybkie tempo na starcie i brak marszu.",
      m2: "Zbyt szybkie zwiększanie czasu lub dystansu z tygodnia na tydzień.",
      m3: "Brak dni wolnych: bieganie codziennie od pierwszego tygodnia.",
      m4: "Porównywanie się z innymi zamiast z samym sobą sprzed tygodnia.",
    },
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Przeplatanie biegu marszem i stopniowe wydłużanie odcinków to powszechnie opisywana metoda dla początkujących, m.in. w programach typu „Couch to 5K” i w zaleceniach aktywności fizycznej Światowej Organizacji Zdrowia (WHO, 2020). Przykłady są nasze i nie zastępują planu od trenera.",
    toolsTitle: "Zacznij z narzędziami",
    toolChallenge: "Wyzwanie 4 tygodnie",
    toolResolution: "Postanowienie noworoczne: plan w 60 sekund",
    toolMonth: "Wyzwanie miesięczne: km w miesiącu",
    toolRunWalk: "Planer marszobiegu",
    toolPlans: "Plany treningowe",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    toolDog: "Poradnik: bieganie z psem",
    toolWind: "Poradnik: bieganie pod wiatr",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak zacząć biegać, jeśli to mój pierwszy raz?",
      a1: "Zacznij od marszobiegu: krótkie odcinki truchtu przeplatane marszem, trzy razy w tygodniu. Z czasem wydłużaj bieg, skracaj marsz.",
      q2: "Ile razy w tygodniu biegać na początku?",
      a2: "Zwykle trzy razy, z dniem przerwy pomiędzy treningami. To ogólna praktyka, nie reguła; słuchaj samopoczucia.",
      q3: "Kiedy zobaczę pierwsze efekty?",
      a3: "Wiele osób zauważa po kilku tygodniach, że ten sam odcinek jest łatwiejszy. Efekty bywają różne, więc nie porównuj się z innymi.",
    },
  },
  noBib: {
    name: "Nie dostałem numeru startowego",
    title: "Nie dostałem numeru startowego: co zrobić dalej",
    description:
      "Wyprzedany bieg i brak numeru startowego? Sprawdź oficjalną listę rezerwową i przepisanie pakietu, bezpłatne biegi w okolicy oraz plan na nowy termin.",
    lead: "Zapisy na popularne biegi bywają zamknięte po kilku godzinach. Brak numeru nie przekreśla przygotowań: poniżej kilka konkretnych kroków, od oficjalnych opcji organizatora po plan na własny termin.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Zasady zapisów, list rezerwowych i przepisywania pakietów ustala każdy organizator: sprawdź regulamin na jego stronie. Wydolni nie jest związane z żadnym organizatorem biegów.",
    officialTitle: "1. Sprawdź oficjalne opcje organizatora",
    officialBody:
      "Wejdź na stronę biegu i poszukaj regulaminu oraz informacji o liście rezerwowej, o przepisaniu pakietu na inną osobę i o terminach dodatkowych pul miejsc. Zasady są różne w różnych biegach, a część organizatorów w ogóle ich nie przewiduje. Korzystaj tylko z kanałów wskazanych przez organizatora i nie przekazuj nikomu danych logowania do swojego konta zapisów.",
    freeTitle: "2. Znajdź bezpłatny bieg w okolicy",
    freeBody:
      "Cotygodniowe, bezpłatne biegi na 5 km i lokalne biegi społeczności to dobry sposób, żeby sprawdzić formę w warunkach zbliżonych do startu. Aktualne terminy zawodów znajdziesz w zestawieniu startów, a poradnik o pierwszym parkrun podpowie, jak zacząć.",
    ownTitle: "3. Pobiegnij swój własny dystans",
    ownBody:
      "Wybierz dzień, trasę i dystans, a potem potraktuj ten bieg jak start: ten sam plan tempa, ta sama rozgrzewka. Zaproś znajomych albo kolegów z klubu. Wynik z takiego biegu jest tak samo dobrym punktem odniesienia dla własnych postępów, choć oczywiście nie jest oficjalnym wynikiem zawodów.",
    planTitle: "4. Ułóż plan pod nowy termin",
    planBody:
      "Wpisz nowy termin i cel w darmowym kreatorze planu, a dostaniesz kalendarz treningów do pobrania, bez zakładania konta. Jeśli dalej chcesz pobiec oficjalny start, ustaw przypomnienie o terminie otwarcia zapisów na przyszły rok i przygotuj dane do rejestracji z wyprzedzeniem.",
    toolsTitle: "Przydatne strony",
    toolStarty: "Zestawienie startów",
    toolPlan: "Plan na Twój cel (bez konta, do kalendarza)",
    toolParkrun: "Poradnik: pierwszy parkrun",
    toolGlossary: "Słownik biegacza",
    toolPrediction: "Kalkulator: przewidywany czas na zawodach",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy mogę biec na cudzym numerze startowym?",
      a1: "Nie, jeśli regulamin biegu tego nie dopuszcza. Numer jest przypisany do osoby, a start na cudzym numerze bywa zabroniony i grozi dyskwalifikacją. Zapytaj organizatora o oficjalne przepisanie pakietu.",
      q2: "Czy warto zapisać się na listę rezerwową?",
      a2: "Jeśli organizator ją prowadzi, to najczęściej nic nie kosztuje poza chwilą na formularz. Nie licz jednak na miejsce: zasady przyznawania ustala organizator.",
      q3: "Czy wynik z własnego biegu można porównać z zawodami?",
      a3: "Do własnych porównań tak, o ile trasa i warunki są zbliżone. To nie jest oficjalny wynik zawodów i nie zastępuje pomiaru czasu.",
    },
  },
  treadmill: {
    name: "Bieganie na bieżni",
    title: "Bieganie na bieżni: km/h na tempo i nachylenie 1%",
    description:
      "Bieganie na bieżni mechanicznej: jak przeliczyć prędkość w km/h na tempo min/km, po co nachylenie 1% i jak zacząć. Tabela przeliczeń i linki do kalkulatorów.",
    lead: "Bieżnia pokazuje prędkość w km/h, a zegarek i plany treningowe podają tempo w min/km. Poniżej: jak jedno przeliczyć na drugie, co znaczy nachylenie 1% i jak spokojnie zacząć.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera ani lekarza. Przy chorobach przewlekłych, bólu albo wątpliwościach co do zdrowia skonsultuj się z lekarzem. Zasady bezpieczeństwa danej bieżni znajdziesz w jej instrukcji.",
    convertTitle: "Z km/h na min/km",
    convertBody:
      "Tempo w minutach na kilometr to 60 podzielone przez prędkość w km/h, zapisane jako minuty i sekundy. Na przykład 10 km/h to 6:00 min/km, a 12 km/h to 5:00 min/km. Wyświetlacze bieżni bywają przybliżone, więc przy ważnych porównaniach traktuj liczby orientacyjnie.",
    inclineTitle: "Dlaczego nachylenie 1%",
    inclineBody:
      "Na dworze biegacz pokonuje opór powietrza, a na bieżni go nie ma. W badaniu Jonesa i Dousta (1996, Journal of Sports Sciences) nachylenie 1% najlepiej odzwierciedlało koszt energetyczny biegu na dworze przy typowych prędkościach. Dlatego często ustawia się 1%. To przybliżenie: przy wolnym tempie różnica jest mała, a wiele bieżni ma też inną amortyzację niż asfalt.",
    tableCaption: "Prędkość na bieżni i tempo",
    colKmh: "Prędkość (km/h)",
    colPace: "Tempo (min/km)",
    tableNote: "Tempo to 3600 podzielone przez prędkość, zaokrąglone do sekundy. To przeliczenie, nie zalecenie, jak szybko biegać.",
    startTitle: "Jak zacząć",
    startBody:
      "Zacznij od tempa, w którym możesz swobodnie rozmawiać. Pierwsze minuty potraktuj jak rozgrzewkę, a prędkość zmieniaj małymi krokami. Zwróć uwagę na bezpieczeństwo: stań na bocznych pasach przy starcie, używaj zatrzymania awaryjnego (klucza) i nie schodź z pasa w biegu.",
    toolsTitle: "Przydatne narzędzia i słownik",
    toolIncline: "Kalkulator: nachylenie bieżni i tempo po płaskim",
    toolSpeed: "Kalkulator: min/km na km/h",
    toolSlope: "Kalkulator: tempo na podbiegach",
    toolPlan: "Plan od zera do 5 km",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy bieganie na bieżni jest łatwiejsze niż na dworze?",
      a1: "Przy tej samej prędkości i bez nachylenia bywa nieco łatwiejsze, bo nie ma oporu powietrza. Dlatego często ustawia się nachylenie 1%. Różnice zależą od prędkości i od konkretnej bieżni.",
      q2: "Jak przeliczyć prędkość bieżni na tempo?",
      a2: "Podziel 60 przez prędkość w km/h, żeby dostać minuty na kilometr (np. 12 km/h to 5 minut na kilometr). Gotowe wartości znajdziesz w tabeli na tej stronie i w kalkulatorze.",
      q3: "Czy muszę ustawiać nachylenie 1%?",
      a3: "Nie. To popularna konwencja, nie obowiązek. Możesz biegać bez nachylenia; pamiętaj tylko, że wysiłek na dworze może być nieco większy przy tym samym tempie.",
    },
  },
  track: {
    name: "Bieżnia lekkoatletyczna 400 m: okrążenia i tory",
    title: "Bieżnia 400 m: ile okrążeń na 5000 m i 10 km",
    description:
      "Jak działa standardowa bieżnia 400 m: ile okrążeń to 1 km, 5 km, 10 km i półmaraton, jak zachować się na torach i jak podzielić trening. Tabela i kalkulatory.",
    lead: "Stadionowa bieżnia ma 400 metrów, więc kilometry da się liczyć w okrążeniach. Poniżej: ile okrążeń to popularne dystanse, jak poruszać się po torach i jak policzyć trening z odcinków.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera ani lekarza. Zasady korzystania z obiektu ustala jego zarządca; stosuj się do regulaminu i oznaczeń na miejscu.",
    lapsTitle: "Ile okrążeń to ile kilometrów",
    lapsBody:
      "Długość standardowej bieżni mierzy się po torze pierwszym, zwykle 400 metrów. Dlatego 2,5 okrążenia to kilometr, a 12,5 okrążenia to 5000 metrów. Nietypowe obiekty (np. 200 m w hali albo bieżnie osiedlowe) mają inną długość, więc sprawdź ją na miejscu.",
    tableCaption: "Dystanse w okrążeniach bieżni 400 m",
    colDistance: "Dystans",
    colLaps: "Okrążenia",
    race: {
      "1k": "1 km",
      "3k": "3 km",
      "5k": "5 km (5000 m)",
      "10k": "10 km (10 000 m)",
      hm: "Półmaraton",
      marathon: "Maraton",
    },
    tableNote: "Okrążenia to dystans podzielony przez 400 m. Ułamek oznacza, że start albo meta wypada w innym miejscu niż linia mety.",
    lanesTitle: "Tory i kulturalne bieganie",
    lanesBody:
      "Każdy kolejny tor jest nieco dłuższy od pierwszego, dlatego w zawodach na dystansach z zakrętami zawodnicy startują z przesunięciem. Na treningach zwykle biega się w kierunku przeciwnym do ruchu wskazówek zegara, a wewnętrzne tory zostawia się osobom wykonującym szybsze odcinki. Wolniejsze bieganie i marsz zwykle trzymają się zewnętrznych torów. Rozglądaj się przed zmianą toru i wyprzedzaj z zewnątrz. Konkretne zasady bywają różne, więc zapytaj obsługę obiektu.",
    sessionTitle: "Jak policzyć trening z odcinków",
    sessionBody:
      "Odcinki na bieżni zapisuje się w okrążeniach lub metrach. Na przykład {laps} × 400 m to łącznie {km} km biegu w odcinkach, nie licząc przerw między powtórzeniami. Czas jednego okrążenia to tempo (min/km) pomnożone przez 0,4. Gotowe czasy odcinków policzy kalkulator, a przerwy i liczbę powtórzeń ustalasz sam albo z trenerem.",
    toolsTitle: "Przydatne narzędzia i słownik",
    toolLaps: "Kalkulator: okrążenia bieżni",
    toolSplits: "Kalkulator: czasy odcinków na bieżni",
    toolInterval: "Kalkulator: sesja interwałowa",
    toolTimer: "Stoper interwałów",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile okrążeń bieżni ma 5 km?",
      a1: "Na standardowej bieżni 400 m to 12,5 okrążenia. Pół okrążenia oznacza, że start jest w innym miejscu niż meta.",
      q2: "Czy każda bieżnia ma 400 metrów?",
      a2: "Nie. To standard stadionowy, ale hale mają zwykle 200 m, a obiekty szkolne i osiedlowe bywają inne. Sprawdź długość u zarządcy obiektu.",
      q3: "Czy mogę biegać po bieżni stadionowej, kiedy chcę?",
      a3: "To zależy od obiektu: część jest otwarta dla wszystkich, część ma godziny dla klubów i szkół. Zapytaj zarządcę albo sprawdź regulamin.",
    },
  },
  readPace: {
    name: "Jak czytać tempo: min/km, km/h i czas mety",
    title: "Jak czytać tempo biegu: min/km, km/h i czas",
    description:
      "Czym jest tempo w min/km, czym różni się od prędkości w km/h i jak z jednego policzyć drugie oraz czas mety. Trzy przykłady, typowe pomyłki i kalkulatory.",
    lead: "Zegarek pokazuje tempo w minutach na kilometr, bieżnia prędkość w kilometrach na godzinę, a wynik zawodów to czas. To trzy zapisy tego samego ruchu. Poniżej: jak je ze sobą łączyć na trzech przykładach.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Przeliczenia nie mówią, jak szybko powinieneś biegać. Przy wątpliwościach co do zdrowia skonsultuj się z lekarzem lub trenerem.",
    whatTitle: "Tempo i prędkość to ta sama informacja",
    whatBody:
      "Tempo mówi, ile czasu zajmuje jeden kilometr (min/km), a prędkość, ile kilometrów pokonujesz w godzinę (km/h). Im mniejsze tempo w min/km, tym większa prędkość w km/h. Zależność jest prosta: tempo w sekundach na kilometr = 3600 ÷ prędkość w km/h.",
    examplesTitle: "Trzy przykłady",
    ex1: "Tempo {pace} min/km to prędkość {kmh} km/h.",
    ex2: "Prędkość {kmh} km/h to tempo {pace} min/km.",
    ex3: "Tempo {pace} min/km na dystansie {km} km daje czas {time}.",
    examplesNote: "Wszystkie wartości policzył kod Wydolni tymi samymi funkcjami co kalkulatory; zaokrąglamy do pełnej sekundy.",
    mistakesTitle: "Częste pomyłki",
    mistakes: {
      m1: "Zapis „4:60” nie istnieje: 60 sekund to już kolejna minuta, więc po zaokrągleniu tempo 4:59,6 zapisujemy jako 5:00.",
      m2: "Na bieżni prędkość jest w km/h, a w planach i na zegarku w min/km. Nie wpisuj jednej wartości w pole drugiej.",
      m3: "Zegarek z GPS mierzy dystans z błędem, więc średnie tempo różni się nieco od oficjalnego. Do porównań używaj tego samego źródła.",
    },
    toolsTitle: "Przydatne narzędzia i słownik",
    toolTable: "Tabela: km/h na min/km",
    toolPace: "Kalkulator tempa, czasu i dystansu",
    toolSpeed: "Kalkulator: min/km na km/h",
    toolTreadmill: "Kalkulator: nachylenie bieżni",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak zamienić km/h na min/km?",
      a1: "Podziel 60 przez prędkość w km/h: wynik to minuty na kilometr (np. 12 km/h to 5 min/km). Resztę po przecinku zamień na sekundy.",
      q2: "Czy mniejsze tempo to szybszy bieg?",
      a2: "Tak. Tempo 5:00 min/km oznacza mniej czasu na kilometr niż 6:00, czyli większą prędkość.",
      q3: "Skąd się bierze różnica między zegarkiem a wynikiem oficjalnym?",
      a3: "Zegarek mierzy dystans z błędem GPS, a oficjalny wynik jest liczony na zmierzonej trasie. Różnica zwykle rośnie na krętych trasach i wśród wysokich budynków.",
    },
  },
  racePack: {
    name: "Odbiór pakietu startowego: czego się spodziewać",
    title: "Odbiór pakietu startowego: jak to wygląda",
    description:
      "Jak wygląda odbiór pakietu startowego w biurze zawodów: dokument, numer, chip, depozyt i plan dnia przed biegiem oraz rano. Ogólny poradnik i lista narzędzi.",
    lead: "Pierwszy start to także logistyka: gdzie po numer, co zabrać i kiedy być na miejscu. Poniżej ogólny przebieg odbioru pakietu, bez odniesień do konkretnego organizatora.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan. Zasady odbioru pakietu, depozytu i pomiaru czasu ustala organizator każdego biegu: zawsze sprawdź jego regulamin i komunikaty. Wydolni nie jest związane z żadnym organizatorem.",
    dayBeforeTitle: "Dzień przed startem",
    dayBeforeBody:
      "Wiele biegów prowadzi biuro zawodów dzień przed startem, a część także w dniu biegu. Sprawdź godziny otwarcia i adres w regulaminie, żeby nie zostać z niczym. Zwykle potrzebny jest dokument ze zdjęciem albo potwierdzenie zapisu; jeśli odbiera ktoś inny, organizator może wymagać upoważnienia.",
    packTitle: "Co jest w pakiecie",
    packBody:
      "Najczęściej numer startowy, agrafki albo pas na numer, a czasem koszulka i drobne materiały od organizatora. Przy chipie sprawdź, czy jest przyklejony do numeru, czy wydawany osobno, i czy trzeba go oddać po biegu. Skład pakietu różni się w zależności od biegu.",
    checkTitle: "Co sprawdzić na miejscu",
    checkBody:
      "Porównaj imię, nazwisko i dystans na numerze z zapisem, a rozmiar koszulki z zamówieniem. Zapytaj, gdzie jest depozyt, do której godziny działa i jak oznaczyć torbę. Zrób zdjęcie numeru; ułatwi to rozmowę, gdyby coś się zgubiło.",
    morningTitle: "Rano w dniu biegu",
    morningBody:
      "Przypnij numer z przodu, na koszulce widocznej w trakcie biegu, i nie zginaj chipa. Przyjdź z zapasem czasu na kolejkę do depozytu i toalet oraz na dojście do strefy startowej. Informacje o strefach, falach i limicie czasu znajdziesz w regulaminie.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolBag: "Torba startowa: lista rzeczy",
    toolMorning: "Poranek startu: plan rano",
    toolCard: "Karta startu do wydruku",
    toolStarty: "Zestawienie startów",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy ktoś może odebrać mój pakiet za mnie?",
      a1: "To zależy od organizatora. Część biegów dopuszcza odbiór przez inną osobę z upoważnieniem i dokumentem, część nie. Sprawdź regulamin.",
      q2: "Co jeśli nie zdążę do biura zawodów?",
      a2: "Zapytaj organizatora, czy możliwy jest odbiór w dniu biegu i do której godziny. Nie zakładaj tego bez sprawdzenia.",
      q3: "Czy muszę oddać chip po biegu?",
      a3: "Zależy od rodzaju chipa: jednorazowy zostaje z numerem, zwrotny trzeba oddać. Informacja jest w regulaminie lub w pakiecie.",
    },
  },
  runningGroup: {
    name: "Grupa biegowa dla początkujących",
    title: "Grupa biegowa dla początkujących: jak dołączyć",
    description:
      "Jak znaleźć grupę biegową dla początkujących, o co zapytać przed pierwszym biegiem, jak działają grupy tempa i jak zachować się na wspólnym treningu.",
    lead: "Wspólne bieganie bywa najłatwiejszym sposobem, żeby biegać regularnie. Poniżej: jak znaleźć grupę, o co zapytać przed pierwszym spotkaniem, jak czytać grupy tempa i na co zwrócić uwagę na pierwszym treningu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera ani lekarza. Przy chorobach przewlekłych, bólu albo wątpliwościach co do zdrowia skonsultuj się z lekarzem. Wydolni nie jest związane z żadnym klubem ani organizatorem treningów.",
    findTitle: "Jak znaleźć grupę",
    findBody:
      "Zacznij od miejsc, w których biegacze i tak się spotykają: lokalne kluby i stowarzyszenia, sklepy biegowe, ośrodki sportu, grupy w mediach społecznościowych i cotygodniowe biegi w parkach. Poproś znajomych o polecenie. Każda grupa sama określa swoje zasady, więc informacje o terminach i miejscach bierz od organizatora.",
    askTitle: "O co zapytać przed pierwszym biegiem",
    askBody:
      "Zapytaj o miejsce i godzinę zbiórki, o tempo i dystans na pierwszym treningu, o to, czy można dołączyć bez wcześniejszego zapisu i czy ktoś prowadzi grupę dla osób, które dopiero zaczynają. Dobrze też wiedzieć, czy grupa biega całą trasę razem, czy w kilku tempach.",
    paceTitle: "Grupy tempa",
    paceBody:
      "W wielu grupach biegacze dzielą się według tempa, żeby każdy mógł biec w komfortowym rytmie. Jeśli nie znasz swojego tempa, podaj orientacyjne tempo rozmowne, czyli takie, w którym możesz swobodnie mówić. Prowadzący zwykle pomoże dobrać grupę, a na początku lepiej wybrać wolniejszą.",
    firstTitle: "Pierwszy trening",
    firstBody:
      "Przyjdź z wyprzedzeniem, ubierz się stosownie do pogody i weź coś odblaskowego, gdy robi się ciemno. Przedstaw się prowadzącemu, powiedz, że jesteś nowa lub nowy, i nie wprowadzaj nowości, których nie sprawdzano na treningu. Jeśli czujesz, że to za szybko, zwolnij albo przejdź do marszu; to normalne.",
    etiquetteTitle: "Dobre praktyki na wspólnym biegu",
    etiquetteBody:
      "Biegnij zgodnie z ustaloną trasą, uprzedzaj o zatrzymaniu się, zostawiaj miejsce innym użytkownikom ścieżki i nie zostawiaj nikogo z tyłu bez informacji. Zdjęcia innych osób rób tylko za ich zgodą.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolPaceGroups: "Narzędzie: grupy tempa",
    toolGroupSession: "Narzędzie: trening grupowy",
    toolClubs: "Dla klubów i grup biegowych",
    toolParkrun: "Poradnik: pierwszy parkrun",
    toolStart: "Poradnik: jak zacząć biegać",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy muszę być w dobrej formie, żeby dołączyć do grupy?",
      a1: "Nie. Wiele grup przyjmuje osoby, które dopiero zaczynają, a część prowadzi osobne spotkania dla początkujących. Zapytaj prowadzącego o tempo na pierwszym treningu.",
      q2: "Ile kosztuje dołączenie do grupy biegowej?",
      a2: "To zależy od grupy: część spotkań jest bezpłatna, inne prowadzi klub lub trener na własnych zasadach. Warunki podaje organizator.",
      q3: "Co jeśli nie nadążę za grupą?",
      a3: "Zwolnij albo przejdź do marszu i powiedz o tym prowadzącemu. Dobra grupa dopasuje tempo albo wskaże wolniejszą grupę.",
    },
  },
  raceResults: {
    name: "Jak czytać wyniki zawodów",
    title: "Jak czytać wyniki zawodów: czas netto i brutto",
    description:
      "Jak czytać wyniki biegu: czym różni się czas brutto od netto (chipowego), miejsce w kategorii, międzyczasy i tempo. Przykład z liczbami i linki do kalkulatorów.",
    lead: "Po pierwszym starcie w tabeli wyników jest kilka czasów i kilka miejsc. Poniżej: co znaczą, dlaczego czas z zegarka bywa inny niż oficjalny i jak z międzyczasów odczytać, jak rozłożyłeś(-aś) siły.",
    disclaimer:
      "To informacja ogólna o czytaniu wyników, nie porada medyczna ani indywidualny plan treningowy. O tym, który czas jest oficjalny i jak liczone są miejsca, decyduje regulamin konkretnego biegu; sprawdź go przed startem.",
    gunTitle: "Czas brutto i netto",
    gunBody:
      "Czas brutto (strzałowy) liczy się od sygnału startu, czas netto (chipowy) od chwili, gdy przekroczysz matę pomiarową na linii startu. Przy dużej liczbie uczestników dojście do linii zajmuje czasem kilkadziesiąt sekund, więc to dlatego czas netto jest krótszy. Zegarek włączony na linii startu pokazuje zwykle czas zbliżony do netto.",
    placeTitle: "Miejsce open, w kategorii i płci",
    placeBody:
      "Miejsce open to pozycja wśród wszystkich uczestników, miejsce w kategorii wśród osób w tym samym przedziale wiekowym, a miejsce wśród kobiet lub mężczyzn liczy się osobno. To trzy różne liczby: ta sama osoba może być 120. w open i 8. w swojej kategorii. Ranking może być liczony według brutto albo netto, zależy od regulaminu.",
    splitsTitle: "Międzyczasy i rozłożenie sił",
    splitsBody:
      "Międzyczas to czas na punkcie pomiarowym, np. na 5 km w biegu na 10 km. Porównując czas pierwszej i drugiej połowy, widzisz, czy start był zbyt szybki (druga połowa wolniejsza), równy, czy negatywny (druga połowa szybsza). To zwykłe porównanie dwóch liczb, nie ocena formy.",
    exampleTitle: "Przykład: bieg na 10 km",
    exampleCaption: "Przykładowy wynik na 10 km",
    colItem: "Pozycja",
    colValue: "Wartość",
    rowGross: "Czas brutto (od sygnału startu)",
    rowDelay: "Opóźnienie przekroczenia linii startu",
    rowNet: "Czas netto",
    rowPace: "Tempo netto (min/km)",
    rowFirst: "Pierwsza połowa (5 km)",
    rowSecond: "Druga połowa (5 km)",
    rowBalance: "Różnica drugiej połowy względem pierwszej",
    exampleNote:
      "Liczby są wymyślone i służą tylko do pokazania, jak to się liczy. Tempo to czas netto podzielony przez dystans, zaokrąglony do sekundy.",
    whyTitle: "Dlaczego mój zegarek pokazuje co innego",
    whyBody:
      "Powody są zwykle trzy: zegarek włączono na linii startu (czas zbliżony do netto), trasa zmierzona przez zegarek jest nieco dłuższa niż oficjalna (zakręty, tłok), albo oficjalny wynik to brutto. Rozstrzyga oficjalna lista wyników organizatora.",
    toolsTitle: "Przydatne narzędzia i słownik",
    toolNet: "Kalkulator: czas netto i brutto",
    toolSplit: "Kalkulator: pierwsza i druga połowa",
    toolPb: "Kalkulator: ile do życiówki",
    toolGlossary: "Słownik biegacza",
    toolPace: "Tabela tempa na 10 km",
    toolWatch: "Poradnik: dlaczego zegarek pokazuje więcej km",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Który czas jest oficjalny, brutto czy netto?",
      a1: "Zależy od regulaminu biegu. Wiele biegów podaje oba czasy, a ranking bywa liczony według jednego z nich. Sprawdź regulamin albo stronę z wynikami.",
      q2: "Czy do życiówki liczy się czas netto?",
      a2: "Zwykle do własnych porównań warto używać zawsze tego samego rodzaju czasu, najczęściej netto. Oficjalne rekordy i kwalifikacje mają własne zasady organizatora.",
      q3: "Co znaczy „miejsce w kategorii”?",
      a3: "To pozycja wśród uczestników w tym samym przedziale wiekowym (i zwykle tej samej płci), według zasad ustalonych przez organizatora.",
    },
  },
  parkrun: {
    name: "Pierwszy parkrun",
    title: "Pierwszy parkrun: jak zacząć i jakie tempo na 5 km",
    description:
      "Pierwszy parkrun: jak działa cotygodniowy bieg na 5 km, jak się zapisać, co zabrać i jakie tempo wybrać. Tabela czasów 5 km z tempem na kilometr.",
    lead: "Parkrun to bezpłatny, cotygodniowy bieg na 5 km w parkach i lasach, otwarty dla biegaczy, spacerowiczów i wolontariuszy. Poniżej: jak zacząć, czego się spodziewać i jak dobrać tempo, żeby pierwszy raz był przyjemny.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera ani lekarza. Przy chorobach przewlekłych, bólu albo wątpliwościach co do zdrowia skonsultuj się z lekarzem. Wydolni nie jest związane z organizatorem parkrun; zasady, miejsca i godziny sprawdź na jego oficjalnej stronie.",
    howTitle: "Jak to działa",
    howBody:
      "Spotkania odbywają się co tydzień, zwykle w sobotę rano, na tej samej trasie 5 km. Udział jest bezpłatny. Na trasie nie liczy się ranking: wiele osób biegnie dla przyjemności, inni idą marszem, a część pomaga jako wolontariusze. Dokładne miejsca i godziny podaje organizator.",
    signTitle: "Jak się zapisać",
    signBody:
      "Zwykle wystarczy jednorazowa rejestracja na oficjalnej stronie organizatora i wydruk własnego kodu kreskowego, który zabierasz na każdy bieg. Bez kodu nie dostaniesz wyniku. Szczegóły i aktualne zasady sprawdź na stronie parkrun.pl.",
    bringTitle: "Co zabrać",
    bringBody:
      "Kod kreskowy (wydruk lub w telefonie, zgodnie z zasadami organizatora), wygodne buty i strój dopasowany do pogody. Zimą ubierz się na warstwy i weź coś na rozgrzewkę. Wodę zabierz według uznania, nie wprowadzaj nowości, których nie sprawdzano na treningu.",
    paceTitle: "Jakie tempo wybrać",
    paceBody:
      "Na pierwszy raz celem może być samo ukończenie trasy, także z przerwami na marsz. Jeśli chcesz mieć cel czasowy, wybierz go z tabeli poniżej albo wpisz swój ostatni wynik do kalkulatora prognozy. Start zbyt szybki to najczęstszy błąd: pierwszy kilometr pobiegnij odrobinę wolniej, niż planujesz.",
    timesCaption: "Czas na 5 km i tempo na kilometr",
    colTime: "Czas na 5 km",
    colPace: "Tempo (min/km)",
    timesNote: "Tempo to czas podzielony przez 5 km, zaokrąglony do sekundy. To przykłady, nie normy: każdy czas jest dobry na pierwszy raz.",
    afterTitle: "Po biegu",
    afterBody:
      "Wynik dostajesz zwykle w ciągu dnia na swoim koncie u organizatora. Warto zapamiętać czas jako punkt odniesienia, a kolejne starty traktować jako porównanie z samym sobą. Jeśli bieg był trudny, następnym razem zwolnij na początku.",
    toolsTitle: "Przydatne narzędzia",
    toolPace: "Kalkulator: tempo na 5 km",
    toolTable: "Tabela tempa na 5 km",
    toolPlan: "Plan od zera do 5 km",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    toolPrediction: "Kalkulator: przewidywany czas na zawodach",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy parkrun jest dla początkujących?",
      a1: "Tak, wiele osób zaczyna tu od marszobiegu albo marszu. Nikt nie wymaga określonego tempa, a ostatnia osoba na trasie jest zwykle witana jak każda inna.",
      q2: "Ile kosztuje udział w parkrun?",
      a2: "Udział jest bezpłatny. Zasady i ewentualne zmiany sprawdź na oficjalnej stronie organizatora.",
      q3: "Czy muszę biec całą trasę?",
      a3: "Nie. Możesz maszerować, biegać i odpoczywać na przemian. Ważne, żeby dobrać wysiłek do samopoczucia i zatrzymać się, jeśli źle się czujesz.",
    },
  },
  first10k: {
    name: "Pierwsze 10 km: plan i tempo",
    title: "Pierwsze 10 km: plan na 8 tygodni i tempo",
    description:
      "Pierwszy bieg na 10 km: ile treningów w tygodniu, długie wybieganie, tempo startowe, podział trasy i dzień przed startem. Przykładowy układ na 8 tygodni.",
    lead: "Jeśli biegasz już około 3–4 km bez zatrzymywania, 10 km jest w zasięgu kilku tygodni spokojnego biegania. Poniżej: jak ułożyć tydzień, jak dobrać tempo i jak rozłożyć siły na trasie.",
    disclaimer:
      "To informacja ogólna o treningu, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy chorobach przewlekłych, bólu albo wątpliwościach co do zdrowia skonsultuj się z lekarzem przed zwiększeniem obciążeń.",
    freqTitle: "Ile treningów w tygodniu",
    freqBody:
      "Na pierwsze 10 km zwykle wystarczają trzy biegi w tygodniu: dwa krótsze, spokojne i jedno dłuższe. Dni pomiędzy nimi są wolne albo lekkie. Regularność jest ważniejsza od pojedynczego mocnego treningu.",
    longTitle: "Długie wybieganie",
    longBody:
      "Raz w tygodniu wydłużaj najdłuższy bieg o około kilometr, w rozmownym tempie. Pod koniec planu najdłuższy bieg ma zwykle 8–10 km; nie musisz przebiegać pełnych 10 km przed startem. Co czwarty tydzień możesz skrócić bieg, żeby odpocząć.",
    paceTitle: "Tempo startowe",
    paceBody:
      "Realne tempo na 10 km wyznacza ostatni wynik na 5 km albo spokojny test na treningu. Wpisz czas z 5 km do kalkulatora prognozy albo czas celu do kalkulatora tempa na 10 km i zobacz, ile to minut na kilometr. Prognoza jest orientacyjna, bo zależy od formy tego dnia.",
    splitTitle: "Podział trasy",
    splitBody:
      "Najczęstszy błąd to za szybki początek. Pierwsze 2–3 km pobiegnij odrobinę wolniej od planowanego tempa, środek utrzymaj równo, a ostatnie kilometry przyspiesz, jeśli masz siły. Tabela tempa dla 10 km pokaże czasy na każdym kilometrze.",
    eveTitle: "Dzień przed startem",
    eveBody:
      "W ostatnich dniach zwykle skraca się treningi i nie wprowadza nowości: butów, stroju ani jedzenia, których nie sprawdzano wcześniej na treningu. Przygotuj numer startowy, strój i dojazd z wyprzedzeniem.",
    weeksCaption: "Przykładowy układ 8 tygodni (orientacyjny)",
    colWeek: "Tydzień",
    colLong: "Najdłuższy bieg i uwagi",
    week1: "4 km, spokojnie; dwa krótsze biegi po 3 km",
    week2: "5 km; dwa krótsze biegi po 3 km",
    week3: "6 km; dwa krótsze biegi po 3 km",
    week4: "5 km, lżejszy tydzień na odpoczynek; dwa krótsze biegi po 3 km",
    week5: "6 km; dwa krótsze biegi po 3 km",
    week6: "7 km; dwa krótsze biegi po 3 km",
    week7: "8 km; dwa krótsze biegi po 3 km",
    week8: "tydzień startu: dwa lekkie biegi po 3–4 km i start na 10 km",
    weeksNote: "Układ opiera się na praktyce trenerskiej: najdłuższy bieg rośnie o około kilometr, a suma kilometrów w tygodniu o nie więcej niż ok. 10% (orientacyjnie). To przykład, nie plan do wykonania na siłę. Jeśli tydzień był trudny, powtórz go zamiast iść dalej.",
    toolsTitle: "Przydatne narzędzia",
    toolPace: "Kalkulator: tempo na 10 km",
    toolPlan: "Plan na 10 km",
    toolTable: "Tabela tempa na 10 km",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile tygodni przygotowań do pierwszych 10 km?",
      a1: "Osobie, która biega już 5 km, zwykle wystarcza około 8 tygodni spokojnego biegania, ale to bardzo orientacyjne. Daj sobie więcej czasu, jeśli biegasz rzadko.",
      q2: "Czy muszę przebiec 10 km przed startem?",
      a2: "Nie musisz. Najdłuższy bieg o długości 8–10 km zwykle wystarcza, a ostatnie kilometry na zawodach dodaje atmosfera i spokojne tempo.",
      q3: "Jakie tempo przyjąć na pierwsze 10 km?",
      a3: "Takie, w którym na początku da się mówić krótkimi zdaniami. Zacznij nieco wolniej niż wynika z prognozy i sprawdź tempo w kalkulatorze.",
    },
  },
  shoes: {
    name: "Jak wybrać buty do biegania",
    title: "Jak wybrać buty do biegania: poradnik",
    description:
      "Jak wybrać buty do biegania: nawierzchnia, amortyzacja, rozmiar i zapas, przymierzanie po południu oraz kiedy wymienić buty. Bez reklam i marek.",
    lead: "Dobre buty to te, które są wygodne na Twojej stopie i pasują do miejsc, w których biegasz. Poniżej pięć rzeczy do sprawdzenia przed zakupem i wskazówka, kiedy pomyśleć o wymianie.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna. Nie polecamy marek ani modeli. Przy bólu stóp lub wątpliwościach co do doboru obuwia skonsultuj się ze specjalistą.",
    surfaceTitle: "Zacznij od nawierzchni",
    surfaceBody:
      "Inne buty wybierasz do biegania po asfalcie i chodnikach, a inne do leśnych ścieżek i szlaków. Buty terenowe mają zwykle bardziej agresywny bieżnik, a drogowe gładszą podeszwę. Jeśli biegasz po obu, zastanów się, na której nawierzchni spędzasz więcej czasu.",
    cushionTitle: "Amortyzacja: miękko nie znaczy lepiej",
    cushionBody:
      "Amortyzacja to grubość i miękkość podeszwy. Jedni wolą buty miękkie, inni bardziej sprężyste i bliżej podłoża. To kwestia upodobań i wygody, a nie jedna słuszna odpowiedź; najlepszą wskazówką jest to, jak się w nich czujesz po kilku minutach biegu.",
    sizeTitle: "Rozmiar i zapas",
    sizeBody:
      "Buty biegowe zwykle wybiera się odrobinę większe niż na co dzień, tak aby przed palcami został zapas mniej więcej na szerokość kciuka. Palce powinny się swobodnie poruszać, a pięta nie może ślizgać się przy bieganiu. Numer na pudełku bywa różny u różnych producentów, więc zawsze mierz.",
    fittingTitle: "Przymierzaj po południu",
    fittingBody:
      "Stopy w ciągu dnia i podczas biegu lekko puchną, dlatego buty najlepiej mierzyć po południu lub wieczorem, w skarpetach, w jakich biegasz. Przejdź się i potruchtaj po sklepie; jeśli to możliwe, sprawdź też dłuższy zbieg lub podbieg.",
    replaceTitle: "Kiedy wymienić buty",
    replaceBody:
      "Producenci zwykle podają orientacyjnie kilkaset kilometrów przebiegu, ale zużycie zależy od wagi, nawierzchni i stylu biegu. Warto liczyć kilometry w dzienniku butów i zwracać uwagę na to, czy podeszwa jest mocno starta lub czy buty przestały być wygodne.",
    checklistTitle: "Szybka lista przed zakupem",
    checklist: {
      c1: "Wiem, po jakiej nawierzchni biegam najczęściej.",
      c2: "Buty są wygodne od pierwszej minuty, bez „rozchodzenia”.",
      c3: "Przed palcami jest zapas, a pięta nie ślizga się.",
      c4: "Buty przymierzone po południu i w skarpetach do biegania.",
      c5: "Zapisuję datę zakupu, żeby liczyć przebieg.",
    },
    toolsTitle: "Przydatne strony",
    toolOutfit: "Co założyć na bieg",
    toolCostGuide: "Poradnik: ile kosztuje kilometr w butach",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    toolPlans: "Plany treningowe",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy do biegania potrzebuję specjalnych butów?",
      a1: "Na początek wystarczą wygodne buty przeznaczone do biegania, które pasują do stopy. Zwykłe obuwie sportowe bywa ciężkie i mało elastyczne, więc do regularnych biegów lepsze są buty biegowe.",
      q2: "Ile kilometrów wytrzymują buty biegowe?",
      a2: "Zwykle podaje się kilkaset kilometrów, ale to bardzo orientacyjne. Zużycie zależy od nawierzchni, wagi biegacza i stylu biegu; ważniejsze od liczby jest to, czy buty nadal są wygodne.",
      q3: "O ile numerów większe buty do biegania?",
      a3: "Nie ma stałej reguły; liczy się zapas ok. szerokości kciuka przed palcami i brak ślizgania pięty. Rozmiar różni się między producentami, więc przymierzaj każdą parę.",
    },
  },
  winterOutfit: {
    name: "Jak ubrać się do biegania zimą i w deszczu",
    title: "Jak ubrać się do biegania zimą i w deszczu",
    description:
      "Co założyć na bieg przy mrozie, wietrze i deszczu: zasada „o 10 °C cieplej”, tabela ubioru wg temperatury, warstwy, rękawiczki, odblaski i link do kalkulatora.",
    lead: "Zimą najczęstszy błąd to ubranie się za ciepło. Poniżej: zasada „o 10 °C cieplej”, jak wiatr zmienia odczuwalną temperaturę, tabela ubioru i krótka lista rzeczy na deszcz oraz ciemne popołudnia.",
    disclaimer:
      "To informacja ogólna o ubiorze na trening, nie porada medyczna. Nie zastępuje lekarza ani trenera. Gdy marzniesz albo źle się czujesz, zakończ bieg i wejdź do ciepłego miejsca; przy wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    ruleTitle: "Zasada „o 10 °C cieplej”",
    ruleBody:
      "Podczas biegu ciało wytwarza dużo ciepła, więc ubieramy się tak, jakby było o około {offset} °C cieplej niż wskazuje odczuwalna temperatura. Na starcie ma być Ci trochę chłodno; po kilku minutach rozgrzewki powinno być komfortowo. To reguła praktyczna popularna wśród trenerów, nie norma.",
    windTitle: "Wiatr zmienia odczuwalną temperaturę",
    windBody:
      "Przy {temp} °C i wietrze {wind} km/h odczuwalna temperatura wynosi ok. {feels} °C (indeks wiatrochłonny), więc ubierasz się jak na ok. {dress} °C. Wiatr w twarz bywa dużo większym problemem niż sam mróz; poprowadź pierwszą część trasy pod wiatr, a wracaj z wiatrem w plecy.",
    tableTitle: "Co założyć przy danej temperaturze",
    tableBody:
      "Tabela dotyczy suchej pogody bez wiatru; liczy ją ten sam moduł co kalkulator ubioru. To wskazówka, nie przepis: każdy odczuwa zimno inaczej.",
    tableCaption: "Ubiór na bieg wg temperatury powietrza (bez wiatru i deszczu)",
    colTemp: "Temperatura",
    colTop: "Góra",
    colBottom: "Dół",
    colHeadHands: "Głowa i dłonie",
    tempC: "{t} °C",
    rainTitle: "Deszcz",
    rainBody:
      "Deszcz nie zmienia progów temperatury, ale dodaje lekką kurtkę przeciwdeszczową i czapkę z daszkiem, żeby woda nie zalewała oczu. Zbyt szczelna kurtka potrafi zatrzymywać ciepło i wilgoć, więc zwykle wybiera się cienką, z wentylacją.",
    layersTitle: "Warstwy i widoczność",
    layersBody:
      "Pierwsza warstwa to koszulka termoaktywna, a nie bawełna (bawełna długo trzyma wilgoć). Na wierzch przy mrozie dochodzi warstwa środkowa i kurtka wiatroszczelna. Gdy dzień jest krótki, załóż odblaski albo lampkę; kierowcy widzą Cię znacznie wcześniej. Na śliskiej nawierzchni skróć krok i zwolnij.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Indeks wiatrochłonny wg Environment Canada / US National Weather Service (2001). Zasada „o 10 °C cieplej” to praktyka trenerska opisywana w poradnikach biegowych. Progi i opis własny; szczegóły w dokumentacji projektu.",
    toolsTitle: "Sprawdź swój ubiór",
    toolOutfit: "Kalkulator: co założyć na bieg",
    toolHeat: "Tempo w upale",
    toolPaces: "Tempa treningowe",
    toolDark: "Poradnik: bieganie po zmroku",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak ubrać się do biegania przy 0 °C?",
      a1: "Przy 0 °C bez wiatru: {calm}. Przy wietrze 15 km/h (odczuwalnie ok. {feels} °C): {windy}. Wartości liczy ten sam moduł co kalkulator ubioru; każdy odczuwa zimno inaczej.",
      q2: "Czy w deszczu trzeba kurtki przeciwdeszczowej?",
      a2: "Tak — przy każdym opadzie kalkulator dodaje lekką kurtkę przeciwdeszczową (przy ulewie: kurtkę przeciwdeszczową) i czapkę z daszkiem. Wybieraj cienką kurtkę z wentylacją. Mokra odzież szybciej wychładza.",
      q3: "Kiedy zakończyć bieg zimą?",
      a3: "Gdy marzniesz, drżysz albo nie czujesz palców. Zakończ trening i wejdź do ciepłego miejsca. Przy wątpliwościach co do zdrowia zapytaj lekarza.",
    },
  },
  darkRun: {
    name: "Bieganie po zmroku: widoczność, trasa i oświetlenie",
    title: "Bieganie po zmroku: widoczność i bezpieczna trasa",
    description:
      "Jak biegać, gdy szybko robi się ciemno: odblaski, czołówka, wybór trasy, uprzedzenie bliskich i spokojniejsze tempo. Praktyczny poradnik bez reklam.",
    lead: "Jesienią i zimą wielu biegaczy trenuje po pracy, już po zachodzie słońca. Poniżej praktyczne zasady: jak być widocznym, co ze światłem, jaką trasę wybrać i komu o niej powiedzieć.",
    disclaimer:
      "To informacja ogólna o bezpieczeństwie na treningu, nie porada medyczna ani prawna. Nie zastępuje przepisów ani zdrowego rozsądku. Przy wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    lightTitle: "Ile masz światła dziennego",
    lightBody:
      "W Warszawie {date} słońce zachodzi o {sunset}, a dzień trwa {length}. Godzinę zachodu dla swojego miasta i dnia sprawdzisz w kalkulatorze światła dziennego. Zmierzch cywilny trwa jeszcze krótko po zachodzie, ale kierowcy widzą Cię wtedy znacznie gorzej niż Ty ich.",
    seenTitle: "Bądź widoczny",
    seenBody:
      "Najważniejsze są elementy odblaskowe i jasne lub fluorescencyjne ubranie. Odblaski na kostkach, nadgarstkach i plecach pokazują ruch człowieka i kierowca rozpoznaje go wcześniej niż nieruchomą plamkę. Dodaj światło migające z tyłu i stałe z przodu; czołówka oświetla też nawierzchnię.",
    routeTitle: "Wybierz trasę",
    routeBody:
      "Po zmroku wybieraj trasy dobrze znane, oświetlone i bez ruchu samochodowego: ścieżki rowerowe, parki z latarniami, pętlę wokół osiedla. Unikaj odcinków bez chodnika i skrzyżowań ze słabą widocznością. Tam, gdzie nie ma chodnika, przepisy dla pieszych każą iść lewą stroną drogi, twarzą do nadjeżdżających pojazdów.",
    paceTitle: "Zwolnij i skróć krok",
    paceBody:
      "W ciemności gorzej widać dziury, korzenie, kałuże i oblodzenie. Biegnij wolniej niż na dobrze widocznej trasie, patrz kilka metrów przed siebie i nie planuj życiówek na nieznanym terenie. Przy śliskiej nawierzchni krótszy krok daje większą stabilność.",
    tellTitle: "Powiedz komuś, gdzie biegniesz",
    tellBody:
      "Przekaż bliskiej osobie trasę i przewidywaną godzinę powrotu, a telefon miej naładowany i przy sobie. Jeśli możesz, biegaj po zmroku w grupie: razem jesteście lepiej widoczni i łatwiej o pomoc.",
    soundTitle: "Słuchawki i otoczenie",
    soundBody:
      "Muzyka w uszach zagłusza samochody i rowery. Po zmroku ustaw cichy dźwięk, używaj jednej słuchawki albo zrezygnuj z nich na ruchliwych odcinkach. Nie wyprzedzaj pieszych bez sygnału i trzymaj psy na krótkiej smyczy.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Czas zachodu liczy nasz moduł (algorytm NOAA, dokładność ok. ±2 minuty). Obowiązki pieszych na drodze wynikają z ustawy Prawo o ruchu drogowym; sprawdź jej aktualne brzmienie, bo przepisy się zmieniają. Reszta to praktyka opisywana w poradnikach biegowych, nie norma.",
    toolsTitle: "Przydatne narzędzia",
    toolDaylight: "Kalkulator: światło dzienne na bieg",
    toolOutfit: "Poradnik: ubiór zimą i w deszczu",
    toolPaces: "Tempa treningowe",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy po zmroku trzeba biegać w odblaskach?",
      a1: "Przepisy wymagają elementów odblaskowych od pieszych poza obszarem zabudowanym po zmierzchu; w mieście to nie obowiązek, ale odblaski wyraźnie zwiększają widoczność. Sprawdź aktualny tekst ustawy Prawo o ruchu drogowym.",
      q2: "Czy czołówka jest potrzebna, jeśli trasa jest oświetlona?",
      a2: "Na dobrze oświetlonej ścieżce wystarczą odblaski i światło migające. Czołówka pomaga tam, gdzie latarnie są rzadko, bo pokazuje nawierzchnię; tylko nie świeć nią w oczy innym.",
      q3: "O której kończy się dzień w Warszawie w grudniu?",
      a3: "{date} słońce zachodzi w Warszawie o {sunset}, a dzień trwa {length}. Dokładne godziny dla swojego miasta policzy kalkulator światła dziennego.",
    },
  },
  dogRun: {
    name: "Bieganie z psem: smycz, tempo i dobre maniery",
    title: "Bieganie z psem: zasady, tempo i etykieta",
    description:
      "Jak biegać z psem: smycz i szelki, spokojny początek, nawierzchnia, upał, zasady wobec innych użytkowników trasy i kiedy lepiej zostawić psa w domu.",
    lead: "Bieganie z psem to dla wielu osób najprostszy sposób na regularny trening. Poniżej ogólne zasady: sprzęt, tempo, nawierzchnia, upał i etykieta na trasie oraz sytuacje, w których pies nie powinien biec z Tobą.",
    disclaimer:
      "To informacja ogólna, nie porada weterynaryjna ani medyczna. O kondycję i zdrowie psa zapytaj weterynarza. Nie zastępuje przepisów ani regulaminów parków i imprez.",
    gearTitle: "Smycz i sprzęt",
    gearBody:
      "Wybierz lekką smycz o stałej długości, najlepiej zapinaną na szelki, a nie na obrożę. Smycz zapinana na pas biodrowy zostawia wolne ręce, ale wymaga, żeby pies już dobrze chodził przy nodze. Na ruchliwych odcinkach i przy innych użytkownikach trasy krótka smycz jest bezpieczniejsza niż długa.",
    startTitle: "Zacznij spokojnie",
    startBody:
      "Pies, który dotąd chodził tylko na spacery, potrzebuje czasu, by przyzwyczaić się do biegu, tak jak człowiek. Zaczynaj od krótkich odcinków w tempie rozmownym, z przerwami na marsz, a dystans zwiększaj stopniowo. Młode psy i psy starsze oraz niektóre rasy mają inne możliwości; kondycję psa oceni weterynarz.",
    surfaceTitle: "Nawierzchnia i pogoda",
    surfaceBody:
      "Ziemia i trawa są łagodniejsze dla łap niż rozgrzany asfalt, a w upał zwłaszcza asfalt bywa bardzo gorący. Latem biegaj rano lub wieczorem, zabieraj wodę i rób przerwy w cieniu. Pies nie poci się jak człowiek, więc upał potrafi go przemęczyć szybciej; nie planuj z nim długiego biegu w wysokiej temperaturze.",
    etiquetteTitle: "Etykieta na trasie",
    etiquetteBody:
      "Pies biegnie po jednej stronie, a smycz nie blokuje ścieżki. Ustępuj miejsca pieszym i rowerzystom, zwalniaj przed zakrętami, sprzątaj po psie i zapytaj, zanim pozwolisz mu podejść do obcych ludzi lub psów. W parkach i lasach obowiązują regulaminy i przepisy o prowadzeniu psów na smyczy.",
    raceTitle: "Kiedy zostawić psa w domu",
    raceBody:
      "Większość biegów ulicznych nie dopuszcza psów albo dopuszcza je tylko w wydzielonych kategoriach; zawsze sprawdź regulamin organizatora. Zostaw psa w domu, gdy jest bardzo gorąco, gdy trasa jest zatłoczona, na bardzo długie dystanse i wtedy, gdy pies pokazuje zmęczenie albo niechęć do biegu.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "To praktyka opisywana w poradnikach dla opiekunów psów i biegaczy oraz zdrowy rozsądek, nie norma ani zalecenie weterynaryjne. Przepisy o prowadzeniu psów różnią się w zależności od gminy i terenu, więc sprawdź lokalne zasady.",
    toolsTitle: "Przydatne narzędzia",
    toolHeat: "Kalkulator: tempo w upale",
    toolStart: "Poradnik: jak zacząć biegać",
    toolRunWalk: "Planer marszobiegu",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Od jakiego wieku pies może biegać z człowiekiem?",
      a1: "To zależy od rasy, wielkości i zdrowia psa, dlatego ogólnej granicy nie podajemy. Zapytaj weterynarza, od kiedy i jak daleko Twój pies może biegać.",
      q2: "Czy można biegać z psem w upale?",
      a2: "Lepiej tego unikać. Psy gorzej oddają ciepło niż ludzie, a rozgrzany asfalt parzy łapy. W ciepłe dni biegaj z psem rano lub wieczorem, na krótszych dystansach i z wodą; ile upału znosi Twój pies, powie weterynarz.",
      q3: "Czy mogę wystartować w biegu z psem?",
      a3: "Tylko jeśli regulamin biegu to dopuszcza; wiele imprez nie przyjmuje psów, a niektóre mają osobne kategorie. Sprawdź regulamin na stronie organizatora, zanim się zapiszesz.",
    },
  },
  windRun: {
    name: "Bieganie pod wiatr: o ile zwolnić tempo",
    title: "Bieganie pod wiatr: o ile zwolnić? Tabela tempa",
    description:
      "O ile wolniej biec pod wiatr i o ile szybciej z wiatrem? Orientacyjna tabela dla tempa 5:00 i 6:00 oraz wiatru 3, 5 i 8 m/s, plus układ trasy pętli.",
    lead: "Wiatr w twarz potrafi zjeść kilkanaście sekund na kilometrze, a wiatr w plecy oddaje tylko część tego czasu. Poniżej orientacyjna tabela i prosty sposób, jak ułożyć trasę.",
    disclaimer:
      "To orientacyjne szacunki z uproszczonego modelu, nie pomiar i nie porada treningowa ani medyczna. Rzeczywisty wpływ zależy od osłon terenu, porywów i Twojej sylwetki.",
    whyTitle: "Dlaczego wiatr zmienia tempo",
    whyBody:
      "Opór powietrza rośnie szybciej niż prędkość, więc ten sam wysiłek daje wolniejsze tempo pod wiatr. Z wiatrem w plecy zyskujesz mniej, niż tracisz pod wiatr, bo pomaga tylko część siły wiatru, a opór nie spada poniżej zera. Dlatego lepiej planować wysiłek niż samo tempo na zegarku.",
    tableTitle: "Tempo o tym samym wysiłku przy wietrze",
    tableCaption: "Tempo (min/km) o tym samym wysiłku co plan w bezwietrzny dzień, pod wiatr i z wiatrem",
    colWind: "Wiatr",
    colWindValue: "{ms} m/s",
    colHead: "Plan {pace}: pod wiatr",
    colTail: "Plan {pace}: z wiatrem",
    tableNote:
      "Liczy to ten sam kod co kalkulator wiatru (wiatr wprost w twarz i wprost w plecy, stały na całej trasie, zawodnik 70 kg). Wiatr boczny działa słabiej, a kalkulator pozwala podać dowolny kąt.",
    routeTitle: "Jak ułożyć trasę",
    routeBody:
      "Na pętli lub trasie tam i z powrotem zacznij pod wiatr, a wracaj z wiatrem: pierwsza część jest wtedy wolniejsza, a druga szybsza i łatwiej utrzymać równy wysiłek do końca. Na trasie z odcinkami w różnych kierunkach pilnuj wysiłku, a nie tempa na każdym kilometrze, i porównuj średnią całego biegu.",
    rainTitle: "A deszcz?",
    rainBody:
      "Dla deszczu nie mamy wiarygodnej poprawki, więc nie podajemy liczb. Kalkulator uwzględnia wyłącznie wiatr; przy deszczu traktuj tempo z zegarka jako informację, a nie cel do wykonania.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Model opiera się na fizyce oporu powietrza (przekrój biegacza ok. 0,24 m², Pugh 1971). To uproszczenie, dlatego liczby traktuj jako rząd wielkości.",
    toolsTitle: "Przydatne narzędzia",
    toolWind: "Kalkulator: tempo przy wietrze",
    toolHeat: "Kalkulator: tempo w upale",
    toolStart: "Poradnik: jak zacząć biegać",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "O ile wolniej biec pod wiatr?",
      a1: "Przy wietrze 5 m/s w twarz plan 5:00 na km odpowiada orientacyjnie tempu z tabeli powyżej. Dokładną wartość dla swojego wiatru policzysz w kalkulatorze wiatru.",
      q2: "Czy wiatr w plecy oddaje cały stracony czas?",
      a2: "Nie. Z wiatrem zyskujesz mniej, niż tracisz pod wiatr, więc na trasie tam i z powrotem średnie tempo wychodzi nieco wolniejsze niż w bezwietrzny dzień.",
      q3: "Czy dotyczy to też biegu na bieżni?",
      a3: "Nie, na bieżni w pomieszczeniu nie ma wiatru. Do planowania tempa na bieżni służy osobny kalkulator bieżni.",
    },
  },
  hillRun: {
    name: "Bieganie pod górę: jak planować tempo na podbiegach",
    title: "Bieganie pod górę: tempo na podbiegu i zbiegu",
    description:
      "Dlaczego na podbiegu biegniesz wolniej i jak policzyć tempo o tym samym wysiłku? Tabela dla tempa 6:00 na płaskim, nachylenia od −10 do +20 % i przykład trasy.",
    lead: "Na podbiegu zegarek pokazuje wolniejsze tempo, mimo że wysiłek jest ten sam. Poniżej wyjaśniamy, skąd ta różnica, i pokazujemy orientacyjną tabelę, żeby planować wysiłek, a nie tempo.",
    disclaimer:
      "To orientacyjne szacunki z uproszczonego modelu, nie pomiar i nie porada treningowa ani medyczna. Rzeczywiste tempo zależy od terenu, techniki i zmęczenia.",
    whyTitle: "Dlaczego tempo na podbiegu jest wolniejsze",
    whyBody:
      "Pod górę koszt energetyczny każdego kilometra rośnie, więc przy tym samym wysiłku przebiegasz go wolniej. Na łagodnym zbiegu koszt maleje, ale tylko do pewnego nachylenia: na stromym zbiegu hamujesz i zysk słabnie, a model go nie ujmuje w pełni. Dlatego tempo z zegarka na pagórkowatej trasie porównuj z wysiłkiem, a nie z tempem na płaskim.",
    tableTitle: "Tempo o tym samym wysiłku co 6:00 na płaskim",
    tableCaption: "Tempo (min/km) o tym samym wysiłku co 6:00 min/km na płaskim, zależnie od nachylenia",
    colGrade: "Nachylenie",
    colGradeValue: "{grade} %",
    colPace: "Tempo przy tym samym wysiłku",
    colDelta: "Różnica względem płaskiego (s/km)",
    tableNote:
      "Liczy to ten sam kod co kalkulator tempa na podbiegach (model Minettiego). Dla innego tempa na płaskim wpisz własną wartość w kalkulatorze.",
    exampleTitle: "Przykład: trasa z podbiegiem",
    exampleBody:
      "Gdy na płaskim biegniesz 6:00 min/km, a trasa ma kilometr pod górę o nachyleniu 5 %, ten kilometr o podobnym wysiłku wyjdzie wolniej, zgodnie z tabelą. Kolejny kilometr zbiegu o −5 % wyjdzie szybciej, ale zwykle nie odda całej straty. Średnia całej trasy będzie więc nieco wolniejsza niż 6:00.",
    routeTitle: "Jak ułożyć plan na pagórkowatej trasie",
    routeBody:
      "Rozbij trasę na odcinki według nachylenia, policz dla każdego tempo o tym samym wysiłku i zsumuj czasy. Robi to narzędzie do tempa na trasie, a kalkulator kilometrów-wysiłku zamienia przewyższenia na doliczone kilometry. Powyżej ok. 15 % większość biegaczy w terenie przechodzi do marszu, więc tam tempo z modelu traktuj tylko jako punkt odniesienia.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Model kosztu energetycznego biegu na nachyleniu: Minetti i in., „Energy cost of walking and running at extreme uphill and downhill slopes”, Journal of Applied Physiology 93 (2002), s. 1039–1046. To uproszczenie, dlatego liczby traktuj jako rząd wielkości.",
    toolsTitle: "Przydatne narzędzia",
    toolSlope: "Kalkulator: tempo na podbiegach",
    toolRoute: "Narzędzie: tempo na trasie",
    toolKmEffort: "Kalkulator: kilometry-wysiłek",
    toolTrail: "Poradnik: trasa biegu górskiego",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "O ile wolniej biegnie się pod górę?",
      a1: "Zależy od nachylenia. Dokładne liczby dla kilku nachyleń podaje tabela powyżej, a dla swojego tempa policzysz je w kalkulatorze tempa na podbiegach.",
      q2: "Czy zbieg oddaje czas stracony na podbiegu?",
      a2: "Tylko częściowo. Na łagodnym zbiegu tempo rośnie, ale na stromym zysk słabnie, więc trasa z samymi podbiegami i zbiegami wychodzi wolniejsza niż płaska o tej samej długości.",
      q3: "Czy mam trzymać stałe tempo na podbiegu?",
      a3: "Tabela pokazuje tempo o podobnym wysiłku, nie cel do wykonania. Zegarek jest informacją, a o tym, jak biec, decydujesz Ty.",
    },
  },
  shoeCostGuide: {
    name: "Ile kosztuje kilometr w butach biegowych",
    title: "Koszt kilometra w butach biegowych: tabela zł/km",
    description:
      "Ile kosztuje kilometr w butach biegowych? Tabela zł/km dla cen 300–800 zł i przebiegu 500–900 km oraz uwaga, dlaczego żywotność butów to tylko szacunek.",
    lead: "Cenę butów łatwiej porównać, gdy podzielisz ją przez kilometry, które w nich przebiegniesz. Poniżej prosta tabela i krótka uwaga o tym, skąd biorą się różnice.",
    disclaimer:
      "To zwykła arytmetyka na założeniach, które sam przyjmujesz, nie pomiar i nie porada zakupowa, treningowa ani medyczna. Nie polecamy żadnych marek ani sklepów.",
    whyTitle: "Jak liczymy koszt kilometra",
    whyBody:
      "Koszt kilometra to cena pary podzielona przez liczbę kilometrów, które w niej przebiegniesz. Droższe buty wychodzą taniej na kilometr, jeśli posłużą odpowiednio dłużej, a tańsze drożej, jeśli posłużą krócej. Ten sam wzór liczy kalkulator kosztu kilometra.",
    tableTitle: "Koszt kilometra zależnie od ceny i przebiegu",
    tableCaption: "Koszt kilometra (zł/km) zależnie od ceny pary i przyjętego przebiegu w kilometrach",
    colPrice: "Cena pary",
    colPriceValue: "{price} zł",
    colLife: "Przebieg {km} km",
    tableNote:
      "Przebiegi 500, 700 i 900 km to przykładowe założenia do porównania, a nie gwarancja producenta ani wynik pomiaru. Własne liczby wpiszesz w kalkulatorze.",
    limitsTitle: "Dlaczego przebieg to tylko szacunek",
    limitsBody:
      "Realny przebieg zależy od wielu rzeczy naraz: masy ciała, sposobu stawiania stopy, nawierzchni, pogody, rotacji kilku par i modelu. Dlatego dwie osoby mogą mieć zupełnie różne doświadczenia z tymi samymi butami. Traktuj liczbę kilometrów jako własne założenie, które możesz zmieniać, a nie jako termin ważności.",
    trackTitle: "Jak policzyć własny przebieg",
    trackBody:
      "Jeśli zapisujesz biegi, dopisz do nich buty i sprawdzaj, ile kilometrów mają już za sobą. Kalkulator przebiegu butów pomaga ustalić, kiedy zacząć porównywać oferty, a wynik z niego możesz wstawić do kalkulatora kosztu kilometra.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Wszystkie liczby w tabeli to dzielenie ceny przez przebieg, liczone w tym samym kodzie co kalkulator. Nie opieramy się na danych producentów ani badaniach: przebieg jest założeniem, które ustawiasz sam.",
    toolsTitle: "Przydatne narzędzia",
    toolCost: "Kalkulator: koszt kilometra w butach",
    toolMileage: "Kalkulator: przebieg butów",
    toolBudget: "Kalkulator: budżet startu",
    toolShoes: "Poradnik: jak wybrać buty biegowe",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile kosztuje kilometr w butach biegowych?",
      a1: "To cena pary podzielona przez przebieg. Konkretne wartości dla kilku cen i przebiegów są w tabeli powyżej, a własne policzysz w kalkulatorze.",
      q2: "Ile kilometrów wytrzymują buty?",
      a2: "Nie ma jednej liczby, bo zależy to od wielu czynników. W tabeli przyjmujemy przykładowe 500, 700 i 900 km wyłącznie do porównania kosztów.",
      q3: "Czy droższe buty wychodzą drożej na kilometr?",
      a3: "Nie zawsze. Wszystko zależy od tego, ile kilometrów przebiegniesz w danej parze, a to wpisujesz sam w kalkulatorze.",
    },
  },
  watchDistance: {
    name: "Dlaczego zegarek pokazuje więcej km niż trasa",
    title: "Dlaczego zegarek pokazuje więcej km niż trasa?",
    description:
      "Zegarek GPS po maratonie pokazał 42,6 km? To normalne: trasę mierzy się po najkrótszej linii. Wyjaśniamy dlaczego i liczymy, jakie tempo ustawić na zegarku.",
    lead: "Po starcie zegarek często pokazuje kilkaset metrów więcej niż oficjalny dystans. Zwykle to nie błąd trasy ani zegarka, tylko różnica między drogą, którą faktycznie przebiegłeś, a najkrótszą linią, po której mierzy się trasę.",
    disclaimer:
      "To informacja ogólna i orientacyjne obliczenia, nie pomiar ani porada treningowa. Nadwyżka zależy od trasy, zabudowy i zegarka, więc podane liczby to przykłady, nie normy.",
    whyTitle: "Skąd różnica",
    whyBody:
      "Organizatorzy mierzą trasę po najkrótszej możliwej linii, czyli tak, jakby biegacz idealnie ścinał każdy zakręt. W tłumie biegniesz szerzej, zmieniasz tor, omijasz innych i zbiegasz z linii idealnej, więc faktycznie pokonujesz kilkadziesiąt do kilkuset metrów więcej. Certyfikowane trasy mają przy tym niewielki margines na błąd pomiaru po stronie „za długo”, żeby nie były krótsze niż nominalnie.",
    gpsTitle: "Co jeszcze zaburza zapis GPS",
    gpsBody:
      "Wysokie budynki, tunele, mosty i gęste drzewa odbijają lub zasłaniają sygnał, przez co zapis „skacze” na boki i wydłuża trasę. Pomaga czekanie na stabilny sygnał przed startem i tryb pomiaru z kilkoma systemami satelitarnymi, jeśli zegarek go ma. Pierwsze minuty po starcie bywają mniej dokładne.",
    tableTitle: "Co pokaże zegarek na mecie",
    tableCaption: "Dystans na zegarku (km) na mecie przy nadwyżce 0,5%, 1% i 2%",
    colOfficial: "Oficjalny dystans",
    colOvershoot: "Nadwyżka {pct}%",
    tableNote: "Liczy to ten sam kod co kalkulator tempa na zegarku GPS; wartości to przykłady, nie zalecane wartości.",
    exampleTitle: "Przykład: maraton w 4:00:00",
    exampleBody:
      "Zegarek pokazał {watch} km zamiast {official} km, czyli nadwyżkę ok. {pct}%. Oficjalne tempo celu 4:00:00 to {officialPace} na km, a na zegarku wyświetlało się średnio {watchPace} na km. To dlatego tempo „z zegarka” wygląda na szybsze niż na kilometrowych tabliczkach.",
    useTitle: "Jak z tego korzystać",
    useBody:
      "Porównaj dystans z zegarka z oficjalnym po poprzednim starcie na podobnej trasie i wpisz nadwyżkę do kalkulatora tempa na zegarku. Na trasie traktuj tabliczki kilometrowe jako punkt odniesienia, a tempo z zegarka jako informację pomocniczą.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "To ogólny opis zasad pomiaru tras biegowych (najkrótsza możliwa linia) i działania GPS, nie dokument certyfikacyjny. Szczegóły pomiaru tras opisują zasady organizacji lekkoatletycznych, a konkretnej trasy dotyczy regulamin biegu.",
    toolsTitle: "Przydatne narzędzia",
    toolWatch: "Kalkulator: tempo na zegarku GPS",
    toolResults: "Poradnik: jak czytać wyniki zawodów",
    toolStart: "Poradnik: jak zacząć biegać",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy trasa była za długa, skoro zegarek pokazał więcej?",
      a1: "Najczęściej nie. Trasę mierzy się po najkrótszej linii, a Ty biegniesz szerzej, więc zegarek pokazuje więcej. Wątpliwości co do pomiaru zgłoś organizatorowi.",
      q2: "Który dystans jest „prawdziwy” do liczenia tempa?",
      a2: "Oficjalny wynik i oficjalne tempo liczy się z dystansu trasy, nie z zegarka. Zegarek służy do orientacji na trasie.",
      q3: "Jak zmniejszyć różnicę?",
      a3: "Zacznij od stabilnego sygnału GPS, biegnij bliżej wewnętrznej strony zakrętów, gdy trasa na to pozwala, i pamiętaj, że w tłumie różnica będzie większa niż na pustej trasie.",
    },
  },
  newYearRun: {
    name: "Pierwszy bieg noworoczny lub Mikołajkowy — jak się zapisać i co zabrać",
    title: "Bieg noworoczny i Mikołajkowy: zapis i pakiet",
    description:
      "Pierwszy bieg zimą: jak znaleźć start i zapisać się w terminie, co sprawdzić w regulaminie, co zabrać, jak się ubrać i w jakim tempie biec.",
    lead: "Biegi Mikołajkowe i noworoczne są krótkie, towarzyskie i często mają małe limity miejsc. Poniżej: gdzie szukać startu, co sprawdzić przed zapisem, co zabrać i jak spokojnie przebiec pierwszy zimowy bieg.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą przed startem. Terminy, limity i opłaty podaje wyłącznie organizator — sprawdź je na jego stronie.",
    signupTitle: "Jak znaleźć start i zapisać się na czas",
    signupBody:
      "Zacznij od strony organizatora konkretnego biegu: tylko tam są aktualny termin, limit miejsc, zasady zapisu i odbioru pakietu. Małe biegi potrafią zapełnić limit przed terminem zapisów, więc nie zostawiaj zapisu na ostatni dzień. Informacje z agregatorów i kalendarzy traktuj jako wskazówkę, nie jako pewnik.",
    checkTitle: "Co sprawdzić w regulaminie",
    checkCaption: "Lista pytań do regulaminu biegu",
    colAsk: "Pytanie",
    colWhy: "Dlaczego to ważne",
    rows: {
      limitAsk: "Limit uczestników i termin zapisów",
      limitWhy: "Gdy limit się wyczerpie, zapisy kończą się wcześniej niż w terminie.",
      packAsk: "Gdzie i kiedy odbiorę pakiet",
      packWhy: "Odbiór bywa dzień przed startem lub rano w dniu biegu; część biegów wymaga dokumentu.",
      timeAsk: "Limit czasu i trasa",
      timeWhy: "Wiesz, czy możesz iść marszem i ile masz czasu na ukończenie dystansu.",
      kidsAsk: "Dystans, kategorie i bieg towarzyszący",
      kidsWhy: "Często obok biegu głównego jest krótszy dystans lub marsz — dobry na pierwszy raz.",
      dressAsk: "Szatnie, depozyt i przebranie",
      dressWhy: "Po biegu szybko robi się zimno; sprawdź, gdzie zostawić suche rzeczy.",
    },
    bagTitle: "Co zabrać",
    bagBody:
      "Numer startowy i agrafki lub pas, ubiór dopasowany do prognozy, czapkę i rękawiczki, suche ubranie na po biegu, buty, w których już biegałeś, odblask na ciemne popołudnia i telefon. Pełną listę znajdziesz w torbie startowej.",
    paceTitle: "Tempo i ubiór na pierwszy start",
    paceBody:
      "Zacznij spokojnie, w tempie z treningów — pierwsze minuty na zimnie zwykle wydają się łatwiejsze, niż są. Na starcie ubierz się tak, jakby było o 10 °C cieplej niż wskazuje termometr, bo po rozgrzaniu zrobi się cieplej. Marsz na dowolnym odcinku jest normalny i nikt na biegach masowych tego nie ocenia.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Lista pytań to nasze uproszczenie typowej organizacji biegów masowych. Nie podajemy dat ani limitów konkretnych biegów, bo zmieniają się co roku — aktualne informacje ma tylko organizator. Zasada „o 10 °C cieplej” jest opisana w poradniku o ubiorze zimą.",
    toolsTitle: "Przydatne narzędzia",
    toolPlan: "Plan od zera do 5 km",
    toolOutfit: "Poradnik: ubiór na bieganie zimą",
    toolBag: "Torba startowa — lista rzeczy",
    toolCard: "Karta startu do wydruku",
    toolGoal: "Plan na cel",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy na bieg noworoczny trzeba mieć wcześniej przebiegane 5 km?",
      a1: "Nie ma jednej reguły — zależy od dystansu i regulaminu. Wiele biegów ma krótki dystans lub marsz. Wybierz dystans, który znasz z treningów, i biegnij we własnym tempie.",
      q2: "Czy mogę zapisać się w dniu biegu?",
      a2: "Zależy od organizatora. Część biegów zamyka zapisy przed startem lub gdy skończy się limit miejsc, więc sprawdź regulamin i nie zostawiaj tego na ostatnią chwilę.",
      q3: "Jak się ubrać na bieg zimą?",
      a3: "Warstwami, tak jakby było o 10 °C cieplej niż na zewnątrz, plus czapka i rękawiczki. Szczegóły ma poradnik o ubiorze zimą i kalkulator ubioru.",
    },
  },
} as const;
