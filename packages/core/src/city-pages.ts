// Pilot stron „bieganie w mieście” (#181, decyzja właściciela 30.11.2026): własny tekst, linki do oficjalnych źródeł,
// bez terminarzy, wyników i logo organizatorów. Daty zawodów pojawią się dopiero po ręcznym potwierdzeniu (#166).

export interface CityPlace {
  name: string;
  /** jedno zdanie własnymi słowami: czym to miejsce jest dla biegacza */
  note: string;
}

export interface CitySource {
  label: string;
  /** tylko oficjalna strona główna (miasto, parkrun) — nie kopiujemy cudzych treści */
  url: string;
}

export interface CityPage {
  slug: string;
  name: string;
  /** miejscownik: „w Krakowie” */
  locative: string;
  intro: string;
  places: readonly CityPlace[];
  sources: readonly CitySource[];
  /** YYYY-MM-DD ręcznej weryfikacji faktów; null = jeszcze niezweryfikowane (strona pokazuje zastrzeżenie) */
  verifiedAt: string | null;
}

const PARKRUN: CitySource = { label: "parkrun Polska — lista tras i godzin", url: "https://www.parkrun.pl/" };

export const CITY_PAGES: readonly CityPage[] = [
  {
    slug: "warszawa",
    name: "Warszawa",
    locative: "Warszawie",
    intro:
      "Warszawa daje biegaczowi i płaski asfalt nad rzeką, i leśne ścieżki na skraju miasta. Poniżej miejsca, od których zwykle zaczyna się planowanie tras — zawsze sprawdź aktualny stan nawierzchni i ewentualne zamknięcia.",
    places: [
      { name: "Bulwary wiślane", note: "Długi, płaski odcinek wzdłuż rzeki — wygodny na spokojne wybiegania i trening tempa." },
      { name: "Pola Mokotowskie", note: "Duży park w centrum z pętlami o różnej długości, dobry na interwały i trening w grupie." },
      { name: "Park Skaryszewski", note: "Miękka nawierzchnia i alejki wśród drzew, łagodna dla stawów na dłuższych biegach." },
      { name: "Las Kabacki", note: "Leśne ścieżki na południu miasta — urozmaicenie dla tych, którzy mają dość asfaltu." },
    ],
    sources: [{ label: "Warszawa — oficjalny serwis miasta", url: "https://um.warszawa.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "krakow",
    name: "Kraków",
    locative: "Krakowie",
    intro:
      "Kraków ma kilka dobrych, płaskich pętli blisko centrum i pagórkowate lasy na zachodzie dla tych, którzy chcą potrenować podbiegi. Latem wybieraj wczesny ranek, zimą pamiętaj o oblodzonych bulwarach.",
    places: [
      { name: "Błonia", note: "Otwarta łąka z pętlą wokół — płaska trasa o znanym dystansie, dobra na test tempa." },
      { name: "Bulwary Wiślane", note: "Szeroka ścieżka wzdłuż rzeki, łatwa do wydłużania w obie strony." },
      { name: "Planty", note: "Pętla wokół Starego Miasta — spokojny bieg przez zieleń, najlepiej poza godzinami szczytu." },
      { name: "Las Wolski", note: "Wzniesienia i ścieżki leśne, dobre na naukę podbiegów i bieg terenowy." },
    ],
    sources: [{ label: "Kraków — oficjalny serwis miasta", url: "https://www.krakow.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "wroclaw",
    name: "Wrocław",
    locative: "Wrocławiu",
    intro:
      "Wrocław to miasto nad Odrą z wieloma parkami i wyspami połączonymi mostami — łatwo ułożyć pętlę o dowolnej długości bez przecinania ruchliwych ulic.",
    places: [
      { name: "Bulwary nad Odrą", note: "Płaskie nabrzeża, na których łatwo ułożyć trasę w obie strony." },
      { name: "Park Szczytnicki", note: "Duży park z alejkami w cieniu, miękka nawierzchnia na dłuższe wybiegania." },
      { name: "Park Południowy", note: "Rozległy teren zieleni z pętlami, dobry na trening w spokojnym tempie." },
      { name: "Wyspy Odry", note: "Trasy między mostami — pomysł na urozmaicony bieg po zieleni w centrum." },
    ],
    sources: [{ label: "Wrocław — oficjalny serwis miasta", url: "https://www.wroclaw.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "poznan",
    name: "Poznań",
    locative: "Poznaniu",
    intro:
      "Poznań ma jedną z najpopularniejszych pętli biegowych w Polsce wokół jeziora oraz kilka zielonych terenów blisko centrum — to dobre miejsce na pierwszy dłuższy bieg.",
    places: [
      { name: "Jezioro Maltańskie", note: "Płaska pętla wokół jeziora o stałej długości — wygodna do mierzenia postępów." },
      { name: "Cytadela", note: "Duży park z licznymi ścieżkami, dobry na bieg po miękkim podłożu." },
      { name: "Jezioro Rusałka", note: "Spokojniejsza okolica nad wodą, pasuje na spokojne wybieganie." },
      { name: "Szlak nad Wartą", note: "Ścieżki wzdłuż rzeki, łatwe do wydłużania i skracania." },
    ],
    sources: [{ label: "Poznań — oficjalny serwis miasta", url: "https://www.poznan.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "torun",
    name: "Toruń",
    locative: "Toruniu",
    intro:
      "Toruń jest zwarty: z Rynku Staromiejskiego szybko dojdziesz nad Wisłę albo w las. Dla początkujących to miasto bez dużych przewyższeń, z dobrymi trasami nad rzeką.",
    places: [
      { name: "Bulwar Filadelfijski", note: "Płaski deptak nad Wisłą z widokiem na Stare Miasto — bieg po równym, spokojny." },
      { name: "Błonia Nadwiślańskie", note: "Otwarte tereny nad rzeką, łatwe do ułożenia pętli o dowolnej długości." },
      { name: "Las Barbarka", note: "Leśne ścieżki na skraju miasta — dobra zmiana po bieganiu po asfalcie." },
    ],
    sources: [{ label: "Toruń — oficjalny serwis miasta", url: "https://www.torun.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "gdynia",
    name: "Gdynia",
    locative: "Gdyni",
    intro:
      "Gdynia leży między morzem a wzgórzami Trójmiejskiego Parku Krajobrazowego, więc obok płaskiego bulwaru są też leśne podbiegi. Nad morzem wiatr potrafi zmienić tempo bardziej niż nachylenie, więc zaplanuj trasę w obie strony z uwzględnieniem kierunku wiatru.",
    places: [
      { name: "Bulwar Nadmorski", note: "Płaski deptak wzdłuż wody w centrum — wygodny na spokojne wybiegania i krótkie odcinki w stałym tempie." },
      { name: "Kępa Redłowska", note: "Zalesiony teren przy klifie na południu miasta, z wzniesieniami dla tych, którzy chcą poćwiczyć podbiegi." },
      { name: "Trójmiejski Park Krajobrazowy", note: "Leśne ścieżki nad miastem — urozmaicenie dla biegaczy, którzy wolą nawierzchnię miękką od asfaltu." },
    ],
    sources: [{ label: "Gdynia — oficjalny serwis miasta", url: "https://www.gdynia.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "opole",
    name: "Opole",
    locative: "Opolu",
    intro:
      "Opole to niewielkie, płaskie miasto nad Odrą, w którym łatwo ułożyć trasę z dala od ruchliwych ulic. Wiele ścieżek biegnie przy wodzie, więc po deszczu i w okresie roztopów sprawdź, czy nawierzchnia nie jest podmokła.",
    places: [
      { name: "Wyspa Bolko", note: "Teren zieleni na wyspie w centrum miasta, z alejkami nadającymi się na krótkie pętle i bieg w grupie." },
      { name: "Bulwary nad Odrą", note: "Płaskie nabrzeża, na których łatwo ułożyć trasę w obie strony o dowolnej długości." },
      { name: "Młynówka", note: "Kanał z ścieżkami wzdłuż wody — spokojne miejsce na rozbieganie z dala od jezdni." },
    ],
    sources: [{ label: "Opole — oficjalny serwis miasta", url: "https://www.opole.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "kielce",
    name: "Kielce",
    locative: "Kielcach",
    intro:
      "Kielce otaczają wzgórza Gór Świętokrzyskich, więc trasy w mieście często mają wyraźne podbiegi i zbiegi. Jeśli przygotowujesz się do biegu płaskiego, zaplanuj jedną pętlę na terenie parkowym, a podbiegi traktuj jako osobny trening.",
    places: [
      { name: "Kadzielnia", note: "Teren dawnego kamieniołomu z parkiem i ścieżkami o zmiennym nachyleniu, dobry na podbiegi." },
      { name: "Park Miejski", note: "Zielony teren w centrum z alejkami, odpowiedni na spokojne wybiegania i krótkie pętle." },
      { name: "Telegraf", note: "Wzgórze nad miastem z leśnymi ścieżkami — miejsce na bieg terenowy z przewyższeniem." },
    ],
    sources: [{ label: "Kielce — oficjalny portal miasta", url: "https://www.kielce.eu/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "olsztyn",
    name: "Olsztyn",
    locative: "Olsztynie",
    intro:
      "Olsztyn to miasto jezior i lasów, w którym duża część tras prowadzi przez zieleń. Teren jest pofałdowany, więc przy planowaniu tempa licz się z wolniejszym czasem na odcinkach z podbiegami niż na płaskim.",
    places: [
      { name: "Jezioro Ukiel (Krzywe)", note: "Ścieżka przy jeziorze w obrębie miasta — dobra na pętlę i bieg w stałym tempie." },
      { name: "Las Miejski", note: "Rozległy kompleks leśny z ścieżkami o zróżnicowanej nawierzchni, odpowiedni na dłuższe wybiegania." },
      { name: "Dolina Łyny", note: "Tereny wzdłuż rzeki Łyny — spokojne ścieżki, w części miejsca zacienione." },
    ],
    sources: [{ label: "Olsztyn — oficjalny serwis miasta", url: "https://www.olsztyn.eu/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "zielona-gora",
    name: "Zielona Góra",
    locative: "Zielonej Górze",
    intro:
      "Zielona Góra to miasto winnic i zieleni, gdzie spokojne bieganie po parkach łatwo połączyć z krótszymi podbiegami na wzgórzach. Do planowania pierwszych tras wystarczy kilka parkowych pętli blisko centrum; sprawdź aktualny stan nawierzchni.",
    places: [
      { name: "Park Winny", note: "Teren zieleni na wzgórzach blisko centrum — krótkie podbiegi do wplecenia w spokojne wybieganie." },
      { name: "Park Tysiąclecia", note: "Park z alejkami w centrum miasta, wygodny na krótkie pętle i rozbieganie." },
      { name: "Zalew Ochla", note: "Okolica zbiornika, pasuje na spokojny bieg w mniej miejskim otoczeniu." },
    ],
    sources: [{ label: "Zielona Góra — oficjalny serwis miasta", url: "https://www.zielona-gora.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "gorzow-wielkopolski",
    name: "Gorzów Wielkopolski",
    locative: "Gorzowie Wielkopolskim",
    intro:
      "Gorzów Wielkopolski leży nad Wartą, więc najprostszy plan na początek to bieg wzdłuż rzeki, a do tego parkowe alejki w mieście. Teren jest w większości łatwy, dobry dla osób zaczynających regularne bieganie.",
    places: [
      { name: "Bulwar nad Wartą", note: "Spacerowo-biegowy odcinek wzdłuż rzeki — płaska, łatwa do wydłużania i skracania trasa." },
      { name: "Park Słowackiego", note: "Miejski park z alejkami — dobry na krótkie, spokojne pętle." },
      { name: "Park Wiosny Ludów", note: "Zieleń w mieście, przydatna jako dodatek do trasy wzdłuż rzeki." },
    ],
    sources: [{ label: "Gorzów Wielkopolski — oficjalny serwis miasta", url: "https://www.gorzow.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "czestochowa",
    name: "Częstochowa",
    locative: "Częstochowie",
    intro:
      "Częstochowa ma w centrum szeroką aleję i kilka parków, które pozwalają ułożyć krótsze i dłuższe pętle bez dojazdu poza miasto. W dni pielgrzymek centrum bywa zatłoczone, dlatego na bieg wybierz godziny poza szczytem.",
    places: [
      { name: "Aleja Najświętszej Maryi Panny", note: "Główna aleja miasta — szeroki, prosty odcinek na krótkie odcinki w tempie; uważaj na pieszych." },
      { name: "Park Lisiniec", note: "Duży park z alejkami, dobry na dłuższe, spokojne bieganie." },
      { name: "Park Staszica", note: "Park blisko centrum — wygodne miejsce na rozgrzewkę i krótkie pętle." },
    ],
    sources: [{ label: "Częstochowa — oficjalny serwis miasta", url: "https://www.czestochowa.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "radom",
    name: "Radom",
    locative: "Radomiu",
    intro:
      "Radom to miasto na równinie, więc trasy są w większości płaskie, a do biegu nadają się zarówno parki, jak i okolice zalewu. To dobry wybór na wybieganie i trening tempa dla początkujących; przed wyjściem sprawdź stan nawierzchni.",
    places: [
      { name: "Zalew na Borkach", note: "Okolica zbiornika — spokojne, otwarte miejsce na wybieganie." },
      { name: "Park Kościuszki", note: "Miejski park z alejkami, wygodny na krótkie pętle i rozbieganie." },
      { name: "Lasek Ludwików", note: "Teren zielony w mieście, przydatny jako przerwa od asfaltu." },
    ],
    sources: [{ label: "Radom — oficjalny serwis miasta", url: "https://www.radom.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "gdansk",
    name: "Gdańsk",
    locative: "Gdańsku",
    intro:
      "Gdańsk łączy płaskie trasy nad morzem i Motławą z leśnymi wzgórzami na zachodzie miasta. Nad wodą wiatr potrafi zmienić tempo bardziej niż nachylenie, więc zaplanuj trasę w obie strony z uwzględnieniem jego kierunku.",
    places: [
      { name: "Plaża i ścieżka w Brzeźnie", note: "Płaski, prosty odcinek wzdłuż morza — wygodny na stałe tempo, ale wystawiony na wiatr." },
      { name: "Park Reagana", note: "Zielony teren blisko plaży z alejkami na krótkie pętle i rozbieganie." },
      { name: "Trójmiejski Park Krajobrazowy", note: "Leśne ścieżki ze wzniesieniami — miejsce na podbiegi i bieg po miękkim podłożu." },
    ],
    sources: [{ label: "Gdańsk — oficjalny serwis miasta", url: "https://www.gdansk.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "lodz",
    name: "Łódź",
    locative: "Łodzi",
    intro:
      "Łódź to miasto dużych parków i w większości płaskiego terenu, więc dobrze nadaje się na pierwsze dłuższe biegi i trening tempa. Jeśli bierzesz udział w biegach ulicznych, rozgrzewkę zaplanuj w parku, a nie na ruchliwej jezdni.",
    places: [
      { name: "Park Poniatowskiego", note: "Rozległy park z alejkami o różnej długości, dobry na wybieganie i bieg w grupie." },
      { name: "Park Źródliska", note: "Zielony teren w pobliżu centrum, wygodny na krótkie pętle." },
      { name: "Las Łagiewnicki", note: "Duży kompleks leśny na północy miasta — miękka nawierzchnia na dłuższe wybiegania." },
    ],
    sources: [{ label: "Łódź — oficjalny serwis miasta", url: "https://uml.lodz.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "katowice",
    name: "Katowice",
    locative: "Katowicach",
    intro:
      "Katowice mają dużo zieleni blisko centrum i rozległe lasy na południu miasta. Teren bywa pofałdowany, więc przy planowaniu tempa licz się z wolniejszymi odcinkami na podbiegach.",
    places: [
      { name: "Dolina Trzech Stawów", note: "Park z alejkami i stawami, dobry na krótkie pętle i spokojne bieganie." },
      { name: "Park Kościuszki", note: "Duży park leśny z licznymi ścieżkami o zróżnicowanej nawierzchni." },
      { name: "Park Śląski w Chorzowie", note: "Rozległy teren zieleni w sąsiedztwie miasta, z alejkami nadającymi się na dłuższy bieg." },
    ],
    sources: [{ label: "Katowice — oficjalny serwis miasta", url: "https://www.katowice.eu/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "lublin",
    name: "Lublin",
    locative: "Lublinie",
    intro:
      "Lublin leży na wzgórzach, więc trasy w mieście często mają podbiegi, a doliny rzeczne dają płaskie odcinki na spokojniejszy bieg. Dobrze wybrać jedną płaską pętlę do treningu tempa, a podbiegi traktować jako osobny trening.",
    places: [
      { name: "Ogród Saski", note: "Park w centrum z alejkami, wygodny na rozgrzewkę i krótkie pętle." },
      { name: "Dolina Bystrzycy", note: "Tereny wzdłuż rzeki Bystrzycy — ścieżki na dłuższe, spokojne wybiegania." },
      { name: "Zalew Zemborzycki", note: "Okolica zbiornika na skraju miasta, otwarta przestrzeń na bieg w stałym tempie." },
    ],
    sources: [{ label: "Lublin — oficjalny serwis miasta", url: "https://lublin.eu/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "szczecin",
    name: "Szczecin",
    locative: "Szczecinie",
    intro:
      "Szczecin ma duże tereny zielone wokół centrum i ścieżki nad Odrą, a nawierzchnia w parkach jest często miękka. To dobre miasto na pierwsze regularne bieganie, choć nad wodą bywa wietrznie.",
    places: [
      { name: "Jasne Błonia", note: "Duży, otwarty park z alejkami — dobry na bieg po miękkim podłożu i krótkie interwały." },
      { name: "Wały Chrobrego i bulwar nad Odrą", note: "Płaski deptak nad rzeką, łatwy do wydłużania w obie strony." },
      { name: "Puszcza Bukowa", note: "Rozległy las na skraju miasta ze ścieżkami o zmiennym nachyleniu." },
    ],
    sources: [{ label: "Szczecin — oficjalny serwis miasta", url: "https://www.szczecin.eu/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "bydgoszcz",
    name: "Bydgoszcz",
    locative: "Bydgoszczy",
    intro:
      "Bydgoszcz leży nad Brdą i ma kilka dużych terenów zieleni, więc łatwo ułożyć trasę poza ruchliwymi ulicami. Teren jest w większości płaski, co sprzyja treningowi tempa.",
    places: [
      { name: "Bulwary nad Brdą", note: "Płaski deptak wzdłuż rzeki — bieg po równym, spokojne tempo." },
      { name: "Myślęcinek", note: "Duży park leśny na skraju miasta z wieloma ścieżkami o różnej nawierzchni." },
      { name: "Wyspa Młyńska", note: "Zielony teren w centrum, odpowiedni na krótkie pętle i rozbieganie." },
    ],
    sources: [{ label: "Bydgoszcz — oficjalny serwis miasta", url: "https://www.bydgoszcz.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "bialystok",
    name: "Białystok",
    locative: "Białymstoku",
    intro:
      "Białystok jest miastem w większości płaskim, z dużymi parkami blisko centrum, więc to wygodna baza dla początkujących. Zimą sprawdź stan ścieżek, bo parkowe alejki mogą być oblodzone.",
    places: [
      { name: "Planty", note: "Zielony pas w centrum z alejkami na krótkie, spokojne bieganie." },
      { name: "Park Branickich", note: "Zabytkowy park z alejkami, dobry na rozbieganie i krótkie pętle." },
      { name: "Las Zwierzyniecki", note: "Kompleks leśny na skraju miasta ze ścieżkami na dłuższe wybiegania." },
    ],
    sources: [{ label: "Białystok — oficjalny serwis miasta", url: "https://www.bialystok.pl/" }, PARKRUN],
    verifiedAt: null,
  },
  {
    slug: "rzeszow",
    name: "Rzeszów",
    locative: "Rzeszowie",
    intro:
      "Rzeszów leży nad Wisłokiem, więc obok miejskich ulic są bulwary i ścieżki rzeczne, które pozwalają ułożyć trasę z dala od jezdni. Teren jest łagodnie pofałdowany, a w dolinie rzeki płaski.",
    places: [
      { name: "Bulwary nad Wisłokiem", note: "Płaskie ścieżki wzdłuż rzeki — wygodne na wybieganie w obie strony." },
      { name: "Zalew Rzeszowski", note: "Okolica zbiornika, otwarta przestrzeń na bieg w stałym tempie." },
      { name: "Lasek Pobitno", note: "Zalesiony teren na skraju miasta ze ścieżkami — zmiana od asfaltu i miejsce na bieg po miękkim podłożu." },
    ],
    sources: [{ label: "Rzeszów — oficjalny serwis miasta", url: "https://www.erzeszow.pl/" }, PARKRUN],
    verifiedAt: null,
  },
];

export const getCityPage = (slug: string): CityPage | undefined => CITY_PAGES.find((c) => c.slug === slug);

/** Zastrzeżenie pokazywane na stronie: kiedy fakty sprawdzono ręcznie, a kiedy jeszcze nie. */
export function cityVerificationNote(city: CityPage): string {
  return city.verifiedAt
    ? `Opis sprawdzony ręcznie: ${city.verifiedAt}. Przed wyjściem sprawdź lokalnie aktualny stan tras.`
    : "Opis przygotowany własnymi słowami, jeszcze bez ręcznej weryfikacji na miejscu. Sprawdź lokalnie aktualny stan tras i zamknięcia.";
}
