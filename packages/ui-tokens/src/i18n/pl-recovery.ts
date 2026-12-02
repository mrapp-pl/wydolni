// Poradnik /poradniki/regeneracja-po-zawodach: informacja ogólna, bez porad medycznych i dietetycznych.

export const plRecovery = {
  home: "Strona główna",
  name: "Regeneracja po zawodach: ile dni do kolejnego startu",
  title: "Regeneracja po zawodach: odstępy między startami",
  description:
    "Ile zwykle odpoczywa się po biegu na 10 km, półmaratonie i maratonie, zanim wróci się do mocnego startu. Tabela odstępów, zasady powrotu i źródła.",
  lead: "Po starcie najłatwiej popełnić dwa błędy: wrócić za szybko albo zupełnie przestać się ruszać. Poniżej ogólny obraz tego, jak planuje się odstępy między mocnymi startami, i jak wygląda spokojny powrót do biegania.",
  disclaimer:
    "To informacja ogólna o treningu, nie porada medyczna ani dietetyczna. Nie zastępuje lekarza, fizjoterapeuty ani trenera. Przy bólu, kontuzji lub złym samopoczuciu po starcie skonsultuj się z lekarzem lub fizjoterapeutą.",
  gapTitle: "Ile dni między mocnymi startami",
  gapBody:
    "W planach Wydolni przyjmujemy orientacyjne odstępy między dwoma mocnymi startami. Im dłuższy dystans, tym dłuższa przerwa, zanim wróci się do pełnego obciążenia. To zakresy ogólne: nie wiemy, jak się czujesz, więc traktuj je jako punkt odniesienia, a nie zalecenie dla siebie.",
  gapCaption: "Orientacyjny odstęp między mocnymi startami wg dystansu",
  colDistance: "Dystans ostatniego startu",
  colGap: "Odstęp do kolejnego mocnego startu",
  distance10k: "5 km i 10 km",
  distanceHalf: "Półmaraton",
  distanceMarathon: "Maraton",
  days: "{min}–{max} dni",
  returnTitle: "Jak zwykle wygląda powrót do treningu",
  returnBody:
    "W poradnikach treningowych powtarza się ten sam schemat: najpierw kilka dni bardzo lekkiego ruchu (spacer, krótki spokojny bieg albo rower), potem stopniowy powrót do zwykłej liczby treningów, a mocne akcenty dopiero na końcu. Zasada stopniowego zwiększania obciążenia jest opisana m.in. w stanowisku American College of Sports Medicine (2011).",
  pointsTitle: "Na co zwrócić uwagę",
  points: {
    p1: "Odstęp liczy się od mocnego startu, nie od dnia, w którym przestało boleć. Wrócić do lekkiego biegania można wcześniej niż do mocnych akcentów.",
    p2: "Ostatni start nie jest powodem, żeby następnego dnia robić długi trening ani żeby całkiem odpuścić ruch na tydzień.",
    p3: "Nie planuj mocnego startu zaraz po poprzednim tylko dlatego, że da się dojść do mety. Kalendarz startów w aplikacji ostrzega, gdy odstęp jest krótszy niż w tabeli.",
  },
  sourcesTitle: "Źródła",
  sourcesBody:
    "American College of Sports Medicine, Quantity and Quality of Exercise for Developing and Maintaining Fitness (stanowisko, 2011); WHO, Wytyczne dotyczące aktywności fizycznej i siedzącego trybu życia (2020). Tabela odstępów to nasze własne reguły, opisane własnymi słowami.",
  toolsTitle: "Zaplanuj starty",
  toolTaper: "Kalkulator: taper przed startem",
  toolPredict: "Prognoza wyniku",
  toolGuideTaper: "Poradnik: tapering przed startem",
  faqTitle: "Najczęstsze pytania",
  faq: {
    q1: "Ile dni odpocząć po maratonie?",
    a1: "W naszych planach przyjmujemy 42–56 dni do kolejnego mocnego startu. To odstęp między startami, nie zalecenie, ile dni nie ruszać się wcale; lekki ruch zwykle wraca wcześniej.",
    q2: "Czy po zawodach trzeba całkiem przestać biegać?",
    a2: "Nie ma jednej reguły. Zwykle pierwsze dni są bardzo lekkie, a potem obciążenie rośnie stopniowo. Jeśli coś boli, zapytaj lekarza lub fizjoterapeutę.",
    q3: "Czy odstępy są takie same dla każdego?",
    a3: "Nie. To ogólne wartości dla zdrowych osób. Doświadczenie, wiek i samopoczucie wpływają na to, ile czasu potrzebujesz.",
  },
} as const;
