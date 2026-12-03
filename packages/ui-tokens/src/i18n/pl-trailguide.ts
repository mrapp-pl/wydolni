// Poradnik /poradniki/trasa-biegu-gorskiego: informacja ogólna o czytaniu trasy, bez porad medycznych i dietetycznych.

export const plTrailGuide = {
  name: "Jak czytać trasę biegu górskiego",
  title: "Trasa biegu górskiego: D+, km-effort, limity",
  description:
    "Co znaczy D+, jak ocenić trudność trasy w km-effort, czym są limity czasowe i jak podejść do tempa na podbiegach. Tabela przykładów i darmowe kalkulatory.",
  lead: "Opis biegu górskiego to nie tylko dystans: liczy się też przewyższenie, teren i limity czasowe. Poniżej proste sposoby, żeby przeczytać trasę i oszacować, czego się spodziewać.",
  disclaimer:
    "To informacja ogólna, nie porada medyczna ani indywidualny plan treningowy. Nie zastępuje trenera, lekarza ani regulaminu biegu. Przy bólu, chorobie albo wątpliwościach co do zdrowia skonsultuj się ze specjalistą.",
  gainTitle: "Co znaczy D+",
  gainBody:
    "D+ to suma metrów podbiegów na całej trasie, liczona tylko „w górę”. Zbiegi się nie odejmują, więc trasa z 2000 m D+ ma w sumie 2000 m pod górę, nawet jeśli start i meta leżą na tej samej wysokości. Obok D+ organizatorzy podają zwykle D− (suma zbiegów) i profil trasy.",
  effortTitle: "Km-effort: jedna liczba na trudność",
  effortBody:
    "Zwyczajowa reguła biegów górskich liczy każde 100 m podbiegu jak dodatkowy kilometr: km-effort to dystans plus D+/100. To szybka orientacja do porównywania tras, a nie prognoza czasu: reguła pomija zbiegi, nawierzchnię, wysokość i zmęczenie.",
  effortCaption: "Przykładowe trasy w km-effort",
  colRoute: "Trasa",
  colDistance: "Dystans",
  colGain: "D+",
  colEffort: "Km-effort",
  km: "{n} km",
  meters: "{n} m",
  routeShort: "Krótki bieg górski",
  routeMarathon: "Maraton górski",
  routeUltra: "Ultra",
  paceTitle: "Tempo na podbiegach",
  paceBody:
    "Na stromych podbiegach tempo jest dużo wolniejsze niż na płaskim, a wielu biegaczy górskich w pewnym momencie przechodzi w marsz. Koszt energetyczny biegu rośnie z nachyleniem (Minetti i in., 2002), więc porównywanie tempa „na kilometr” między trasami o różnym profilu myli. Pomaga tempo na km-effort albo prędkość pionowa w metrach na godzinę.",
  cutoffTitle: "Limity czasowe",
  cutoffBody:
    "Regulamin biegu podaje najpóźniejszy czas dotarcia na wybrane punkty kontrolne i metę. Przed startem sprawdź, jakie średnie tempo wynika z limitu dla odcinka z podbiegami, i zostaw sobie zapas na postoje na punktach. Limity i trasę zawsze weryfikuj w regulaminie wybranego biegu.",
  mistakesTitle: "Częste nieporozumienia",
  mistakes: {
    m1: "Porównywanie czasu na 50 km w górach z czasem na 50 km po asfalcie: te dystanse to zupełnie inne wysiłki.",
    m2: "Liczenie tempa na cały bieg z płaskiego tempa treningowego, bez uwzględnienia D+ i terenu.",
    m3: "Pomijanie postojów na punktach w planie czasu: kilka minut na punkt sumuje się w godziny.",
  },
  sourcesTitle: "Skąd to wiemy",
  sourcesBody:
    "Km-effort (dystans + D+/100) to zwyczajowa reguła środowiska biegów górskich, a nie norma naukowa. Zależność kosztu biegu od nachylenia: Minetti A. E. i in. (2002), Energy cost of walking and running at extreme uphill and downhill slopes, Journal of Applied Physiology, 93(3), 1039–1046. Streszczenie własne, bez kopiowania tekstów.",
  toolsTitle: "Policz swoją trasę",
  toolKmEffort: "Kalkulator: km-effort",
  toolVertical: "Kalkulator: prędkość pionowa",
  toolNaismith: "Kalkulator: czas marszu w górach (Naismith)",
  toolSlope: "Kalkulator: tempo na podbiegach i zbiegach",
  toolCourse: "Kalkulator: korekta trasy",
  toolHillGuide: "Poradnik: bieganie pod górę",
  toolSurfaces: "Poradnik: gdzie biegać (nawierzchnie)",
  faqTitle: "Pytania i odpowiedzi",
  faq: {
    q1: "Czy D+ to różnica wysokości między startem a metą?",
    a1: "Nie. D+ to suma wszystkich podbiegów na trasie. Pętla zaczynająca się i kończąca w tym samym miejscu też ma D+.",
    q2: "Czy km-effort przewidzi mój czas?",
    a2: "Nie dokładnie. To reguła przybliżona do porównywania tras. Czas zależy też od terenu, zbiegów, pogody, postojów i formy.",
    q3: "Skąd wziąć D+ trasy?",
    a3: "Z opisu biegu na stronie organizatora albo z pliku trasy GPX. Pomiary D+ z różnych zegarków i serwisów mogą się różnić o kilkanaście procent.",
  },
} as const;
