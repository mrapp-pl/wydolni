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
    jump: "Przejdź do działu",
    startHere: "Zacznij tutaj",
    // Jedno krótkie zdanie korzyści na kartę „Zacznij tutaj” (zamiast opisu SEO, który powtarza tytuł).
    startHereBenefits: {
      "jak-zaczac-biegac": "Pierwsze tygodnie krok po kroku, bez przeciążenia.",
      "jaki-dystans-na-pierwszy-start": "Dobierz dystans do swojej formy i czasu.",
      "jak-wybrac-buty-biegowe": "Co sprawdzić w sklepie, zanim kupisz.",
      "jak-czytac-tempo": "Zrozum min/km i dobierz tempo do siebie.",
    },
    searchLabel: "Szukaj poradnika",
    searchPlaceholder: "np. pierwszy start, buty, upał",
    searchCount: "Znaleziono poradników: {count}",
    searchEmpty: "Brak poradników pasujących do wyszukiwania.",
    showRest: "Pokaż pozostałe ({count})",
    topicsTitle: "Wybierz temat",
    topicsLead: "Sześć tematów zamiast długiej listy — każdy rozwija się poniżej.",
    topicsNav: "Tematy poradników",
    guidesCount: "Poradników: {n}",
    allTitle: "Wszystkie poradniki według tematu",
    showGroup: "Pokaż poradniki ({count})",
    groupHints: {
      start: "Pierwsze kroki, tempo, dziennik i bieganie w grupie",
      race: "Od wyboru dystansu po regenerację po zawodach",
      training: "Interwały, długie wybieganie, taper i tempo",
      gear: "Buty, zegarek i koszt kilometra",
      conditions: "Upał, zima, deszcz, wiatr i bieganie po zmroku",
      routes: "Bieżnia, pomiar trasy i profil wysokości",
      other: "Pozostałe poradniki",
    },
    groups: {
      start: "Zaczynam biegać",
      race: "Start w zawodach",
      training: "Trening i tempo",
      gear: "Sprzęt i ubiór",
      conditions: "Pogoda i pora dnia",
      routes: "Trasy, bieżnie i pomiar",
      other: "Pozostałe",
    },
  },
  home: "Strona główna",
  tapering: {
    name: "Taper przed maratonem i innymi startami",
    title: "Taper przed maratonem: ile tygodni",
    description:
      "Czym jest taper, ile trwa przed 10 km, półmaratonem i maratonem oraz o ile zwykle zmniejsza się kilometraż. Tabela z przykładami, źródła i kalkulator.",
    lead: "Taper to świadome zmniejszenie objętości treningu tuż przed głównym startem, żeby na linię stanąć wypoczętym, a nie zmęczonym. Poniżej: jak to zwykle wygląda i skąd się to bierze.",
    disclaimer:
      "To informacja ogólna o treningu, nie porada medyczna ani indywidualny plan. Nie zastępuje trenera ani lekarza. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    whatTitle: "Na czym polega taper",
    whatBody:
      "W ostatnich dniach przed startem skracasz treningi i zmniejszasz łączny kilometraż, ale nie rezygnujesz z biegania ani z krótkich, żwawych fragmentów. Chodzi o to, żeby organizm zdążył się zregenerować po wielu tygodniach pracy, zanim stanie na starcie. Zmęczenie schodzi szybciej niż kondycja, dlatego odpoczynek przed startem zwykle się opłaca.",
    whatStays:
      "W większości opracowań przeglądowych zmniejsza się objętość, a intensywność i częstotliwość treningów zostają zbliżone do poprzednich. Nie ma sensu nagle zaczynać nowych rzeczy: innych butów, nowych ćwiczeń czy nietypowego jedzenia.",
    lengthTitle: "Ile trwa taper",
    lengthBody:
      "Im dłuższy dystans, tym dłuższy taper. Poniższe zakresy to typowe wartości opisywane w literaturze i poradnikach; to nie reguła i każdy reaguje inaczej.",
    lengthCaption: "Typowa długość taperu wg dystansu",
    colDistance: "Dystans",
    colLength: "Typowy taper",
    distance10k: "10 km i krócej",
    distanceHalf: "Półmaraton",
    distanceMarathon: "Maraton",
    days: "{min}–{max} dni",
    amountTitle: "O ile mniej biegać",
    amountBody:
      "W przeglądzie badań Bosqueta i współpracowników (2007) najlepsze efekty opisano przy około dwóch tygodniach taperu, z objętością zmniejszoną łącznie o 40–60%, bez zmiany intensywności i częstotliwości. W kalkulatorze Wydolni stosujemy prosty, orientacyjny schemat trzech tygodni: ok. 80%, 60% i 40% szczytowego tygodnia, liczone wstecz od startu.",
    exampleCaption: "Przykład: taper trzytygodniowy przed maratonem (kilometry w tygodniu)",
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
    toolsTitle: "Policz swój taper",
    toolTaper: "Kalkulator: taper przed startem",
    toolPredict: "Prognoza wyniku",
    toolMarathon: "Kalkulator maratonu",
    toolRecovery: "Poradnik: regeneracja po zawodach",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile tygodni taper przed maratonem?",
      a1: "Najczęściej dwa do trzech tygodni z coraz mniejszym kilometrażem. Dla krótszych startów wystarczy zwykle kilka dni do tygodnia.",
      q2: "Czy w taperze przestać biegać?",
      a2: "Nie. Zmniejsza się objętość, ale zwykle zostają krótkie biegi w rytmie startowym, żeby nogi nie „zasnęły”.",
      q3: "Czy taper jest taki sam dla każdego?",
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
    toolWhichDistance: "Poradnik: jaki dystans na pierwszy start",
    toolCard: "Karta startu do wydruku",
    toolChecklist: "Co zabrać na zawody: lista kontrolna",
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
    toolWhichDistance: "Poradnik: jaki dystans na pierwszy start",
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
    toolBreathing: "Poradnik: jak oddychać podczas biegania",
    toolMotivation: "Poradnik: jak się zmotywować do biegania",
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
    toolEasyPace: "Poradnik: jak wolno biegać",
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
    toolSurfaces: "Poradnik: gdzie biegać (nawierzchnie)",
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
    toolSurfaces: "Poradnik: gdzie biegać (nawierzchnie)",
    toolTimeTrial: "Poradnik: próba czasowa na 5 km",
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
  rain: {
    name: "Bieganie w deszczu: ubiór, buty i plan",
    title: "Bieganie w deszczu: ubiór, buty i plan B",
    description:
      "Jak zorganizować bieg w deszczu: warstwy, czapka z daszkiem, suszenie butów, wybór trasy, odblaski i plan B pod dachem. Ogólny poradnik.",
    lead: "Deszcz nie musi odwoływać treningu. Poniżej praktyczne wskazówki organizacyjne: co założyć, jak przygotować buty i trasę oraz co zrobić, gdy wolisz zostać pod dachem.",
    disclaimer:
      "To informacja ogólna o organizacji treningu, nie porada medyczna ani indywidualny plan. Przy burzy, silnym wietrze lub oblodzeniu odpuść bieg na zewnątrz i kieruj się własnym rozsądkiem oraz komunikatami pogodowymi.",
    layersTitle: "Warstwy i nakrycie głowy",
    layersBody:
      "Wybierz cienkie, szybkoschnące warstwy zamiast jednej grubej, a na wierzch lekką kurtkę przeciwdeszczową. Czapka z daszkiem pomaga utrzymać krople z dala od oczu. Bawełna po zmoczeniu długo schnie, więc lepsze są materiały syntetyczne.",
    shoesTitle: "Buty i skarpety",
    shoesBody:
      "Buty z gęstą wierzchnią częścią i bieżnikiem lepiej radzą sobie na mokrej nawierzchni. Po biegu wyjmij wkładki, poluzuj sznurowadła i zostaw buty w przewiewnym miejscu; unikaj grzejnika, bo wysoka temperatura może je zniekształcić. Weź zapasową parę skarpet.",
    routeTitle: "Trasa i odblaski",
    routeBody:
      "Mokre liście, płyty chodnikowe, torowiska i malowane pasy są śliskie, więc wybierz trasę o szorstkiej nawierzchni i zwolnij na zakrętach. W deszczu widoczność jest gorsza, dlatego załóż elementy odblaskowe, szczególnie o zmroku. Szerzej o tym w poradniku o bieganiu po zmroku.",
    paceTitle: "Tempo i plan treningu",
    paceBody:
      "Mokra nawierzchnia i ciężki strój często utrudniają utrzymanie zwykłego tempa, więc skup się na odczuciu wysiłku, a nie na liczbach z zegarka. Tempa spokojnych biegów policzysz w kalkulatorze temp treningowych; w deszczu możesz celowo biec łatwiej.",
    planbTitle: "Plan B pod dachem",
    planbBody:
      "Gdy pogoda jest zbyt trudna, możesz przenieść trening na bieżnię mechaniczną albo zrobić krótki zestaw w domu. Zapisz sobie zamiennik z góry, żeby decyzja zajęła chwilę. Pamiętaj, że jeden opuszczony bieg nie psuje planu.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolWinter: "Ubiór na bieganie zimą",
    toolDark: "Bieganie po zmroku",
    toolPaces: "Tempa treningowe: spokojne bieganie",
    toolMorning: "Poranek startu: plan rano",
    toolTreadmill: "Bieganie na bieżni",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy w deszczu trzeba biec wolniej?",
      a1: "Często tak, bo nawierzchnia jest śliska, a strój cięższy. Nie ma jednej wartości: zwolnij tak, żeby biegło się pewnie, i kieruj się odczuciem wysiłku.",
      q2: "Jak szybko wysuszyć buty po biegu?",
      a2: "Wyjmij wkładki, poluzuj sznurowadła i zostaw buty w przewiewnym, suchym miejscu. Unikaj bezpośredniego źródła ciepła, bo materiał może się odkształcić.",
      q3: "Czy zawody odbywają się w deszczu?",
      a3: "Zwykle tak, chyba że organizator zdecyduje inaczej, np. przy burzy. Sprawdź regulamin i komunikaty przed startem.",
    },
  },
  warmUp: {
    name: "Rozgrzewka przed biegiem i zawodami",
    title: "Rozgrzewka przed biegiem i zawodami: ile minut",
    description:
      "Rozgrzewka przed spokojnym biegiem, szybszym treningiem i zawodami: ile minut, jak robić przebieżki i jak ułożyć czas przed startem. Ogólny poradnik.",
    lead: "Rozgrzewka to kilka minut spokojnego początku przed właściwym wysiłkiem. Poniżej praktyczny podział czasu na trzy sytuacje: spokojny bieg, trening z szybszymi odcinkami i dzień zawodów.",
    disclaimer:
      "To informacja ogólna o organizacji czasu, nie porada medyczna ani indywidualny plan treningowy. Jeśli masz wątpliwości co do zdrowia lub kontuzji, skonsultuj się z lekarzem lub trenerem.",
    easyTitle: "Przed spokojnym biegiem",
    easyBody:
      "Przy łatwym tempie wystarczy zacząć od 8–10 minut: pierwsze kilka minut marszem lub bardzo wolnym truchtem, potem stopniowo do tempa spokojnego biegania. Osobna rozgrzewka nie jest konieczna, jeśli pierwsze minuty biegu i tak są wolne.",
    qualityTitle: "Przed treningiem z szybszymi odcinkami",
    qualityBody:
      "Przed interwałami lub tempem progowym zaplanuj dłuższy początek: 10–15 minut spokojnego biegu, a na końcu kilka przebieżek, czyli krótkich odcinków w szybszym tempie z przerwą na swobodny trucht. Dzięki temu pierwszy szybki odcinek nie jest zimnym startem.",
    stridesTitle: "Przebieżki w praktyce",
    stridesBody:
      "Przebieżka trwa zwykle 15–30 sekund i jest biegana płynnie, nie na maksimum. Między nimi odpoczywaj do pełnego uspokojenia oddechu, na przykład przez minutę truchtu lub marszu. Cztery–sześć powtórzeń zwykle wystarcza; liczbę dopasuj do czasu, który masz.",
    raceTitle: "W dniu zawodów",
    raceBody:
      "Przed krótszym biegiem, na przykład 5 km albo 10 km, rozgrzewka jest zwykle dłuższa niż przed długim. Przed maratonem wielu biegaczy ogranicza ją do marszu i krótkiego truchtu, bo pierwsze kilometry same służą jako rozgrzewka. Zaplanuj ją tak, by skończyć kilka minut przed startem, uwzględniając kolejki do toalet i depozytu oraz dojście do strefy startowej.",
    shortTitle: "Gdy masz mało czasu",
    shortBody:
      "Przy pięciu minutach wybierz najprostsze: szybki marsz, spokojny trucht i dwie–trzy przebieżki, jeśli czeka cię szybszy bieg. Pomiń rozbudowane ćwiczenia, które nie mieszczą się w czasie; ważniejsza jest regularność niż długi zestaw.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolIntervals: "Stoper interwałów (czas na przebieżki)",
    toolMorning: "Poranek startu: plan rano",
    toolWarmupTerm: "Słownik: rozgrzewka",
    toolStridesTerm: "Słownik: przebieżki",
    toolPaces: "Tempa treningowe: spokojne bieganie",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile minut powinna trwać rozgrzewka?",
      a1: "To zależy od rodzaju biegu: przed spokojnym biegiem zwykle 8–10 minut, przed szybszym treningiem lub zawodami 10–20 minut. Są to wartości orientacyjne, dobierz je do siebie.",
      q2: "Czy przebieżki są obowiązkowe?",
      a2: "Nie. To opcjonalny element, który przydaje się przed szybszymi odcinkami lub krótkim startem. Przed spokojnym bieganiem możesz je pominąć.",
      q3: "Czy rozgrzewać się przed maratonem?",
      a3: "Wiele osób ogranicza się do krótkiego marszu lub truchtu, bo początek biegu pełni rolę rozgrzewki. Wybór zależy od celu i doświadczenia; sprawdź też, ile czasu zostaje do startu.",
    },
  },
  raceChecklist: {
    name: "Co zabrać na zawody biegowe: lista kontrolna",
    title: "Co zabrać na zawody biegowe: lista rzeczy",
    description:
      "Co zabrać na zawody biegowe: lista kontrolna na wieczór przed startem, na rano w dniu biegu i na po mecie. Ogólny poradnik z linkami do narzędzi i wydruku.",
    lead: "Spokojny start zaczyna się od spakowanej torby. Poniżej lista kontrolna w trzech częściach: wieczór przed, rano w dniu biegu i po mecie. Dopasuj ją do pogody i regulaminu swojego biegu.",
    disclaimer:
      "To informacja ogólna o organizacji, nie porada medyczna. Wymagania co do numeru, chipa, depozytu i wyposażenia ustala organizator: sprawdź regulamin swojego biegu.",
    eveningTitle: "Wieczór przed startem",
    morningTitle: "Rano w dniu biegu",
    afterTitle: "Po przekroczeniu mety",
    evening: {
      i1: "Numer startowy, agrafki lub pas na numer oraz chip, jeśli wydawany osobno",
      i2: "Dokument ze zdjęciem i potwierdzenie zapisu, jeśli organizator o nie prosi",
      i3: "Strój startowy i buty wypróbowane wcześniej; nic nowego w dniu zawodów",
      i4: "Zegarek lub telefon naładowane, a trasa i plan tempa zapisane",
      i5: "Prognoza pogody i dojazd: godzina wyjazdu z zapasem na parking",
    },
    morning: {
      i1: "Strój zgodny z pogodą oraz warstwa do zdjęcia przed startem",
      i2: "Numer przypięty z przodu i chip zamocowany zgodnie z instrukcją",
      i3: "Torba do depozytu opisana zgodnie z zasadami organizatora",
      i4: "Pieniądze lub karta i klucze, które zostawisz w depozycie",
      i5: "Śniadanie i picie, które znasz z treningów, oraz chusteczki",
    },
    after: {
      i1: "Sucha koszulka i bluza do przebrania po biegu",
      i2: "Ciepła warstwa, np. kurtka lub folia NRC, jeśli jest zimno",
      i3: "Zapas drobnych, żeby kupić coś do jedzenia i picia po mecie",
      i4: "Zdjęcie numeru lub potwierdzenie wyniku do sprawdzenia czasu",
      i5: "Chip do oddania, jeśli organizator tego wymaga",
    },
    toolsTitle: "Przydatne narzędzia i strony",
    toolBag: "Torba startowa do wydruku",
    toolPack: "Odbiór pakietu startowego",
    toolOutfit: "Co założyć na bieg",
    toolMorning: "Poranek startu: plan rano",
    toolChip: "Słownik: pomiar czasu chipem",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy mogę zabrać plecak na trasę?",
      a1: "Zależy od regulaminu: część biegów zabrania plecaków albo wymaga ich oddania do depozytu. Sprawdź zasady organizatora.",
      q2: "Co jeśli zapomnę numeru startowego?",
      a2: "Zgłoś się do biura zawodów; organizator zdecyduje, czy wyda duplikat. Nie zakładaj, że to będzie możliwe, i sprawdź regulamin.",
      q3: "Czy lista wygląda inaczej na dłuższy dystans?",
      a3: "Podstawa jest ta sama. Przy półmaratonie i maratonie dochodzą rzeczy zależne od planu żywienia i pogody, więc dopasuj listę do siebie.",
    },
  },
  relayGuide: {
    name: "Sztafeta biegowa: jak ją zorganizować",
    title: "Sztafeta biegowa: zmiany, przekazania, czas",
    description:
      "Jak zorganizować sztafetę biegową z klubem lub znajomymi: równe i różne zmiany, przekazanie, logistyka oraz szacowanie czasu drużyny z temp zawodników.",
    lead: "Sztafeta to bieg drużynowy, w którym każdy pokonuje swoją zmianę. Poniżej ogólny przegląd formatów i logistyki oraz sposób na oszacowanie czasu całej drużyny.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani plan treningowy. Zasady konkretnej sztafety (długość zmian, sposób przekazania, limity czasu) ustala organizator: zawsze sprawdź jego regulamin. Wydolni nie jest związane z żadnym organizatorem.",
    formatsTitle: "Dwa najczęstsze formaty",
    formatsBody:
      "W pierwszym wszyscy biegną zmiany o tej samej długości, na przykład po kilka kilometrów. W drugim zmiany są różne: krótsze i dłuższe, a organizator lub drużyna przypisuje je zawodnikom. Format wynika z regulaminu biegu albo z umowy w gronie znajomych.",
    legsTitle: "Kto którą zmianę",
    legsBody:
      "Przy różnych zmianach najprościej zacząć od listy temp zawodników i dopasować dłuższe odcinki do osób, które chcą je biec. Warto zapisać kolejność z imionami i miejscem zmiany, żeby nikt nie czekał na złym punkcie. W planerze sztafety wpiszesz tempa i długości zmian i zobaczysz czasy.",
    handoverTitle: "Przekazanie i logistyka",
    handoverBody:
      "Ustal, czym przekazujecie (pałeczka, opaska, chip) i gdzie dokładnie odbywa się zmiana. Biegacz rozpoczynający następną zmianę powinien być w strefie zmian wcześniej, niż spodziewacie się nadejścia kolegi. Sprawdź też, jak dojedzie lub dojdzie drużyna między punktami i czy depozyt jest wspólny.",
    totalTitle: "Jak oszacować czas drużyny",
    totalBody:
      "Czas drużyny to suma czasów wszystkich zmian wraz z przekazaniami. Dla każdej zmiany pomnóż długość przez tempo zawodnika, a potem dodaj kilka–kilkanaście sekund na przekazanie. Planer sztafety robi to za Ciebie; to szacunek, a nie prognoza, bo trasa i pogoda zmieniają czas.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolRelay: "Planer sztafety",
    toolGroups: "Grupy tempa dla różnych temp",
    toolTables: "Tabele tempa",
    toolClubs: "Strona dla klubów",
    toolPlanner: "Planer małego wydarzenia (punkty, kubki, zamknięcie trasy)",
    toolGlossary: "Słownik: sztafeta",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy wszyscy muszą biec tyle samo?",
      a1: "Nie zawsze. Część sztafet ma równe zmiany, a część różne; zależy to od regulaminu lub umowy w drużynie.",
      q2: "Ile doliczyć na przekazanie?",
      a2: "To zależy od sposobu przekazania i strefy zmian. Do planu wpisz własne założenie w sekundach i sprawdź je na próbnym przekazaniu.",
      q3: "Jak ustawić kolejność biegaczy?",
      a3: "Przy różnych zmianach uwzględnij tempo i chęć zawodników. Kolejność wpisz do planera sztafety i porównaj czas całej drużyny.",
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
  runningLog: {
    name: "Dziennik biegowy: co zapisywać po treningu",
    title: "Dziennik biegowy: co zapisywać po treningu",
    description:
      "Co warto notować po każdym biegu (data, dystans, czas, samopoczucie 1–5, trasa, buty), jak często przeglądać wpisy i jak policzyć z nich tempo oraz prognozę.",
    lead: "Postęp w bieganiu widać dopiero po kilku tygodniach, a pamięć bywa zawodna. Kilka prostych notatek po treningu pozwala zobaczyć, co faktycznie się zmienia. Poniżej: co zapisywać, jak często zaglądać do wpisów i jak je wykorzystać.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan. Dziennik służy do własnych obserwacji i nie zastępuje trenera ani lekarza. Przy wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
    whatTitle: "Co zapisać po biegu",
    whatBody:
      "Wystarczy minuta i kilka pól: data, dystans, czas, samopoczucie w skali 1–5 (1 = bardzo ciężko, 5 = lekko), trasa lub miejsce oraz buty, w których biegniesz. Jedno zdanie komentarza, na przykład o pogodzie albo o tym, jak poszła druga połowa, często później pomaga zrozumieć wynik.",
    whereTitle: "Gdzie to prowadzić",
    whereBody:
      "Nadaje się dowolne miejsce, które otworzysz bez wysiłku: zeszyt, notatki w telefonie, arkusz albo dziennik w aplikacji Wydolni po zalogowaniu. Ważniejsze od narzędzia jest to, żeby zapisywać zawsze te same pola, bo wtedy wpisy da się porównać.",
    reviewTitle: "Jak często przeglądać",
    reviewBody:
      "Raz w tygodniu rzuć okiem na ostatnie wpisy: ile biegów się udało, jak wyglądało samopoczucie i czy trasy się powtarzają. Raz w miesiącu porównaj podobne treningi, na przykład ten sam dystans na tej samej trasie. Przy porównaniach pamiętaj o pogodzie, porze dnia i zmęczeniu, bo jeden słabszy wpis o niczym jeszcze nie świadczy.",
    useTitle: "Co zrobić z danymi",
    useBody:
      "Z dystansu i czasu policzysz średnie tempo kalkulatorem tempa, a z dobrego, równego biegu zrobisz orientacyjną prognozę na inny dystans. Te liczby to szacunki, nie obietnica wyniku. Notatki o samopoczuciu pomagają zobaczyć, że łatwiejsze biegi naprawdę są łatwiejsze, a to bywa najlepszym dowodem postępu.",
    trapsTitle: "Najczęstsze pułapki",
    trapsBody:
      "Za dużo pól: długi formularz szybko zniechęca, więc zacznij od kilku. Zmiana skali w trakcie: jeśli raz „3” znaczy łatwo, a raz średnio, porównania tracą sens. Wpisy po tygodniu: im później, tym mniej szczegółów, więc notuj tego samego dnia.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolPace: "Kalkulator tempa, czasu i dystansu",
    toolPredict: "Prognoza wyniku na inny dystans",
    toolWeekly: "Kalkulator kilometrażu tygodniowego",
    toolStart: "Poradnik: jak zacząć biegać",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy dziennik biegowy jest potrzebny początkującym?",
      a1: "Nie jest obowiązkowy, ale pomaga zobaczyć postęp, który trudno zauważyć z dnia na dzień. Wystarczą trzy, cztery pola po każdym biegu.",
      q2: "Co zapisywać, jeśli biegam bez zegarka?",
      a2: "Datę, orientacyjny czas biegu, trasę i samopoczucie. Dystans możesz wpisać z mapy, a tempo policzyć później kalkulatorem.",
      q3: "Jak mierzyć samopoczucie?",
      a3: "Prostą, własną skalą 1–5, zawsze taką samą. To subiektywna notatka dla Ciebie, a nie pomiar medyczny.",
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
  clubChoice: {
    name: "Jak wybrać klub lub grupę biegową",
    title: "Jak wybrać klub lub grupę biegową: na co patrzeć",
    description:
      "Na co patrzeć, wybierając klub lub grupę biegową: tempo, zajęcia dla początkujących, miejsce, koszt, pytania przed pierwszym treningiem i własna grupa.",
    lead: "Dobra grupa to taka, na którą naprawdę chce się przychodzić. Poniżej lista rzeczy, które warto sprawdzić przed dołączeniem, pytania na pierwszy kontakt i kilka słów o zakładaniu własnej, małej grupy.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Wydolni nie poleca ani nie ocenia konkretnych klubów i organizatorów; warunki członkostwa i zasady treningów podaje każdy z nich.",
    paceTitle: "Tempo i podział na grupy",
    paceBody:
      "Sprawdź, czy grupa biega w kilku tempach i czy jest miejsce dla osób wolniejszych. Wspólny bieg w tempie rozmownym, czyli takim, w którym da się swobodnie mówić, jest dobrym punktem wyjścia dla większości początkujących.",
    beginnersTitle: "Zajęcia dla początkujących",
    beginnersBody:
      "Część klubów prowadzi osobne spotkania dla osób, które dopiero zaczynają, z marszobiegiem i krótszymi dystansami. Zapytaj, czy można przyjść na próbny trening bez zobowiązań i kto prowadzi zajęcia.",
    placeTitle: "Miejsce, dzień i godzina",
    placeBody:
      "Najlepsza grupa to ta, do której dojedziesz bez stresu i o stałej porze, którą da się wpisać w tydzień. Zerknij, czy trasa jest oświetlona, gdy robi się ciemno, i czy jest szatnia lub miejsce na rzeczy.",
    costTitle: "Koszt i formalności",
    costBody:
      "Część spotkań jest bezpłatna, część wymaga składki, członkostwa albo zapisu. Zapytaj z góry, za co się płaci, czy jest okres próbny i czy można zrezygnować w dowolnym momencie.",
    askTitle: "O co zapytać przed pierwszym treningiem",
    askBody:
      "Gdzie i o której jest zbiórka, jakie tempo i dystans czekają na pierwszym spotkaniu, czy trzeba zapisać się wcześniej i co zabrać. Dobrze też wiedzieć, jak grupa komunikuje odwołane zajęcia, na przykład przy złej pogodzie.",
    bringTitle: "Co zabrać",
    bringBody:
      "Wygodne buty, ubiór dopasowany do pogody, woda i coś odblaskowego po zmroku. Nie wprowadzaj nowości, których wcześniej nie wypróbowano, i nie bój się powiedzieć prowadzącemu, że jesteś nowa lub nowy.",
    ownTitle: "Własna, mała grupa",
    ownBody:
      "Jeśli w okolicy nic nie pasuje, zbierz kilka osób: ustal stałe miejsce i godzinę, spokojne tempo i zasadę, że nikt nie zostaje z tyłu. Do planowania wspólnego treningu i podziału na tempa możesz użyć narzędzi poniżej; strona dla klubów zbiera materiały do druku.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolGroupSession: "Narzędzie: trening grupowy",
    toolPaceGroups: "Narzędzie: grupy tempa",
    toolClubs: "Dla klubów i grup biegowych",
    toolBeginners: "Poradnik: grupa biegowa dla początkujących",
    toolPaces: "Tempa treningowe: spokojne bieganie",
    toolPaceTerm: "Słownik: tempo rozmowne",
    toolParkrunTerm: "Słownik: parkrun",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy klub biegowy jest tylko dla szybkich?",
      a1: "Nie. Wiele klubów i grup przyjmuje osoby w różnym tempie, a część prowadzi osobne spotkania dla początkujących. Zapytaj o tempo na pierwszym treningu.",
      q2: "Czy mogę przyjść na próbny trening?",
      a2: "Często tak, ale to zależy od organizatora. Napisz lub zadzwoń przed pierwszym spotkaniem i zapytaj o zasady.",
      q3: "Co jeśli grupa mi nie odpowiada?",
      a3: "Spróbuj innej. Style prowadzenia, tempo i atmosfera bywają bardzo różne, więc warto sprawdzić kilka miejsc, zanim się zdecydujesz.",
    },
  },
  runningEtiquette: {
    name: "Etykieta biegacza na ścieżkach, w parkach i na zawodach",
    title: "Etykieta biegacza: ścieżki, parki i zawody",
    description:
      "Praktyczna lista zasad dla biegaczy: wymijanie, bieganie w grupie, psy, rowerzyści, słuchawki, strony ścieżki oraz zachowanie na trasie zawodów i parkrunie.",
    lead: "Dobre zwyczaje na wspólnych ścieżkach to kilka prostych nawyków. Poniżej krótka lista do przejrzenia przed wyjściem; nie jest to zbiór przepisów, tylko praktyczne zasady, które ułatwiają życie wszystkim.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani prawna. Na miejscu obowiązują przepisy i regulaminy danego terenu oraz polecenia organizatorów i służb; zasady mogą się różnić w zależności od miejsca.",
    sideTitle: "Strona ścieżki i wymijanie",
    sideBody:
      "Trzymaj się jednej strony ścieżki i zostaw drugą wolną dla osób z naprzeciwka. Przed wyprzedzaniem zasygnalizuj się głosem („z lewej”) i zostaw zapas miejsca. Zwolnij na zakrętach i wąskich odcinkach, gdzie nie widać, kto nadchodzi.",
    groupTitle: "Bieganie w grupie",
    groupBody:
      "Nie zajmuj całej szerokości ścieżki: w grupie biegnijcie jeden za drugim lub po dwie osoby, gdy jest miejsce. Gdy ktoś nadchodzi z naprzeciwka, zróbcie przejście. Zatrzymując się, zejdź na bok, a nie na środek ścieżki.",
    dogTitle: "Psy",
    dogBody:
      "Pies na krótkiej smyczy, po tej samej stronie co ty, a nie rozciągnięty w poprzek ścieżki. Mijając innych, skróć smycz. Jeśli to ty mijasz osobę z psem, zwolnij i daj znać, że nadbiegasz; nie każdy pies lubi być wyprzedzany.",
    bikeTitle: "Rowerzyści, hulajnogi i piesi",
    bikeBody:
      "Na ścieżkach wspólnych ustępuj tym, którzy są wolniejsi lub mniej widoczni, i pamiętaj o dzieciach oraz osobach starszych. Nie wskakuj nagle na ścieżkę rowerową ani nie przekraczaj jej bez rozejrzenia się.",
    headphonesTitle: "Słuchawki i bezpieczeństwo",
    headphonesBody:
      "Jeśli biegasz ze słuchawkami, ustaw cichą głośność albo użyj trybu, który przepuszcza dźwięki z otoczenia, albo zdejmij jedną słuchawkę na ruchliwych odcinkach. Po zmroku załóż coś odblaskowego lub lampkę.",
    raceTitle: "Na zawodach i w parkrunie",
    raceBody:
      "Ustaw się w strefie startowej odpowiedniej do swojego tempa, a nie z przodu „na wszelki wypadek”. Na trasie nie zatrzymuj się nagle na środku, podziękuj wolontariuszom i zabieraj swoje śmieci. Po mecie przejdź dalej, żeby zrobić miejsce kolejnym osobom.",
    cleanTitle: "Natura i porządek",
    cleanBody:
      "Nie śmieć, nie skracaj ścieżek przez zieleń i zostaw teren tak, jak go zastałeś(-aś). Zabieraj opakowania po żelach i innych przekąskach ze sobą do najbliższego kosza.",
    toolsTitle: "Powiązane strony",
    toolPaceGroups: "Narzędzie: grupy tempa",
    toolClubGuide: "Poradnik: jak wybrać klub lub grupę biegową",
    toolDog: "Poradnik: bieganie z psem",
    toolDark: "Poradnik: bieganie po zmroku",
    toolParkrun: "Poradnik: pierwszy parkrun",
    toolWaves: "Poradnik: fale startowe na biegu",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Po której stronie ścieżki biegać?",
      a1: "Na ścieżkach wspólnych zwykle trzyma się jednej strony i zostawia drugą wolną dla osób z naprzeciwka. Na drogach publicznych obowiązują przepisy ruchu drogowego i oznakowanie na miejscu.",
      q2: "Czy trzeba zawołać, wyprzedzając kogoś?",
      a2: "To dobry zwyczaj. Krótkie „z lewej” lub „przepraszam” wystarcza, żeby ktoś się nie wystraszył, a ty miałeś(-aś) pewność, że zostanie miejsce.",
      q3: "Czy można biegać ze słuchawkami?",
      a3: "Tak, ale warto słyszeć otoczenie. Cicha głośność lub tryb przepuszczający dźwięki z zewnątrz pomagają usłyszeć rowerzystów i sygnały.",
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
    toolShoeCost: "Kalkulator: koszt kilometra w butach",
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
  talkTest: {
    name: "Tempo konwersacyjne i test mówienia: jak ocenić spokojny bieg",
    title: "Tempo konwersacyjne: test mówienia w bieganiu",
    description:
      "Czym jest tempo konwersacyjne i test mówienia: jak sprawdzić po odczuciach, czy biegniesz spokojnie, kiedy test zawodzi i jak go łączyć z tempem.",
    lead: "Test mówienia to prosty sposób oceny wysiłku po odczuciach: jeśli podczas biegu możesz swobodnie mówić pełnymi zdaniami, tempo jest spokojne. Poniżej, jak go stosować i czego od niego nie oczekiwać.",
    disclaimer:
      "To informacja ogólna o odczuciu wysiłku, nie porada medyczna ani dietetyczna. Test mówienia nie zastępuje badań ani rady lekarza lub trenera. Jeśli masz wątpliwości co do zdrowia, zapytaj specjalistę.",
    whatTitle: "Na czym polega test mówienia",
    whatBody:
      "W trakcie spokojnego biegu spróbuj powiedzieć na głos kilka zdań, na przykład opowiedzieć, jak minął dzień. Jeśli to się udaje bez łapania powietrza między słowami, biegniesz w tempie konwersacyjnym, zwanym też rozmownym. Jeśli mówisz tylko pojedynczymi słowami, tempo jest wyraźnie szybsze. To opis odczucia, a nie dokładny pomiar.",
    howTitle: "Jak go zastosować w praktyce",
    howBody:
      "Na spokojnych biegach co jakiś czas sprawdź, czy dałbyś radę prowadzić rozmowę. Jeśli nie, zwolnij albo wstaw krótki odcinek marszu. Dobrze działa to w parze z biegiem w grupie: gdy ktoś obok nie może odpowiedzieć, tempo jest za szybkie dla całej ekipy. Kalkulator temp treningowych pokaże orientacyjny zakres na kilometr do porównania z odczuciem.",
    limitsTitle: "Granice tego testu",
    limitsBody:
      "Każdy mówi inaczej i inaczej oddycha, a odczucie zmienia się z pogodą, zmęczeniem i trasą. Test nie wskazuje konkretnego tempa ani żadnej wartości ważnej dla zdrowia, więc nie traktuj go jako wyniku. W upale albo pod górę to samo tempo wymaga większego wysiłku, dlatego przy gorszych warunkach liczy się odczucie, a nie liczby na zegarku.",
    whenTitle: "Kiedy warto z niego korzystać",
    whenBody:
      "Najbardziej przydaje się na rozbieganiach, długich wybieganiach i w pierwszych tygodniach biegania, gdy trudno ocenić własne tempo. Przy odcinkach szybkich i interwałach nie ma sensu go stosować, bo ich celem jest właśnie wyższy wysiłek. Jeśli po spokojnym biegu często czujesz się wyczerpany, spróbuj biec jeszcze wolniej lub przeplatać bieg marszem.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Test mówienia to powszechnie opisywana w poradnikach dla biegaczy praktyczna wskazówka o odczuciu wysiłku, a nie wynik badań ani zalecenie medyczne. Traktuj go jako pomoc w wyborze spokojnego tempa i dopasuj do siebie.",
    toolsTitle: "Przydatne narzędzia",
    toolPaces: "Kalkulator temp treningowych",
    toolEasyPace: "Poradnik: jak wolno biegać",
    toolRunWalk: "Narzędzie: marszobieg",
    toolBreathing: "Poradnik: jak oddychać podczas biegania",
    toolGlossary: "Hasło słownika: tempo rozmowne",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co to jest tempo konwersacyjne?",
      a1: "To tempo, przy którym możesz swobodnie mówić pełnymi zdaniami. Potocznie nazywa się je też rozmownym i kojarzy ze spokojnym biegiem.",
      q2: "Czy test mówienia wystarczy do wyznaczenia tempa treningowego?",
      a2: "Nie, to tylko wskazówka oparta na odczuciu. Dla każdego wypada przy innym tempie na kilometr, a zakres orientacyjny możesz sprawdzić w kalkulatorze temp treningowych.",
      q3: "Co zrobić, gdy nie mogę mówić podczas spokojnego biegu?",
      a3: "Zwolnij albo przeplataj bieg marszem. Jeśli problem się powtarza lub budzi Twoje wątpliwości zdrowotne, zapytaj trenera lub lekarza.",
    },
  },
  seasonPlan: {
    name: "Plan sezonu biegowego: jak rozplanować starty w roku",
    title: "Plan sezonu biegowego: jak rozplanować starty",
    description:
      "Jak rozplanować sezon biegowy: jeden start główny, starty kontrolne, odstępy między biegami i lżejsze tygodnie. Przykład z kalendarzem startów.",
    lead: "Dobry sezon to nie jak najwięcej startów, tylko kilka dobrze rozłożonych. Poniżej prosty schemat: jeden bieg główny, starty kontrolne i lżejsze tygodnie wokół każdego z nich.",
    disclaimer:
      "To informacja ogólna o planowaniu, nie porada medyczna ani dietetyczna. Obciążenia dopasuj do własnej formy, a przy wątpliwościach zdrowotnych zapytaj lekarza lub trenera.",
    mainTitle: "Wybierz jeden start główny",
    mainBody:
      "Zacznij od startu, na którym zależy Ci najbardziej: to Twój bieg A. Pod niego układasz resztę roku. W aplikacji bieg A dostaje pełny taper: dwa tygodnie przed startem biegasz {taper1}% i {taper2}% zwykłej objętości, a w tygodniu startu {taper3}%. Dwa starty A powinny dzielić co najmniej {minWeeks} tygodni.",
    tuneupTitle: "Dodaj starty kontrolne",
    tuneupBody:
      "Starty B i C służą do sprawdzenia formy i oswojenia się z atmosferą zawodów, a nie do bicia rekordów. Bieg B dostaje tylko lekkie odciążenie przed startem i jeden lżejszy tydzień po nim, a bieg C traktujesz jak trening w tle. Dzięki temu nie tracisz rytmu przygotowań.",
    gapsTitle: "Zadbaj o odstępy",
    gapsBody:
      "Po starcie A plan przewiduje dwa lżejsze tygodnie, po starcie B jeden. Szczegóły dojścia do siebie opisuje poradnik o regeneracji po zawodach, a długość taperu poradnik o taperingu. Przy dwóch startach A bliżej niż {minWeeks} tygodni aplikacja ostrzega, że odstęp jest krótki.",
    backgroundTitle: "Rozpisz sezon w kalendarzu",
    backgroundBody:
      "Wpisz wybrane biegi do kalendarza biegowego, oznacz priorytety A, B i C i sprawdź, w których tygodniach plan się zmienia. Terminy imprez znajdziesz w katalogu startów, a planer wydarzenia pomoże rozpisać dzień zawodów.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Liczby w tym poradniku pochodzą z reguł zaszytych w aplikacji, a nie z badań ani zaleceń medycznych. To uproszczony schemat: dopasuj go do siebie i swojego trenera.",
    exampleTitle: "Przykład: dwa starty w jednej wiośnie",
    exampleBody:
      "Start kontrolny B odbywa się {b}, a start główny A {a}. Tak zmienia się objętość planowana w kolejnych tygodniach (100% to zwykły tydzień):",
    exampleRow: "Tydzień od {week}: {percent}% objętości — {reason}",
    reason: {
      taperA: "taper przed startem A",
      raceWeekA: "tydzień startu A",
      recoveryA: "lżejszy tydzień po starcie A",
      taperB: "tydzień przed startem B",
      raceWeekB: "tydzień startu B",
      recoveryB: "lżejszy tydzień po starcie B",
      raceWeekC: "tydzień startu C",
    },
    toolsTitle: "Przydatne narzędzia",
    toolCalendar: "Kalendarz biegowy na cały rok",
    toolPlanner: "Planer wydarzenia",
    toolRaces: "Katalog startów",
    toolTaper: "Poradnik: tapering przed maratonem",
    toolRecovery: "Poradnik: regeneracja po zawodach",
    toolWeeks: "Poradnik: ile tygodni przygotowań",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile startów w sezonie to rozsądna liczba?",
      a1: "Nie ma jednej liczby. Zacznij od jednego startu głównego i kilku kontrolnych, a dwa starty A rozdziel o co najmniej {minWeeks} tygodni.",
      q2: "Czym różni się start A od B i C?",
      a2: "Start A to cel sezonu z pełnym taperem, B to start kontrolny z lekkim odciążeniem, a C traktujesz jak trening w tle.",
      q3: "Gdzie sprawdzić, jak starty zmienią mój plan?",
      a3: "W kalendarzu biegowym: dodaj starty z priorytetami, a zobaczysz tygodnie z mniejszą objętością.",
    },
  },
  motivation: {
    name: "Jak się zmotywować do biegania: 5 prostych kroków",
    title: "Jak się zmotywować do biegania: poradnik",
    description:
      "Jak się zmotywować do biegania, gdy brakuje chęci: mała zasada na start, stałe terminy, spokojne tempo, pierwszy cel i plan na gorszy tydzień.",
    lead: "Motywacja przychodzi zwykle po pierwszych biegach, a nie przed nimi. Poniżej kilka praktycznych sposobów, jak zacząć i nie odpuścić po tygodniu: bez wielkich postanowień, za to z małymi krokami.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani dietetyczna. Jeśli masz wątpliwości co do zdrowia lub tego, czy możesz zacząć biegać, zapytaj lekarza lub trenera.",
    ruleTitle: "Zacznij od małej zasady",
    ruleBody:
      "Ustal regułę tak małą, że trudno ją odrzucić: na przykład ubierz buty i wyjdź na dziesięć minut. Jeśli po drodze masz ochotę biec dalej, świetnie; jeśli nie, zadanie i tak jest zaliczone. Najtrudniejsze jest wyjście z domu, a nie sam bieg, więc to właśnie je warto ułatwić.",
    scheduleTitle: "Wpisz bieganie do kalendarza",
    scheduleBody:
      "Stałe dni i godziny działają lepiej niż „pobiegam, jak znajdę czas”. Wybierz dwa lub trzy terminy w tygodniu, przygotuj ubranie dzień wcześniej i zapisz bieg w kalendarzu jak każde inne spotkanie. Umówienie się ze znajomym lub dołączenie do grupy dodatkowo pomaga się nie wycofać.",
    easyTitle: "Biegaj wolno, w razie potrzeby marszobiegiem",
    easyBody:
      "Najczęstszy powód porzucenia biegania to zbyt szybki start i poczucie zmęczenia po każdym treningu. Biegnij w tempie, przy którym da się rozmawiać, a gdy trzeba, przeplataj bieg marszem. Krótsze, przyjemne treningi budują nawyk skuteczniej niż jeden wyczerpujący.",
    goalTitle: "Wyznacz pierwszy cel",
    goalBody:
      "Konkretny, bliski cel porządkuje treningi: pierwsze pięć kilometrów, czterotygodniowe wyzwanie albo zapisany bieg za kilka miesięcy. Zapisuj biegi i zaznaczaj postępy, bo widoczna seria sama zachęca do kolejnego wyjścia. Cel dobieraj do własnych możliwości, a nie do cudzych wyników.",
    slumpTitle: "Plan na gorszy tydzień",
    slumpBody:
      "Przerwy się zdarzają i nie przekreślają wysiłku. Zamiast nadrabiać zaległości, wróć do małej zasady i krótkiego, spokojnego biegu. Jeśli przerwa była dłuższa albo wynikała z kontuzji czy choroby, wróć ostrożnie i w razie wątpliwości skonsultuj się z lekarzem lub trenerem.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "To praktyki opisywane w poradnikach dla początkujących biegaczy i zdrowy rozsądek, a nie wyniki badań ani zalecenia medyczne. Każdy ma inne tempo wchodzenia w nawyk, więc dopasuj wskazówki do siebie.",
    toolsTitle: "Przydatne narzędzia",
    toolPlan: "Plan: od zera do 5 km",
    toolChallenge: "Wyzwanie 4 tygodnie",
    toolResolution: "Postanowienie biegowe",
    toolBadge: "Odznaka biegacza",
    toolRunWalk: "Narzędzie: marszobieg",
    toolStart: "Poradnik: jak zacząć biegać od zera",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak zmotywować się do biegania, gdy się nie chce?",
      a1: "Obniż poprzeczkę: obiecaj sobie tylko dziesięć minut na zewnątrz. Zwykle po wyjściu łatwiej biec dalej, a jeśli nie, zadanie i tak jest zaliczone.",
      q2: "Ile razy w tygodniu biegać na początku?",
      a2: "Dla wielu osób dobrym startem są dwa lub trzy krótkie treningi w tygodniu ze spokojnym tempem. Dopasuj to do swojej formy i w razie wątpliwości zapytaj trenera lub lekarza.",
      q3: "Co zrobić po przerwie w bieganiu?",
      a3: "Wróć do krótkiego, spokojnego biegu zamiast nadrabiać zaległości. Plan powrotu po przerwie znajdziesz w planach treningowych.",
    },
  },
  headphones: {
    name: "Bieganie ze słuchawkami i muzyką: bezpiecznie i wygodnie",
    title: "Bieganie ze słuchawkami i muzyką: poradnik",
    description:
      "Muzyka podczas biegania: jak zachować czujność na trasie, ustawić głośność, dobrać słuchawki, sprawdzić regulamin zawodów i ułożyć playlistę pod tempo.",
    lead: "Muzyka lub podcast potrafią umilić trening, ale na trasie dzielisz drogę z rowerami, samochodami i innymi biegaczami. Poniżej praktyczne wskazówki, jak słuchać i jednocześnie dobrze słyszeć otoczenie.",
    disclaimer:
      "To informacja ogólna o organizacji treningu, nie porada medyczna. Przepisy ruchu drogowego i regulaminy zawodów mają pierwszeństwo przed tymi wskazówkami; w razie wątpliwości co do słuchu zapytaj lekarza.",
    awarenessTitle: "Słyszeć otoczenie",
    awarenessBody:
      "Na ulicach, ścieżkach rowerowych i przy przejściach ważne są dźwięki: dzwonek roweru, sygnał auta, wołanie innego biegacza. Na takich odcinkach zdejmij jedną słuchawkę, ściszaj lub wyłącz muzykę. Muzyka na pełnej głośności lepiej pasuje do bieżni mechanicznej, pustej pętli w parku czy biegu w domu.",
    volumeTitle: "Głośność i przerwy",
    volumeBody:
      "Ustaw taką głośność, przy której nadal usłyszysz rozmowę obok i kroki za sobą. Telefon i zegarek zwykle mają ostrzeżenia o głośności, więc warto je włączyć. Po biegu daj uszom chwilę ciszy zamiast od razu zakładać słuchawki na resztę dnia.",
    fitTitle: "Dopasowanie i rodzaj słuchawek",
    fitBody:
      "Przy bieganiu liczy się to, żeby słuchawki nie wypadały i nie obijały się: dobierz odpowiednie nakładki lub zaczep za ucho, a kabel przypnij pod koszulką. Modele otwarte, które zostawiają ucho wolne, pozwalają lepiej słyszeć otoczenie, a douszne mocniej odcinają od hałasu. Zimą i w deszczu sprawdź, czy słuchawki są odporne na wilgoć.",
    raceTitle: "Słuchawki na zawodach",
    raceBody:
      "Regulaminy biegów różnie podchodzą do słuchawek: część imprez ich zakazuje, część dopuszcza je z zaleceniem ostrożności, a niektóre zalecają jedną słuchawkę. Na trasach otwartych dla ruchu i ze starterami komunikaty organizatora są ważne, więc przed startem przeczytaj regulamin i odprawę.",
    rhythmTitle: "Playlista pod tempo",
    rhythmBody:
      "Rytm utworów może pomagać utrzymać równy krok. Metronom biegowy pokaże, ile uderzeń na minutę odpowiada Twojemu tempu, a w spokojnych biegach lepiej sprawdzają się wolniejsze utwory niż te nakręcające do ścigania. Pamiętaj, że w spokojnym treningu liczy się przede wszystkim wysiłek, nie liczba bitów.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolMetronome: "Metronom biegowy: rytm kroków",
    toolDark: "Bieganie po zmroku",
    toolEtiquette: "Etykieta biegacza",
    toolPaces: "Tempa treningowe: spokojne bieganie",
    toolEasyPace: "Poradnik: jak wolno biegać",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy można biegać ze słuchawkami?",
      a1: "Tak, ale zachowaj czujność. Na drogach i ścieżkach współdzielonych ściszaj muzykę albo użyj jednej słuchawki, żeby słyszeć rowery i samochody.",
      q2: "Czy na zawodach wolno biegać ze słuchawkami?",
      a2: "To zależy od regulaminu. Część biegów zakazuje słuchawek, część je dopuszcza; sprawdź zapisy organizatora przed startem.",
      q3: "Jaka muzyka jest dobra do biegania?",
      a3: "Taka, która Ci pasuje. Do spokojnych biegów wybieraj wolniejsze utwory, a rytm kroków możesz porównać z metronomem biegowym.",
    },
  },
  vest: {
    name: "Plecak i kamizelka biegowa: jak wybrać i dopasować",
    title: "Plecak i kamizelka biegowa: jak wybrać",
    description:
      "Kamizelka, plecak czy pas biegowy? Jak wybrać pod długość biegu i wożone rzeczy, dopasować do ciała i przymierzyć z obciążeniem, zanim pojedziesz w teren.",
    lead: "Na krótkich biegach wystarczą kieszenie, ale przy dłuższych wypadach w teren przydaje się coś, co zabierze telefon, kurtkę i drobiazgi. Poniżej porównanie kamizelki, plecaka i pasa oraz wskazówki, jak sprawdzić dopasowanie w domu.",
    disclaimer:
      "To informacja ogólna o sprzęcie, nie porada medyczna. Zestaw na dłuższą trasę dobierz do własnych potrzeb i do wymagań organizatora lub opisu trasy.",
    kindsTitle: "Kamizelka, plecak, pas: czym się różnią",
    kindsBody:
      "Kamizelka biegowa przylega do tułowia i ma kieszenie z przodu, więc rzeczy są pod ręką i prawie się nie kołyszą. Plecak biegowy jest zwykle większy i bardziej do tyłu, co sprawdza się przy dłuższych wyprawach. Pas biegowy mieści tylko drobiazgi, takie jak telefon, klucz i żel, i dobrze pasuje do krótszych tras.",
    chooseTitle: "Dobór do długości biegu i bagażu",
    chooseBody:
      "Zacznij od listy: co naprawdę zabierasz na typowy bieg. Jeśli to telefon i klucze, wystarczy pas albo kieszeń. Gdy dochodzą kurtka, czołówka i zapas na dłuższy wypad, rozejrzyj się za kamizelką lub małym plecakiem. Nie kupuj z zapasem: pusta przestrzeń zachęca do pakowania rzeczy, których nie potrzebujesz.",
    fitTitle: "Dopasowanie i rozmiar",
    fitBody:
      "Kamizelki dobiera się według obwodu klatki piersiowej i długości tułowia, więc zmierz się miarką i sprawdź tabelę rozmiarów producenta. Dobrze dopasowana nie krępuje oddechu, nie obija się i nie ociera pod pachami ani na ramionach. Paski piersiowe i boczne regulują ułożenie; sprawdź, czy da się je dociągnąć bez wywierania nieprzyjemnego nacisku.",
    loadTitle: "Gdzie co schować",
    loadBody:
      "Rzeczy ciężkie trzymaj blisko ciała i wysoko na plecach, a te, po które sięgasz w biegu, w kieszeniach z przodu. Zapakuj zestaw tak, żeby nic nie brzęczało i nie przesuwało się, a miękkie rzeczy, jak kurtka, wypełniały wolne miejsca. Ułóż zawartość zawsze w tym samym porządku, żeby bez zastanowienia wiedzieć, gdzie co jest.",
    tryTitle: "Przymiarka z obciążeniem",
    tryBody:
      "Przed zakupem i przed zawodami przymierz kamizelkę z tym, co zwykle zabierasz, i zrób krótki trucht lub marsz po schodach. Sprawdź, czy nic nie obija się i nie ociera, a dopasowanie nie zmienia się po paru minutach. Dopiero potem zabieraj ją na dłuższy bieg w teren.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolTrail: "Kalkulator biegu górskiego",
    toolBag: "Torba startowa: lista rzeczy",
    toolShoes: "Poradnik: jak wybrać buty biegowe",
    toolRoute: "Poradnik: trasa biegu górskiego",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czym kamizelka różni się od plecaka biegowego?",
      a1: "Kamizelka przylega do tułowia i ma kieszenie z przodu, a plecak jest zwykle większy i niesie rzeczy z tyłu. Kamizelka mniej się kołysze, plecak mieści więcej.",
      q2: "Czy do biegania potrzebuję kamizelki?",
      a2: "Nie zawsze. Na krótkich trasach wystarczą kieszenie lub pas. Kamizelka przydaje się, gdy zabierasz więcej niż telefon i klucze, na przykład na dłuższych trasach w terenie.",
      q3: "Jak sprawdzić, czy kamizelka dobrze leży?",
      a3: "Zapakuj ją tak, jak zwykle, i zrób krótki trucht. Dobrze dopasowana nie obija się, nie ociera i nie utrudnia oddychania. Rozmiar dobierz według tabeli producenta.",
    },
  },
  runTypes: {
    name: "Rodzaje biegów: uliczny, trail, przełaj, OCR i inne",
    title: "Rodzaje biegów: przegląd i różnice",
    description:
      "Rodzaje biegów: uliczny, trail, przełajowy, OCR, na orientację, parkrun, na bieżni i sztafeta. Czym są, po czym się biegnie i która strona pomoże zacząć.",
    lead: "Bieganie to nie tylko asfalt. Poniżej krótki przegląd najpopularniejszych rodzajów biegów: czym są, po czym zwykle się biegnie i która strona Wydolni pomoże Ci się do nich przygotować.",
    disclaimer:
      "To ogólny przegląd pojęć, nie porada medyczna. Zasady konkretnych biegów podaje regulamin organizatora.",
    roadTitle: "Bieg uliczny",
    roadBody:
      "Bieg uliczny odbywa się po utwardzonej nawierzchni, zwykle asfalcie, na dystansach od 5 km do maratonu. To najczęstszy punkt startu dla początkujących. Przeliczysz tempo i czas na naszych kalkulatorach, a pojęcie znajdziesz w słowniku.",
    trailTitle: "Trail, czyli bieg w terenie",
    trailBody:
      "Trail to bieg po ścieżkach leśnych, polnych i górskich, z podbiegami i zbiegami oraz zmienną nawierzchnią. Tempo bywa wolniejsze niż na asfalcie, więc zamiast kilometrowego tempa liczy się wysiłek i przewyższenie. Pomoże kalkulator biegu górskiego.",
    crossTitle: "Bieg przełajowy",
    crossBody:
      "Bieg przełajowy odbywa się w terenie otwartym, na trawie, w parku lub w lesie, zwykle na pętli i na krótszych dystansach. Nawierzchnia jest miękka i nierówna, a trasa często ma pagórki.",
    ocrTitle: "Bieg z przeszkodami (OCR)",
    ocrBody:
      "W biegu z przeszkodami, nazywanym też OCR, trasę przerywają przeszkody: ściany, liny, błoto, taszczenie obciążeń. Liczy się nie tylko bieg, ale i siła oraz technika; zasady i oznaczenia podaje organizator.",
    orienteeringTitle: "Bieg na orientację",
    orienteeringBody:
      "W biegu na orientację korzystasz z mapy i kompasu, żeby odnaleźć punkty kontrolne w dowolnej kolejności lub w ustalonej. O wyniku decyduje nie tylko szybkość nóg, ale też wybór drogi i umiejętność czytania mapy.",
    parkrunTitle: "Parkrun",
    parkrunBody:
      "Parkrun to cotygodniowy, bezpłatny bieg na 5 km organizowany przez wolontariuszy w parkach. Atmosfera jest luźna i otwarta dla wszystkich, a tempo dowolne. Dobry sposób, żeby przekonać się, jak wyglądają biegi masowe.",
    trackTitle: "Bieg na bieżni",
    trackBody:
      "Bieg na bieżni lekkoatletycznej odbywa się na stadionie, na tartanie, po owalu z wyznaczonymi torami. To miejsce do treningów interwałowych i prób czasowych, bo dystans jest dokładnie znany i nawierzchnia równa.",
    relayTitle: "Sztafeta",
    relayBody:
      "W sztafecie drużyna dzieli dystans na odcinki, a zawodnicy przekazują sobie pałeczkę lub zmieniają się w punkcie zmian. Liczy się plan zmian i dobór odcinków do możliwości uczestników.",
    toolsTitle: "Przydatne strony",
    toolDistances: "Poradnik: dystanse biegowe",
    toolParkrun: "Poradnik: pierwszy parkrun",
    toolTrack: "Poradnik: bieżnia lekkoatletyczna",
    toolRelay: "Poradnik: jak zorganizować sztafetę",
    toolTrail: "Kalkulator biegu górskiego",
    toolRoad: "Słownik: bieg uliczny",
    toolCross: "Słownik: bieg przełajowy",
    toolOrient: "Słownik: bieg na orientację",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jaki rodzaj biegu wybrać na początek?",
      a1: "Najłatwiej zacząć od biegu ulicznego lub parkrunu: nawierzchnia jest znana, a dystans krótki. Inne rodzaje biegów warto poznawać, gdy bieganie zacznie Cię naprawdę ciekawić.",
      q2: "Czym trail różni się od biegu ulicznego?",
      a2: "Trail biegnie się po ścieżkach i w terenie, z podbiegami i zbiegami, więc tempo bywa wolniejsze. W biegu ulicznym nawierzchnia jest równa, a dystans łatwo porównać.",
      q3: "Czy w parkrunie trzeba biec szybko?",
      a3: "Nie. Parkrun jest dla każdego, także dla spacerujących. Tempo wybierasz sam, a czas to tylko informacja dla Ciebie.",
    },
  },
  travel: {
    name: "Bieganie na urlopie i w podróży: jak to zaplanować",
    title: "Bieganie na urlopie i w podróży: poradnik",
    description:
      "Jak biegać na urlopie lub w delegacji: zaplanuj trasę, spakuj minimum, wybierz porę dnia, miej plan B na bieżnię i zachowaj elastyczność w planie treningowym.",
    lead: "Wyjazd nie musi przerywać treningu. Z kilkoma przygotowaniami możesz pobiegać w nieznanym mieście bez stresu: poniżej plan trasy, minimalny zestaw, pora dnia, bieżnia w hotelu jako plan B i elastyczne podejście do planu treningowego.",
    disclaimer:
      "To informacja ogólna o organizacji treningu w podróży, nie porada medyczna. Na nieznanych trasach stosuj się do lokalnych przepisów i oznaczeń.",
    planTitle: "Zaplanuj trasę z wyprzedzeniem",
    planBody:
      "Przed wyjazdem sprawdź na mapie parki, promenady i ścieżki w okolicy noclegu i wybierz jedną lub dwie pętle. Pętla zaczynająca się i kończąca przy hotelu nie pozwoli Ci się zgubić. Pomoc znajdziesz w spisie miast na Wydolni.",
    kitTitle: "Minimalny zestaw",
    kitBody:
      "Zabierz jeden komplet ubrań na bieg, który wysuszysz w nocy, buty, które już znasz, i telefon z zapisaną trasą. Dobry zestaw nie zajmuje miejsca w bagażu, a lista z torby startowej pomoże niczego nie zapomnieć.",
    timingTitle: "Pora dnia",
    timingBody:
      "Na wyjeździe najłatwiej biegać rano, zanim ruszy plan dnia. W nieznanym miejscu sprawdź godzinę zachodu słońca, żeby nie zostać po ciemku, i zaplanuj bieg tak, żeby zdążyć przed zmierzchem.",
    treadmillTitle: "Plan B: bieżnia",
    treadmillBody:
      "Gdy pogoda lub okolica nie sprzyjają, siłownia hotelowa z bieżnią uratuje trening. Ustaw prędkość z kalkulatora tempa, a spis bieżni lekkoatletycznych pomoże znaleźć stadion w pobliżu.",
    flexTitle: "Elastyczność w planie",
    flexBody:
      "Na urlopie plan może się zmienić. Skróć bieg albo zamień go na spokojny marsz, jeśli dzień jest pełen atrakcji, i wróć do planu po powrocie, bez nadrabiania zaległości. Najważniejsze, żeby zwiedzanie i bieganie sobie nie przeszkadzały.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolCities: "Bieganie w miastach: trasy i miejsca",
    toolTracks: "Bieżnie lekkoatletyczne w Polsce",
    toolMeasure: "Poradnik: jak zmierzyć trasę biegową",
    toolBag: "Torba startowa: lista rzeczy",
    toolDaylight: "Światło dnia: wschód i zachód słońca",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak biegać w nieznanym mieście?",
      a1: "Zaplanuj pętlę przy noclegu na mapie i zapisz ją w telefonie. Biegnij w dzień, trzymaj się ścieżek i oznaczeń oraz miej przy sobie telefon.",
      q2: "Co spakować na bieg w podróży?",
      a2: "Jeden komplet ubrań na bieg, znane buty i telefon. Resztę dobierz do pogody; pomoże lista z torby startowej.",
      q3: "Co zrobić, gdy nie da się wyjść na zewnątrz?",
      a3: "Skorzystaj z bieżni w hotelowej siłowni lub skróć bieg. Jeden krótszy trening nie psuje planu, a po powrocie wrócisz do zwykłego rytmu.",
    },
  },
  snowIce: {
    name: "Bieganie po śniegu i lodzie: tempo, buty i bezpieczna trasa",
    title: "Bieganie po śniegu i lodzie: praktyczny poradnik",
    description:
      "Jak biegać zimą, gdy jest śnieg i lód: luźniejsze tempo, buty z lepszą przyczepnością, wybór trasy i krótszy krok. Praktyczne wskazówki i linki do kalkulatorów.",
    lead: "Śnieg i lód zmieniają bieganie bardziej niż sam mróz: wolniejsze tempo, krótszy krok i większa uwaga na podłoże. Poniżej praktyczne wskazówki, jak biegać zimą wygodnie i bez zbędnego ryzyka poślizgu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani dietetyczna. Jeśli masz wątpliwości co do zdrowia lub bezpieczeństwa biegania zimą, zapytaj lekarza lub trenera. Nie zastępuje komunikatów o pogodzie ani zasad obowiązujących na trasie.",
    paceTitle: "Tempo i wysiłek",
    paceBody:
      "Na śniegu i lodzie tempo spada nawet przy tym samym wysiłku, bo odbicie jest słabsze, a mięśnie stabilizujące pracują intensywniej. Biegnij raczej na odczucie niż na zegarek: spokojna rozmowa w biegu to dobra wskazówka, że wysiłek jest właściwy. Zimowy trening z wolniejszym tempem nadal jest wartościowym treningiem.",
    shoesTitle: "Buty i przyczepność",
    shoesBody:
      "Przy świeżym lub ubitym śniegu pomagają buty z głębszym bieżnikiem, a na śliskich odcinkach nakładki z kolcami lub małymi śrubami na podeszwę. Sprawdź, czy dobrze trzymają się buta, i zdejmij je przed wejściem na suchy asfalt lub płytki. Dobrze dobrane skarpety i suche stopy ułatwiają dłuższy bieg.",
    routeTitle: "Wybór trasy",
    routeBody:
      "Wybieraj trasy, na których śnieg jest ubity lub odśnieżony: ścieżki w parkach, leśne drogi i miejsca często uczęszczane. Unikaj stromych zbiegów i schodów, a lód na mostach i w cieniu traktuj ostrożnie. Przy długich biegach lepsza jest pętla blisko domu niż jedna długa trasa, z której trudno wrócić.",
    safetyTitle: "Krok i bezpieczeństwo",
    safetyBody:
      "Na śliskim podłożu skróć krok, lądując bliżej pod sobą, i utrzymuj lekko ugięte kolana. Zwolnij na zakrętach i zbiegach, a ręce trzymaj swobodnie, bo ułatwiają równowagę. Zimą szybciej robi się ciemno, więc zadbaj o odblaski i oświetlenie, a znajomym przekaż, dokąd biegniesz.",
    afterTitle: "Po treningu",
    afterBody:
      "Po powrocie zmień mokre ubranie na suche i wyjmij wkładki z butów, żeby wyschły. Gdy warunki są bardzo trudne, na przykład przy marznącym deszczu lub gołoledzi, rozsądną alternatywą bywa bieżnia lub trening siłowy w domu zamiast biegu na zewnątrz.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "To praktyka opisywana w poradnikach dla biegaczy i zdrowy rozsądek, nie norma ani zalecenie medyczne. Warunki bywają różne, więc zawsze dostosuj bieg do pogody, swojego doświadczenia i własnego samopoczucia.",
    toolsTitle: "Przydatne narzędzia",
    toolOutfit: "Kalkulator: co założyć na bieg",
    toolDaylight: "Kalkulator: światło dzienne",
    toolWinter: "Poradnik: ubiór na bieganie zimą",
    toolDark: "Poradnik: bieganie po zmroku",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy można biegać po śniegu?",
      a1: "Tak, wiele osób biega zimą po śniegu. Zwolnij, skróć krok i wybieraj ubite lub odśnieżone trasy; przy gołoledzi rozważ bieżnię.",
      q2: "Jakie buty na śnieg i lód?",
      a2: "Pomagają buty z głębszym bieżnikiem, a na śliskich odcinkach nakładki z kolcami. Sprawdź, czy dobrze trzymają się buta, i zdejmij je na suchej nawierzchni.",
      q3: "Czy po śniegu biega się wolniej?",
      a3: "Zwykle tak, bo odbicie jest słabsze, a podłoże mniej stabilne. Biegnij na odczucie, a nie na zegarek.",
    },
  },
  dayTime: {
    name: "Bieganie rano czy wieczorem: jak wybrać porę dnia",
    title: "Bieganie rano czy wieczorem: jak wybrać porę",
    description:
      "Kiedy biegać: rano czy wieczorem? Praktyczne plusy i minusy obu pór dnia: światło, upał, ruch na trasie, rutyna i próba pory startu przed zawodami.",
    lead: "Nie ma jednej najlepszej pory na bieganie. Najlepsza jest ta, o której naprawdę wychodzisz z domu, więc wybór zwykle sprowadza się do planu dnia, pogody i światła. Poniżej praktyczne plusy i minusy obu pór oraz sposób na wypróbowanie obu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani dietetyczna. Jeśli masz wątpliwości co do zdrowia lub pory treningu, zapytaj lekarza. Nie zastępuje regulaminów parków i imprez.",
    morningTitle: "Bieganie rano",
    morningBody:
      "Poranek daje spokojniejszą trasę, mniej ludzi i zwykle chłodniejsze powietrze, a trening jest zrobiony, zanim dzień go przesunie. Minusem bywa ciemność zimą i sztywniejsze początkowe minuty, więc przeznacz na rozgrzewkę trochę więcej czasu i zacznij spokojniej niż zwykle.",
    eveningTitle: "Bieganie wieczorem",
    eveningBody:
      "Wieczorem łatwiej biega się w ciepłe dni, a po pracy trening bywa sposobem na odcięcie się od obowiązków. Minusem są zmęczenie po dniu, plany, które się zmieniają, tłok na popularnych ścieżkach i brak światła po zmroku, więc zadbaj o odblaski i oświetlenie.",
    heatTitle: "Pogoda i światło",
    heatBody:
      "Latem najchłodniej bywa rano i późnym wieczorem, a w środku dnia upał spowalnia i męczy bardziej, więc tempo warto wtedy luzować. Zimą wybierz godziny, w których jest jasno, albo biegaj w oświetlonych miejscach. Godziny wschodu i zachodu w Twoim mieście sprawdzisz w kalkulatorze światła dziennego.",
    routineTitle: "Rutyna ważniejsza niż godzina",
    routineBody:
      "Stała pora ułatwia nawyk: ten sam dzień i godzina w kalendarzu to mniej decyzji do podjęcia. Jeśli nie wiesz, co Ci pasuje, przez dwa tygodnie biegaj o jednej porze, potem przez kolejne dwa o drugiej i zobacz, kiedy łatwiej Ci wyjść z domu i jak się czujesz.",
    raceTitle: "Pora startu zawodów",
    raceBody:
      "Wiele biegów startuje przedpołudniem, więc przed ważnym startem warto kilka razy przebiec spokojny trening o podobnej godzinie. Dzięki temu wiesz, jak zaplanować pobudkę i rozgrzewkę; konkretną godzinę startu sprawdź w regulaminie organizatora.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "To praktyka opisywana w poradnikach dla biegaczy i zdrowy rozsądek, nie norma ani zalecenie medyczne. Preferencje bywają różne: jednym lepiej biega się rano, innym wieczorem, a to, co sprawdza się u Ciebie, jest ważniejsze niż ogólna zasada.",
    toolsTitle: "Przydatne narzędzia",
    toolHeat: "Kalkulator: tempo w upale",
    toolDaylight: "Kalkulator: światło dzienne",
    toolDark: "Poradnik: bieganie po zmroku",
    toolWeek: "Poradnik: ile razy w tygodniu biegać",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy lepiej biegać rano czy wieczorem?",
      a1: "Nie ma jednej odpowiedzi. Wybierz porę, o której możesz biegać regularnie i bezpiecznie: z odpowiednim światłem i bez upału. Warto wypróbować obie i zobaczyć, która Ci pasuje.",
      q2: "O której godzinie biegać latem?",
      a2: "Najchłodniej bywa wcześnie rano i późnym wieczorem, więc te pory są zwykle wygodniejsze niż południe. Zabieraj wodę i dostosuj tempo do temperatury.",
      q3: "Czy muszę biegać o godzinie startu zawodów?",
      a3: "Nie musisz, ale kilka spokojnych treningów o podobnej porze przed ważnym startem pomaga zaplanować pobudkę i rozgrzewkę. Godzinę startu sprawdź w regulaminie biegu.",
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
  watchBuy: {
    name: "Jaki zegarek do biegania: na co zwrócić uwagę",
    title: "Jaki zegarek do biegania? Funkcje, które się liczą",
    description:
      "Jaki zegarek do biegania wybrać na początek? Co daje GPS, bateria, alerty tempa i pulsometr, co można pominąć i dlaczego na start wystarczy telefon lub stoper.",
    lead: "Zegarek nie jest potrzebny, żeby zacząć biegać. Jeśli jednak go rozważasz, oto neutralny przegląd funkcji, które naprawdę coś zmieniają, bez rankingów marek i modeli.",
    disclaimer:
      "To neutralny poradnik informacyjny, nie porada zakupowa ani medyczna. Nie porównujemy produktów i nie polecamy marek. Szczegóły i ceny sprawdź u sprzedawców.",
    whyTitle: "Czy na początek potrzebny jest zegarek",
    whyBody:
      "Nie. Do pierwszych tygodni wystarczy telefon z aplikacją albo zwykły stoper: liczy się regularność, nie sprzęt. Zegarek zaczyna pomagać, gdy chcesz znać tempo w trakcie biegu, nagrywać trasy albo trzymać się planu odcinków.",
    gpsTitle: "GPS i bateria",
    gpsBody:
      "Dokładność GPS zależy od odbiornika, anteny, zabudowy i drzew, więc zegarek często pokazuje nieco inny dystans niż trasa organizatora; wyjaśniamy to w osobnym poradniku. Bateria to osobna kwestia: do kilkugodzinnych biegów liczy się deklarowany czas pracy z włączonym GPS, a nie czas w trybie zegarka. Do zawodów na dłuższych dystansach sprawdź ten parametr w opisie producenta.",
    featuresTitle: "Funkcje, które warto rozważyć",
    featuresBody:
      "Alerty tempa i interwały pomagają realizować plan bez patrzenia na ekran. Pomiar tętna z nadgarstka lub pasa daje dodatkową informację dla tych, którzy lubią trenować według strefy, ale nie jest konieczny i bywa niedokładny. Przydatne bywają też automatyczne okrążenia i możliwość eksportu pliku GPX do własnego dziennika. Klasy cenowe są bardzo szerokie, a droższy model nie przekłada się wprost na szybsze bieganie.",
    skipTitle: "Co można pominąć",
    skipBody:
      "Na początek raczej nie potrzebujesz map offline, rozbudowanych wskaźników formy ani płatności zegarkiem. Takie funkcje mają sens, gdy będziesz wiedzieć, że ich użyjesz. Dopóki nie, lepiej poczekać, niż kupować na zapas.",
    startTitle: "Jak zacząć bez zegarka",
    startBody:
      "Wybierz stałą pętlę o znanej długości, mierz czas stoperem w telefonie i zapisuj wyniki. Po kilku tygodniach będziesz wiedzieć, jakich funkcji ci brakuje. Tempo z zegarka lub telefonu możesz porównać z wynikami w kalkulatorze tempa na zegarku GPS.",
    toolsTitle: "Przydatne narzędzia",
    toolExtraKm: "Poradnik: dlaczego zegarek pokazuje więcej km",
    toolWatchPace: "Kalkulator: tempo na zegarku GPS",
    toolPace: "Poradnik: jak czytać tempo",
    toolStart: "Poradnik: jak zacząć biegać",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy do biegania potrzebny jest zegarek z GPS?",
      a1: "Nie. Do nauki regularnego biegania wystarczy telefon albo stoper. GPS przydaje się, gdy chcesz znać dystans i tempo na bieżąco.",
      q2: "Czy zegarek z pulsometrem jest konieczny?",
      a2: "Nie. Tętno to jedna z informacji, a wielu biegaczy trenuje bez niej. Pomiar z nadgarstka bywa niedokładny, więc traktuj go orientacyjnie.",
      q3: "Dlaczego zegarek pokazuje inny dystans niż organizator?",
      a3: "Wpływają na to błędy GPS, zakręty i to, którą linią biegniesz względem trasy mierzonej przez organizatora. Szczegóły są w osobnym poradniku.",
    },
  },
  ageCategories: {
    name: "Kategorie wiekowe w biegach: M30, K40 i klasyfikacja open",
    title: "Kategorie wiekowe w biegach: M30, K40 i open",
    description:
      "Co oznaczają M30, K40 i klasyfikacja open w wynikach biegu? Typowe przedziały wiekowe co 10 lat i dlaczego trzeba sprawdzić regulamin organizatora.",
    lead: "W wynikach biegu obok klasyfikacji open często są kategorie wiekowe, np. M30 albo K40. Poniżej co to znaczy i jak zwykle wyglądają przedziały.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani zapis regulaminu. Przedziały wiekowe, sposób liczenia wieku (rocznik czy dzień startu) i nagrody ustala organizator każdego biegu; zawsze sprawdź jego regulamin.",
    whatTitle: "Open i kategorie wiekowe",
    whatBody:
      "Klasyfikacja open (generalna) to jedna lista wszystkich zawodników, bez podziału na wiek. Kategorie wiekowe to osobne listy dla zawodników w podobnym wieku, osobno dla mężczyzn (M) i kobiet (K). Ten sam wynik trafia zwykle na obie listy.",
    tableTitle: "Typowe przedziały wiekowe",
    tableCaption: "Przykładowe kategorie wiekowe co 10 lat; u Twojego organizatora mogą wyglądać inaczej",
    colAge: "Wiek",
    colMen: "Mężczyźni",
    colWomen: "Kobiety",
    tableNote: "Przedziały i oznaczenia policzył kod Wydolni na podstawie typowego podziału co 10 lat. To ilustracja, nie regulamin żadnego biegu.",
    thinkTitle: "Co warto sprawdzić przed startem",
    think: {
      t1: "Czy wiek liczy się na dzień startu, czy według rocznika: urodziny w ciągu roku mogą zmienić kategorię.",
      t2: "Czy bieg ma kategorie wiekowe w ogóle, a jeśli tak, jakie przedziały (co 5, 10 czy inna liczba lat).",
      t3: "Czy nagrody lub wyróżnienia dotyczą klasyfikacji open, kategorii wiekowych, czy obu, i czy ta sama osoba może być w obu.",
    },
    toolsTitle: "Powiązane strony",
    toolResults: "Poradnik: jak czytać wyniki zawodów",
    toolNet: "Kalkulator: czas netto i brutto",
    toolOpen: "Słownik: klasyfikacja open",
    toolAge: "Słownik: kategoria wiekowa",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co oznacza M30 albo K40?",
      a1: "Litera to płeć w klasyfikacji (M mężczyźni, K kobiety), a liczba to dolna granica przedziału wieku, np. 30 oznacza zwykle 30–39 lat. Dokładny podział podaje regulamin biegu.",
      q2: "Czy mogę być w klasyfikacji open i w kategorii wiekowej jednocześnie?",
      a2: "Zwykle tak: wynik jest liczony w obu klasyfikacjach. Czy nagrody się wykluczają, określa regulamin organizatora.",
      q3: "Czy wiek liczy się na dzień biegu?",
      a3: "To zależy od organizatora: część liczy wiek na dzień startu, część według rocznika. Sprawdź to w regulaminie przed zapisem.",
    },
  },
  longRun: {
    name: "Długie wybieganie: jak długie i jak wygląda w tygodniu",
    title: "Długie wybieganie: długość i miejsce w tygodniu",
    description:
      "Czym jest długie wybieganie i jaką część tygodniowego kilometrażu zwykle zajmuje. Przykładowe tygodnie policzone kodem, z linkami do kalkulatorów.",
    lead: "Długie wybieganie to najdłuższy bieg tygodnia. Ten poradnik pokazuje, jak policzyć jego długość względem całego tygodnia i do czego służą kalkulatory, żebyś mógł zestawić to z własnym planem.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Przedział udziału długiego biegu to powszechna reguła kciuka do orientacji, a nie zasada. Przy wątpliwościach co do zdrowia lub po przerwie skonsultuj się z lekarzem albo trenerem.",
    whatTitle: "Czym jest długie wybieganie",
    whatBody:
      "To najdłuższy bieg w tygodniu, zwykle w spokojnym, rozmownym tempie, wykonywany raz na kilka dni treningowych. Jego długość zależy od celu, doświadczenia i planu, dlatego w planach na Wydolni jest podana wprost, a nie jako jedna liczba dla wszystkich.",
    tableTitle: "Przykładowe tygodnie: ile km może wypaść na długi bieg",
    tableCaption: "Udział długiego biegu 25–35% tygodniowego kilometrażu (reguła kciuka)",
    colWeek: "Kilometraż tygodnia",
    colRange: "Długi bieg odpowiadający 25–35% (km)",
    colOther: "Reszta tygodnia przy 30% (km)",
    tableNote: "Wartości policzył kod Wydolni tą samą funkcją co kalkulator udziału długiego biegu. To tylko orientacyjny przedział z reguły kciuka; Twój plan może wyznaczać inną długość.",
    thinkTitle: "Co warto wziąć pod uwagę",
    think: {
      t1: "Długość długiego biegu zwykle rośnie stopniowo z tygodnia na tydzień; kalkulator progresji pokazuje, jak wygląda wzrost procentowy.",
      t2: "Tempo długiego biegu wyznaczysz z kalkulatora temp treningowych na podstawie swojego wyniku, a nie z samego dystansu.",
      t3: "Gdy kilometraż tygodnia jest niski, sam długi bieg szybko przekracza przedział udziału: wtedy ważniejszy od procentu jest plan i to, jak się czujesz.",
    },
    toolsTitle: "Narzędzia i plany",
    toolShare: "Kalkulator: udział długiego biegu",
    toolPaces: "Kalkulator: tempa treningowe",
    toolProgression: "Kalkulator: progresja tygodnia",
    toolPlans: "Gotowe plany treningowe",
    toolWeeks: "Poradnik: ile tygodni przygotowań",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak długie powinno być długie wybieganie?",
      a1: "Nie ma jednej liczby dla wszystkich. Kalkulator pokazuje, jaką część tygodnia zajmuje Twój długi bieg i jak wypada na tle reguły 25–35%. Konkretną długość wyznacza plan albo trener.",
      q2: "W jakim tempie biegać długie wybieganie?",
      a2: "Zwykle w spokojnym tempie. Kalkulator temp treningowych podaje przedział tempa łatwego z Twojego wyniku; to informacja, nie zalecenie.",
      q3: "Czy to wymaga konta?",
      a3: "Nie. Kalkulatory liczą na Twoim urządzeniu i niczego nie zapisują.",
    },
  },
  declaredTime: {
    name: "Jaki czas zadeklarować przy zapisie na bieg",
    title: "Jaki czas zadeklarować przy zapisie na bieg",
    description:
      "Formularz pyta o planowany czas, a Ty nie wiesz, co wpisać? Jak policzyć orientacyjny czas z wyniku na innym dystansie i czym różni się czas netto od brutto.",
    lead: "Wiele biegów prosi o planowany czas, żeby ustawić Cię w odpowiedniej strefie lub fali startowej. Poniżej jak go oszacować z wyniku na innym dystansie i co zmienia czas netto.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan startowy. Liczby to orientacyjne szacunki z wzoru, nie obietnica wyniku; zasady stref i fal ustala organizator każdego biegu, sprawdź je w regulaminie.",
    whatTitle: "Skąd wziąć liczbę",
    whatBody:
      "Najprościej wziąć niedawny wynik z innego dystansu i przeliczyć go kalkulatorem prognozy wyniku. Pokazuje on przedział z dwóch metod, czyli to, jak bardzo wynik może się różnić; wybór liczby należy do Ciebie. Gdy formularz pyta o czas z poprzedniego startu, wpisz oficjalny czas netto.",
    predictTitle: "Przykłady: z jednego dystansu na drugi",
    predictCaption: "Orientacyjny czas na nowym dystansie z niedawnego wyniku (przedział z dwóch metod)",
    colFrom: "Niedawny wynik",
    colTo: "Nowy dystans",
    colFast: "Szybszy koniec",
    colSlow: "Wolniejszy koniec",
    fromLabel: "{distance} w {time}",
    predictNote: "Wartości policzył kod Wydolni tą samą funkcją co kalkulator prognozy wyniku (wzór Riegela i wzór Danielsa–Gilberta). To szacunek, trasa i pogoda zmieniają czas.",
    netTitle: "Czas brutto i netto na linii startu",
    netBody:
      "Czas brutto liczy się od wystrzału startera, a netto od chwili, gdy przekroczysz matę pomiarową. W tłumie przejście przez linię może trwać kilkadziesiąt sekund, więc oficjalny wynik w formularzach i rankingach to zwykle czas netto, o ile regulamin nie mówi inaczej.",
    netCaption: "Półmaraton, czas brutto {gross}: czas netto i tempo przy różnym opóźnieniu startu",
    colDelay: "Opóźnienie startu",
    colNet: "Czas netto",
    colPace: "Średnie tempo (netto)",
    thinkTitle: "Co warto wiedzieć",
    think: {
      t1: "Zbyt szybka deklaracja ustawia Cię wśród szybszych biegaczy, co bywa stresujące; zbyt wolna oznacza start dalej od linii. Wybierz liczbę, którą uznasz za realną w dniu startu.",
      t2: "Jeśli to Twój pierwszy bieg na dystansie, przelicz wynik z krótszego i zostaw margines na trasę i pogodę.",
      t3: "Część organizatorów nie weryfikuje deklaracji, część przydziela do stref według oficjalnych wyników; zasady znajdziesz w regulaminie biegu.",
    },
    toolsTitle: "Narzędzia i hasła słownika",
    toolPredict: "Kalkulator: prognoza wyniku",
    toolNet: "Kalkulator: czas netto i brutto",
    toolPb: "Kalkulator: ile do życiówki",
    toolWave: "Słownik: fala startowa",
    toolGlossaryNet: "Słownik: czas netto i brutto",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co wpisać, jeśli nie mam wyniku z poprzednich startów?",
      a1: "Użyj czasu z treningu lub biegu testowego na krótszym dystansie i przelicz go kalkulatorem prognozy wyniku; to szacunek, nie obietnica.",
      q2: "Czy deklarowany czas jest wiążący?",
      a2: "Zależy od organizatora: zwykle służy do przydziału do strefy lub fali startowej. Szczegóły są w regulaminie danego biegu.",
      q3: "Czas netto czy brutto we formularzu?",
      a3: "Jeśli formularz nie mówi inaczej, podaj czas netto z oficjalnych wyników; czym się różnią, pokazuje tabela w tym poradniku i kalkulator czasu netto.",
    },
  },
  runsPerWeek: {
    name: "Ile razy w tygodniu biegać? Ten sam kilometraż, różny podział",
    title: "Ile razy w tygodniu biegać: przykłady podziału",
    description:
      "Ile biegów w tygodniu mieści się w Twoim grafiku? Ten sam kilometraż rozłożony na 2, 3, 4 i 5 dni, z długością i czasem jednego biegu. Policzone kodem.",
    lead: "Nie ma jednej liczby biegów w tygodniu, która pasuje każdemu. Ten poradnik pokazuje, jak ten sam tygodniowy kilometraż wygląda przy różnej liczbie dni, żebyś mógł zestawić to ze swoim grafikiem i celem.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Tabela to czysta arytmetyka: pokazuje, ile km i minut wypada na jeden bieg, a nie ile biegać. Przy wątpliwościach co do zdrowia lub po przerwie skonsultuj się z lekarzem albo trenerem.",
    whatTitle: "Od czego zależy liczba biegów w tygodniu",
    whatBody:
      "Zwykle od celu (np. pierwsze 5 km albo maraton), czasu, który realnie masz w tygodniu, dni przerwy między biegami oraz tego, jak się czujesz. Wiele planów dla początkujących zaczyna od kilku krótkich biegów w tygodniu; plany pod dłuższe dystanse dokładają dni, gdy rośnie kilometraż.",
    tableTitle: "Ten sam tydzień, różna liczba biegów",
    tableCaption: "{km} km w tygodniu przy średnim tempie {pace} min/km: podział na biegi",
    colRuns: "Biegów w tygodniu",
    colKm: "Średnio km na bieg",
    colTime: "Średnio czas jednego biegu",
    colWeek: "Łączny czas w tygodniu",
    tableNote: "Wartości policzył kod Wydolni tą samą funkcją co kalkulator tygodniowego wolumenu. To średnie: w praktyce biegi mają różną długość, np. jeden dłuższy i kilka krótszych.",
    thinkTitle: "Co warto wziąć pod uwagę",
    think: {
      t1: "Mniej biegów oznacza dłuższy pojedynczy bieg przy tym samym kilometrażu, więcej biegów skraca każdy z nich, ale zajmuje więcej dni w kalendarzu.",
      t2: "Dni bez biegania są częścią planu: pozwalają odpocząć i zmieścić inne obowiązki. Plany treningowe zwykle wyznaczają je z góry.",
      t3: "Kilometraż zwiększaj stopniowo; kalkulator progresji tygodnia pokazuje, jak wygląda wzrost procentowy w kolejnych tygodniach.",
    },
    toolsTitle: "Narzędzia i plany",
    toolVolume: "Kalkulator: tygodniowy wolumen",
    toolProgression: "Kalkulator: progresja tygodnia",
    toolLongRun: "Kalkulator: udział długiego biegu",
    toolPlans: "Gotowe plany treningowe",
    toolWeeks: "Poradnik: ile tygodni przygotowań",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile razy w tygodniu biegać na początek?",
      a1: "Zależy od Twojego celu i czasu. Plany dla początkujących na Wydolni opisują kilka krótkich biegów w tygodniu z dniami przerwy; to informacja ogólna, nie zalecenie dla Ciebie.",
      q2: "Czy więcej biegów w tygodniu oznacza szybszy postęp?",
      a2: "Kalkulator tego nie rozstrzyga: pokazuje tylko podział kilometrów. Postęp zależy od wielu rzeczy, w tym od regeneracji; w razie wątpliwości zapytaj trenera.",
      q3: "Jak policzyć, ile czasu zajmuje bieganie w tygodniu?",
      a3: "Pomnóż tygodniowy kilometraż przez średnie tempo albo użyj kalkulatora tygodniowego wolumenu, który podaje też czas jednego biegu.",
    },
  },
  pacingSplits: {
    name: "Jak rozłożyć tempo na dystansie: równe, negative i positive split",
    title: "Jak rozłożyć tempo: równe i negative split",
    description:
      "Czym różni się równe tempo, negative split i positive split. Przykłady dla 10 km i półmaratonu z czasami połowy i mety, policzone kodem, bez ocen.",
    lead: "Ten sam czas na mecie można pobiec na kilka sposobów: równo, z szybszą drugą połową albo z szybszą pierwszą. Poniżej trzy warianty i ich liczby dla 10 km oraz półmaratonu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Tabele to czysta arytmetyka: pokazują, jakie tempo odpowiada danemu wariantowi, a nie który wariant jest dla Ciebie dobry. Przy wątpliwościach co do zdrowia skonsultuj się z lekarzem lub trenerem.",
    whatTitle: "Trzy sposoby na ten sam czas",
    whatBody:
      "Równe tempo (even split) to to samo tempo na całej trasie. Negative split oznacza, że druga połowa jest szybsza od pierwszej, a positive split, że wolniejsza. W przykładach różnica między połowami to {percent}% średniego tempa; czas na mecie jest we wszystkich wariantach taki sam.",
    tableTitle: "Przykłady dla 10 km i półmaratonu",
    tableCaption: "{distance}: tempo na pierwszej i drugiej połowie oraz czas na półmetku i na mecie",
    distance10: "10 km, cel {time}",
    distanceHalf: "Półmaraton, cel {time}",
    colStrategy: "Wariant",
    colFirst: "Tempo 1. połowy",
    colSecond: "Tempo 2. połowy",
    colHalf: "Czas na półmetku",
    colFinish: "Meta",
    strategy: {
      even: "Równe tempo",
      negative: "Negative split",
      positive: "Positive split",
    },
    tableNote: "Wszystkie wartości policzył kod Wydolni tymi samymi funkcjami co kalkulatory; zaokrąglamy do pełnej sekundy, tempo w min/km.",
    thinkTitle: "Co warto wiedzieć przy wyborze",
    think: {
      t1: "Wariant to plan, a nie gwarancja: pogoda, trasa, wiatr i samopoczucie zmieniają tempo na kolejnych kilometrach.",
      t2: "Na trasie z podbiegami lub wiatrem w plecy w jednej połowie tempo zmienia się samo, więc porównuj wysiłek, a nie tylko liczby z zegarka.",
      t3: "Półmetek to dobry punkt kontrolny: porównaj czas z tabelą, ale nie przerabiaj od razu całego planu po jednym kilometrze.",
    },
    toolsTitle: "Narzędzia i strony z gotowymi tabelami",
    toolSplit: "Kalkulator: pierwsza i druga połowa",
    toolNegative: "Narzędzie: negative split",
    tool10: "10 km w 50 minut: tempo i przebiegówka",
    toolHalf: "Półmaraton w 1:45: tempo i przebiegówka",
    toolGlossary: "Słownik: negative split",
    toolBand: "Poradnik: jak czytać opaskę tempa",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co to jest negative split?",
      a1: "Bieg, w którym druga połowa dystansu jest szybsza od pierwszej. Całkowity czas zależy od obu połówek, więc to tylko inny rozkład tego samego wyniku.",
      q2: "Czy równe tempo jest lepsze od negative splitu?",
      a2: "Kalkulator tego nie rozstrzyga: pokazuje liczby dla każdego wariantu. Wybór zależy od trasy, doświadczenia i samopoczucia; w razie wątpliwości zapytaj trenera.",
      q3: "Jak policzyć czas na półmetku?",
      a3: "Przy równym tempie to połowa czasu docelowego. Przy innym wariancie użyj kalkulatora pierwszej i drugiej połowy albo tabeli w tym poradniku.",
    },
  },
  paceBandGuide: {
    name: "Jak czytać opaskę tempa na maraton i półmaraton",
    title: "Opaska tempa: jak ją czytać na maratonie",
    description:
      "Czym jest opaska tempa, co oznaczają trzy wiersze tabliczki i jak sprawdzać czasy w tłumie. Przykłady dla półmaratonu w 1:45:00 i maratonu w 4:00:00.",
    lead: "Opaska tempa to lista czasów, które chcesz mieć na zegarku na kolejnych kilometrach. Poniżej wyjaśniamy, co oznaczają jej kolumny, i pokazujemy przykłady policzone kodem.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan startowy. Tabele to czysta arytmetyka dla założonego celu, a nie ocena, jak szybko powinieneś biec. Przy wątpliwościach co do zdrowia skonsultuj się z lekarzem lub trenerem.",
    whatTitle: "Co to jest opaska tempa",
    whatBody:
      "To tabela międzyczasów: przy każdym punkcie (zwykle co 5 km, na półmetku i na mecie) widzisz czas, który wynika z Twojego celu. Możesz ją wydrukować na pasku, przykleić do ręki albo wpisać w zegarek. Dzięki niej na trasie porównujesz zegarek z planem, zamiast liczyć w głowie.",
    columnsTitle: "Trzy kolumny tabliczki",
    columnsBody:
      "Tabliczka Wydolni pokazuje trzy warianty tego samego celu. „Cel” to równe tempo od startu do mety. „Ostrożnie” to całe tempo wolniejsze o {cautious}%. „Gorszy dzień” to tempo celu do {badKm} km (na krótszych dystansach do 60% trasy), a potem wolniejsze o {bad}%. To opisy scenariuszy, a nie przewidywanie, który się wydarzy.",
    examplesTitle: "Przykłady: półmaraton i maraton",
    tableCaption: "{distance}: czasy na trasie w trzech wariantach",
    distanceHalf: "Półmaraton, cel {time}",
    distanceMarathon: "Maraton, cel {time}",
    tableNote: "Wartości policzył kod Wydolni tą samą funkcją co narzędzie „Tabliczka tempa”; czasy zaokrąglamy do pełnej sekundy.",
    evenTitle: "Równe tempo i negative split na opasce",
    evenBody:
      "Opaska w wariancie „Cel” zakłada równe tempo. Jeśli planujesz szybszą drugą połowę (negative split), sprawdź przykłady w poradniku o rozkładzie tempa i narzędzie negative split: pokażą czasy połowy i mety przy takim rozkładzie. Na samej opasce różnicę zobaczysz po półmetku, bo czasy zaczynają odbiegać od równych.",
    crowdTitle: "Jak korzystać z opaski w tłumie",
    crowd: {
      c1: "Na początku trasy w gęstym tłumie tempo często wynika z ruchu wokół, a nie z celu. Opaska pozwala spokojnie sprawdzić czas na pierwszym punkcie zamiast porównywać każdy kilometr.",
      c2: "Zegarek GPS potrafi pokazać kilometr w innym miejscu niż tablica na trasie. Dlatego porównuj czas z tabelą przy oznaczeniach organizatora i pamiętaj o różnicach opisanych w poradniku o zegarku.",
      c3: "Punkt kontrolny to informacja, nie wyrok: kilka sekund różnicy na 5 km to normalna rozbieżność. Jeśli różnica rośnie, możesz skorzystać z wariantu „Ostrożnie” albo „Gorszy dzień” jako odniesienia.",
    },
    toolsTitle: "Narzędzia i powiązane poradniki",
    toolBand: "Narzędzie: tabliczka tempa (do druku)",
    toolNegative: "Narzędzie: negative split",
    toolPacing: "Poradnik: jak rozłożyć tempo na dystansie",
    toolPacers: "Poradnik: zając na zawodach",
    toolWatch: "Poradnik: dlaczego zegarek pokazuje więcej km",
    toolGlossary: "Słownik: opaska tempa",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co to jest opaska tempa?",
      a1: "Tabela międzyczasów dla wybranego celu: czas na kolejnych kilometrach, na półmetku i na mecie, do wydrukowania lub wpisania w zegarek.",
      q2: "Czym różni się opaska od wskazania tempa na zegarku?",
      a2: "Zegarek pokazuje tempo bieżące albo średnie, a opaska pokazuje czas, jaki ma być na zegarku przy danym punkcie. Przy zmiennym tempie na trasie porównanie z opaską bywa czytelniejsze.",
      q3: "Czy muszę biec równo według opaski?",
      a3: "Nie. Opaska to plan odniesienia, a nie wymóg. Pogoda, trasa i samopoczucie zmieniają tempo, więc traktuj tabelę jako punkt porównania. W razie wątpliwości zapytaj trenera.",
    },
  },
  heatRunning: {
    name: "Bieganie w upale: o ile zwalnia tempo i jak zaplanować trening",
    title: "Bieganie w upale: korekta tempa i planowanie",
    description:
      "O ile upał i wilgotność spowalniają tempo: tabela korekt z reguły temperatury i punktu rosy, plan pory dnia i trasy. Orientacyjnie, bez porad zdrowotnych.",
    lead: "W upale to samo tempo kosztuje więcej wysiłku. Poniżej orientacyjna tabela korekt tempa dla kilku warunków i lista rzeczy, które możesz zaplanować: porę dnia, trasę i zapas czasu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani zdrowotna. Tabela to szacunek z popularnej reguły trenerskiej dla zdrowego, zaaklimatyzowanego biegacza i niczego nie mówi o nawodnieniu ani bezpieczeństwie. Przy ostrzeżeniach pogodowych i komunikatach organizatora stosuj się do nich; przy wątpliwościach zdrowotnych skonsultuj się z lekarzem.",
    whatTitle: "Jak upał spowalnia tempo",
    whatBody:
      "Wolniejsze tempo w upale to zjawisko opisane w wielu poradnikach trenerskich: im wyższa temperatura i wilgotność, tym ten sam wysiłek daje wolniejszy bieg. Wydolni używa popularnej reguły: sumujemy temperaturę i punkt rosy w stopniach Fahrenheita, a poniżej 100 nie korygujemy tempa. Dalej spowolnienie rośnie z sumą, od ułamka procenta do kilkunastu procent. Punkt rosy liczymy z temperatury i wilgotności wzorem Magnusa.",
    tableTitle: "Przykładowe korekty tempa",
    tableCaption: "Tempo bazowe {base} min/km: spowolnienie i tempo po korekcie w wybranych warunkach",
    colConditions: "Warunki",
    colDew: "Punkt rosy",
    colSlow: "Spowolnienie",
    colAdjusted: "Tempo po korekcie",
    conditions: "{temp} °C, wilgotność {humidity}%",
    none: "bez korekty",
    tableNote: "Wartości policzył kod Wydolni tą samą funkcją co kalkulator temp w upale; zaokrąglamy tempo do pełnej sekundy.",
    readTitle: "Jak czytać tabelę",
    readBody:
      "Każdy wiersz to jedne warunki pogodowe: temperatura i wilgotność z prognozy. Kolumna „Punkt rosy” pokazuje, jak parno jest w powietrzu, a „Spowolnienie” to procent, o jaki reguła każe wydłużyć tempo na kilometr w stosunku do tempa bazowego. Tempo bazowe to tempo, które biegłbyś w umiarkowanej pogodzie, np. z wyniku na zawodach. Ostatnia kolumna to to samo tempo po korekcie. Przy wilgotności 80% to samo upalne popołudnie jest wyraźnie bardziej męczące niż przy 60%, bo pot gorzej odparowuje, co widać po wyższym punkcie rosy.",
    readBody2:
      "Tabela nie rozróżnia nasłonecznienia, wiatru ani trasy, nie uwzględnia też aklimatyzacji. Traktuj ją jak szacunek do porównania z własnymi biegami, a nie jak ocenę, czy w danych warunkach da się biec.",
    planTitle: "Co można zaplanować",
    plan: {
      p1: "Porę dnia: w ciągu dnia temperatura zwykle zmienia się o kilka stopni, więc ten sam bieg o innej godzinie wymaga innego tempa. Sprawdź prognozę godzinową.",
      p2: "Trasę: pętle blisko domu i trasy z miejscami, w których można się zatrzymać, dają większą swobodę niż jedna długa trasa. Cień i wiatr zmieniają odczucia, ale nie zmieniają tabeli.",
      p3: "Tempo: w upale oceniaj bieg przez wysiłek, a nie przez liczby z zegarka; tabela to punkt odniesienia, nie cel do wykonania.",
      p4: "Zapas czasu: w upalny dzień startu kolejki do depozytu i toalet bywają dłuższe, więc zaplanuj dojazd z zapasem.",
      p5: "Komunikaty: organizator może zmienić zasady, godzinę startu lub trasę; to jego komunikaty są wiążące, a nie ten poradnik.",
    },
    toolsTitle: "Narzędzia i strony w Wydolni",
    toolHeat: "Kalkulator: tempo w upale",
    toolOutfit: "Kalkulator: co założyć na bieg",
    toolDaylight: "Kalkulator: światło dzienne",
    toolWind: "Kalkulator: tempo na wietrze",
    tool10: "10 km w 50 minut: tempo i przebiegówka",
    toolHalf: "Półmaraton w 1:45: tempo i przebiegówka",
    toolMorning: "Planer poranka startu",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "O ile upał spowalnia bieg?",
      a1: "Według reguły użytej w Wydolni od ułamka procenta do kilkunastu procent, zależnie od temperatury i punktu rosy. Tabela w tym poradniku pokazuje przykłady.",
      q2: "Czy tabela mówi, że w danych warunkach można biegać?",
      a2: "Nie. Liczy wyłącznie tempo i nie ocenia bezpieczeństwa. O zdrowiu i bezpieczeństwie decydujesz Ty, a w razie wątpliwości lekarz lub organizator.",
      q3: "Skąd wziąć punkt rosy?",
      a3: "Kalkulator liczy go z temperatury i wilgotności, które wpisujesz z prognozy pogody.",
    },
  },
  firstMarathon: {
    name: "Pierwszy maraton: co się zmienia względem półmaratonu",
    title: "Pierwszy maraton: przygotowanie i logistyka",
    description:
      "Pierwszy maraton krok po kroku: plan na kilkanaście tygodni, długie wybiegania, tempo na starcie, taper i dzień startu. Informacje i narzędzia, bez ocen.",
    lead: "Pierwszy maraton to dłuższe przygotowania i więcej logistyki niż przy półmaratonie. Poniżej lista tematów do zaplanowania i narzędzia, które liczą za Ciebie tempo i tygodnie.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. W razie wątpliwości co do zdrowia lub przygotowania skonsultuj się z lekarzem lub trenerem.",
    s1Title: "Co zmienia się względem półmaratonu",
    s1Body:
      "Maraton ma 42,195 km, czyli dwa razy więcej niż półmaraton, a czas na trasie to zwykle trzy do pięciu godzin. Zmienia się nie tylko dystans: dłużej trwa każde długie wybieganie, więcej uwagi wymaga tempo na starcie, a logistyka dnia startu (pakiet, depozyt, dojazd, picie i jedzenie na trasie) zajmuje więcej czasu. Poniżej porządkujemy te tematy; nie są to zalecenia treningowe, tylko lista rzeczy do zaplanowania.",
    s2Title: "Ile czasu na przygotowanie",
    s2Body:
      "Długość przygotowań zależy od aktualnej objętości biegania i doświadczenia. Plany na maraton w Wydolni mają zwykle kilkanaście tygodni, a ich objętość i liczba dni biegowych wynikają z danych, które podajesz w kreatorze planu. Jeśli nie wiesz, od kiedy zacząć, wpisz datę startu w narzędziu planu na cel; kod policzy, ile tygodni zostało i czy plan się zmieści.",
    s3Title: "Długie wybiegania: logistyka",
    s3Body:
      "Długie wybiegania trwają dłużej niż większość innych treningów, więc warto zaplanować trasę (pętle blisko domu, miejsce z wodą), porę dnia i ubiór. Dobrym momentem na sprawdzenie sprzętu, butów i wybranego sposobu odżywiania na trasie jest właśnie długi bieg; w dniu startu nie warto zmieniać niczego, czego wcześniej nie wypróbowano. To praktyczna uwaga organizacyjna, a nie indywidualna porada dietetyczna.",
    s4Title: "Tempo na starcie",
    s4Body:
      "Tempo docelowe maratonu to czas celu podzielony przez 42,195 km. Kalkulatory Wydolni liczą je z czasu celu, a prognozę z wyniku na krótszym dystansie wzorem Riegela; oba to szacunki, a nie obietnice. W poradniku o rozkładzie tempa znajdziesz porównanie równego tempa z negative splitem, a na stronach tempa pod cel gotowe przebiegówki dla popularnych czasów, np. 3:30, 3:45 czy 4:00.",
    s5Title: "Taper i dzień startu",
    s5Body:
      "W ostatnich tygodniach przed maratonem plany zwykle zmniejszają objętość; ten etap nazywa się taperem i ma osobny poradnik oraz kalkulator. W dzień startu pomocny bywa planer poranka: godziny pobudki, dojazdu, depozytu i rozgrzewki, a także lista rzeczy do zabrania w torbie startowej.",
    s6Title: "Trasa, punkty odżywcze i limit czasu",
    s6Body:
      "Przeczytaj w regulaminie, jaki jest limit czasu na mecie i na punktach kontrolnych, gdzie stoją punkty odżywcze i co na nich wydają. Organizator zwykle podaje też profil trasy i miejsca, w których trasa jest wąska lub ma podbiegi. Do sprawdzenia limitu czasowego służy kalkulator limitu czasu, a tempo potrzebne na kolejne odcinki policzysz w kalkulatorze międzyczasów. Zapisz sobie plan na kartce albo opasce tempa, bo w trakcie biegu trudno liczyć w głowie.",
    s7Title: "Co po biegu",
    s7Body:
      "Po maratonie przez kilka dni nie planuje się zwykle intensywnych treningów, a poradnik o regeneracji po zawodach opisuje, jak wygląda ten okres w planach. Zapisz wynik w dzienniku i porównaj go z prognozą: różnice między planem a wynikiem to dane do następnego startu, a nie ocena.",
    toolsTitle: "Narzędzia i strony w Wydolni",
    toolPlan: "Plan na cel: od daty startu do planu",
    toolPlanPage: "Plan na maraton",
    toolTaperGuide: "Poradnik: tapering przed maratonem",
    toolWeeks: "Poradnik: ile tygodni przygotowań",
    toolPacing: "Poradnik: jak rozłożyć tempo na dystansie",
    toolBand: "Poradnik: jak czytać opaskę tempa",
    toolPredict: "Kalkulator: prognoza maratonu",
    toolMorning: "Planer poranka startu",
    toolBag: "Torba startowa",
    toolTempo: "Maraton w 4 godziny: tempo i przebiegówka",
    toolWall: "Słownik: ściana maratońska",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak policzyć tempo na maraton?",
      a1: "Podziel czas celu przez 42,195 km. Na stronach tempa pod cel znajdziesz gotowe przebiegówki z czasami na kolejnych kilometrach.",
      q2: "Ile tygodni zająć się przygotowaniem?",
      a2: "To zależy od aktualnej objętości i doświadczenia. Narzędzie planu na cel pokaże, ile tygodni zostało do startu i czy plan o danej długości się zmieści.",
      q3: "Czy prognoza maratonu to obietnica wyniku?",
      a3: "Nie. To szacunek z wyniku na krótszym dystansie; pogoda, trasa i samopoczucie na starcie mogą go zmienić.",
    },
  },
  travelBeforeRace: {
    name: "Dojazd i nocleg przed startem: kiedy przyjechać i jak się zorganizować",
    title: "Dojazd i nocleg przed startem biegu",
    description:
      "Kiedy przyjechać na start poza miastem, jak zaplanować nocleg, depozyt, dojazd i zapas czasu. Lista pytań do regulaminu, bez ocen i poleceń usług.",
    lead: "Start w innym mieście to dodatkowe pytania: gdzie spać, jak dojechać na linię startu i ile mieć zapasu. Poniżej lista rzeczy do sprawdzenia w regulaminie i zaplanowania z wyprzedzeniem.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan. Godziny, zasady depozytu, parkingi i komunikację podaje organizator w regulaminie i komunikatach przed biegiem; zawsze sprawdź aktualne informacje. Nie polecamy konkretnych serwisów ani obiektów.",
    s1Title: "Kiedy przyjechać",
    s1Body:
      "Przy starcie w tym samym mieście wystarczy zwykle dojazd rano. Przy starcie dalej od domu wiele osób przyjeżdża dzień wcześniej, bo biuro zawodów często działa tylko w dniu startu lub dzień wcześniej, a rano trzeba zmieścić dojazd, depozyt i rozgrzewkę. Sprawdź godziny otwarcia biura zawodów w regulaminie i zaplanuj dojazd tak, by nie zostawać z numerem startowym na ostatnią chwilę.",
    s2Title: "Nocleg: o co zapytać wcześnie",
    s2Body:
      "W dużych biegach noclegi w pobliżu startu kończą się z wyprzedzeniem, więc rezerwację warto zaplanować zaraz po zapisie. Przydatne pytania: jak daleko jest od startu i mety, czy da się wyjść w dniu startu o ustalonej porze, czy obiekt przechowuje bagaż po wymeldowaniu i do której godziny można się wymeldować po biegu. Organizator często podaje w komunikatach listę obiektów blisko trasy.",
    s3Title: "Dojazd na start w dniu biegu",
    s3Body:
      "Trasa biegu bywa zamknięta dla ruchu już na kilka godzin przed startem, a parkingi przy starcie są ograniczone. Przeczytaj w komunikacie organizatora, gdzie jest parking, czy kursuje komunikacja do startu i jakie ulice są wyłączone. Przy dojeździe samochodem i komunikacją miejską zaplanuj zapas czasu na korki i niespodziewane utrudnienia; zapas pomaga także, gdy start jest o poranku, a kolejka do depozytu bywa długa.",
    s4Title: "Depozyt i bagaż",
    s4Body:
      "Depozyt zwykle przyjmuje worek z numerem startowym do określonej godziny i wydaje go po mecie. Zapytaj, czy możesz zostawić bagaż także na czas po biegu, jeśli wymeldowanie jest przed startem, i co organizator pozwala w nim zostawić. Rzeczy wartościowych lepiej nie zostawiać; zapakuj ubranie na po biegu w jeden worek.",
    s5Title: "Dzień przed startem: co sprawdzić",
    s5Body:
      "Wieczorem przed biegiem sprawdź jeszcze raz komunikat organizatora: czy nie zmieniła się godzina startu, trasa dojazdu albo miejsce depozytu. Przygotuj numer startowy, ubranie na start i na po biegu, bilet lub trasę dojazdu w telefonie oraz plan wyjścia z noclegu. Jeśli podróżujesz z osobą, która będzie Cię dopingować, ustalcie miejsce spotkania po mecie; w narzędziu dla kibica znajdziesz orientacyjne czasy przejścia biegacza przez punkty trasy.",
    s6Title: "Gdy plany się zmieniają",
    s6Body:
      "Zdarza się, że pociąg się spóźnia, a droga jest zamknięta. Warto mieć zapasowy wariant dojazdu i numer kontaktowy do organizatora z komunikatu. Jeśli nie zdążysz na start, zasady dotyczące późniejszego startu, limitów czasu i odbioru pakietu opisuje regulamin; nie zakładaj, że da się coś załatwić na miejscu.",
    bufferTitle: "Zapasy czasu, o których warto pamiętać",
    buffer: {
      b1: "dojazd do okolicy startu, w tym parking albo przystanek",
      b2: "droga z parkingu do biura zawodów i na linię startu",
      b3: "kolejka do depozytu i toalet",
      b4: "rozgrzewka i wejście do strefy startowej lub fali",
      b5: "droga powrotna po mecie i odbiór bagażu",
    },
    toolsTitle: "Narzędzia i strony w Wydolni",
    toolMorning: "Planer poranka startu",
    toolBag: "Torba startowa",
    toolStarts: "Katalog startów",
    toolCard: "Karta startu",
    toolPack: "Poradnik: odbiór pakietu startowego",
    toolGlossary: "Słownik: depozyt (przechowalnia)",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy trzeba nocować dzień przed startem?",
      a1: "Nie zawsze. Zależy od odległości, godziny startu i godzin biura zawodów. Sprawdź regulamin i wybierz wariant, który daje Ci zapas czasu.",
      q2: "Gdzie znajdę informacje o parkingach i komunikacji?",
      a2: "W regulaminie i komunikatach organizatora; to oficjalne źródło. W katalogu startów Wydolni znajdziesz odnośnik do strony biegu.",
      q3: "Co z bagażem, jeśli wymeldowuję się przed startem?",
      a3: "Zapytaj w obiekcie, czy przechowa bagaż, albo skorzystaj z depozytu organizatora zgodnie z regulaminem.",
    },
  },
  readPlan: {
    name: "Jak czytać plan treningowy: rozbieganie, tempo, interwały i długie wybieganie",
    title: "Jak czytać plan treningowy: rodzaje jednostek",
    description:
      "Co oznaczają rodzaje treningów w planie: easy, próg, interwały, tempo startowe, przebieżki, długie wybieganie i podbiegi. Z przykładami z planów Wydolni.",
    lead: "Plan treningowy to lista skrótów: E1, P2, V3, D1. Poniżej wyjaśniamy, co kryje się za każdą grupą, z którą strefą tempa jest powiązana i jak zwykle wygląda tydzień.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Opisujemy, jak są nazwane i zbudowane jednostki w planach Wydolni, a nie ile i jak masz trenować. Przy wątpliwościach co do zdrowia skonsultuj się z lekarzem lub trenerem.",
    whatTitle: "Z czego składa się plan",
    whatBody:
      "Plan dzieli się na tygodnie, a tydzień na dni. Każdy dzień ma kod jednostki, np. E1 albo V2: litera oznacza grupę (rodzaj wysiłku), cyfra konkretny wariant. Tempo każdej jednostki liczy kod Wydolni z Twojego wyniku na zawodach, więc ten sam kod daje różne tempa różnym osobom.",
    tableTitle: "Grupy jednostek w planach",
    tableCaption: "Grupy jednostek, ich strefy tempa i przykład z katalogu planów Wydolni",
    colGroup: "Grupa",
    colMeaning: "Co to jest",
    colZone: "Strefa tempa",
    colExample: "Przykład z katalogu",
    zoneNone: "wysiłek, bez tempa",
    group: {
      E: "Spokojny bieg, w którym da się swobodnie rozmawiać. Stanowi większość objętości tygodnia.",
      P: "Odcinki lub ciągły bieg w tempie progowym, „komfortowo trudnym”. Zwykle poprzedzone rozgrzewką.",
      V: "Szybkie odcinki w tempie interwałowym z pełnymi przerwami, zwykle od 400 m do 1,5 km.",
      S: "Odcinki w tempie planowanego startu, żeby oswoić się z celem.",
      K: "Krótkie, swobodnie szybkie odcinki lub przebieżki, z długą przerwą na marsz.",
      D: "Najdłuższy bieg tygodnia w spokojnym tempie.",
      G: "Powtórzenia na wzniesieniu, prowadzone wysiłkiem, z truchtem w dół.",
    },
    lineTitle: "Jak przeczytać jeden dzień planu",
    lineBody:
      "Weźmy dzień z kodem V1. Litera V mówi, że to odcinki w tempie interwałowym, a pełna nazwa jednostki podaje liczbę i długość powtórzeń. Obok widać przerwę między odcinkami, a tempo na odcinkach plan wylicza z Twojego wyniku. Przed częścią główną plan zakłada rozgrzewkę, a po niej spokojne schłodzenie. W dniach z kodem E nie ma nic do „wykonania”: ważne jest, żeby bieg był na tyle spokojny, że możesz mówić pełnymi zdaniami.",
    lineBody2:
      "Jeśli w planie widzisz dwie litery, np. E + R, oznacza to spokojny bieg zakończony krótkimi, swobodnie szybkimi odcinkami. Skrót T10K oznacza tempo, jakie odpowiada Twojemu wynikowi na 10 km, a Q i I to strefy progowa i interwałowa z kalkulatora temp treningowych.",
    weekTitle: "Jak wygląda typowy tydzień",
    weekBody:
      "W planach Wydolni tydzień zwykle ma jeden lub dwa akcenty (próg, interwały albo tempo startowe), jedno długie wybieganie i kilka spokojnych biegów między nimi. Dni po akcentach są lżejsze, a w tygodniach taperu przed startem objętość maleje. Dokładną liczbę dni biegowych wyznacza plan i Twoja dostępność.",
    phasesTitle: "Fazy planu",
    phases: {
      p1: "Baza: spokojne bieganie i krótkie, swobodne odcinki.",
      p2: "Baza z akcentami: dochodzą progi i pierwsze interwały.",
      p3: "Blok specyficzny: tempo startowe i dłuższe odcinki.",
      p4: "Taper: mniejsza objętość tuż przed startem.",
    },
    toolsTitle: "Narzędzia i hasła ze słownika",
    toolPlans: "Plany treningowe",
    toolPaces: "Kalkulator temp treningowych",
    toolIntervals: "Poradnik: interwały biegowe",
    toolWeeks: "Poradnik: ile tygodni przygotowań",
    toolSegments: "Narzędzie: czasy odcinków",
    toolEasyPace: "Poradnik: jak wolno biegać",
    toolGlossary: "Słownik: rozbieganie",
    toolThreshold: "Słownik: tempo progowe",
    toolLong: "Słownik: długie wybieganie",
    toolTaper: "Słownik: taper",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Co znaczy kod jednostki, np. V2?",
      a1: "Litera to grupa (tu V, odcinki w tempie interwałowym), a cyfra wariant w tej grupie. Pełny opis jednostki i tempa znajdziesz w planie po podaniu wyniku na zawodach.",
      q2: "Skąd plan zna moje tempa?",
      a2: "Z Twojego wyniku na zawodach lub z testu, który podajesz w kalkulatorze. Kod Wydolni przelicza go na strefy tempa, a model AI niczego nie liczy.",
      q3: "Czy muszę trzymać się planu co do minuty?",
      a3: "Plan jest szkicem, nie zobowiązaniem. Pogoda, zmęczenie i życie wpływają na trening; w razie wątpliwości zapytaj trenera.",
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
  firstRaceDistance: {
    name: "Jaki dystans wybrać na pierwszy start",
    title: "Jaki dystans na pierwszy start? Porównanie",
    description:
      "Jaki dystans na pierwszy start: 5 km, 10 km, półmaraton czy maraton? Neutralne porównanie czasów mety dla kilku temp, długości planów i logistyki.",
    lead: "Nie ma jednego właściwego dystansu na pierwszy start. Poniżej porównujemy cztery popularne dystanse: ile trwa bieg w kilku tempach, ile tygodni mają nasze przykładowe plany i czym różni się organizacja dnia.",
    disclaimer:
      "To neutralne porównanie liczb i organizacji, nie ocena gotowości ani porada treningowa czy medyczna. Wybór dystansu należy do Ciebie.",
    tableTitle: "Cztery dystanse w liczbach",
    tableCaption: "Czas mety przy równym tempie 5:00, 6:00 i 7:00 min/km oraz liczba tygodni przykładowego planu",
    colDistance: "Dystans",
    colTime: "Czas przy {pace} min/km",
    colWeeks: "Tygodnie przykładowego planu",
    colWeeksValue: "{weeks}",
    distance5k: "5 km",
    distance10k: "10 km",
    distanceHm: "Półmaraton",
    distanceMarathon: "Maraton",
    tableNote:
      "Czasy to prosta arytmetyka (dystans razy tempo), a liczba tygodni pochodzi z przykładowych planów na stronie planów. To przykłady do porównania, a nie rekomendacja.",
    logisticsTitle: "Czym różni się organizacja dnia",
    logisticsBody:
      "Na 5 km i 10 km wystarczy zwykle krótki dojazd, a start i meta są blisko siebie. Półmaraton i maraton zajmują dużo więcej czasu: dłużej trwa sam bieg, a na trasie są punkty z napojami i dłuższa logistyka odbioru pakietu i powrotu. Zerknij na regulamin startu: limity czasu, opłaty i dostępne punkty podaje organizator.",
    chooseTitle: "Jak podejść do wyboru",
    chooseBody:
      "Zacznij od pytania o czas i cel, a nie o ambicję: ile tygodni masz do startu, ile dni w tygodniu możesz biegać i co chcesz z tego startu wynieść. Jeśli chcesz to zobaczyć w liczbach, wpisz datę i dystans w generatorze planu albo przejrzyj kalendarz startów.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Czasy liczy ten sam kod co kalkulatory tempa, a liczby tygodni pochodzą z generatora planów na stronie Wydolni. Dystanse to oficjalne długości: półmaraton 21,0975 km, maraton 42,195 km.",
    toolsTitle: "Przydatne strony",
    toolPlanGoal: "Plan pod cel",
    toolStarty: "Kalendarz startów",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    toolFirst10k: "Poradnik: pierwsze 10 km",
    toolFirstHalf: "Poradnik: pierwszy półmaraton",
    toolPlans: "Plany treningowe",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Od jakiego dystansu zacząć starty?",
      a1: "To zależy od Twojego celu i czasu do startu, więc nie ma jednej odpowiedzi. Tabela pokazuje, jak różnią się dystanse w liczbach, a plan pod cel pozwala zobaczyć przykładowy plan dla wybranej daty.",
      q2: "Ile trwa bieg na 10 km w tempie 6:00?",
      a2: "Czas mety to dystans razy tempo; konkretne wartości dla kilku temp są w tabeli powyżej.",
      q3: "Gdzie znaleźć start?",
      a3: "Kalendarz startów zbiera biegi podane przez organizatorów. Szczegóły, limity i opłaty zawsze sprawdź w regulaminie danego biegu.",
    },
  },
  planWeeks: {
    name: "Ile tygodni trwa plan na 5 km, 10 km, półmaraton i maraton",
    title: "Ile tygodni planu na 5 km, 10 km i półmaraton?",
    description:
      "Ile tygodni mają przykładowe plany Wydolni na 5 km, 10 km, półmaraton i maraton? Tabela długości planów i pierwszy poniedziałek dla daty Twojego startu.",
    lead: "Generator planów Wydolni układa plany o różnej długości zależnie od dystansu. Poniżej tabela tych długości i proste narzędzie, które dla daty startu pokazuje, od którego poniedziałku plan danej długości się mieści.",
    disclaimer:
      "To opis długości planów naszego generatora, nie ocena tego, ile czasu potrzebujesz, ani porada treningowa czy medyczna. Punkt wyjścia i cel są indywidualne.",
    tableTitle: "Długość przykładowych planów",
    tableCaption: "Długość przykładowego planu (tygodnie), tygodniowy kilometraż na starcie i liczba dni biegowych w tygodniu",
    colDistance: "Dystans",
    colWeeks: "Tygodnie planu",
    colBase: "Km w tygodniu na starcie planu",
    colDays: "Dni biegowe w tygodniu",
    distance5k: "5 km",
    distance10k: "10 km",
    distance15k: "15 km",
    distanceHm: "Półmaraton",
    distanceMarathon: "Maraton",
    tableNote:
      "Wartości pochodzą z przykładów na stronach planów. Generator ułoży plan także dla innych punktów wyjścia, a gdy do startu zostaje mniej tygodni, plan jest po prostu krótszy.",
    caveatTitle: "Dlaczego to tylko przykład",
    caveatBody:
      "Liczba tygodni w tabeli to długość planu naszego generatora dla przykładowego punktu wyjścia, a nie reguła. Znaczenie ma, ile już biegasz, ile masz czasu i co chcesz osiągnąć. Dlatego traktuj tabelę jako opis planów, a nie jako termin, po którym start „jest za wcześnie”.",
    toolTitle: "Od którego poniedziałku mieści się plan",
    showTool: "Wpisz datę startu",
    raceDate: "Data startu",
    raceDateHint: "Daty liczymy w czasie polskim. Generator zaczyna plan w najbliższy poniedziałek (dziś, jeśli to poniedziałek).",
    dateError: "Wpisz datę startu późniejszą niż dziś.",
    resultLine: "({weeks} tygodni): pierwszy poniedziałek planu to {date}.",
    fits: "Plan tej długości mieści się, jeśli zaczniesz od tego dnia.",
    tooLate: "Plan tej długości już się nie mieści, generator ułoży krótszy.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Długości planów i punkt wyjścia pochodzą ze specyfikacji przykładowych planów w kodzie Wydolni, a daty liczy ten sam kod co generator planu pod cel: blok zaczyna się w najbliższy poniedziałek i kończy w tygodniu startu.",
    toolsTitle: "Przydatne strony",
    toolPlanGoal: "Plan pod cel",
    toolPlans: "Plany treningowe",
    toolStarty: "Kalendarz startów",
    toolTaper: "Kalkulator: taper przed startem",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile tygodni ma plan na 10 km?",
      a1: "Przykładowy plan na 10 km ma tyle tygodni, ile podaje tabela powyżej. To długość planu generatora, a nie wymóg.",
      q2: "Co jeśli do startu zostało mniej tygodni?",
      a2: "Generator ułoży krótszy plan od najbliższego poniedziałku do tygodnia startu. Narzędzie wyżej pokazuje, od kiedy mieści się plan każdej z długości.",
      q3: "Czy te liczby dotyczą każdego biegacza?",
      a3: "Nie. To przykłady dla jednego punktu wyjścia na każdym dystansie, a Twój punkt wyjścia może być inny. Wpisz swoje dane w planie pod cel.",
    },
  },
  watchDistance: {
    name: "Dlaczego zegarek pokazuje więcej km niż trasa",
    title: "Dlaczego zegarek pokazuje więcej km niż trasa?",
    description:
      "Zegarek GPS po maratonie pokazał 42,6 km? To normalne: trasę mierzy się po najkrótszej linii. Wyjaśniamy dlaczego i liczymy, jakie tempo ustawić na zegarku.",
    lead: "Po starcie zegarek często pokazuje kilkaset metrów więcej niż oficjalny dystans. Zwykle to nie błąd trasy ani zegarka, tylko różnica między drogą faktycznie przebytą, a najkrótszą linią, po której mierzy się trasę.",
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
      "Numer startowy i agrafki lub pas, ubiór dopasowany do prognozy, czapkę i rękawiczki, suche ubranie na po biegu, buty sprawdzone wcześniej na treningach, odblask na ciemne popołudnia i telefon. Pełną listę znajdziesz w torbie startowej.",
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
  measureRoute: {
    name: "Jak zmierzyć trasę biegową",
    title: "Jak zmierzyć trasę biegową: pętla 5 i 10 km",
    description:
      "Jak zmierzyć trasę biegową: pętla 5 lub 10 km na mapie, najkrótsza linia, sprawdzenie na bieżni i liczba pętli do celu. Ogólny poradnik.",
    lead: "Chcesz mieć własną pętlę 5 albo 10 km? Poniżej prosty sposób: narysuj trasę na mapie, zmierz ją, sprawdź w terenie i policz liczbę okrążeń.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani certyfikacja trasy. Oficjalny pomiar trasy zawodów wykonuje uprawniona osoba według przepisów, a wynik z zegarka jest tylko przybliżeniem. Przy biegu w ruchu drogowym przestrzegaj przepisów.",
    mapTitle: "Zaplanuj trasę na mapie",
    mapBody:
      "Wybierz dowolną mapę z narzędziem do pomiaru odległości i zaznacz punkty co kilkadziesiąt metrów, szczególnie na zakrętach. Im gęstsze punkty, tym mniejszy błąd. Zacznij i skończ w tym samym miejscu, jeśli chcesz pętlę.",
    lineTitle: "Najkrótsza linia",
    lineBody:
      "Oficjalne pomiary liczy się wzdłuż najkrótszej możliwej drogi, którą mógłby pobiec zawodnik: po wewnętrznej stronie zakrętów. Jeśli rysujesz trasę po środku ścieżki, wyjdzie nieco więcej niż po najkrótszej linii.",
    checkTitle: "Sprawdź w terenie",
    checkBody:
      "Przebiegnij trasę i porównaj z zegarkiem, pamiętając o błędzie GPS. Wiele osób sprawdza też krótki odcinek na bieżni lekkoatletycznej o znanej długości i porównuje z pomiarem na mapie.",
    loopsTitle: "Ile pętli do celu",
    loopsBody:
      "Gdy trasa ma stałą długość, podziel dystans celu przez długość pętli. Jeśli wychodzi liczba niecałkowita, przesuń punkt startu wzdłuż pętli albo dobierz inną długość pętli.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolLoops: "Ile pętli do celu",
    toolCourse: "Korekta trasy za przewyższenie",
    toolRoutes: "Trasy biegowe",
    toolGps: "Dlaczego zegarek pokazuje więcej km",
    toolTrack: "Bieżnia lekkoatletyczna: okrążenia",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Dlaczego mój zegarek pokazuje inny dystans niż mapa?",
      a1: "Zegarek mierzy położenie z błędem GPS i wygładza ścieżkę, a mapa mierzy narysowaną linię. Różnica jest zwykle większa na krętych trasach i przy wysokiej zabudowie.",
      q2: "Czy zmierzona przeze mnie trasa nadaje się do oficjalnego rekordu?",
      a2: "Nie. Rekordy wymagają pomiaru wykonanego przez uprawnioną osobę zgodnie z przepisami, a twój pomiar służy tylko do treningu.",
      q3: "Jak zmierzyć dokładnie 5 km?",
      a3: "Zaznacz trasę na mapie i dopasuj punkt końcowy, aż suma wyniesie 5 km, a potem sprawdź w terenie. Wynik z zegarka może się różnić o kilkadziesiąt metrów.",
    },
  },
  elevationProfile: {
    name: "Profil wysokościowy trasy: jak go czytać przed startem",
    title: "Profil wysokościowy trasy biegu: jak go czytać",
    description:
      "Jak czytać profil wysokościowy trasy biegu: przewyższenie, nachylenie w procentach i dlaczego równy wysiłek to nie równe tempo. Przykład z liczbami i GPX.",
    lead: "Organizator pokazuje wykres z górkami, ale co z niego wynika dla Twojego tempa? Wyjaśniamy, jak odczytać przewyższenie i nachylenie oraz jak zamienić profil na plan odcinków.",
    disclaimer:
      "To orientacyjne szacunki z uproszczonego modelu, nie pomiar i nie porada treningowa ani medyczna. Rzeczywiste tempo zależy od terenu, nawierzchni, pogody i Twojej formy tego dnia.",
    readTitle: "Co pokazuje profil wysokościowy",
    readBody:
      "Oś pozioma to dystans, pionowa to wysokość nad poziomem morza. Dwie liczby warto znać od razu: suma podbiegów, czyli przewyższenie dodatnie, oraz suma zbiegów, czyli ujemne. Trasa z 200 m podbiegów na 10 km jest zupełnie inna niż płaska z dwoma wiaduktami, choć obie mają tę samą długość. Uważaj na skalę: wykresy z mocno rozciągniętą osią pionową wyglądają stromo, nawet gdy nachylenie jest łagodne.",
    gradeTitle: "Jak policzyć nachylenie",
    gradeBody:
      "Nachylenie w procentach to przewyższenie podzielone przez długość odcinka, razy 100. Podbieg o 5 % to 5 m w górę na każde 100 m dystansu. Średnie nachylenie całej trasy bywa mylące, bo kilka ostrych podbiegów rozmywa się w płaskich odcinkach. Dlatego patrz na pojedyncze odcinki: ten sam przyrost wysokości na 500 m jest dużo trudniejszy niż na 3 km. Szybko policzysz to w kalkulatorze nachylenia trasy.",
    exampleTitle: "Przykład z liczbami",
    exampleBody:
      "Odcinek 2 km z przewyższeniem 100 m ma nachylenie {grade} %. Gdy na płaskim biegniesz {flat} min/km, przy podobnym wysiłku na tym odcinku wyjdzie około {slope} min/km, czyli o {delta} s/km wolniej. To nie spadek formy, tylko skutek terenu. Na zbiegu o tym samym nachyleniu tempo przy takim samym wysiłku może być szybsze, ale zysk zwykle nie pokrywa całej straty z podbiegu.",
    effortTitle: "Równy wysiłek to nie równe tempo",
    effortBody:
      "Jeśli trzymasz stałe tempo na pagórkowatej trasie, pod górę pracujesz mocniej, a z góry mniej, więc wysiłek jest nierówny. Zamiast tego planuj wysiłek: wolniej na podbiegu, trochę szybciej na zbiegu, i sprawdzaj zegarek jako informację. Uwaga na początek trasy: podbieg w pierwszych kilometrach łatwo „spalić” tempem z płaskiego.",
    toolTitle: "Jak zamienić profil na plan odcinków",
    toolBody:
      "Pobierz plik GPX trasy ze strony organizatora (jeśli go udostępnia) i wgraj go do narzędzia do tempa na trasie. Plik jest przetwarzany tylko w Twojej przeglądarce i nigdzie nie jest wysyłany. Wpisz czas docelowy, a dostaniesz tempo km po km z równym wysiłkiem. Gdy GPX nie ma, przepisz sumy podbiegów z profilu i użyj kalkulatora kilometrów-wysiłku.",
    sourcesTitle: "Skąd to się bierze",
    sourcesBody:
      "Model kosztu energetycznego biegu na nachyleniu: Minetti i in., „Energy cost of walking and running at extreme uphill and downhill slopes”, Journal of Applied Physiology 93 (2002), s. 1039–1046. To uproszczenie, dlatego liczby traktuj jako rząd wielkości. Dane o trasie bierz z materiałów organizatora lub własnego pliku GPX.",
    toolsTitle: "Przydatne narzędzia",
    toolRoute: "Narzędzie: tempo na trasie",
    toolGrade: "Kalkulator: nachylenie trasy",
    toolHill: "Poradnik: bieganie pod górę",
    toolPacing: "Poradnik: jak rozłożyć tempo na dystansie",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile przewyższenia to dużo na 10 km?",
      a1: "Nie ma jednej granicy. Dla porównania: kilkadziesiąt metrów podbiegów to trasa prawie płaska, kilkaset już wyraźnie pagórkowata. Ważniejszy od sumy jest rozkład: jeden długi podbieg działa inaczej niż wiele krótkich.",
      q2: "Czy muszę mieć GPX, żeby zaplanować tempo?",
      a2: "Nie. Z profilu organizatora możesz przepisać sumę podbiegów i wpisać ją do kalkulatora kilometrów-wysiłku, a pojedyncze odcinki ocenić nachyleniem. GPX daje po prostu dokładniejszy wynik odcinek po odcinku.",
      q3: "Czy plik GPX trafia na serwer?",
      a3: "Nie. Narzędzie do tempa na trasie czyta plik wyłącznie w Twojej przeglądarce i niczego nie wysyła.",
    },
  },
  raceSignup: {
    name: "Zapisy na bieg krok po kroku",
    title: "Zapisy na bieg krok po kroku: jak się zapisać",
    description:
      "Jak zapisać się na bieg: wybór dystansu, czytanie regulaminu, porównanie opłaty startowej, przypomnienie o otwarciu zapisów i potwierdzenie. Ogólny poradnik.",
    lead: "Zapisy na popularne biegi bywają szybkie, a regulamin decyduje o szczegółach. Poniżej ogólny przebieg zapisu krok po kroku, bez odniesień do konkretnego organizatora.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani prawna. Zasady zapisów, zwrotów i przepisywania numerów ustala organizator każdego biegu: zawsze sprawdź jego regulamin. Wydolni nie jest związane z żadnym organizatorem.",
    chooseTitle: "1. Wybierz dystans",
    chooseBody:
      "Zacznij od dystansu, który znasz z treningu albo który jest o jeden stopień dłuższy od ostatniego. Orientacyjny czas na nowym dystansie policzysz z niedawnego wyniku kalkulatorem prognozy; to szacunek, nie obietnica.",
    rulesTitle: "2. Przeczytaj regulamin",
    rulesBody:
      "Sprawdź limit wieku, limit czasu na trasie, zasady zwrotu opłaty i przepisania numeru na inną osobę oraz termin zamknięcia zapisów. Regulamin jest dokumentem, który obowiązuje obie strony, więc warto znać go przed płatnością.",
    feeTitle: "3. Porównaj, co zawiera opłata",
    feeBody:
      "Opłata startowa zwykle obejmuje numer, pomiar czasu i zabezpieczenie trasy, a czasem koszulkę lub medal. Zestawienie tego, co dostajesz, pomaga porównać biegi o podobnym dystansie. Zwróć uwagę na to, czy opłata rośnie z czasem i do kiedy obowiązuje niższa.",
    remindTitle: "4. Ustaw przypomnienie o otwarciu zapisów",
    remindBody:
      "Jeśli zapisy jeszcze się nie zaczęły, zapisz datę w kalendarzu telefonu. W kalendarzu biegowym Wydolni możesz wybrać starty i pobrać plik kalendarza do swojej aplikacji. Przy dużych biegach miejsca potrafią się skończyć szybko.",
    proofTitle: "5. Zachowaj potwierdzenie",
    proofBody:
      "Po zapisie i płatności zapisz potwierdzenie (wiadomość lub zrzut ekranu) i sprawdź, czy dane na liście startowej są poprawne. Przyda się przy odbiorze pakietu i w razie pytań do organizatora.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolCalendar: "Kalendarz biegowy z plikiem .ics",
    toolStarty: "Zestawienie startów",
    toolPredict: "Kalkulator: prognoza wyniku",
    toolNoBib: "Poradnik: nie dostałem numeru",
    toolFirst: "Poradnik: jaki dystans na pierwszy start",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy mogę odzyskać opłatę, jeśli nie wystartuję?",
      a1: "To zależy od regulaminu: część biegów zwraca opłatę do określonego terminu, inne pozwalają przepisać numer na inną osobę, a niektóre nie robią ani jednego, ani drugiego.",
      q2: "Co jeśli zapisy są już zamknięte lub miejsca się skończyły?",
      a2: "Sprawdź, czy organizator prowadzi listę rezerwową albo przepisywanie numerów; więcej w poradniku o braku numeru.",
      q3: "Czy muszę mieć wynik z poprzedniego biegu?",
      a3: "Zwykle nie; wynik bywa potrzebny tylko do przydziału do strefy lub fali startowej. Wymagania podaje regulamin.",
    },
  },
  startWaves: {
    name: "Fale startowe na biegu: jak działają i jak wybrać swoją",
    title: "Fale startowe na biegu: jak wybrać swoją",
    description:
      "Czym jest fala startowa, jak organizatorzy przydzielają zawodników, jak wybrać swoją i co zrobić, gdy staniesz za daleko. Ogólny poradnik na dzień startu.",
    lead: "W dużych biegach zawodnicy wychodzą na trasę grupami, żeby nie tłoczyć się na starcie. Poniżej ogólnie, jak to działa i jak wybrać swoją falę, bez odniesień do konkretnego organizatora.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan startowy. Zasady fal, stref i bramek ustala organizator każdego biegu: zawsze sprawdź jego regulamin i komunikaty. Wydolni nie jest związane z żadnym organizatorem.",
    whatTitle: "Czym jest fala startowa",
    whatBody:
      "To grupa zawodników puszczana na trasę w tym samym momencie. Fale (albo strefy czy boksy) ustawia się jedna za drugą, a każda rusza z odstępem kilku minut. Dzięki temu szybsi biegacze nie muszą wyprzedzać tłumu, a wolniejsi nie są spychani na bok.",
    assignTitle: "Jak organizator przydziela fale",
    assignBody:
      "Najczęściej według czasu, który deklarujesz przy zapisie, albo według oficjalnego wyniku z poprzedniego biegu. Część organizatorów losuje albo przydziela fale w kolejności zapisów. Informację o swojej fali dostajesz zwykle w komunikacie przed startem albo na numerze.",
    chooseTitle: "Jak wybrać swoją falę",
    chooseBody:
      "Jeśli możesz wybierać, wpisz czas, który uznasz za realny w dniu startu, a nie życzeniowy. Orientacyjną liczbę policzysz z niedawnego wyniku na innym dystansie kalkulatorem prognozy. Zbyt szybka fala oznacza start wśród szybszych biegaczy, zbyt wolna — start dalej od linii; żadna z nich nie jest „lepsza” sama w sobie.",
    lateTitle: "Gdy staniesz za daleko",
    lateBody:
      "W dużych biegach zdarza się mieć przed sobą wolniejszych zawodników. Czas liczony od przekroczenia maty pomiarowej (netto) pokazuje różnicę względem czasu od strzału (brutto); oficjalnym wynikiem bywa jedno albo drugie, zależnie od regulaminu. Zmiana fali na miejscu jest często niemożliwa, więc sprawdź zasady wcześniej.",
    morningTitle: "Rano w dniu biegu",
    morningBody:
      "Dojdź do strefy startowej z zapasem czasu, bo wejście bywa zamykane przed startem fali. Sprawdź oznaczenie swojej strefy, zostaw torbę w depozycie na czas i ustaw się z tyłu własnej fali, jeśli nie jesteś pewien tempa. Daj innym miejsce i trzymaj się swojej strefy.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolPredict: "Kalkulator: prognoza wyniku",
    toolNet: "Kalkulator: czas netto i brutto",
    toolMorning: "Poranek startu: plan rano",
    toolPack: "Poradnik: odbiór pakietu startowego",
    toolWave: "Słownik: fala startowa",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy mogę zmienić falę startową?",
      a1: "To zależy od organizatora. Część biegów pozwala poprosić o zmianę przed startem, inne nie. Sprawdź regulamin i komunikaty.",
      q2: "Czy fala startowa wpływa na mój wynik?",
      a2: "Liczy się to, czy oficjalny czas jest netto czy brutto; przy brutto późniejsza fala dodaje do wyniku czas dojścia do linii. Zasady podaje regulamin.",
      q3: "Czy mogę wystartować z kimś z innej fali?",
      a3: "Zwykle nie: wejście do strefy kontrolują bramki lub obsługa. Umówcie się na mecie albo biegnijcie w tej samej fali, jeśli organizator na to pozwala.",
    },
  },
  pairRun: {
    name: "Bieganie z kimś, kto ma inne tempo",
    title: "Bieganie razem mimo różnego tempa: 4 sposoby",
    description:
      "Jak biegać razem, gdy ktoś jest szybszy: start z handicapem, spotkanie w punkcie, rozgrzewka dla szybszego i ustalenie tempa. Praktyczny poradnik.",
    lead: "Chcecie pobiegać razem, ale jedno z Was biega wyraźnie szybciej. Oto cztery proste sposoby, żeby oboje byli zadowoleni z treningu.",
    disclaimer:
      "To poradnik organizacyjny, nie porada treningowa ani medyczna. Tempo i dystans dobierzcie do tego, jak się czujecie tego dnia.",
    whyTitle: "Dlaczego wspólny bieg bywa trudny",
    whyBody:
      "Przy różnicy kilkudziesięciu sekund na kilometrze wolniejsza osoba biegnie dla siebie za szybko, a szybsza za wolno. Wynik to często frustracja po obu stronach. Nie ma tu winnych: lepiej z góry wybrać sposób, który to uwzględnia, niż liczyć, że „jakoś się ułoży”.",
    paceTitle: "Sposób 1: ustalcie tempo przed startem",
    paceBody:
      "Wybierzcie tempo wspólne, zwykle bliższe wolniejszej osobie, i powiedzcie to na głos przed bieganiem. Pomaga krótki dystans i zgoda, że dziś to bieg towarzyski. Szybszy może dołożyć osobny trening w innym dniu. Jeśli nie wiecie, jak czytać tempo, zajrzyjcie do poradnika o czytaniu tempa.",
    handicapTitle: "Sposób 2: start z handicapem",
    handicapBody:
      "Wolniejsza osoba rusza wcześniej, szybsza dołącza po obliczonym czasie. Dobrze dobrany handicap sprawia, że oboje dobiegacie do mety mniej więcej razem. Czas przewagi policzy kalkulator startu z handicapem: wpisujecie dystans i oba tempa, a on podaje, po ilu minutach ma ruszyć szybszy. Przy wątpliwościach zaokrąglijcie na korzyść wolniejszej osoby.",
    meetTitle: "Sposób 3: spotkanie w punkcie na pętli",
    meetBody:
      "Wybierzcie pętlę albo trasę tam i z powrotem i umówcie się na punkt, w którym się mijacie lub czekacie. Każdy biegnie swoim tempem, a razem jesteście na starcie, w punkcie spotkania i na mecie. To dobre rozwiązanie, gdy trasa ma kilka okrążeń.",
    warmupTitle: "Sposób 4: dłuższa rozgrzewka szybszego",
    warmupBody:
      "Szybsza osoba może dołożyć kilka minut spokojnego truchtu przed wspólnym biegiem albo kilka kilometrów po nim. Wtedy ma swój dystans, a wspólna część pozostaje spokojna. Taki układ dobrze działa, gdy różnica w tempie jest niewielka, a wspólny odcinek krótki.",
    toolsTitle: "Przydatne narzędzia",
    toolHandicap: "Kalkulator: start z handicapem",
    toolGap: "Kalkulator: sekundy na metry",
    toolPace: "Poradnik: jak czytać tempo",
    toolGlossary: "Słownik: negative split",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy da się policzyć handicap dokładnie?",
      a1: "Z dobrą dokładnością policzy go kalkulator startu z handicapem, ale oba tempa są szacunkami, więc w praktyce potraktujcie wynik jako punkt wyjścia i skorygujcie na kolejnym biegu.",
      q2: "Kto ma wybrać tempo?",
      a2: "Uzgodnijcie je razem przed startem. Zwykle wygodniej jest wybrać tempo wolniejszej osoby, a szybsza dopełni trening osobno.",
      q3: "Czy te sposoby sprawdzą się na zawodach?",
      a3: "Handicap i spotkanie w punkcie najlepiej wypróbować na zwykłym treningu. Na zawodach obowiązuje regulamin organizatora, więc o startach w odstępach i punktach spotkań sprawdźcie zasady konkretnej imprezy.",
    },
  },
  runCommute: {
    name: "Bieganie do pracy: jak to zaplanować",
    title: "Bieganie do pracy: trasa, czas i bagaż",
    description:
      "Jak zaplanować bieganie do pracy: wybór trasy, bilans czasu, przebranie i bagaż oraz darmowy próbny dzień. Ogólny poradnik z przykładem liczonym kalkulatorem.",
    lead: "Bieg do biura może zastąpić dojazd, ale wymaga logistyki: trasy, czasu i miejsca na rzeczy. Poniżej ogólny plan oraz przykład policzony kalkulatorem.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani plan treningowy. Liczby w przykładzie to prosta arytmetyka przy stałym tempie; prawdziwy czas zależy od trasy, ruchu i pogody. Sprawdź zasady ruchu na swojej trasie.",
    routeTitle: "Wybór trasy",
    routeBody:
      "Najkrótsza trasa nie zawsze jest najlepsza: sprawdź chodniki, ścieżki i oświetlenie, zwłaszcza po zmroku. Przejdź ją raz pieszo albo przejedź, żeby poznać skrzyżowania i miejsca, gdzie trzeba będzie zwolnić. Zapisz dystans w jedną stronę, bo od niego zależy cały bilans czasu.",
    timeTitle: "Bilans czasu",
    timeBody:
      "Czas biegu w jedną stronę to dystans razy tempo. Do niego doliczysz przebranie, prysznic lub odświeżenie i drogę z szatni do biurka, a potem porównasz sumę z dojazdem komunikacją lub samochodem. Własne liczby wpiszesz w kalkulatorze biegania do pracy.",
    bagTitle: "Przebranie i bagaż",
    bagBody:
      "Ustal, czy ubrania zostawiasz w pracy, czy nosisz je w plecaku. Jeśli zostawiasz, przynieś zestaw w inny dzień, np. samochodem lub komunikacją. Lekki plecak z dopasowanymi paskami mniej obija się podczas biegu; ciężkie rzeczy zostaw w biurze. Sprawdź, czy firma ma szatnię i miejsce na mokre rzeczy.",
    trialTitle: "Darmowy dzień próbny",
    trialBody:
      "Zanim zmienisz nawyk, spróbuj jednego dnia: biegnij w jedną stronę, a wracaj komunikacją. Zmierz czas od drzwi do drzwi i zanotuj, co zawiodło (bagaż, trasa, pora). Dopiero wtedy zdecyduj, ile dni w tygodniu ma to sens. Wszystko to nic nie kosztuje.",
    exampleTitle: "Przykład z kalkulatora",
    exampleBody:
      "Przy {km} km w jedną stronę i tempie {pace} min/km droga trwa {oneWay}, czyli {daily} dziennie tam i z powrotem. Biegając {days} dni w tygodniu, daje to {weeklyKm} km tygodniowo i {yearlyKm} km w roku (46 tygodni). To prosta arytmetyka, nie zalecenie.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolCalc: "Kalkulator biegania do pracy",
    toolDark: "Poradnik: bieganie po zmroku",
    toolSteps: "Tabela: ile kroków na dystansie",
    toolPace: "Kalkulator tempa, czasu i dystansu",
    toolGlossary: "Słownik biegacza",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile czasu zajmuje bieg do pracy?",
      a1: "Dystans w jedną stronę razy tempo, plus czas na przebranie. Dla 5 km w tempie 6:00 min/km to 30 minut biegu.",
      q2: "Czy muszę biegać codziennie?",
      a2: "Nie. Kalkulator pozwala wybrać liczbę dni w tygodniu, a próbny dzień pomoże ocenić, co jest wykonalne w Twojej sytuacji.",
      q3: "Co zrobić z ubraniami?",
      a3: "Zostaw zestaw w pracy albo noś w plecaku. Sprawdź, czy w firmie jest szatnia i miejsce na mokre rzeczy.",
    },
  },
  pacers: {
    name: "Zając na zawodach: jak działają grupy tempa",
    title: "Zając na zawodach: jak działają grupy tempa",
    description:
      "Jak działają zające na biegach: czas netto i brutto, miejsce na starcie, równe i negatywne tempo oraz wybór grupy. Ogólny poradnik, bez nazw organizatorów.",
    lead: "Na półmaratonie i maratonie często biegną grupy prowadzone przez zająca. Poniżej ogólnie, jak to działa i o co zapytać organizatora, bez odniesień do konkretnych biegów czy osób.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Zasady grup tempa ustala organizator każdego biegu: zawsze sprawdź jego regulamin i komunikaty. Wydolni nie jest związane z żadnym organizatorem.",
    whatTitle: "Kim jest zając",
    whatBody:
      "Zając (pacemaker) to zawodnik, który biegnie możliwie równo na zadany czas mety, a zwykle niesie balon albo tabliczkę z tym czasem. Grupa trzyma się go zamiast samodzielnie pilnować zegarka. Zając nie jest trenerem ani przewodnikiem trasy i nie gwarantuje wyniku: jego zadaniem jest tempo, nie opieka nad każdym biegaczem.",
    timeTitle: "Czas netto i czas brutto",
    timeBody:
      "Czas brutto liczy się od wystrzału startera, czas netto od przekroczenia maty startowej. W tłumie ta różnica bywa kilkadziesiąt sekund, a nawet więcej. Sprawdź w regulaminie, na który czas biegnie zając: jeśli na netto, jego pierwszy kilometr może wypaść wolniej, a na mecie liczy się Twój zegarek, nie tablica na trasie.",
    startTitle: "Gdzie ustawić się na starcie",
    startBody:
      "Wiele biegów wyznacza strefy czasowe albo osobne miejsce dla grup tempa. Stań blisko swojego zająca, ale nie przed nim: wyprzedzanie w pierwszych minutach tłumu kosztuje więcej, niż daje. Dokładne miejsce i godzinę zbiórki podaje organizator.",
    styleTitle: "Tempo równe czy negatywne",
    styleBody:
      "Część zajęcy prowadzi równe tempo na całym dystansie, inne celowo zaczynają wolniej i przyspieszają w drugiej połowie (negative split). Zerknij do opisu grupy lub zapytaj obsługę. Tempo równe i negatywne porównasz w tabeli na stronie o rozkładaniu tempa, a minuty na kilometr dla swojego celu odczytasz w tabeli tempa.",
    chooseTitle: "Jak wybrać grupę",
    chooseBody:
      "Wybierz czas, który wynika z Twoich ostatnich wyników na krótszych dystansach, a nie z samych marzeń. Przeliczysz go na tempo w kalkulatorze lub w tabeli tempa. Jeśli nie masz pewności, łatwiej z grupy wolniejszej przyspieszyć, niż odpaść z szybszej. To tylko praktyczna wskazówka organizacyjna, nie ocena formy.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolSign: "Tabliczka tempa do wydruku",
    toolHalf: "Tabela tempa na półmaraton",
    toolMarathon: "Tabela tempa na maraton",
    toolSplits: "Jak rozłożyć tempo na dystansie",
    toolBand: "Jak czytać opaskę tempa",
    toolGlossary: "Słownik: pacemaker",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy zając gwarantuje wynik?",
      a1: "Nie. Zając prowadzi tempo na wybrany czas, ale trasa, pogoda i Twoje samopoczucie mogą to zmienić. Traktuj go jako pomoc w pilnowaniu tempa.",
      q2: "Czy zając biegnie na czas netto czy brutto?",
      a2: "To zależy od biegu. Informacja jest w regulaminie lub w opisie grup tempa; w razie wątpliwości zapytaj organizatora.",
      q3: "Czy mogę biec przed zającem albo za nim?",
      a3: "Tak, zasady nie wymagają trzymania się go. Niektórzy biegną tuż za nim, inni wybierają własne tempo; ważne, żeby nie utrudniać innym biegu.",
    },
  },
  timeTrial: {
    name: "Próba czasowa na 5 km: jak ją przebiec",
    title: "Próba czasowa na 5 km: jak ją przebiec",
    description:
      "Jak przebiec uczciwą próbę czasową na 5 km: płaska trasa, rozgrzewka, równe tempo i co zrobić z wynikiem w kalkulatorach. Ogólny poradnik z przykładem.",
    lead: "Próba czasowa na 5 km daje wiarygodny wynik do kalkulatorów prognozy, tempa treningowego i indeksu formy. Poniżej, jak zorganizować ją tak, by wynik dało się porównać z kolejnym.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani plan treningowy. Nie rób próby, gdy źle się czujesz; w razie wątpliwości co do zdrowia zapytaj lekarza. Liczby w przykładzie to arytmetyka, a nie obietnica wyniku.",
    whyTitle: "Po co próba czasowa",
    whyBody:
      "Kalkulatory są tak dokładne, jak liczba, którą do nich wpiszesz. Świeży wynik z równego, samodzielnego biegu jest lepszym punktem wyjścia niż wspomnienie sprzed roku albo bieg z tłumem na pierwszym kilometrze. Dlatego próba powinna być powtarzalna: ten sam dystans, podobne warunki, ten sam sposób liczenia czasu.",
    routeTitle: "Trasa i warunki",
    routeBody:
      "Wybierz płaską, znaną trasę bez świateł i tłumu: odcinek pętli, bieżnię lekkoatletyczną albo parkrunową trasę. Dystans sprawdź w zegarku i na mapie, bo kilkadziesiąt metrów zmienia wynik. Przy kolejnej próbie wracaj w to samo miejsce o podobnej porze i w podobnej pogodzie.",
    warmupTitle: "Rozgrzewka przed startem",
    warmupBody:
      "Standardowa rozgrzewka to kilkanaście minut spokojnego biegu, kilka krótkich przebieżek i chwila na przygotowanie zegarka. Szczegółowo opisuje ją poradnik o rozgrzewce przed biegiem. Zacznij próbę, gdy jesteś rozgrzany, ale nie zmęczony.",
    pacingTitle: "Równe tempo",
    pacingBody:
      "Najczęstszy błąd to zbyt szybki pierwszy kilometr. Zacznij tempem, które wydaje się lekko zachowawcze, trzymaj je przez środek dystansu i dopiero na ostatnim kilometrze przyspiesz tyle, ile zostało. Równy bieg daje wynik, który naprawdę możesz powtórzyć na zawodach.",
    resultTitle: "Co zrobić z wynikiem",
    resultBody:
      "Zapisz czas, dystans, datę i warunki (pogoda, nawierzchnia). Wpisz wynik do kalkulatora indeksu formy albo prognozy, a z niego przejdź do tempa treningowego. Powtórz próbę po kilku tygodniach treningu w tych samych warunkach, żeby porównanie miało sens.",
    exampleTitle: "Przykład",
    exampleBody:
      "Próba na 5 km w czasie {time} to tempo {pace} min/km. Z wzoru Riegela ten sam wysiłek przeliczony na 10 km daje orientacyjnie {tenK}. To szacunek: na prawdziwym dystansie 10 km wynik zależy od przygotowania, trasy i pogody.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolIndex: "Kalkulator indeksu formy",
    toolCooper: "Kalkulator testu Coopera",
    toolPredict: "Prognoza wyniku na innych dystansach",
    toolPaces: "Tempa treningowe z wyniku",
    toolGlossary: "Słownik: time trial (próba czasowa)",
    toolFirst5k: "Poradnik: pierwszy start na 5 km",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak często powtarzać próbę czasową?",
      a1: "Zwykle co kilka tygodni treningu, w podobnych warunkach. Częstsze próby utrudniają odpoczynek, a rzadsze zostawiają kalkulatory ze starym wynikiem.",
      q2: "Czy może być zamiast niej bieg na zawodach?",
      a2: "Tak, jeśli tempo było równe, trasa płaska, a dystans zmierzony. W tłumie i na pagórkach wynik jest mniej porównywalny.",
      q3: "Co jeśli wynik jest gorszy niż poprzednio?",
      a3: "Jedna próba to jeden dzień: wpływają na nią pogoda, sen i trasa. Porównuj wyniki z podobnych warunków i patrz na trend z kilku prób.",
    },
  },
  tempoRun: {
    name: "Bieg tempowy: co to jest i jak go zaplanować",
    title: "Bieg tempowy: co to jest i jak go biegać",
    description:
      "Czym jest bieg tempowy: ciągły odcinek w tempie progowym, odczucie „komfortowo trudno”, przykładowa sesja z rozgrzewką i przykład z kalkulatora tempa.",
    lead: "Bieg tempowy to jeden ciągły, równy odcinek w tempie progowym. Poniżej, co oznacza ten termin, jak powinien się czuć taki bieg i jak wygląda przykładowa sesja.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Tempo jest orientacyjne i nie zastępuje trenera. Jeśli bieganie wiąże się z dolegliwościami albo masz wątpliwości co do intensywności, skonsultuj się z lekarzem.",
    whatTitle: "Co to jest bieg tempowy",
    whatBody:
      "To ciągły odcinek biegu, zwykle od kilkunastu do kilkudziesięciu minut, w tempie progowym: szybszym niż rozbieganie, ale wolniejszym niż interwały. W odróżnieniu od interwałów nie ma w nim przerw na trucht. Przed odcinkiem główną częścią jest rozgrzewka, po nim schłodzenie.",
    feelTitle: "Jak ma się czuć",
    feelBody:
      "Potocznie opisuje się to jako „komfortowo trudno”: oddech jest wyraźnie szybszy, możesz powiedzieć kilka słów, ale nie prowadzisz rozmowy. Odczucie ważniejsze jest od liczby z zegarka: w upale, pod wiatr i na podbiegach to samo tempo kosztuje więcej, więc dostosuj je do warunków.",
    sessionTitle: "Przykładowa sesja",
    sessionBody:
      "Typowy układ to 10–15 minut spokojnego rozbiegania, odcinek tempowy (np. 20 minut), a potem kilka minut truchtu. Dokładny rozkład tempa i czasu dla Twoich liczb policzysz w rozpisce biegu tempowego, a długość odcinka dobiera plan lub trener.",
    whoTitle: "Dla kogo i jak często",
    whoBody:
      "Bieg tempowy pojawia się w planach na 10 km, półmaraton i maraton, zwykle raz w tygodniu lub rzadziej i obok spokojnych biegów. Początkujący zaczynają zwykle od spokojnego biegania i marszobiegu; szybszy akcent dochodzi, gdy regularne bieganie jest już wygodne. Plan z tego typu treningami sprawdzisz w poradniku o czytaniu planu.",
    exampleTitle: "Przykład z kalkulatora",
    exampleBody:
      "Dla wyniku 10 km w czasie {time} kalkulator tempa treningowego podaje tempo progowe w przedziale od {fast} do {slow} min/km. To szacunek ze współczynników, a nie zalecenie dla konkretnej osoby: ważniejsze jest odczucie i warunki.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolSession: "Rozpiska biegu tempowego",
    toolPaces: "Tempa treningowe z wyniku",
    toolSplit: "Udział spokojnych i szybkich biegów w tygodniu",
    toolIntervals: "Poradnik: interwały biegowe",
    toolEasy: "Poradnik: jak wolno biegać",
    toolGlossary: "Słownik: bieg tempowy",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czym bieg tempowy różni się od interwałów?",
      a1: "Bieg tempowy to jeden ciągły odcinek w równym tempie, a interwały to krótsze, szybsze powtórzenia z przerwami na trucht lub marsz.",
      q2: "Ile minut powinien trwać?",
      a2: "To zależy od planu i doświadczenia; w planach spotyka się odcinki od kilkunastu do kilkudziesięciu minut. Przy pierwszych próbach zacznij od krótkiego odcinka.",
      q3: "Co jeśli nie mogę utrzymać tempa z kalkulatora?",
      a3: "Przedział jest orientacyjny. Zwolnij i trzymaj się odczucia „komfortowo trudno”; dzień, pogoda i zmęczenie zmieniają wynik.",
    },
  },
  breathing: {
    name: "Jak oddychać podczas biegania: rytm i test rozmowy",
    title: "Jak oddychać podczas biegania: rytm i test rozmowy",
    description:
      "Jak oddychać podczas biegania: test rozmowy jako prosta miara tempa, rytm oddechu względem kroków, nos czy usta i kiedy po prostu zwolnić. Ogólny poradnik.",
    lead: "Brak tchu na biegu najczęściej znaczy, że tempo jest za szybkie na dany dzień. Poniżej proste, ogólne wskazówki: jak sprawdzić tempo rozmową i jak nadać oddechowi rytm.",
    disclaimer:
      "To informacja ogólna dla zdrowych dorosłych, nie porada medyczna. Jeśli oddychanie podczas wysiłku budzi Twój niepokój, porozmawiaj z lekarzem; poradnik tego nie ocenia.",
    talkTitle: "Test rozmowy: najprostsza miara tempa",
    talkBody:
      "Jeśli w trakcie spokojnego biegu możesz powiedzieć pełne zdanie bez łapania powietrza, tempo jest zwykle odpowiednie dla biegu spokojnego. Gdy dajesz radę wypowiedzieć tylko pojedyncze słowa, jest szybciej, niż potrzeba na taki dzień. To przybliżone odczucie, nie dokładny pomiar.",
    slowTitle: "Gdy brakuje tchu: zwolnij albo przejdź do marszu",
    slowBody:
      "Najprostsza reakcja to krótszy krok i wolniejsze tempo, a w razie potrzeby kilka chwil marszu. Marszobieg jest zwykłym sposobem treningu, a nie porażką; zob. kalkulator marszobiegu. Na spokojnych biegach tempo ma być komfortowe, dopiero potem je podnosisz.",
    rhythmTitle: "Rytm oddechu względem kroków",
    rhythmBody:
      "Część biegaczy dopasowuje oddech do kroków, np. wdech na trzy kroki i wydech na trzy kroki (3:3) w tempie spokojnym, a przy szybszym biegu 2:2. To tylko jeden ze sposobów; jeśli takie liczenie rozprasza, odpuść i oddychaj naturalnie. Zadbaj raczej o równy, niezbyt płytki oddech.",
    mouthTitle: "Nos czy usta",
    mouthBody:
      "Nie ma jednej właściwej odpowiedzi. Przy spokojnym tempie wielu biegaczy oddycha nosem i ustami jednocześnie, a przy szybszym wysiłku głównie ustami, bo tak wpada więcej powietrza. Wybierz sposób, w którym czujesz się swobodnie.",
    progressTitle: "Z czasem jest łatwiej",
    progressBody:
      "Regularne, spokojne bieganie zwykle sprawia, że ten sam wysiłek odczuwasz jako lżejszy. Nie porównuj się z innymi i nie goń tempa z zegarka: spokojne dni mają być spokojne, a tempa treningowe policzysz kalkulatorem na podstawie wyniku z zawodów.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolPaces: "Kalkulator: tempa treningowe",
    toolEasy: "Poradnik: jak wolno biegać",
    toolRunWalk: "Kalkulator: marszobieg",
    toolStart: "Poradnik: jak zacząć biegać",
    toolTempo: "Poradnik: bieg tempowy",
    toolTalk: "Słownik: tempo rozmowne",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy oddychać nosem czy ustami podczas biegu?",
      a1: "Nie ma jednej zasady. Wiele osób przy spokojnym tempie używa obu naraz, a przy szybszym głównie ust; wybierz to, co jest dla Ciebie wygodne.",
      q2: "Czy muszę liczyć kroki przy oddychaniu?",
      a2: "Nie. Rytm 3:3 lub 2:2 to tylko pomoc dla tych, którym ułatwia skupienie; oddychanie naturalnie jest w pełni w porządku.",
      q3: "Co zrobić, gdy brakuje mi tchu na biegu?",
      a3: "Zwolnij albo przejdź do marszu i wróć do biegu, gdy oddech się uspokoi. Jeśli trudności z oddychaniem Cię niepokoją, skonsultuj się z lekarzem.",
    },
  },
  easyPace: {
    toolTalkTest: "Poradnik: tempo konwersacyjne i test mówienia",
    toolBreathing: "Poradnik: jak oddychać podczas biegania",
    name: "Jak wolno biegać: tempo rozmowne i spokojne biegi",
    title: "Jak wolno biegać: tempo rozmowne i spokojne biegi",
    description:
      "Jak wolno biegać na spokojnych treningach: test rozmowy, bieg według odczucia, udział spokojnych biegów w tygodniu i marszobieg. Przykład z kalkulatora tempa.",
    lead: "Wielu początkujących biega spokojne treningi zbyt szybko. Poniżej, jak rozpoznać tempo rozmowne, jak je ocenić bez liczb i jak przeliczyć je na min/km.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Przedział tempa jest orientacyjny i nie zastępuje trenera. Jeśli bieganie wiąże się z dolegliwościami, skonsultuj się z lekarzem.",
    talkTitle: "Test rozmowy",
    talkBody:
      "Spokojny bieg to taki, w którym możesz mówić pełnymi zdaniami bez łapania oddechu. Jeśli przechodzisz na pojedyncze słowa, tempo jest za szybkie na rozbieganie. To przybliżone kryterium odczucia, a nie wartość, którą da się odczytać z zegarka.",
    effortTitle: "Odczucie zamiast liczb",
    effortBody:
      "Tempo spokojnego biegu zmienia się z dnia na dzień: zależy od snu, pogody, trasy i zmęczenia. Dlatego traktuj min/km jako orientację, a odczucie jako główną wskazówkę. Na podjeździe czy w upale wolniejszy bieg to normalne zachowanie, a nie słabszy trening.",
    shareTitle: "Ile biegów ma być spokojnych",
    shareBody:
      "W typowych planach większość tygodniowego biegania stanowią spokojne biegi, a szybsze akcenty to mniejsza część. Dokładny podział zależy od planu i celu; kalkulator udziału intensywności pokazuje go na przykładzie Twojego tygodnia. Sprawdź też poradnik o czytaniu planu treningowego.",
    runwalkTitle: "Marszobieg to też wybór",
    runwalkBody:
      "Przerwy na marsz nie są porażką. Marszobieg pozwala wydłużyć czas ruchu przy spokojnym wysiłku i jest zwykłym sposobem na początek biegania. Proporcje biegu i marszu policzysz w narzędziu marszobiegu.",
    exampleTitle: "Przykład z kalkulatora",
    exampleBody:
      "Dla wyniku 5 km w czasie {time} kalkulator tempa treningowego podaje spokojny bieg w przedziale od {fast} do {slow} min/km. To szacunek ze współczynników, a nie zalecenie dla konkretnej osoby: ważniejszy jest test rozmowy.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolPaces: "Tempa treningowe z wyniku",
    toolRunWalk: "Narzędzie marszobiegu",
    toolSplit: "Udział spokojnych i szybkich biegów w tygodniu",
    toolStart: "Poradnik: jak zacząć biegać",
    toolPlan: "Poradnik: jak czytać plan treningowy",
    toolGlossary: "Słownik: tempo rozmowne",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy bieg może być zbyt wolny?",
      a1: "Spokojny bieg ma być spokojny: jeśli tempo jest wolniejsze niż szybki marsz, możesz przejść na marszobieg. Nie ma jednej minimalnej wartości.",
      q2: "Czy mogę biegać wolniej niż wskazuje kalkulator?",
      a2: "Tak. Przedział z kalkulatora jest orientacyjny, a odczucie i warunki mają pierwszeństwo przed liczbą.",
      q3: "Dlaczego spokojne tempo bywa różne w różne dni?",
      a3: "Zmieniają je pogoda, trasa, sen i zmęczenie. Jedno tempo na wszystkie dni to uproszczenie planu, nie reguła.",
    },
  },
  surfaces: {
    name: "Gdzie biegać: asfalt, szlak, bieżnia i bieżnia mechaniczna",
    title: "Gdzie biegać: asfalt, szlak, bieżnia",
    description:
      "Porównanie nawierzchni z punktu widzenia tempa i planowania: asfalt, szlak, bieżnia lekkoatletyczna i bieżnia mechaniczna. Tabela, narzędzia i strony tras.",
    lead: "Wybór nawierzchni zmienia tempo, sposób mierzenia dystansu i logistykę treningu. Poniżej porównanie z perspektywy planowania, bez ocen zdrowotnych.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani plan treningowy. Porównanie dotyczy tempa i organizacji, a nie wpływu na zdrowie. Sprawdź zasady ruchu i dostępu na wybranej trasie.",
    asphaltTitle: "Asfalt i chodniki",
    asphaltBody:
      "Najłatwiej dostępna nawierzchnia, zwykle z stałym tempem i prostym pomiarem w zegarku. Trzeba uważać na przejścia, ruch i światła, które przerywają bieg i zaburzają tempo średnie.",
    trailTitle: "Szlak i teren",
    trailBody:
      "Tempo na szlaku jest wolniejsze i mniej równe niż na płaskiej drodze, bo zmieniają je podbiegi, korzenie i błoto. Planuj według wysiłku lub czasu, a nie tempa z asfaltu. Więcej o trasach górskich w osobnym poradniku.",
    trackTitle: "Bieżnia lekkoatletyczna",
    trackBody:
      "Dokładny, powtarzalny dystans (jedno okrążenie to 400 m na pierwszym torze) i brak ruchu ulicznego. Dobrze nadaje się do prób czasowych i interwałów; zakręty i monotonia to cena tej dokładności.",
    treadmillTitle: "Bieżnia mechaniczna",
    treadmillBody:
      "Tempo ustawiasz sam, więc łatwo je utrzymać, a pogoda nie ma znaczenia. Odczucie bywa inne niż na zewnątrz, dlatego zobacz poradnik o bieganiu na bieżni i kalkulator bieżni.",
    chooseTitle: "Jak wybrać",
    chooseBody:
      "Dobierz nawierzchnię do celu: próbę czasową i interwały najlepiej na płaskim, zmierzonym odcinku, długie spokojne biegi tam, gdzie lubisz biegać, a trening pod trail na zbliżonym terenie. Miejsca do biegania znajdziesz na stronach miast, a dystans trasy sprawdzisz według poradnika o mierzeniu trasy.",
    tableTitle: "Porównanie nawierzchni",
    colSurface: "Nawierzchnia",
    colPace: "Tempo i pomiar",
    colPlanning: "Planowanie",
    row: {
      asphalt: { name: "Asfalt", pace: "Stałe, pomiar w zegarku", planning: "Ruch i światła przerywają bieg" },
      trail: { name: "Szlak", pace: "Wolniejsze i zmienne", planning: "Planuj według wysiłku lub czasu" },
      track: { name: "Bieżnia lekkoatletyczna", pace: "Dokładny dystans, 400 m okrążenie", planning: "Dobra na próby i interwały" },
      treadmill: { name: "Bieżnia mechaniczna", pace: "Tempo ustawiane ręcznie", planning: "Niezależna od pogody" },
    },
    toolsTitle: "Przydatne narzędzia i strony",
    toolTreadmill: "Kalkulator bieżni mechanicznej",
    toolTrack: "Kalkulator okrążeń na bieżni",
    toolTreadmillGuide: "Poradnik: bieganie na bieżni",
    toolTrackGuide: "Poradnik: bieżnia lekkoatletyczna",
    toolTrailGuide: "Poradnik: trasa biegu górskiego",
    toolMeasure: "Poradnik: jak zmierzyć trasę biegową",
    toolCities: "Bieganie w polskich miastach",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy tempo na bieżni mechanicznej jest takie samo jak na zewnątrz?",
      a1: "Nie zawsze: odczucie bywa inne, a bez wiatru i terenu wysiłek jest inny. Dlatego traktuj tempo z bieżni jako orientację, a nie ścisłe odpowiedniki.",
      q2: "Jak policzyć okrążenia na bieżni lekkoatletycznej?",
      a2: "Jedno okrążenie pierwszego toru ma 400 m, więc 5 km to 12,5 okrążenia. Dokładniej policzy to kalkulator okrążeń.",
      q3: "Którą nawierzchnię wybrać na próbę czasową?",
      a3: "Najlepiej płaską, zmierzoną i powtarzalną: bieżnię lekkoatletyczną lub prosty odcinek bez przerw, w podobnych warunkach przy każdej próbie.",
    },
  },
  fartlek: {
    name: "Fartlek: zabawa tempem w praktyce",
    title: "Fartlek: czym jest i jak go wpleść w trening",
    description:
      "Fartlek to ciągły bieg ze zmiennym tempem bez sztywnego planu. Jak go zacząć, jak długie odcinki wybrać i czym różni się od interwałów. Ogólny poradnik.",
    lead: "Fartlek to bieg, w którym szybsze i wolniejsze fragmenty zmieniasz według własnego pomysłu, a nie według zegarka. Poniżej proste zasady na start.",
    disclaimer:
      "To informacja ogólna dla zdrowych dorosłych, nie porada medyczna. Jeśli masz wątpliwości, czy możesz biegać szybciej, porozmawiaj z lekarzem; poradnik tego nie ocenia.",
    whatTitle: "Co to jest fartlek",
    whatBody:
      "Fartlek (szwedzkie „zabawa tempem”) to ciągły bieg, w którym na przemian przyspieszasz i zwalniasz. Długość szybkich odcinków wybierasz na bieżąco, np. do następnej latarni albo zakrętu, a po nich wracasz do spokojnego biegu.",
    diffTitle: "Czym różni się od interwałów",
    diffBody:
      "Interwały mają ustaloną długość, tempo i przerwę, a fartlek jest luźniejszy: o tym, kiedy przyspieszyć i jak długo, decydujesz sama lub sam. Dzięki temu wielu biegaczy traktuje go jako łagodne wprowadzenie do szybszych treningów.",
    startTitle: "Jak zacząć",
    startBody:
      "Zacznij od zwykłej rozgrzewki. W głównej części wstaw kilka szybszych odcinków po 30 sekund do 2 minut i po każdym wróć do tempa rozmownego, aż oddech się uspokoi. Skończ spokojnym schłodzeniem. Liczba odcinków jest dowolna; lepiej zacząć od mniejszej.",
    paceTitle: "Jakie tempo na szybkich odcinkach",
    paceBody:
      "Szybkie odcinki mają być żwawe, ale kontrolowane: tempo, w którym utrzymasz jednakową technikę do końca odcinka. Konkretne tempa treningowe policzysz kalkulatorem na podstawie wyniku z zawodów, a fartlek traktuj jako orientacyjną wskazówkę.",
    whenTitle: "Gdzie wpisać fartlek w tygodniu",
    whenBody:
      "Zwykle jeden bieg z elementami szybszymi w tygodniu wystarcza, a pozostałe biegi zostają spokojne. Nie łącz go z innym mocnym treningiem w kolejnych dniach, jeśli plan tego nie przewiduje.",
    toolsTitle: "Przydatne narzędzia i strony",
    tool0: "Kalkulator: sesja interwałowa",
    tool1: "Kalkulator: tempa treningowe",
    tool2: "Poradnik: interwały biegowe",
    tool3: "Poradnik: rozgrzewka przed biegiem",
    tool4: "Słownik: fartlek",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy fartlek jest tylko dla zaawansowanych?",
      a1: "Nie. Można go zacząć od krótkich, lekkich przyspieszeń w spokojnym biegu; liczy się to, żeby po każdym odcinku wrócić do wygodnego tempa.",
      q2: "Jak długo powinien trwać fartlek?",
      a2: "Typowo od 20 do 40 minut części głównej, plus rozgrzewka i schłodzenie. To orientacyjna wartość, dopasuj ją do swojego planu.",
      q3: "Czy mogę robić fartlek bez zegarka?",
      a3: "Tak, na tym polega jego urok. Odcinki wyznaczaj punktami na trasie, a ocenę tempa zostaw odczuciu.",
    },
  },
  runFaster: {
    name: "Jak biegać szybciej: tempo krok po kroku",
    title: "Jak biegać szybciej: plan działania krok po kroku",
    description:
      "Jak biegać szybciej bez ryzykownych skrótów: regularność, spokojne biegi, jeden mocniejszy trening, tempa z kalkulatora i cierpliwość. Ogólny poradnik.",
    lead: "Szybsze tempo zwykle jest skutkiem regularnych, spokojnych tygodni i jednego dobrze dobranego mocniejszego treningu. Poniżej ogólny schemat.",
    disclaimer:
      "To informacja ogólna dla zdrowych dorosłych, nie porada medyczna i nie obietnica wyniku. Postępy bywają różne; w razie wątpliwości co do obciążeń porozmawiaj z lekarzem.",
    baseTitle: "Najpierw regularność",
    baseBody:
      "Najpewniejszym sposobem na szybsze bieganie jest regularny rytm tygodni: podobna liczba biegów, rozsądna progresja i spokojne tempo na większości treningów. Plan, którego się trzymasz, jest ważniejszy niż pojedynczy mocny bieg.",
    easyTitle: "Spokojne biegi naprawdę spokojne",
    easyBody:
      "Wiele osób biega spokojne treningi za szybko. Sprawdź tempo testem rozmowy i zwolnij, jeśli nie możesz wypowiedzieć pełnego zdania. Dzięki temu masz siłę na te dni, w których tempo ma być wyższe.",
    oneTitle: "Jeden mocniejszy trening w tygodniu",
    oneBody:
      "Wystarczy jedna sesja ze szybszymi elementami: bieg tempowy, interwały albo fartlek. Kolejne dni zostaw spokojne. Dokładanie kolejnych mocnych treningów bez planu zwykle kończy się zmęczeniem, a nie szybszym tempem.",
    pacesTitle: "Tempa z kalkulatora, nie z głowy",
    pacesBody:
      "Weź wynik z niedawnych zawodów lub próby czasowej i policz tempa treningowe kalkulatorem. Przy szybszych odcinkach trzymaj się wyliczonych wartości, a nie tempa, które chciał(a)byś mieć; to odczucie często myli.",
    patienceTitle: "Cierpliwość i dziennik",
    patienceBody:
      "Zmiany w tempie widać po tygodniach, nie po dniach. Zapisuj treningi w dzienniku i porównuj podobne biegi w podobnych warunkach; upał, wiatr i zmęczenie zmieniają wynik niezależnie od formy.",
    toolsTitle: "Przydatne narzędzia i strony",
    tool0: "Kalkulator: tempa treningowe",
    tool1: "Kalkulator: spokojnie i mocno w tygodniu",
    tool2: "Poradnik: jak wolno biegać",
    tool3: "Poradnik: bieg tempowy",
    tool4: "Poradnik: fartlek",
    tool5: "Tempa i tabele czasów",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Jak szybko można poprawić tempo?",
      a1: "To bardzo indywidualne i zależy od punktu wyjścia, regularności i planu. Nie ma uniwersalnego terminu ani gwarantowanej poprawy.",
      q2: "Ile mocnych treningów w tygodniu?",
      a2: "Dla większości biegaczy rekreacyjnych jeden, ewentualnie dwa przy dłuższym stażu i według planu. Reszta powinna być spokojna.",
      q3: "Czy sam kalkulator wystarczy?",
      a3: "Kalkulator daje punkt odniesienia dla temp. Wynik zależy też od regularności treningu i warunków na trasie.",
    },
  },
  first50k: {
    name: "Pierwszy bieg na 50 km: tempo, trasa i organizacja",
    title: "Pierwszy bieg na 50 km: tempo, limity, organizacja",
    description:
      "Pierwszy bieg na 50 km: jak rozłożyć tempo, marszobieg na podbiegach, limity czasowe i punkty na trasie oraz co sprawdzić w regulaminie. Ogólny poradnik.",
    lead: "Dla wielu osób 50 km to pierwszy ultramaraton. Ten poradnik skupia się na tempie, limitach czasu i organizacji, bez porad o zdrowiu i żywieniu.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani dietetyczna. Przygotowanie do tak długiego wysiłku jest sprawą indywidualną; w razie wątpliwości skonsultuj się z lekarzem i trenerem. Poradnik nie zastępuje regulaminu biegu.",
    chooseTitle: "Wybór biegu i regulamin",
    chooseBody:
      "Przed zapisem przeczytaj regulamin: limit czasu na mecie, limity na punktach, obowiązkowe wyposażenie i dokładny dystans z przewyższeniem. Dla trasy z podbiegami przelicz wysiłek kalkulatorem km-effort, bo 50 km w terenie to coś innego niż 50 km po płaskim.",
    paceTitle: "Tempo: znacznie wolniej niż na maratonie",
    paceBody:
      "Na tak długim dystansie początek biegnie się wolniej, niż podpowiada odczucie. Policz wstępny czas kalkulatorem i przyjmij zapas, a tempo rozkładaj tak, żeby drugą połowę zacząć z zapasem sił, a nie z deficytem.",
    walkTitle: "Marszobieg to zwykła strategia",
    walkBody:
      "Wielu biegaczy na ultra planuje marsz na podbiegach, a bieg na płaskim i zbiegach. Kalkulator tempa marszobiegu pokaże, jaki czas wychodzi przy wybranym podziale; ustal go przed startem, a nie w połowie trasy.",
    cutoffTitle: "Limity i punkty na trasie",
    cutoffBody:
      "Zapisz limity czasowe z regulaminu i policz, ile masz zapasu na każdym punkcie. Kalkulator międzyczasów pomoże zaplanować czas na punkcie i dojście do kolejnego. Zapas względem limitu jest bezpieczniejszy niż plan „na styk”.",
    planTitle: "Logistyka dnia startu",
    planBody:
      "Sprawdź dojazd, odbiór pakietu, depozyt i miejsca, gdzie pomoże ekipa wspierająca. Przygotuj listę rzeczy do zabrania, a konkretne decyzje o sprzęcie i wyposażeniu opieraj na wymaganiach organizatora.",
    toolsTitle: "Przydatne narzędzia i strony",
    tool0: "Kalkulator: km-effort",
    tool1: "Kalkulator: limit czasowy",
    tool2: "Kalkulator: międzyczasy na trasie",
    tool3: "Kalkulator: tempo marszobiegu",
    tool4: "Poradnik: pierwszy maraton",
    tool5: "Poradnik: co zabrać na zawody",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Czy trzeba wcześniej przebiec maraton?",
      a1: "Nie ma takiego obowiązku, ale wielu organizatorów i biegaczy uważa dłuższe biegi za rozsądny punkt wyjścia. Sprawdź wymagania konkretnego biegu.",
      q2: "Czy na 50 km można maszerować?",
      a2: "Tak, marsz na podbiegach jest powszechną strategią; ważne, by mieścić się w limitach czasu z regulaminu.",
      q3: "Jak policzyć czas na 50 km?",
      a3: "Kalkulatorem prognozy z wynikami dłuższych dystansów albo tempa z marszobiegiem; to szacunek, a wynik zależy od trasy i dnia.",
    },
  },
  distancesGuide: {
    name: "Dystanse biegowe w liczbach",
    title: "Dystanse biegowe: ile km ma półmaraton i maraton",
    description:
      "Ile kilometrów ma 5 km, 10 km, półmaraton, maraton i ultra? Tabela dystansów w km i milach, okrążenia bieżni 400 m oraz skąd wzięło się 42,195 km.",
    lead: "Poniżej najpopularniejsze dystanse biegowe w kilometrach, milach i okrążeniach bieżni, a przy każdym skróty do tabeli tempa, celów czasowych i kalkulatorów.",
    disclaimer:
      "To informacja ogólna, nie porada medyczna ani plan treningowy. Dokładną długość i pomiar trasy konkretnego biegu podaje organizator: zawsze sprawdź jego regulamin.",
    tableTitle: "Dystanse w kilometrach, milach i okrążeniach bieżni",
    tableIntro:
      "Mile i okrążenia bieżni 400 m są przeliczone z kilometrów. Przy każdym dystansie znajdziesz skrót do tabeli tempa, a pod tabelą cele czasowe i plany.",
    colDistance: "Dystans",
    colKm: "Kilometry",
    colMiles: "Mile",
    colLaps: "Okrążenia bieżni 400 m",
    colPaceTable: "Tabela tempa",
    rowMile: "Mila",
    row5k: "5 km",
    row10k: "10 km",
    row10mi: "10 mil",
    rowHm: "Półmaraton",
    rowMarathon: "Maraton",
    row50k: "50 km (ultra)",
    row100k: "100 km (ultra)",
    paceTableLink: "Zobacz tabelę",
    whyTitle: "Skąd 42,195 km w maratonie",
    whyBody:
      "Długość maratonu została ustalona na początku XX wieku: w 1908 roku trasa olimpijska w Londynie miała {metres} m, a w 1921 roku ten dystans zatwierdzono jako oficjalny. Półmaraton to jego połowa, czyli {halfKm} km.",
    trackTitle: "Okrążenia bieżni 400 m",
    trackBody:
      "Standardowa bieżnia lekkoatletyczna ma 400 m, więc 5 km to {laps5} okrążeń, a 10 km to {laps10}. Na bieżni dystans liczy się tuż przy wewnętrznej krawędzi pierwszego toru, a na dalszych torach okrążenie jest dłuższe.",
    measureTitle: "Dlaczego zegarek pokazuje inny dystans",
    measureBody:
      "Oficjalna trasa jest mierzona po najkrótszej możliwej linii, a Ty zwykle biegniesz zakrętami i wymijasz innych, więc zegarek często pokaże kilkadziesiąt do kilkuset metrów więcej. Różnice wynikają też z dokładności GPS.",
    goalsTitle: "Od dystansu do planu",
    goalsBody:
      "Gdy wiesz już, ile to kilometrów, policz tempo na swój cel w tabeli tempa albo w kalkulatorach, a potem wybierz cel czasowy lub plan. To szacunek, a wynik zależy od trasy i dnia.",
    toolsTitle: "Przydatne narzędzia i strony",
    toolMiles: "Kilometry na mile",
    toolMarathon: "Czas maratonu z tempa",
    toolTables: "Tabele tempa",
    toolGoals: "Cele czasowe i tempo",
    toolPlans: "Plany treningowe",
    toolTrack: "Bieżnia lekkoatletyczna",
    toolSplits: "Jak rozłożyć tempo na dystansie",
    toolGlossaryMarathon: "Słownik: maraton",
    toolGlossaryHalf: "Słownik: półmaraton",
    faqTitle: "Najczęstsze pytania",
    faq: {
      q1: "Ile kilometrów ma półmaraton?",
      a1: "Półmaraton ma 21,0975 km, czyli połowę maratonu. W praktyce mówi się o nim „21 km”.",
      q2: "Ile kilometrów ma maraton?",
      a2: "Maraton ma 42,195 km, czyli 42 195 m. To około 26,2 mili.",
      q3: "Ile okrążeń bieżni to 5 km?",
      a3: "Na standardowej bieżni 400 m to 12,5 okrążenia, a 10 km to 25 okrążeń.",
    },
  },
} as const;
