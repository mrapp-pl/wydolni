// Słownik biegacza: hasła opisowe (bez zaleceń zdrowotnych) z linkiem do kalkulatora lub narzędzia.
// Jedno źródło danych dla strony /slownik. Czysta funkcja/dane — bez importów serwerowych i UI.

export type GlossaryTerm = {
  term: string;
  definition: string;
  /** ścieżka wewnętrzna (od `/`) */
  href: string;
  linkLabel: string;
  /** Alternative names people search for (mostly English loanwords: PB, bonk, taper…); shown on the page as visible text. */
  aliases?: readonly string[];
};

export const GLOSSARY: readonly GlossaryTerm[] = [
  { term: "Amortyzacja buta", aliases: ["cushioning", "amortyzacja"], definition: "Miękkość i grubość pianki w podeszwie buta biegowego, odczuwana jako większa lub mniejsza sprężystość kroku. To opis konstrukcji buta, a nie ocena jego jakości; wybór zależy od preferencji i trasy, a w sklepie warto zmierzyć się w kilku modelach.", href: "/poradniki/jak-wybrac-buty-biegowe", linkLabel: "Poradnik: jak wybrać buty" },
  { term: "Atest trasy", aliases: ["certified course", "atestowana trasa", "pomiar trasy"], definition: "Oficjalny pomiar długości trasy biegu, wykonany przez uprawnionego mierniczego; atest potwierdza, że dystans jest zgodny z deklarowanym. Daje podstawę do porównywania wyników z różnych imprez, o ile regulamin podaje, że trasa jest atestowana.", href: "/poradniki/jak-zmierzyc-trase-biegowa", linkLabel: "Poradnik: jak zmierzyć trasę" },
  { term: "Backyard ultra", aliases: ["backyard", "last one standing", "ostatni na trasie"], definition: "Format ultra na krótkiej pętli, którą co godzinę startuje się od nowa; zwykle ma ok. 6,7 km, czyli 100 mil w 24 okrążeniach. Zawodnik, który nie zdąży na pętlę albo odpuści, odpada, a wygrywa ostatni, który ją ukończył. Zasady i długość pętli podaje regulamin.", href: "/kalkulatory/okrazenia-biezni", linkLabel: "Okrążenia bieżni" },
  { term: "Beep test", aliases: ["test beep", "bieg wahadłowy", "multistage fitness test", "20 m shuttle run", "yo-yo"], definition: "Test, w którym biega się tam i z powrotem na odcinku 20 m w rytm sygnałów, coraz szybciej. Wynikiem jest poziom i odcinek; kalkulator przelicza go na dystans i prędkość.", href: "/kalkulatory/beep-test", linkLabel: "Kalkulator beep testu" },
  { term: "Bidon miękki (soft flask)", aliases: ["soft flask", "flaska", "bidon składany", "miękka butelka"], definition: "Składana, miękka butelka noszona w kieszeni kamizelki lub pasa biegowego; opróżniona zajmuje mało miejsca. To opis elementu wyposażenia, a nie zalecenie, ile i kiedy zabierać.", href: "/narzedzia/torba-startowa", linkLabel: "Torba startowa" },
  { term: "Bieg charytatywny", aliases: ["charity run", "bieg dla fundacji"], definition: "Bieg, w którym opłata startowa lub zebrane datki trafiają na wskazany cel, np. pomoc dla fundacji. Zasady zapisów i przekazania środków podaje regulamin imprezy; sam dystans bywa dowolny, więc czas liczy się tak samo jak w innych biegach.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Bieg ciągły", aliases: ["continuous run"], definition: "Bieg bez przerw na marsz, w stałym, rozmownym tempie. Podstawa większości planów treningowych.", href: "/kalkulatory/tempo-czas-dystans", linkLabel: "Kalkulator tempa" },
  { term: "Bieg górski", aliases: ["mountain run", "mountain running"], definition: "Bieg po górskich szlakach z dużym przewyższeniem; o czasie decydują podbiegi i zbiegi, nie tylko dystans. Do porównań służy km-effort, czyli dystans powiększony o przewyższenie.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Bieg na orientację", aliases: ["orienteering", "bno"], definition: "Bieg, w którym uczestnik z mapą (a czasem kompasem) samodzielnie wybiera drogę między punktami kontrolnymi. Wynik zależy nie tylko od szybkości, ale też od wyboru trasy, więc tempo na kilometr jest mało porównywalne z biegiem ulicznym.", href: "/narzedzia/tempo-na-trasie", linkLabel: "Tempo na trasie" },
  { term: "Bieg nocny", aliases: ["night run", "bieg po zmroku"], definition: "Bieg organizowany lub odbywany po zmierzchu, często na oświetlonej trasie z obowiązkowym światłem czołowym lub odblaskami; zasady bezpieczeństwa i wyposażenia podaje regulamin imprezy. Tempo bywa wolniejsze niż w dzień ze względu na gorszą widoczność nawierzchni.", href: "/poradniki/bieganie-po-zmroku", linkLabel: "Poradnik: bieganie po zmroku" },
  { term: "Bieg progresywny", aliases: ["progression run"], definition: "Bieg, w którym każdy kolejny odcinek jest szybszy od poprzedniego; kończy się najszybciej.", href: "/kalkulatory/rozpiska-biegu-tempowego", linkLabel: "Rozpiska biegu progresywnego" },
  { term: "Bieg przełajowy", aliases: ["cross-country", "przełaje"], definition: "Bieg po nierównym terenie, takim jak łąka, las czy pole, zwykle na pętli kilkuset metrów lub kilku kilometrów. Nawierzchnia jest miękka i zmienna, więc czasy trudno porównywać z biegami ulicznymi.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Bieg regeneracyjny", aliases: ["recovery run", "easy run"], definition: "Bardzo spokojny, zwykle krótki bieg po mocniejszym treningu; tempo jest wyraźnie wolniejsze niż w biegu ciągłym i ma być komfortowe.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Bieg tempowy", aliases: ["tempo run", "threshold run"], definition: "Ciągły odcinek biegu w tempie progowym, zwykle trwający od kilkunastu do kilkudziesięciu minut, poprzedzony rozgrzewką.", href: "/kalkulatory/rozpiska-biegu-tempowego", linkLabel: "Rozpiska biegu tempowego" },
  { term: "Bieg uliczny", aliases: ["road race", "road run"], definition: "Bieg na utwardzonej drodze, ulicy lub chodniku, zwykle na dystansach od 5 km do maratonu. To najpopularniejszy rodzaj zawodów biegowych w Polsce, a trasy bywają atestowane.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Bieg wirtualny", aliases: ["virtual run"], definition: "Bieg, w którym uczestnik pokonuje wybrany dystans samodzielnie, w dowolnym miejscu i w wyznaczonym oknie czasowym, a wynik zgłasza organizatorowi. Zasady pomiaru i zgłaszania opisuje regulamin imprezy.", href: "/kalkulatory/tempo-czas-dystans", linkLabel: "Kalkulator tempa" },
  { term: "Bieg z przeszkodami (OCR)", aliases: ["ocr", "obstacle course racing", "obstacle course", "bieg przeszkodowy"], definition: "Bieg terenowy, na którym trasę przerywają przeszkody, np. ściany, liny, błoto czy przenoszenie ciężarów. Dystanse są zwykle krótsze niż w biegu ulicznym, a czas zależy głównie od przeszkód, dlatego tempa na kilometr nie porównuje się z biegiem po płaskim.", href: "/narzedzia/tempo-na-trasie", linkLabel: "Tempo na trasie" },
  { term: "Bieżnia lekkoatletyczna", definition: "Standardowa bieżnia stadionowa ma 400 m w pierwszym torze, więc 1000 m to 2,5 okrążenia, a 5 km to 12,5 okrążenia.", href: "/kalkulatory/okrazenia-biezni", linkLabel: "Okrążenia bieżni" },
  { term: "Bieżnia mechaniczna (nachylenie 1%)", definition: "Bieżnia nie ma oporu powietrza, dlatego często przytacza się regułę ustawienia nachylenia 1%, by wysiłek był zbliżony do biegu po płaskim na dworze. To przybliżenie, nie dokładna reguła.", href: "/kalkulatory/nachylenie-biezni", linkLabel: "Nachylenie bieżni" },
  { term: "Biuro zawodów", definition: "Miejsce przy zawodach, w którym zawodnik odbiera numer startowy i pakiet startowy, zwykle w dniu startu lub dzień wcześniej. Godziny otwarcia podaje regulamin imprezy.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Buty z płytą węglową", aliases: ["carbon plate shoes", "carbon shoes", "buty z karbonem"], definition: "Buty startowe ze sztywną wkładką, zwykle z włókna węglowego, umieszczoną w piance podeszwy. Są droższe od zwykłych modeli, a ich konstrukcję dla zawodów rangi mistrzowskiej opisują przepisy federacji lekkoatletycznej; zwykły start amatorski reguluje tylko regulamin imprezy.", href: "/poradniki/jak-wybrac-buty-biegowe", linkLabel: "Poradnik: jak wybrać buty" },
  { term: "Chronometraż", aliases: ["pomiar czasu", "timing"], definition: "Ogólna nazwa pomiaru czasu zawodników na starcie, na punktach pośrednich i na mecie. Może być elektroniczny (chip i maty) albo ręczny; od sposobu pomiaru zależy, czy w wynikach jest czas netto i międzyczasy.", href: "/poradniki/jak-czytac-wyniki-zawodow", linkLabel: "Poradnik: jak czytać wyniki zawodów" },
  { term: "Cooper (test)", definition: "Test polegający na przebiegnięciu jak największego dystansu w 12 minut; z wyniku szacuje się orientacyjnie VO2max.", href: "/kalkulatory/vo2max-cooper", linkLabel: "Kalkulator testu Coopera" },
  { term: "Czas netto i brutto", aliases: ["net time", "gun time", "chip time"], definition: "Czas brutto liczy się od sygnału startu, a netto od przekroczenia linii startu przez zawodnika; różnicę widać zwłaszcza w dużych biegach.", href: "/kalkulatory/czas-netto-brutto", linkLabel: "Czas netto a brutto" },
  { term: "Ćwiczenia techniki biegu", aliases: ["running drills", "abc biegacza", "skipy"], definition: "Krótkie, wykonywane w miejscu lub na dystansie kilkudziesięciu metrów ćwiczenia, takie jak skip A, skip C czy rozbieganie z wysokim kolanem; trenerzy używają ich, by zwrócić uwagę na pracę stóp, kolan i rąk. Opis ma charakter informacyjny, nie zastępuje wskazówek trenera.", href: "/kalkulatory/kadencja-dlugosc-kroku", linkLabel: "Kadencja i długość kroku" },
  { term: "Depozyt (przechowalnia)", definition: "Miejsce, w którym zostawiasz worek z rzeczami na czas biegu i odbierasz go po mecie. Organizator zwykle podaje, do kiedy trzeba go oddać i co wolno w nim zostawić; wartościowych rzeczy lepiej nie zostawiać.", href: "/narzedzia/torba-startowa", linkLabel: "Torba startowa" },
  { term: "Długie wybieganie", aliases: ["long run", "lsd", "wybieganie"], definition: "Najdłuższy bieg tygodnia, w spokojnym tempie, budujący wytrzymałość.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "DNF", definition: "Skrót od ang. did not finish: zawodnik rozpoczął bieg, ale nie dotarł do mety albo nie zmieścił się w limicie czasu. W wynikach oznacza brak czasu końcowego.", href: "/kalkulatory/limit-czasowy", linkLabel: "Limit czasowy" },
  { term: "DNS", definition: "Skrót od ang. did not start: zawodnik był na liście startowej, ale nie pojawił się na starcie. W wynikach nie ma żadnego czasu.", href: "/katalog", linkLabel: "Katalog biegów" },
  { term: "Drop buta", definition: "Różnica wysokości podeszwy pod piętą i pod przodostopiem, podawana w milimetrach. Mniejszy drop oznacza bardziej płaskie ułożenie stopy; to cecha konstrukcji buta, nie ocena jego jakości.", href: "/poradniki/jak-wybrac-buty-biegowe", linkLabel: "Poradnik: jak wybrać buty" },
  { term: "Dryf tętna", aliases: ["cardiac drift", "heart rate drift"], definition: "Stopniowy wzrost tętna przy stałym tempie podczas długiego wysiłku, widoczny zwłaszcza w upale. Opisuje zjawisko w danych z zegarka; nie jest oceną formy ani zdrowia.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "D+ (przewyższenie)", aliases: ["elevation gain", "d plus"], definition: "Suma metrów podbiegów na trasie, liczona tylko „w górę” (ang. elevation gain). Zbiegi się nie odejmują, więc D+ opisuje, ile pod górę trzeba w sumie pokonać.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Fala startowa", definition: "Grupa zawodników wypuszczana na trasę w tym samym momencie; w dużych biegach starty dzieli się na kilka fal, zwykle według deklarowanego czasu. Czas brutto liczy się od startu fali lub całego biegu — zależy to od regulaminu.", href: "/kalkulatory/czas-netto-brutto", linkLabel: "Czas netto a brutto" },
  { term: "Fartlek", definition: "Zabawa tempem: w trakcie ciągłego biegu na przemian szybsze i wolniejsze odcinki, o długości wybieranej na bieżąco (np. do najbliższej latarni), bez sztywnego planu.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "GAP (tempo skorygowane o nachylenie)", definition: "Tempo, które odpowiadałoby takiemu samemu wysiłkowi na płaskim terenie (ang. grade adjusted pace). Pod górę GAP jest szybsze od faktycznego tempa, w dół — wolniejsze. To przybliżenie z modelu, nie pomiar.", href: "/kalkulatory/tempo-na-podbiegach", linkLabel: "Tempo na podbiegach" },
  { term: "HRmax (tętno maksymalne)", aliases: ["max hr", "hr max"], definition: "Największe tętno, jakie dana osoba osiąga podczas maksymalnego wysiłku. Wzory dają tylko szacunek, a indywidualny wynik może się od niego znacznie różnić.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Indeks formy (VDOT)", definition: "Liczba opisująca formę biegową wyliczana z wyniku na zawodach; punkt wyjścia do temp treningowych Danielsa.", href: "/kalkulatory/indeks-formy", linkLabel: "Indeks formy" },
  { term: "Interwały", aliases: ["intervals", "interval training"], definition: "Powtarzane szybkie odcinki przedzielone przerwami na trucht lub marsz.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "Kadencja", definition: "Liczba kroków na minutę. Wraz z tempem wyznacza długość kroku.", href: "/kalkulatory/kadencja-dlugosc-kroku", linkLabel: "Kadencja i długość kroku" },
  { term: "Kamizelka biegowa", aliases: ["running vest", "vest", "kamizelka trailowa", "plecak biegowy"], definition: "Lekka kamizelka z kieszeniami przylegająca do tułowia, noszona na dłuższych biegach w terenie, by zabrać telefon, kurtkę i drobiazgi. W odróżnieniu od plecaka mniej się kołysze, a rzeczy są pod ręką z przodu.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Karvonen (metoda)", definition: "Sposób wyznaczania stref tętna z uwzględnieniem tętna spoczynkowego, czyli rezerwy tętna.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Kategoria wiekowa", aliases: ["age category", "kategoria wieku"], definition: "Grupa zawodników w podobnym wieku, np. M30 lub K40, w której organizator prowadzi osobną klasyfikację. Podział na kategorie i sposób liczenia wieku (rocznik czy dzień startu) podaje regulamin biegu.", href: "/poradniki/jak-czytac-wyniki-zawodow", linkLabel: "Poradnik: jak czytać wyniki zawodów" },
  { term: "Kilometraż tygodniowy", aliases: ["weekly mileage", "weekly volume"], definition: "Suma kilometrów przebiegniętych w ciągu tygodnia; prosta miara objętości treningu. Sama liczba nie mówi o intensywności, a jej zmiany w planach opisuje się zwykle procentowo, tydzień do tygodnia.", href: "/kalkulatory/progresja-tygodnia", linkLabel: "Progresja tygodnia" },
  { term: "Klasyfikacja open", aliases: ["open classification", "generalna"], definition: "Ogólna lista wyników wszystkich zawodników, bez podziału na płeć i wiek (inaczej klasyfikacja generalna). Obok niej organizator może prowadzić klasyfikacje kategorii wiekowych.", href: "/poradniki/jak-czytac-wyniki-zawodow", linkLabel: "Poradnik: jak czytać wyniki zawodów" },
  { term: "Km-effort", definition: "Zwyczajowa miara trudności trasy górskiej: dystans w km plus przewyższenie w górę podzielone przez 100. Trasa 50 km z 2500 m D+ to 75 km-effort; to szacunek, nie prognoza czasu.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Kolce lekkoatletyczne", aliases: ["track spikes", "spikes", "kolce"], definition: "Lekkie buty z metalowymi lub plastikowymi kolcami pod przodostopiem, używane na bieżni tartanowej i w biegach przełajowych. Kolce dobiera się do nawierzchni i dystansu, a obiekt albo organizator podaje dopuszczalną długość kolców.", href: "/kalkulatory/okrazenia-biezni", linkLabel: "Okrążenia bieżni" },
  { term: "Limit czasowy (cut-off)", definition: "Najpóźniejszy czas dotarcia na punkt kontrolny lub metę w biegu górskim, ustalany w regulaminie. Wymagane tempo można policzyć z dystansu i D+ do punktu.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Limit czasu na mecie", aliases: ["cut-off time", "time limit"], definition: "Najpóźniejszy czas, w którym trzeba przekroczyć metę, żeby wynik został zaliczony; podaje go regulamin biegu. Dzieląc dystans przez limit, dostajesz najwolniejsze średnie tempo, które jeszcze się mieści.", href: "/kalkulatory/limit-czasowy", linkLabel: "Limit czasowy" },
  { term: "Ładowanie węglowodanów", aliases: ["carbo loading", "carboloading"], definition: "Zwiększone spożycie węglowodanów w dniach przed długim startem, by uzupełnić zapasy glikogenu.", href: "/kalkulatory/carbo-loading", linkLabel: "Kalkulator ładowania węglowodanów" },
  { term: "Maraton", aliases: ["marathon"], definition: "Bieg na dystansie 42,195 km. Czas końcowy z równego tempa można policzyć mnożąc tempo na kilometr przez ten dystans.", href: "/kalkulatory/czas-maratonu-z-tempa", linkLabel: "Czas maratonu z tempa" },
  { term: "Marszobieg", definition: "Naprzemienne odcinki biegu i marszu o ustalonej długości; popularny sposób na początek biegania.", href: "/narzedzia/marszobieg", linkLabel: "Planer marszobiegu" },
  { term: "Medal finishera", aliases: ["finisher medal", "medal na mecie", "medal ukończenia"], definition: "Pamiątkowy medal wręczany zawodnikom, którzy ukończą bieg, zwykle tuż za metą. Nie zależy od miejsca, tylko od przekroczenia mety w limicie czasu, a w niektórych biegach jest dodatkiem do pakietu startowego. Informację o medalu podaje regulamin imprezy.", href: "/katalog", linkLabel: "Katalog biegów" },
  { term: "Mezocykl", aliases: ["mesocycle", "blok treningowy"], definition: "Etap planu treningowego trwający zwykle od kilku tygodni do kilku miesięcy, z jednym głównym celem, np. budowaniem objętości. Składa się z kilku mikrocykli; podział zależy od planu, a nie jest sztywną regułą.", href: "/kalkulatory/progresja-tygodnia", linkLabel: "Progresja tygodnia" },
  { term: "Międzyczas (split)", definition: "Czas zmierzony w wybranym punkcie trasy albo dla jednego odcinka, np. co 5 km. Porównanie międzyczasów pokazuje, czy tempo było równe.", href: "/kalkulatory/srednie-tempo-z-odcinkow", linkLabel: "Średnie tempo z odcinków" },
  { term: "Mikrocykl", aliases: ["microcycle"], definition: "Najkrótszy powtarzalny fragment planu treningowego, najczęściej jeden tydzień z ułożonymi dniami biegowymi i wolnymi. Kilka mikrocykli tworzy mezocykl.", href: "/kalkulatory/progresja-tygodnia", linkLabel: "Progresja tygodnia" },
  { term: "Mila", aliases: ["mile"], definition: "Jednostka długości równa 1,609344 km. Tempo na milę to tempo na kilometr pomnożone przez tę liczbę.", href: "/kalkulatory/km-na-mile", linkLabel: "Kilometry na mile" },
  { term: "Nachylenie (%)", definition: "Stosunek wzniesienia do dystansu w poziomie: nachylenie 10% to 10 m w górę na każde 100 m. Im większe nachylenie, tym wolniejsze tempo przy tym samym wysiłku.", href: "/kalkulatory/tempo-na-podbiegach", linkLabel: "Tempo na podbiegach" },
  { term: "Nawrót (zawracanie)", aliases: ["turnaround", "out and back", "trasa tam i z powrotem"], definition: "Punkt na trasie, w którym zawodnicy zawracają i wracają tą samą drogą; trasa tam i z powrotem ma jeden lub kilka nawrotów. Czas na nawrocie pozwala sprawdzić, czy pierwsza połowa nie była za szybka, a regulamin podaje, gdzie jest nawrót.", href: "/narzedzia/tempo-na-trasie", linkLabel: "Tempo na trasie" },
  { term: "Negative split", aliases: ["negative splits"], definition: "Strategia startu, w której druga połowa dystansu jest przebiegnięta szybciej niż pierwsza.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "Numer startowy", definition: "Numer przypisany do uczestnika biegu, zwykle przypinany z przodu koszulki; po nim organizator rozpoznaje zawodnika i przypisuje mu wynik. Numer jest imienny, a zasady jego przepisania na inną osobę określa regulamin biegu.", href: "/narzedzia/karta-startu", linkLabel: "Karta startu" },
  { term: "Opaska tempa", aliases: ["pace band", "pace bracelet"], definition: "Tabela międzyczasów dla wybranego celu, drukowana na pasku lub wpisana w zegarek, żeby na trasie sprawdzać czas na kolejnych kilometrach. Pozwala porównać bieżący czas z planem bez liczenia w głowie.", href: "/narzedzia/tabliczka-tempa", linkLabel: "Tabliczka tempa" },
  { term: "Opłata startowa", aliases: ["entry fee", "wpisowe", "startowe"], definition: "Kwota wpłacana organizatorowi za udział w biegu; zwykle rośnie wraz ze zbliżaniem się terminu imprezy. Regulamin określa, co obejmuje (pakiet, pomiar czasu, medal) oraz czy można ją zwrócić albo przepisać na inną osobę.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Pace (tempo)", definition: "Czas potrzebny na przebiegnięcie kilometra, zapisywany jako min/km, np. 5:30.", href: "/kalkulatory/tempo-czas-dystans", linkLabel: "Kalkulator tempa" },
  { term: "Pacemaker", aliases: ["zając", "zajączek"], definition: "Zawodnik, który biegnie równym tempem na wybrany czas mety, żeby inni mogli się go trzymać; często niesie balon lub tabliczkę z czasem.", href: "/narzedzia/tabliczka-tempa", linkLabel: "Tabliczka tempa" },
  { term: "Pacer", definition: "W języku biegaczy zwykle to samo co pacemaker: osoba prowadząca grupę równym tempem na wybrany czas mety. W części biegów tak mówi się też o osobie, która biegnie obok zawodnika, żeby pomóc mu utrzymać tempo; zasady określa regulamin biegu. Zobacz hasło „Pacemaker”.", href: "/narzedzia/tabliczka-tempa", linkLabel: "Tabliczka tempa" },
  { term: "Pakiet startowy", aliases: ["bib"], definition: "Zestaw odbierany w biurze zawodów: numer startowy, często chip do pomiaru czasu, agrafki i drobne gadżety od organizatora. Zawartość różni się w zależności od imprezy.", href: "/narzedzia/karta-startu", linkLabel: "Karta startu" },
  { term: "Parkrun", definition: "Cotygodniowy, bezpłatny bieg na 5 km organizowany przez wolontariuszy, zwykle w sobotni poranek. Dobry sprawdzian formy w stałych warunkach.", href: "/kalkulatory/tempo-na-5-km", linkLabel: "Tempo na 5 km" },
  { term: "Pas biegowy", aliases: ["running belt", "nerka biegowa", "nerka"], definition: "Wąski pas lub nerka na biodrach na telefon, klucze i żele podczas biegu; nie obciąża ramion jak plecak. Przed startem warto sprawdzić w regulaminie, jakie rzeczy wolno mieć przy sobie.", href: "/narzedzia/torba-startowa", linkLabel: "Torba startowa" },
  { term: "PB / rekord życiowy", aliases: ["pr", "personal best", "personal record", "życiówka"], definition: "Najlepszy dotąd wynik na danym dystansie (ang. personal best).", href: "/kalkulatory/ile-do-zyciowki", linkLabel: "Ile do życiówki" },
  { term: "Periodyzacja", aliases: ["periodization", "periodyzacja treningu"], definition: "Podział planu treningowego na kolejne okresy (np. budowanie bazy, praca nad tempem, przygotowanie do startu) o różnym celu i obciążeniu. To sposób organizacji planu opisywany w literaturze trenerskiej, a nie gotowy przepis dla konkretnej osoby.", href: "/kalkulatory/progresja-tygodnia", linkLabel: "Progresja tygodnia" },
  { term: "Piramida i drabinka (odcinki)", aliases: ["pyramid", "ladder"], definition: "Układy odcinków o rosnącej, a potem malejącej (piramida) albo tylko rosnącej (drabinka) długości, np. 200-400-600-400-200 m, z przerwami między powtórzeniami.", href: "/kalkulatory/drabinka-odcinkow", linkLabel: "Drabinka odcinków" },
  { term: "Podbiegi (powtórzenia)", aliases: ["hill repeats", "hills"], definition: "Trening polegający na wielokrotnym wbieganiu na to samo wzniesienie, z truchtem lub marszem w dół. Tempo liczy się wysiłkiem, nie zegarkiem.", href: "/kalkulatory/tempo-na-podbiegach", linkLabel: "Tempo na podbiegach" },
  { term: "Pomiar czasu chipem", definition: "Elektroniczny pomiar czasu, w którym chip przy numerze lub bucie rejestruje przekroczenie mat na starcie, trasie i mecie. Dzięki niemu znany jest czas netto zawodnika, a nie tylko czas brutto.", href: "/kalkulatory/czas-netto-brutto", linkLabel: "Czas netto a brutto" },
  { term: "Pomiar GPS", aliases: ["gps", "dystans z zegarka"], definition: "Wyznaczanie dystansu i tempa z sygnału satelitarnego w zegarku lub telefonie. Pomiar jest przybliżony: zakręty, wysokie budynki i drzewa powodują odchylenia, dlatego zegarek często pokazuje nieco więcej niż oficjalny dystans trasy.", href: "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", linkLabel: "Dlaczego zegarek pokazuje więcej km" },
  { term: "Półmaraton", aliases: ["half marathon", "hm"], definition: "Bieg na dystansie 21,0975 km, czyli połowie maratonu. Czas z równego tempa to tempo na kilometr razy ten dystans.", href: "/kalkulatory/czas-polmaratonu-z-tempa", linkLabel: "Czas półmaratonu z tempa" },
  { term: "Prędkość pionowa (VAM)", definition: "Liczba metrów przewyższenia pokonywanych w górę w ciągu godziny, np. 600 m/h. Służy do porównywania własnych podbiegów; nie uwzględnia nachylenia ani zmęczenia.", href: "/kalkulatory/predkosc-pionowa", linkLabel: "Prędkość pionowa" },
  { term: "Prędkość (km/h)", definition: "Dystans przebyty w ciągu godziny. Przelicza się ją na tempo: 10 km/h to 6:00 min/km (60 ÷ prędkość = minuty na kilometr). Prędkość w m/s zamienisz na km/h, mnożąc ją przez 3,6.", href: "/kalkulatory/min-km-na-km-h", linkLabel: "Min/km na km/h" },
  { term: "Prognoza wyniku (Riegel)", definition: "Orientacyjne przeliczenie wyniku z jednego dystansu na inny wzorem Riegela; im większa różnica dystansów, tym mniej dokładne.", href: "/kalkulatory/prognoza-wyniku", linkLabel: "Prognoza wyniku" },
  { term: "Próg mleczanowy", aliases: ["lactate threshold", "próg beztlenowy"], definition: "Natężenie wysiłku, powyżej którego mleczan we krwi zaczyna narastać szybciej, niż organizm go usuwa. W praktyce biegowej przybliża go tempo progowe; dokładny pomiar wymaga badania laboratoryjnego.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Przebieg buta", aliases: ["shoe mileage", "żywotność butów", "kilometry buta"], definition: "Liczba kilometrów przebiegniętych w jednej parze butów. Producenci i użytkownicy podają orientacyjne wartości, ale to nie gwarancja; przebieg służy głównie do porównania kosztu pary na kilometr.", href: "/poradniki/jak-wybrac-buty-biegowe", linkLabel: "Poradnik: jak wybrać buty" },
  { term: "Przebieżki", aliases: ["strides"], definition: "Krótkie, kilkunasto- lub kilkudziesięciosekundowe odcinki w szybszym tempie, zwykle biegane na końcu rozgrzewki lub po spokojnym biegu, z przerwą na swobodny trucht lub marsz.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "Przerwa między powtórzeniami", aliases: ["rest interval", "recovery interval"], definition: "Czas spokojnego truchtu lub marszu między szybkimi odcinkami w treningu interwałowym. Jej długość podaje plan treningowy, zwykle jako czas albo dystans.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "Pulsometr", aliases: ["heart rate monitor", "pas piersiowy", "hrm"], definition: "Urządzenie mierzące tętno podczas biegu: pas na klatkę piersiową albo czujnik optyczny w zegarku. Pomiar z nadgarstka bywa mniej dokładny niż z pasa, zwłaszcza przy szybkich zmianach tempa.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Punkt odżywczy (bufet)", definition: "Miejsce na trasie biegu górskiego lub ultra, w którym organizator wydaje napoje i jedzenie; zwykle jest też punktem kontrolnym z limitem czasu. Odległości między punktami podaje regulamin.", href: "/kalkulatory/miedzyczasy-trail", linkLabel: "Międzyczasy na trasie" },
  { term: "Reguła Naismitha", definition: "Szacunek czasu marszu w górach z 1892 roku: dystans przy 5 km/h plus godzina na każde 600 m podejścia. To orientacyjna wartość dla marszu, nie dla biegu.", href: "/kalkulatory/czas-marszu-naismith", linkLabel: "Czas marszu (Naismith)" },
  { term: "Rekord trasy", definition: "Najlepszy czas uzyskany na danej trasie w historii biegu, osobno dla kobiet i mężczyzn. To inna liczba niż rekord życiowy (PB): rekord trasy dotyczy konkretnego biegu, a PB — Twoich własnych wyników.", href: "/kalkulatory/ile-do-zyciowki", linkLabel: "Ile do życiówki" },
  { term: "Rezerwa tętna", aliases: ["heart rate reserve", "hrr"], definition: "Różnica między tętnem maksymalnym a spoczynkowym; podstawa metody Karvonena do wyznaczania stref tętna.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Rozbieganie", aliases: ["easy run"], definition: "Krótki, spokojny bieg w łatwym tempie, np. przed głównym treningiem albo w dzień lżejszy.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Rozgrzewka", aliases: ["warm-up", "warmup"], definition: "Spokojny początek treningu przed częścią główną, np. kilka minut truchtu.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Równe tempo", aliases: ["even pace", "even split"], definition: "Strategia, w której każdy kilometr biegnie się w zbliżonym tempie od startu do mety. Przy stałym tempie czas końcowy to tempo na kilometr razy dystans; porównaj z negative split, gdzie druga połowa jest szybsza.", href: "/kalkulatory/tempo-czas-dystans", linkLabel: "Kalkulator tempa" },
  { term: "RPE", definition: "Skala odczuwanego wysiłku, zwykle od 1 do 10, oceniana subiektywnie.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Schłodzenie", aliases: ["cool-down", "cooldown"], definition: "Spokojny trucht lub marsz po zakończeniu głównej części treningu albo zawodów, pozwalający stopniowo zwolnić.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Skip A, B i C", aliases: ["skip a", "skip b", "skip c", "skipy", "skip"], definition: "Nazwy ćwiczeń z zestawu techniki biegu (ABC biegacza), w których unosi się kolano lub stopę w rytmicznym podskoku. To tylko słownictwo: sposób wykonania pokaże trener, a zestaw ćwiczeń opisuje poradnik o rozgrzewce.", href: "/poradniki/rozgrzewka-przed-biegiem", linkLabel: "Poradnik: rozgrzewka przed biegiem" },
  { term: "Split (podział dystansu)", definition: "Plan, jak podzielić dystans na odcinki i jakie tempo trzymać na każdym; może być równy albo z szybszą drugą połową.", href: "/narzedzia/czasy-odcinkow", linkLabel: "Czasy odcinków" },
  { term: "Start handicapowy", aliases: ["handicap", "start z wyrównaniem"], definition: "Sposób startu, w którym wolniejsi zawodnicy wyruszają wcześniej, a szybsi później, o różnicę wynikającą z deklarowanego tempa. Przy dobrze dobranych przesunięciach wszyscy powinni dotrzeć na metę mniej więcej w tym samym czasie.", href: "/narzedzia/trening-grupowy", linkLabel: "Trening grupowy" },
  { term: "Strefa mety", aliases: ["finish zone", "finish area", "meta biegu"], definition: "Wydzielony teren za linią mety: miejsce na odbiór medalu, napojów i posiłku, a często też depozytu i stref spotkań z bliskimi. Układ strefy i godzinę zamknięcia podaje organizator, więc warto go sprawdzić przed startem.", href: "/narzedzia/karta-startu", linkLabel: "Karta startu" },
  { term: "Strefa startowa (boks)", aliases: ["corral", "start corral", "boks startowy"], definition: "Wydzielona część strefy startu, do której zawodnik wchodzi według deklarowanego czasu lub numeru startowego; w dużych biegach każda strefa startuje osobno. Zasady przydziału i godzinę zamknięcia stref podaje regulamin imprezy.", href: "/narzedzia/grupy-tempa", linkLabel: "Grupy tempa" },
  { term: "Strefa tempa", definition: "Zakres temp przypisany do rodzaju treningu, np. spokojne bieganie, tempo progowe albo interwały. Strefy tempa wylicza się z wyniku na zawodach lub z indeksu formy.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Strefa zmian", aliases: ["relay exchange zone", "zmiana sztafety"], definition: "Wyznaczony odcinek trasy sztafety, w którym jeden zawodnik przekazuje pałeczkę lub chip następnemu. Zmiana poza strefą zwykle powoduje dyskwalifikację, dlatego jej granice podaje regulamin.", href: "/narzedzia/sztafeta", linkLabel: "Planer sztafety" },
  { term: "Strefy tętna", aliases: ["hr zones", "heart rate zones"], definition: "Zakresy tętna odpowiadające różnemu natężeniu wysiłku, zwykle pięć; liczone z HRmax lub rezerwy tętna.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Sub-4 (cel poniżej czasu)", aliases: ["sub4"], definition: "Potoczny zapis celu „zejścia poniżej” okrągłego czasu: sub-4 w maratonie to wynik poniżej 4:00:00, sub-2 w półmaratonie — poniżej 2:00:00. Wymagane tempo to czas celu podzielony przez dystans.", href: "/tempo", linkLabel: "Tabele tempa pod cel" },
  { term: "Sztafeta", aliases: ["relay"], definition: "Bieg drużynowy, w którym zawodnicy pokonują kolejne zmiany i przekazują sobie pałeczkę lub chip. Czas drużyny to suma czasów wszystkich zmian wraz z przekazaniami.", href: "/narzedzia/sztafeta", linkLabel: "Planer sztafety" },
  { term: "Ściana maratońska", aliases: ["bonk", "wall", "hitting the wall", "mur"], definition: "Potoczna nazwa nagłego spadku tempa i sił w drugiej części maratonu, zwykle po 30. kilometrze. Zbyt szybki początek zwiększa jej ryzyko, dlatego warto rozpisać tempo na odcinki.", href: "/kalkulatory/prognoza-maratonu", linkLabel: "Prognoza maratonu" },
  { term: "Taper", aliases: ["tapering"], definition: "Zmniejszenie objętości treningu w ostatnich dniach lub tygodniach przed ważnym startem.", href: "/kalkulatory/taper-przed-startem", linkLabel: "Taper przed startem" },
  { term: "Tempa treningowe (Daniels)", definition: "Zestaw temp treningowych (E, M, T, I, R) wyznaczanych z indeksu formy według metody Jacka Danielsa.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Tempo docelowe (goal pace)", definition: "Średnie tempo, które trzeba utrzymać na całym dystansie, żeby zmieścić się w zaplanowanym czasie mety. Wylicza się je z czasu celu i dystansu.", href: "/kalkulatory/tempo-czas-dystans", linkLabel: "Kalkulator tempa" },
  { term: "Tempo maratońskie", definition: "Tempo, w jakim zawodnik planuje przebiec cały maraton.", href: "/kalkulatory/czas-maratonu-z-tempa", linkLabel: "Czas maratonu z tempa" },
  { term: "Tempo progowe", aliases: ["threshold", "lactate threshold"], definition: "Tempo „komfortowo trudne”, które da się utrzymać około godziny w zawodach; według Danielsa tempo T.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Tempo rozmowne", aliases: ["conversational pace", "easy pace", "talk test", "test mówienia", "tempo konwersacyjne"], definition: "Tempo, w którym można swobodnie mówić pełnymi zdaniami; potocznie opisuje spokojny bieg. To przybliżony opis odczucia, a nie dokładna wartość — dla każdego wypada przy innym tempie na kilometr.", href: "/kalkulatory/tempa-treningowe", linkLabel: "Tempa treningowe" },
  { term: "Tempo średnie i chwilowe", aliases: ["average pace", "current pace", "instant pace", "tempo bieżące"], definition: "Tempo średnie to czas podzielony przez dotychczasowy dystans, a chwilowe pokazuje bieg w ostatnich sekundach i na zegarku często „skacze” przez sygnał GPS. Do planowania mety lepiej opierać się na tempie średnim.", href: "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", linkLabel: "Dlaczego zegarek pokazuje więcej km" },
  { term: "Tempo wyścigowe", definition: "Tempo, które zawodnik planuje utrzymać na danym starcie; wynika z czasu docelowego i dystansu. Dla tego samego człowieka jest inne na 5 km, a inne na maratonie.", href: "/tempo", linkLabel: "Tempo pod cel" },
  { term: "Tętno spoczynkowe", aliases: ["rhr", "resting heart rate"], definition: "Tętno mierzone w całkowitym spoczynku, najlepiej rano po przebudzeniu.", href: "/kalkulatory/strefy-tetna", linkLabel: "Strefy tętna" },
  { term: "Time trial (próba czasowa)", aliases: ["tt"], definition: "Samodzielny, maksymalnie równy bieg na wybranym dystansie (np. 3 albo 5 km) wykonywany, by sprawdzić aktualną formę. Wynik można wpisać do kalkulatora indeksu formy.", href: "/kalkulatory/indeks-formy", linkLabel: "Indeks formy" },
  { term: "Trail", definition: "Bieg w terenie: po leśnych ścieżkach, górskich szlakach, często z dużym przewyższeniem. Tempo jest tu wolniejsze niż na asfalcie, więc trasę ocenia się też przez D+.", href: "/kalkulatory/km-effort-trail", linkLabel: "Km-effort" },
  { term: "Trasa pętlowa", aliases: ["loop course", "pętla", "bieg na pętli", "multi-loop"], definition: "Trasa złożona z jednej lub kilku powtarzanych pętli, np. 5 km w trzech okrążeniach. Ułatwia kibicowanie i punkty odżywcze, a długość pętli podaje regulamin; zegarek może pokazać nieco inny dystans niż oficjalny.", href: "/kalkulatory/okrazenia-biezni", linkLabel: "Okrążenia bieżni" },
  { term: "Trening uzupełniający", aliases: ["cross-training", "crosstraining", "trening krzyżowy"], definition: "Aktywność inna niż bieganie, np. jazda na rowerze, pływanie czy ćwiczenia siłowe, wykonywana obok planu biegowego. W planach zapisuje się ją zwykle jako osobne jednostki, bez przeliczania na kilometry biegu.", href: "/kalkulatory/progresja-tygodnia", linkLabel: "Progresja tygodnia" },
  { term: "Trucht", aliases: ["jog", "jogging"], definition: "Bardzo wolny bieg, wolniejszy niż tempo rozmowy; często używany w przerwach między interwałami.", href: "/narzedzia/marszobieg", linkLabel: "Planer marszobiegu" },
  { term: "Ultramaraton", aliases: ["ultra"], definition: "Bieg dłuższy niż maraton (42,195 km), często w terenie górskim. Na takich dystansach tempo zwykle ustala samopoczucie, a trasę ocenia się też przez D+ i km-effort.", href: "/tabela-tempa/50-km", linkLabel: "Tempo na 50 km" },
  { term: "VO2max", definition: "Maksymalny pobór tlenu na minutę na kilogram masy ciała. Testy terenowe i kalkulatory podają jedynie szacunek.", href: "/kalkulatory/vo2max-cooper", linkLabel: "Kalkulator testu Coopera" },
  { term: "Wieloskoki", aliases: ["bounding", "skok wielokrotny", "wieloskok"], definition: "Seria połączonych, dynamicznych skoków w przód, nazywana też ćwiczeniem skocznościowym; w biegowych zestawach pojawia się obok ćwiczeń techniki. To tylko słownictwo, a dobór i wykonanie ćwiczeń omawia trener.", href: "/poradniki/jak-biegac-szybciej", linkLabel: "Poradnik: jak biegać szybciej" },
  { term: "Wolontariusz na zawodach", aliases: ["race volunteer", "volunteer", "wolontariat"], definition: "Osoba pomagająca organizatorowi w dniu biegu, np. na punkcie odżywczym, w biurze zawodów, na trasie lub w depozycie. Zasady zgłaszania się i zakres zadań podaje organizator imprezy.", href: "/starty", linkLabel: "Katalog startów" },
  { term: "Zbieg", aliases: ["downhill"], definition: "Odcinek trasy w dół. Łagodny zbieg przyspiesza bieg, ale na stromych odcinkach tempo zwykle trzeba ograniczać ze względu na technikę i obciążenie mięśni.", href: "/kalkulatory/tempo-na-podbiegach", linkLabel: "Tempo na podbiegach" },
  { term: "Zegarek biegowy", aliases: ["gps watch", "zegarek gps", "running watch"], definition: "Zegarek z odbiornikiem GPS, który mierzy dystans, tempo i czas biegu, a często także tętno. Dokładność pomiaru zależy od warunków, np. zabudowy lub drzew, więc dystans z zegarka może się nieco różnić od oficjalnej trasy.", href: "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", linkLabel: "Poradnik: dlaczego zegarek pokazuje więcej km" },
  { term: "Żel energetyczny", aliases: ["gel", "gels"], definition: "Skoncentrowane węglowodany w saszetce, spożywane w trakcie długich biegów. Ilość i częstość ustala się indywidualnie, najlepiej sprawdzając na treningu.", href: "/kalkulatory/plan-zeli", linkLabel: "Plan żeli" },
  { term: "Życiówka — porównanie dystansów", definition: "Zestawienie przewidywanych wyników na różnych dystansach na podstawie jednego rezultatu.", href: "/tabela-przeliczen-wynikow", linkLabel: "Tabela przeliczeń wyników" },
];

const POLISH_ORDER = "aąbcćdeęfghijklłmnńoópqrsśtuvwxyzźż";

/** Klucz sortowania z polskimi znakami (ą po a, ł po l itd.); znaki spoza alfabetu są pomijane, spacja liczy się jako najmniejsza. */
export function glossarySortKey(term: string): number[] {
  return [...term.toLowerCase()].map((ch) => {
    if (ch === " ") return 0;
    const i = POLISH_ORDER.indexOf(ch);
    return i === -1 ? 100 : i + 1;
  });
}

export function compareGlossaryTerms(a: string, b: string): number {
  const ka = glossarySortKey(a);
  const kb = glossarySortKey(b);
  for (let i = 0; i < Math.min(ka.length, kb.length); i++) {
    if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
  }
  return ka.length - kb.length;
}

/** Kotwica z hasła: małe litery, polskie znaki → łacińskie, tylko a–z0–9 i myślniki. */
export function glossarySlug(term: string): string {
  return term
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Entry for a page slug (`/slownik/<slug>`), or undefined for an unknown slug. */
export function glossaryBySlug(slug: string): GlossaryTerm | undefined {
  return GLOSSARY.find((g) => glossarySlug(g.term) === slug);
}

/** Longest meta description we publish (search results cut the rest). */
export const GLOSSARY_META_MAX = 160;

/** "<term>: <definition>" cut at a word boundary with an ellipsis so it fits `GLOSSARY_META_MAX`. */
export function glossaryMetaDescription(entry: GlossaryTerm): string {
  const full = `${entry.term}: ${entry.definition}`;
  if (full.length <= GLOSSARY_META_MAX) return full;
  const cut = full.slice(0, GLOSSARY_META_MAX - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 40 ? cut.slice(0, lastSpace) : cut).replace(/[\s.,;:–—-]+$/, "")}…`;
}

/** Previous and next term in the (alphabetical) glossary, for "see also" links; null at the ends. */
export function glossaryNeighbours(entry: GlossaryTerm): { prev: GlossaryTerm | null; next: GlossaryTerm | null } {
  const i = GLOSSARY.indexOf(entry);
  return { prev: i > 0 ? GLOSSARY[i - 1]! : null, next: i >= 0 && i < GLOSSARY.length - 1 ? GLOSSARY[i + 1]! : null };
}

/**
 * Terms whose name or alias contains the query (case-, diacritics- and punctuation-insensitive, via `glossarySlug`).
 * Terms whose name or alias starts with the query come first; otherwise the glossary order is kept.
 * Empty query → the whole glossary.
 */
export function findTerms(terms: readonly GlossaryTerm[], query: string): GlossaryTerm[] {
  const q = glossarySlug(query);
  if (q === "") return [...terms];
  const matches: { term: GlossaryTerm; rank: number; index: number }[] = [];
  terms.forEach((term, index) => {
    const names = [term.term, ...(term.aliases ?? [])].map(glossarySlug);
    if (names.some((n) => n.startsWith(q))) matches.push({ term, rank: 0, index });
    else if (names.some((n) => n.includes(q))) matches.push({ term, rank: 1, index });
  });
  return matches.sort((a, b) => a.rank - b.rank || a.index - b.index).map((m) => m.term);
}

/** Where to read more: hand-picked guides and tools per term (key = `term`). Every path must be a real route (checked in the web tests). */
export type GlossaryRelated = { href: string; label: string };
export const GLOSSARY_RELATED: Readonly<Record<string, readonly GlossaryRelated[]>> = {
  "Atest trasy": [{ href: "/poradniki/dlaczego-zegarek-pokazuje-wiecej-km", label: "Poradnik: dlaczego zegarek pokazuje więcej kilometrów" }],
  "Bieg ciągły": [{ href: "/poradniki/tempo-konwersacyjne-test-mowienia", label: "Poradnik: tempo konwersacyjne i test mówienia" }],
  "Bieg górski": [{ href: "/poradniki/trasa-biegu-gorskiego", label: "Poradnik: trasa biegu górskiego" }, { href: "/poradniki/bieganie-pod-gore", label: "Poradnik: bieganie pod górę" }],
  "Bieg tempowy": [{ href: "/poradniki/bieg-tempowy-co-to-jest", label: "Poradnik: bieg tempowy — co to jest" }, { href: "/poradniki/jak-czytac-tempo", label: "Poradnik: jak czytać tempo" }],
  "Bieżnia lekkoatletyczna": [{ href: "/poradniki/bieznia-lekkoatletyczna", label: "Poradnik: bieżnia lekkoatletyczna" }],
  "Bieżnia mechaniczna (nachylenie 1%)": [{ href: "/poradniki/bieganie-na-bieznii", label: "Poradnik: bieganie na bieżni" }],
  "Czas netto i brutto": [{ href: "/poradniki/jak-czytac-wyniki-zawodow", label: "Poradnik: jak czytać wyniki zawodów" }],
  "Długie wybieganie": [{ href: "/poradniki/dlugie-wybieganie", label: "Poradnik: długie wybieganie" }],
  "Fala startowa": [{ href: "/poradniki/fale-startowe-na-biegu", label: "Poradnik: fale startowe na biegu" }],
  "Interwały": [{ href: "/poradniki/interwaly-biegowe", label: "Poradnik: interwały biegowe" }],
  "Kategoria wiekowa": [{ href: "/poradniki/kategorie-wiekowe-w-biegach", label: "Poradnik: kategorie wiekowe w biegach" }],
  "Maraton": [{ href: "/poradniki/pierwszy-maraton", label: "Poradnik: pierwszy maraton" }, { href: "/poradniki/dystanse-biegowe", label: "Poradnik: dystanse biegowe w liczbach" }],
  "Marszobieg": [{ href: "/poradniki/jak-zaczac-biegac", label: "Poradnik: jak zacząć biegać" }],
  "Negative split": [{ href: "/narzedzia/negative-split", label: "Narzędzie: negative split" }, { href: "/poradniki/jak-rozlozyc-tempo-na-dystansie", label: "Poradnik: jak rozłożyć tempo na dystansie" }],
  "Numer startowy": [{ href: "/poradniki/nie-dostalem-numeru", label: "Poradnik: nie dostałem numeru startowego" }],
  "Opaska tempa": [{ href: "/poradniki/jak-czytac-opaske-tempa", label: "Poradnik: jak czytać opaskę tempa" }],
  "Pacemaker": [{ href: "/poradniki/zajac-na-zawodach", label: "Poradnik: zając na zawodach" }],
  "Pacer": [{ href: "/poradniki/zajac-na-zawodach", label: "Poradnik: zając na zawodach" }],
  "Pakiet startowy": [{ href: "/poradniki/odbior-pakietu-startowego", label: "Poradnik: odbiór pakietu startowego" }],
  "Parkrun": [{ href: "/poradniki/pierwszy-parkrun", label: "Poradnik: pierwszy parkrun" }],
  "Półmaraton": [{ href: "/poradniki/pierwszy-polmaraton", label: "Poradnik: pierwszy półmaraton" }, { href: "/poradniki/dystanse-biegowe", label: "Poradnik: dystanse biegowe w liczbach" }],
  "Prognoza wyniku (Riegel)": [{ href: "/poradniki/wzor-riegela", label: "Poradnik: wzór Riegela" }],
  "Rozgrzewka": [{ href: "/poradniki/rozgrzewka-przed-biegiem", label: "Poradnik: rozgrzewka przed biegiem" }],
  "Schłodzenie": [{ href: "/poradniki/regeneracja-po-zawodach", label: "Poradnik: regeneracja po zawodach" }],
  "Sztafeta": [{ href: "/poradniki/sztafeta-jak-zorganizowac", label: "Poradnik: jak zorganizować sztafetę" }],
  "Taper": [{ href: "/poradniki/tapering-przed-maratonem", label: "Poradnik: tapering przed maratonem" }],
  "Tempo docelowe (goal pace)": [{ href: "/poradniki/jaki-czas-zadeklarowac-na-starcie", label: "Poradnik: jaki czas zadeklarować na starcie" }],
  "Tempo średnie i chwilowe": [{ href: "/poradniki/jak-czytac-tempo", label: "Poradnik: jak czytać tempo" }],
  "Time trial (próba czasowa)": [{ href: "/poradniki/proba-czasowa-5-km", label: "Poradnik: próba czasowa na 5 km" }],
  "Tempo rozmowne": [{ href: "/poradniki/tempo-konwersacyjne-test-mowienia", label: "Poradnik: tempo konwersacyjne i test mówienia" }, { href: "/poradniki/jak-wolno-biegac", label: "Poradnik: jak wolno biegać" }],
  "Trail": [{ href: "/poradniki/trasa-biegu-gorskiego", label: "Poradnik: trasa biegu górskiego" }],
  "Trasa pętlowa": [{ href: "/poradniki/jak-zmierzyc-trase-biegowa", label: "Poradnik: jak zmierzyć trasę biegową" }],
  "Ultramaraton": [{ href: "/poradniki/trasa-biegu-gorskiego", label: "Poradnik: trasa biegu górskiego" }],
  "Zbieg": [{ href: "/poradniki/bieganie-pod-gore", label: "Poradnik: bieganie pod górę" }],
  "Biuro zawodów": [{ href: "/poradniki/odbior-pakietu-startowego", label: "Poradnik: odbiór pakietu startowego" }],
  "Depozyt (przechowalnia)": [{ href: "/poradniki/co-zabrac-na-zawody-biegowe", label: "Poradnik: co zabrać na zawody biegowe" }],
  "Amortyzacja buta": [{ href: "/poradniki/koszt-butow-na-kilometr", label: "Poradnik: koszt butów na kilometr" }],
  "Buty z płytą węglową": [{ href: "/poradniki/koszt-butow-na-kilometr", label: "Poradnik: koszt butów na kilometr" }],
  "Opłata startowa": [{ href: "/poradniki/zapisy-na-bieg-krok-po-kroku", label: "Poradnik: zapisy na bieg krok po kroku" }],
  "Przebieg buta": [{ href: "/poradniki/koszt-butow-na-kilometr", label: "Poradnik: koszt butów na kilometr" }],
  "Zegarek biegowy": [{ href: "/poradniki/jaki-zegarek-do-biegania", label: "Poradnik: jaki zegarek do biegania" }],
  "Rekord trasy": [{ href: "/poradniki/jak-czytac-wyniki-zawodow", label: "Poradnik: jak czytać wyniki zawodów" }],
};

export function glossaryRelated(entry: GlossaryTerm): readonly GlossaryRelated[] {
  return GLOSSARY_RELATED[entry.term] ?? [];
}
