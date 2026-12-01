// Długie teksty kalkulatorów (PL), renderowane WYŁĄCZNIE na serwerze: „Jak to liczymy”, „Na co uważać” i FAQ.
// Osobny plik poza słownikiem `pl`, żeby nie trafiały do paczki klienta (#860). Czytaj przez `tc()`
// z `@wydolni/ui-tokens/i18n/content` — tylko w komponentach serwerowych i w testach.
// Akapity rozdziela pusta linia ("\n\n"). Bez nazwy „VDOT” — mówimy „indeks formy”.
export const plCalcContent = {
  calculators: {
    pace: {
      method:
        "Tempo to czas podzielony przez dystans: 50 minut na 10 km daje 5 minut na kilometr. Prędkość to odwrotność tempa — 3600 sekund podzielone przez tempo w sekundach na kilometr daje kilometry na godzinę.\n\nMila ma dokładnie 1,609344 km. Międzyczasy zakładają równe tempo; ostatni wiersz zawsze wypada na mecie, także na nieokrągłym dystansie jak półmaraton (21,0975 km).\n\nSekundy zaokrąglamy dopiero przy wyświetlaniu, więc nie zobaczysz tempa „4:60”.",
      caveats:
        "Równe tempo to założenie. Na trasie z podbiegami albo pod wiatr ten sam wysiłek daje wolniejsze tempo — wtedy przelicz czas kalkulatorem korekty trasy.",
    },
    predict: {
      method:
        "Riegel (1981) zauważył, że czas rośnie z dystansem nieco szybciej niż proporcjonalnie: T₂ = T₁ × (D₂ / D₁)^1,06. To prosta reguła, najlepsza dla dystansów bliskich wynikowi wyjściowemu.\n\nWzór Danielsa–Gilberta (1979) łączy dwie zależności: ile tlenu kosztuje bieg z daną prędkością i jaką część VO₂max da się utrzymać przez dany czas. Z wyniku liczymy indeks formy, a potem szukamy czasu, który na innym dystansie daje ten sam indeks. Liczymy wzorem, nie z tabeli.\n\nPrzedział rozpinamy między obiema metodami. Im dalej od dystansu wyjściowego, tym metody bardziej się rozchodzą — i tym szerszy przedział.",
      caveats:
        "Prognoza zakłada trening pod dany dystans. Bez długich wybiegań i odpowiedniej objętości prognoza maratonu bywa zbyt optymistyczna. Upał, wiatr i trasa z przewyższeniem wydłużają czas.",
    },
    hrZones: {
      method:
        "HRmax: strefy jako procent tętna maksymalnego — easy do 75%, długi 72–80%, drugi zakres 78–85%, próg 86–91%, VO₂max 91–96%.\n\nLTHR (metoda Friela): easy i długi do 89% tętna progowego, drugi zakres 90–94%, próg 95–102%, VO₂max od 103%.\n\nKarvonen: tętno docelowe = spoczynek + % × (HRmax − spoczynek). Strefa 1: 50–60% rezerwy, 2: 60–70%, 3: 70–80%, 4: 80–90%, 5: 90–100%. Uwzględnia tętno spoczynkowe, więc strefy są węższe i bardziej indywidualne niż same procenty HRmax.\n\nBadanie: easy i długi do LT1, drugi zakres od LT1 do początku progu, próg i VO₂max od LT2 jak w metodzie Friela.\n\nGdy podasz kilka wartości, pierwszeństwo ma badanie, potem LTHR, potem HRmax. Strefy, których wybrana metoda nie wyznacza, uzupełniamy z HRmax — w tabeli widać źródło każdej strefy.",
      caveats:
        "Wzory od wieku (220 − wiek, Tanaka) mylą się u pojedynczych osób nawet o kilkanaście uderzeń. Tętno rośnie w upale i ze zmęczeniem, dlatego w easy pilnuj górnej granicy, a akcenty biegaj na tempo.",
    },
    marathon: {
      method:
        "Riegel (1981): T₂ = T₁ × (D₂ / D₁)^1,06 — czas rośnie z dystansem nieco szybciej niż proporcjonalnie. Przy mnożniku 42,195 / 10 km ta reguła bywa zbyt optymistyczna, bo maraton obciąża organizm inaczej niż dziesiątka.\n\nWzór Danielsa–Gilberta (1979) z wyniku liczy indeks formy, a potem szuka czasu, który na dystansie maratonu daje ten sam indeks. Przedział rozpinamy między obiema metodami; im dalej od dystansu wyjściowego, tym jest szerszy.\n\nNajlepszą bazą jest wynik z półmaratonu albo z 10 km z ostatnich tygodni, uzyskany na płaskiej trasie.",
      caveats:
        "To szacunek, nie obietnica ani zalecenie treningowe. Zakłada przygotowanie pod maraton: długie wybiegania i odpowiednią objętość. Bez nich prognoza bywa zbyt optymistyczna. Upał, wiatr, trasa z przewyższeniem i tempo startowe też wydłużają czas.",
    },
    marathonPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans maratonu to 42,195 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez cały maraton. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z Twojego wyniku na krótszym dystansie znajdziesz w kalkulatorze „Prognoza maratonu”.",
    },
    halfPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans półmaratonu to 21,0975 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez cały półmaraton. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    tenPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans to 10 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 10 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    fivePace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans to 5 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 5 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    fiveTarget: {
      method:
        "Tempo = czas [s] ÷ dystans [km], a dystans to 5 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 5 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    tenTarget: {
      method:
        "Tempo = czas [s] ÷ dystans [km], a dystans to 10 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 10 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    halfTarget: {
      method:
        "Tempo = czas [s] ÷ dystans [km], a dystans to 21,0975 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 21,0975 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    marathonTarget: {
      method:
        "Tempo = czas [s] ÷ dystans [km], a dystans to 42,195 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 42,195 km. Upał, trasa z przewyższeniem i zmęczenie na końcówce wydłużają czas. Prognozę z wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    fifteenPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans to 15 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 15 km. Upał, trasa z przewyższeniem i zmęczenie wydłużają czas. Na 15 km biegają zarówno biegacze startujący w biegach ulicznych, jak i przygotowujący się do półmaratonu. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    twentyPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans to 20 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 20 km. Upał, trasa z przewyższeniem i zmęczenie wydłużają czas. Dla długiego wybiegania 20 km to zwykle tempo spokojne, a nie startowe. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    thirtyPace: {
      method:
        "Czas = tempo [s/km] × dystans [km], a dystans to 30 km. Wynik zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „:60”. Międzyczasy zakładają stałe tempo na całej trasie.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: nie mówi, czy utrzymasz takie tempo przez całe 30 km. Upał, trasa z przewyższeniem i zmęczenie wydłużają czas. Prognozę z Twojego wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”.",
    },
    trainingPaces: {
      method:
        "Punktem wyjścia jest tempo na 10 km (T10K). Wynik z 10 km daje je wprost. Wynik z 5 km mnożymy przez 1,04, a z półmaratonu dzielimy przez 1,045. Dystans z testu 30 minut na maksa traktujemy jak T10K (przy stażu poniżej roku dodajemy 3%). Z innych dystansów, np. 3000 m albo maratonu, najpierw liczymy prognozę 10 km wzorem Danielsa–Gilberta.\n\nTempo każdej strefy to T10K pomnożone przez współczynnik z tabeli poniżej. Dla porównania pokazujemy też próg ze wzoru Danielsa–Gilberta (88% indeksu formy).",
      caveats:
        "Tempa są tak aktualne jak wynik, z którego je liczysz — po kilku tygodniach treningu zrób nowy test. W upale, pod wiatr i na podbiegach easy i długi biegaj według tętna, nie tempa.",
    },
    course: {
      method:
        "Korzystamy z kosztu energetycznego biegu pod górę i z góry (Minetti i in., 2002). Przy łagodnych nachyleniach 1 m podbiegu kosztuje tyle co ok. 6 m biegu po płaskim. Zbieg teoretycznie oddaje ok. 5 m, ale w praktyce mniej — przyjmujemy 4,5 m.\n\nKorekta to (podbiegi × 6 − zbiegi × 4,5) metrów płaskiego, przeliczone Twoim tempem z płaskiej trasy.\n\nPrzedział czasu liczymy tym samym wzorem, ale z kosztem podbiegu dla nachylenia: łagodnego (3%: 1 m podbiegu ≈ 5,8 m płaskiego, zbieg oddaje do 4,5 m) i stromego (12%: ≈ 6,8 m płaskiego, zbieg oddaje mniej). Nie znamy profilu trasy, więc pokazujemy oba skraje zamiast jednej liczby.",
      caveats:
        "Model dotyczy łagodnych nachyleń typowych dla tras ulicznych. Na stromych podbiegach (powyżej ok. 10%) i technicznych zbiegach strata będzie większa. Sumę podbiegów weź z profilu trasy organizatora albo z pliku GPX. Przedział nie uwzględnia techniczności ścieżek, nawierzchni, wysokości nad poziomem morza, pogody ani zmęczenia na długim dystansie — na trasach górskich realny czas bywa dłuższy niż prawy kraniec.",
    },
    carbo: {
      method:
        "Dla biegów trwających 90 minut i dłużej przyjmujemy 8–10 g węglowodanów na kilogram masy ciała dziennie przez 1–3 dni przed startem. To ostrożniej niż górna granica z literatury (10–12 g/kg przez 36–48 h), bo tyle jedzenia trudno zmieścić bez kłopotów z żołądkiem.\n\nPrzy krótszym biegu ładowanie nie daje korzyści — dzień przed startem wystarczy 6–7 g/kg, jak przed mocnym treningiem.",
      caveats:
        "Ładowanie to dużo węglowodanów w małej objętości: pieczywo, ryż, makaron, kasza, soki, owoce suszone — przy mniejszej ilości błonnika i tłuszczu. Przetestuj je przed długim treningiem, nie pierwszy raz przed startem. Przy cukrzycy i chorobach przewodu pokarmowego skonsultuj się z lekarzem lub dietetykiem.",
    },
    gels: {
      method:
        "Liczbę żeli wyznacza cel węglowodanów na godzinę pomnożony przez czas biegu i podzielony przez zawartość jednego żelu (w górę). Pierwszy żel nie wcześniej niż w 20. minucie, ostatni najpóźniej 15 minut przed metą, pozostałe w równych odstępach. Kilometr liczymy z równego tempa.\n\nCel 30–60 g/h wystarcza w biegach do ok. 2,5 h; dłużej organizm wytrenowany w przyjmowaniu węglowodanów w trakcie wysiłku może przyjąć do 90 g/h, zwykle z mieszanki glukozy i fruktozy (Jeukendrup, 2014).",
      caveats:
        "Każdy żel i cel na godzinę przetestuj na treningu. Żele popijaj wodą, chyba że są izotoniczne. Punkty odżywcze organizatora mogą przesunąć plan o kilka minut — to nie szkodzi.",
    },
    fitnessIndex: {
      method:
        "Indeks formy to szacowane VO₂max wyliczone z wyniku wzorem Danielsa–Gilberta: z tempa biegu liczymy zapotrzebowanie tlenowe, a z czasu trwania — jaką część możliwości da się utrzymać przez tyle minut. Ten sam indeks na innym dystansie daje równoważny czas. Tempa stref liczymy z tempa 10 km (T10K) wyznaczonego z tego samego wyniku, jak w kalkulatorze „Tempa treningowe”.",
      caveats:
        "Indeks to model, nie pomiar laboratoryjny: zakłada wybieganą bazę i przygotowanie do danego dystansu, a upał, trasa i słaby dzień obniżają wynik. Nazwy „VDOT” używamy tylko opisowo; liczymy własną implementacją opublikowanego wzoru. Wynik nie jest oceną zdrowia.",
    },
    cooper: {
      method:
        "Wzór Coopera: VO2max = (dystans w metrach − 504,9) ÷ 44,73. Test: 12 minut biegu na równym podłożu, najdalej jak się da, po rozgrzewce.",
      caveats:
        "To przybliżenie, nie pomiar laboratoryjny — wynik zależy od pogody, nawierzchni, rozłożenia sił i motywacji. Wynik nie jest oceną zdrowia. Przy chorobach serca lub wątpliwościach co do zdrowia najpierw porozmawiaj z lekarzem.",
    },
    trackLaps: {
      method:
        "Liczba okrążeń to dystans w metrach podzielony przez długość okrążenia, a dystans to liczba okrążeń razy długość okrążenia. Standardowy stadion ma 400 m w pierwszym torze, więc 5 km to 12,5 okrążenia. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "Długość 400 m dotyczy wewnętrznego toru. Biegnąc dalszym torem, pokonasz więcej metrów na okrążenie — na treningu zwykle pilnuj toru 1 lub 2. Półmaraton i maraton mają dokładnie 21,0975 i 42,195 km, więc ostatnie okrążenie bywa ułamkowe.",
    },
    cadence: {
      method:
        "Prędkość w metrach na minutę to 60 000 ÷ tempo w sekundach na kilometr. Długość kroku to prędkość ÷ kadencja, a kadencja to prędkość ÷ długość kroku. Kadencję liczymy w krokach (obie stopy), tak jak podaje zegarek. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To rachunek, nie ocena techniki: nie ma jednej „właściwej” kadencji, a zależy ona od tempa, wzrostu i długości nóg. Zmiany kadencji wprowadzaj stopniowo i obserwuj samopoczucie; przy bólu skonsultuj się ze specjalistą.",
    },
    segments: {
      method:
        "Średnie tempo to łączny czas podzielony przez łączny dystans — to średnia ważona dystansem, a nie średnia arytmetyczna temp. Dlatego 1 km w 4:00 i 9 km w 6:00 daje 5:48/km, a nie 5:00. Czas wpisujesz jako mm:ss lub h:mm:ss. Sekundy zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "Wynik opisuje cały wpisany czas, także przerwy, jeśli je dopiszesz jako osobny odcinek. Pomiar zegarka na krótkich odcinkach bywa przybliżony, więc różnice rzędu kilku sekund na kilometr to zwykle szum.",
    },
    progression: {
      method:
        "Opieramy się na prostych regułach objętości: wzrost o maksymalnie ok. 10% tygodniowo (przy małych kilometrażach do 1 km), po trzech tygodniach wzrostu z rzędu tydzień lżejszy (ok. −20%), a po tygodniu z gwałtownym skokiem — utrzymanie objętości. Po przerwie wejście jest ostrożniejsze: po 1 tygodniu bez biegania wracasz do poprzedniej objętości, po 2–3 do ok. 80%, po 4 i dłużej do ok. 60%. Wyniki zaokrąglamy do 0,1 km tylko przy wyświetlaniu.",
      caveats:
        "To widełki orientacyjne dotyczące objętości, a nie ocena zdrowia ani plan treningowy. Nie znamy Twojego samopoczucia, snu ani intensywności treningów — traktuj wynik jako punkt odniesienia i dostosuj go do siebie.",
    },
    speed: {
      method:
        "Prędkość [km/h] = 3600 ÷ tempo [s/km]. Odwrotnie: tempo [s/km] = 3600 ÷ prędkość [km/h]. Tempo w minutach na milę to tempo na kilometr pomnożone przez 1,609344. Wyniki zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „4:60”.",
      caveats:
        "Przelicznik opisuje stałe tempo. Na bieżni prędkość z wyświetlacza bywa przybliżona, a w terenie tempo zmienia się z nachyleniem i wiatrem — na zegarku patrz na tempo odcinka, nie tylko średnie.",
    },
    milesKm: {
      method:
        "1 mila = 1,609344 km. Dystans w milach to kilometry ÷ 1,609344, a w kilometrach — mile × 1,609344. Tempo na milę to tempo na kilometr pomnożone przez 1,609344 (np. 5:00 min/km to 8:03 min/milę). Wyniki tempa zaokrąglamy do pełnych sekund, więc nigdy nie zobaczysz „4:60”.",
      caveats:
        "Dystanse startowe są zaokrąglane w opisach: półmaraton ma 21,0975 km (13,1 mili), maraton 42,195 km (26,2 mili). Przelicznik opisuje stałe tempo; na zegarku ustaw jednostki zgodnie z trasą.",
    },
    runKcal: {
      method:
        "Wydatek energii ≈ masa ciała [kg] × dystans [km] × 0,9 kcal. Wartość 0,9 kcal na kilogram i kilometr to uśrednione koszty biegu w tempie rekreacyjnym (przybliżenie energii ponad spoczynek, nieco poniżej ok. 1,0 kcal/kg/km z równania biegu w ACSM’s Guidelines for Exercise Testing and Prescription). Wzór nie zależy od tempa, bo na kilometr koszt energetyczny zmienia się u biegacza niewiele.",
      caveats:
        "Wynik to przybliżenie z błędem rzędu kilkunastu procent. To nie jest zalecenie dietetyczne ani cel kaloryczny — nie służy do planowania jedzenia ani odchudzania. Przy wątpliwościach co do żywienia lub zdrowia porozmawiaj z lekarzem albo dietetykiem.",
    },
    taper: {
      method:
        "Taper skraca objętość w ostatnich trzech tygodniach przed głównym startem: ok. 80%, 60% i 40% szczytowego tygodnia (liczone wstecz od startu). Tydzień startu liczymy łącznie ze startem. Wyniki zaokrąglamy do 0,1 km tylko przy wyświetlaniu.",
      caveats:
        "Przy starcie za więcej niż 3 tygodnie taper jeszcze się nie zaczyna. Krótsze starty (5–10 km) zwykle wymagają krótszego taperu — to kalkulator ogólny, który nie zna Twojego stażu ani samopoczucia.",
    },
    annualGoal: {
      method:
        "Dzielimy cel przez liczbę dni w roku (365 lub 366), mnożymy przez 7 — to kilometry na tydzień — i dzielimy przez liczbę biegów. Kamienie milowe to 25, 50, 75 i 100% celu w dniu, w którym osiągnąłbyś je przy równym tempie. Plan na dziś to cel × (dni od początku roku ÷ dni w roku), a potrzebne tygodniowo to pozostałe km podzielone przez pozostałe tygodnie. Wyniki zaokrąglamy do 0,1 km tylko przy wyświetlaniu.",
      caveats:
        "W praktyce nikt nie biega równo co tydzień: urlopy, choroby i przerwy są normalne. Traktuj plan jako punkt odniesienia, a nie zobowiązanie, i stopniowo zwiększaj objętość treningu, szczególnie jeśli cel jest wyraźnie większy niż dotychczasowy.",
    },
    midRace: {
      method:
        "Plan to równe tempo: cel podzielony przez dystans. Różnica to Twój czas minus czas planu w tym punkcie. Tempo do mety to czas, który zostaje do celu, podzielony przez pozostałe kilometry. Scenariusz A zakłada utrzymanie dotychczasowego tempa, B — prognozę wzorem Riegela z dotychczasowego odcinka (uwzględnia zmęczenie, nigdy nie jest szybsza niż A), C — cel z planu.",
      caveats:
        "Wzór nie zna profilu trasy, pogody, odżywiania ani samopoczucia. Zegarek GPS bywa niedokładny, zwłaszcza w tunelach i między wysokimi budynkami. Wyniki zaokrąglamy do sekundy tylko przy wyświetlaniu.",
    },
    treadmill: {
      method:
        "Korzystamy z kosztu energetycznego biegu w zależności od nachylenia (Minetti i in., 2002). Zakładamy ten sam wysiłek metaboliczny: prędkość po płaskim to prędkość na bieżni pomnożona przez stosunek kosztu biegu na danym nachyleniu do kosztu na płaskim. Zakres to nachylenie 0–15% i prędkość 6–25 km/h. Tempo zaokrąglamy do pełnej sekundy tylko przy wyświetlaniu.",
      caveats:
        "To przybliżenie „takiego samego wysiłku”, nie plan treningowy ani porada zdrowotna. Bieżnia bez nachylenia nie uwzględnia oporu powietrza (ok. 1% nachylenia daje zbliżony wysiłek do biegu na dworze), a wyświetlacze bieżni bywają niedokładne. Słuchaj organizmu, nie tylko liczb.",
    },
    slopePace: {
      method:
        "Korzystamy z kosztu energetycznego biegu w zależności od nachylenia (Minetti i in., 2002). Zakładamy ten sam wysiłek metaboliczny: tempo na nachyleniu to tempo po płaskim pomnożone przez stosunek kosztu biegu na danym nachyleniu do kosztu na płaskim. Zakres to nachylenie od -30 do 30% i tempo od 2:00 do 15:00 min/km. Tempo zaokrąglamy do pełnej sekundy tylko przy wyświetlaniu.",
      caveats:
        "To przybliżenie „takiego samego wysiłku”, nie plan treningowy ani porada zdrowotna. Model nie uwzględnia nawierzchni, techniki zbiegu, zmęczenia mięśni na długich dystansach ani wysokości nad poziomem morza; na stromych zbiegach i technicznym terenie realne tempo bywa wolniejsze. Na długich biegach górskich i ultra tempo zwykle ustala samopoczucie, nie liczby.",
    },
    kmEffort: {
      method:
        "Km-effort to zwyczajowa reguła biegów górskich: dystans w kilometrach plus przewyższenie w górę podzielone przez 100. Trasa 50 km z 2500 m D+ to 75 km-effort. Tempo na km-effort to czas podzielony przez km-effort; pozwala porównać wyniki na trasach o różnym profilu. Wyniki pokazujemy z zaokrągleniem do sekundy tylko przy wyświetlaniu.",
      caveats:
        "To szybka orientacja, nie prognoza czasu, plan treningowy ani porada zdrowotna. Reguła nie uwzględnia zbiegów, nawierzchni, techniczności terenu, wysokości nad poziomem morza, pogody ani zmęczenia na długim dystansie. Na ultra zwykle decyduje samopoczucie i zapas sił, nie liczby.",
    },
    cutoff: {
      method:
        "Km-effort do punktu to dystans plus przewyższenie w górę podzielone przez 100. Wymagane tempo to limit czasu podzielony przez dystans, a wymagane tempo na km-effort to limit podzielony przez km-effort. Z Twoim tempem na km-effort szacowany czas to km-effort razy to tempo plus postoje na punktach, a zapas to limit minus szacowany czas. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To orientacyjna kalkulacja, nie prognoza, plan treningowy ani porada zdrowotna. Reguła km-effort nie uwzględnia zbiegów, nawierzchni, wysokości, pogody ani zmęczenia, które na długim dystansie zwykle zwalnia tempo; postoje na punktach wpiszesz sam. Limity i trasę zawsze sprawdź w regulaminie biegu; nie ryzykuj zdrowiem, by zmieścić się w limicie.",
    },
    aidSplits: {
      method:
        "Km-effort odcinka to jego długość w kilometrach plus przewyższenie w górę podzielone przez 100. Czas docelowy dzielimy między odcinki proporcjonalnie do ich km-effort, a czas na punkcie to suma czasów odcinków od startu. Tempo odcinka to jego czas podzielony przez długość. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To orientacyjny podział czasu, nie prognoza, plan treningowy ani porada zdrowotna. Reguła km-effort nie uwzględnia zbiegów, nawierzchni, wysokości, pogody, postojów na punktach ani zmęczenia, które na długim dystansie zwykle zwalnia tempo w drugiej połowie. Na ultra zwykle decyduje samopoczucie i zapas sił, nie liczby.",
    },
    shoeMileage: {
      method:
        "Zostało = limit minus dotychczasowy przebieg. Tygodnie = zostało ÷ kilometry tygodniowo, a data to dzisiejszy dzień (strefa Europe/Warsaw) plus tyle dni, zaokrąglone w górę. Zakładamy stały tygodniowy kilometraż i nie uwzględniamy przerw.",
      caveats:
        "To orientacyjne wyliczenie, nie ocena stanu butów ani porada zdrowotna. Limit w km jest przybliżony: 600–700 km to często podawany zakres, ale zależy od modelu buta, nawierzchni, masy ciała i stylu biegu, więc o wymianie decyduje Twoja ocena butów, nie sama liczba.",
    },
    handicap: {
      method:
        "Czas na dystansie to tempo × dystans. Przy wspólnej mecie szybsza osoba startuje później o dystans × (tempo wolniejszej − tempo szybszej). W trybie spotkania obie osoby startują jednocześnie z dwóch końców trasy i biegną ku sobie; odległości dzielimy proporcjonalnie do prędkości (1 / tempo). Wyniki zaokrąglamy dopiero przy wyświetlaniu.",
      caveats:
        "To rachunek przy stałych tempach — nie uwzględnia podbiegów, zmęczenia ani zatrzymań, a tempo „na wspólnym biegu” bywa inne niż w pojedynkę. Wpisujesz tylko tempa i dystans, bez imion i danych zdrowotnych. To nie porada treningowa.",
    },
    daylight: {
      method:
        "Godziny liczymy z położenia Słońca (uproszczony algorytm NOAA) dla współrzędnych wybranego miasta. Wschód i zachód to chwile, gdy górna krawędź tarczy Słońca jest na horyzoncie (z poprawką na refrakcję), a koniec zmierzchu cywilnego — gdy Słońce jest 6° pod horyzontem. Czas lokalny to Europe/Warsaw z regułą zmiany czasu UE. Nie pytamy o Twoją lokalizację.",
      caveats:
        "To orientacyjne godziny z dokładnością do kilku minut, nie prognoza pogody. Zachmurzenie, zabudowa, las i wzgórza skracają dzień, a miasta leżące kilkadziesiąt kilometrów od wybranego mają godziny przesunięte o kilka minut. Na trasach poza oświetleniem zadbaj o czołówkę i odblaski.",
    },
    monthChallenge: {
      method:
        "Liczba biegów to biegi w tygodniu razy dni miesiąca podzielone przez 7, zaokrąglone. Kilometry na bieg to cel podzielony przez liczbę biegów, a tygodnie to kalendarzowe tygodnie (poniedziałek–niedziela) przycięte do miesiąca; biegi rozdzielamy na nie proporcjonalnie do liczby dni. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To rachunek informacyjny, nie plan treningowy ani porada zdrowotna. Kilometry rozkładamy równo, a w praktyce liczy się to, co jest dla Ciebie realne — zwykle rozsądnie jest zwiększać kilometraż stopniowo, a nie nagle. Dni wolne i słabsze tygodnie wpisz w mniejszej liczbie biegów.",
    },
    verticalSpeed: {
      method:
        "Prędkość pionowa to przewyższenie w górę podzielone przez czas, przeliczone na godzinę: 600 m w 1 godzinę to 600 m/h. Czas na 1000 m D+ to 1000 podzielone przez tę prędkość. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To orientacyjna miara, nie prognoza czasu, plan treningowy ani porada zdrowotna. Nie uwzględnia nachylenia, nawierzchni, wysokości nad poziomem morza, pogody ani zmęczenia. Na długich biegach górskich tempo na podbiegach zwykle ustala samopoczucie, nie liczby.",
    },
    netTime: {
      method:
        "Czas netto = czas brutto − opóźnienie przekroczenia linii startu. Brutto liczy się od sygnału startu, netto od chwili, gdy zawodnik przekroczy matę pomiarową na starcie. Tempo to czas netto podzielony przez dystans. Wyniki zaokrąglamy tylko przy wyświetlaniu.",
      caveats:
        "To proste odejmowanie, nie prognoza ani porada treningowa. O tym, który czas jest oficjalny (netto czy brutto), decyduje regulamin biegu; sprawdź go przed startem. Opóźnienie odczytasz z wyników lub z pomiaru chipowego, jeśli organizator go podaje.",
    },
    shortPace: {
      method:
        "Tempo [s/km] = czas [s] ÷ dystans [km]; czas = tempo × dystans. Mila to 1,609344 km. Zakładamy stałe tempo na całym dystansie, a wyniki zaokrąglamy dopiero przy wyświetlaniu, więc nigdy nie zobaczysz „:60”.",
      caveats:
        "To rachunek przy stałym tempie, nie prognoza formy: tempo na 1000 m jest zwykle szybsze niż na 3 km, więc nie przenoś go na dłuższy dystans. Prognozę z wyniku na innym dystansie znajdziesz w kalkulatorze „Prognoza wyniku”. To nie porada treningowa ani zdrowotna.",
    },
    naismith: {
      method:
        "Reguła Naismitha (William Naismith, 1892) to klasyczny sposób szacowania czasu wędrówki w górach: dystans podzielony przez prędkość marszu (zwykle 5 km/h) plus jedna godzina na każde 600 m podejścia. Wynik to suma obu części; zaokrąglamy go tylko przy wyświetlaniu. Przy własnej prędkości marszu zmieniamy tylko pierwszą część.",
      caveats:
        "To orientacyjna kalkulacja, nie prognoza, plan treningowy ani porada zdrowotna. Reguła nie uwzględnia zejść, technicznego terenu, śniegu, plecaka, wysokości nad poziomem morza, pogody ani zmęczenia. W biegu górskim posłuży do oszacowania odcinków, które i tak przechodzi się marszem; limity i trasę sprawdź w regulaminie.",
    },
    outfit: {
      method:
        "Odczuwalną temperaturę liczymy indeksem wiatrochłonnym (Environment Canada / US NWS, 2001) dla temperatury do 10 °C i wiatru od 5 km/h; w cieple albo bez wiatru odczuwalna równa się rzeczywistej. Podczas biegu ciało wytwarza ciepło, więc ubiór dobieramy do temperatury odczuwalnej plus 10 °C — to zasada popularna wśród trenerów, a nie pomiar. Deszcz nie zmienia progów, dodaje lekką kurtkę i czapkę z daszkiem.",
      caveats:
        "To podpowiedź dla zdrowych dorosłych na zwykły, spokojny bieg do godziny. Nie ostrzega o upale ani mrozie i nie jest poradą zdrowotną. Każdy marznie inaczej: zacznij odrobinę chłodniej niż komfortowo i dostosuj do siebie. Przy silnym mrozie, burzy lub gołoledzi rozważ bieg w domu.",
    },
    stopsPace: {
      method:
        "Czas w ruchu to czas celu minus suma postojów (liczba × średnia długość). Tempo w ruchu to czas w ruchu ÷ dystans, a różnica względem tempa celu (cel ÷ dystans) pokazuje, ile sekund na kilometr trzeba odrobić.",
      caveats:
        "To rachunek przy stałym tempie w ruchu: nie uwzględnia rozpędzania po postoju ani zmęczenia. Wpisujesz tylko dystans, czasy i liczbę postojów, bez danych osobowych. To nie jest porada treningowa ani zdrowotna.",
    },
    runWalkPace: {
      method:
        "Dystans odcinka to czas ÷ tempo. Cykl bieg + marsz to suma dystansów, a średnie tempo to łączny czas cyklu ÷ jego łączny dystans (ważone czasem, nie zwykła średnia temp). Czas na dystansie liczymy z pełnych cykli i niepełnego ostatniego: zawsze zaczynasz od biegu.",
      caveats:
        "To rachunek przy stałych tempach: nie uwzględnia zmęczenia, podbiegów, rozpędzania po marszu ani postojów. Wpisujesz tylko tempa i czasy odcinków, bez danych osobowych. To nie jest porada treningowa ani zdrowotna.",
    },
    watchPace: {
      method:
        "Dystans na zegarku to oficjalny dystans powiększony o nadwyżkę w procentach. Tempo na zegarku to czas celu ÷ dystans na zegarku, więc jest szybsze niż oficjalne tempo celu o tyle samo procent.",
      caveats:
        "Nadwyżka zależy od trasy, zabudowy, zakrętów i zegarka, a w trakcie biegu zmienia się. To przybliżenie do ustawienia oczekiwań, nie pomiar. Wpisujesz tylko dystans, czas i procent, bez danych osobowych. To nie jest porada treningowa.",
    },
    stepsDistance: {
      method:
        "Dystans to liczba kroków razy długość kroku (kroki liczymy tak jak zegarek, obie stopy). Odwrotnie: liczba kroków to dystans podzielony przez długość kroku, zaokrąglona do całości.",
      caveats:
        "Długość kroku zmienia się z tempem, nachyleniem i zmęczeniem, więc wynik jest przybliżeniem. Wpisujesz tylko liczby, bez danych osobowych, i niczego nie zapisujemy. To nie jest porada treningowa ani zdrowotna.",
    },
    runCommute: {
      method:
        "Dzień biegania do pracy to droga tam i z powrotem, czyli dwa razy dystans w jedną stronę. Kilometry w tygodniu to ten dystans razy liczba dni, a w roku razy liczba tygodni. Czas to kilometry razy średnie tempo.",
      caveats:
        "To rachunek przy stałym tempie: nie uwzględnia świateł, plecaka, przebierania się ani pogody. Wpisujesz tylko liczby, bez danych osobowych. To nie jest plan treningowy ani porada zdrowotna.",
    },
    intervalSession: {
      method:
        "Dystans szybkich odcinków to powtórzenia × długość odcinka. Czas pracy to ten dystans razy tempo. Przerw jest o jedną mniej niż odcinków (po ostatnim odcinku nie ma przerwy), więc ich suma to (powtórzenia − 1) × przerwa. Czas serii to praca plus przerwy; stosunek pracy do przerwy to czas pracy ÷ czas przerw.",
      caveats:
        "To rachunek przy stałym tempie każdego odcinka i stałej przerwie: nie obejmuje rozgrzewki, schłodzenia ani dystansu przebiegniętego w przerwach. Wpisujesz tylko liczby, bez danych osobowych. To nie jest plan treningowy ani porada zdrowotna.",
    },
    intensitySplit: {
      method:
        "Kilometry mocne to kilometry w tygodniu razy wybrany udział w procentach, a spokojne to reszta. Dystans jednej mocnej jednostki to kilometry mocne podzielone przez liczbę mocnych jednostek.",
      caveats:
        "Reguła 80/20 to popularna zasada orientacyjna, nie wymóg: początkujący często biegają prawie wszystko spokojnie. Kalkulator dzieli same kilometry, nie ocenia tempa ani wysiłku. Wpisujesz tylko liczby, bez danych osobowych. To nie jest plan treningowy ani porada zdrowotna.",
    },
    shoeCost: {
      method:
        "Koszt kilometra to cena podzielona przez spodziewany przebieg pary. Koszt biegu na 10 km to dziesięć kilometrów razy ta stawka. Tygodnie życia pary to przebieg podzielony przez kilometry w tygodniu, a wydatek roczny to liczba par zużytych w 52 tygodnie razy cena.",
      caveats:
        "Przebieg pary to Twoje założenie: zależy od modelu, wagi, nawierzchni i stylu biegu, więc traktuj wynik orientacyjnie. Nie liczymy skarpet, wkładek ani wyprzedaży. Wpisujesz tylko liczby, bez danych osobowych. To nie jest porada zakupowa ani zdrowotna.",
    },
    distanceGoal: {
      method:
        "Zostało do przebiegnięcia to cel minus dotychczasowy przebieg. Tygodnie to ta różnica podzielona przez kilometry w tygodniu, zaokrąglona w górę (ostatni tydzień może być krótszy). Procent to dotychczasowy przebieg podzielony przez cel.",
      caveats:
        "To rachunek przy stałym tygodniowym dystansie: nie uwzględnia przerw, urlopu ani zwiększania obciążenia. Wpisujesz tylko liczby, bez danych osobowych. To nie jest plan treningowy ani porada zdrowotna.",
    },
    altitudePace: {
      method:
        "Przyjmujemy uproszczony model: do 600 m n.p.m. tempo się nie zmienia, a powyżej każde 100 m spowalnia je o 0,35 %. To daje około 5 % na 2000 m i 8 % na 3000 m dla biegacza nieprzystosowanego do wysokości. Tempo na wysokości to planowane tempo razy ten współczynnik.",
      caveats:
        "To szacunek, nie pomiar: realny wpływ zależy od osoby, aklimatyzacji, dystansu i dnia. Kalkulator liczy wyłącznie tempo i nie mówi nic o zdrowiu ani o tym, jak przygotować się do pobytu w górach. Wpisujesz same liczby, bez danych osobowych.",
    },
    raceBudget: {
      method:
        "Koszt startu to suma wpisowego, dojazdu, noclegu i dodatków. Koszt kilometra to ta suma podzielona przez dystans biegu. Udział wpisowego to wpisowe podzielone przez całość, a suma na sezon to koszt jednego startu razy liczba takich startów.",
      caveats:
        "Liczymy tylko to, co wpiszesz: ceny zmieniają się z terminem zapisów, a kwoty z dojazdu zależą od trasy i liczby osób w aucie. Nie uwzględniamy stroju, butów ani opłat za zmianę pakietu. Wpisujesz same liczby, bez danych osobowych. To zwykły rachunek, nie rada, w którym biegu startować.",
    },
    mile1500: {
      method:
        "Mila to 1609,344 m, a 1500 m to 0,932 jej długości. Czas na drugim dystansie to czas pierwszego razy stosunek dystansów, czyli przy tym samym tempie. Wspólne tempo to czas mili podzielony przez 1,609344 km.",
      caveats:
        "To zwykła proporcja, nie prognoza: dłuższy dystans męczy bardziej, więc na zawodach realne czasy różnią się od przelicznika. Wpisujesz same liczby, bez danych osobowych.",
    },
    splitBalance: {
      method:
        "Tempo połowy to jej czas podzielony przez połowę dystansu. Różnica to czas drugiej połowy minus czas pierwszej, a w procentach jej udział w czasie pierwszej. Podział uznajemy za równy, gdy różnica nie przekracza 0,5 % czasu pierwszej połowy; poniżej tej granicy to ujemny, powyżej dodatni.",
      caveats:
        "Połowę liczymy według dystansu, nie według czasu, więc czasy weź z punktu w połowie trasy. Pagórki, wiatr i zatrzymania zmieniają połówki niezależnie od taktyki. Wpisujesz same liczby, bez danych osobowych. To porównanie, nie ocena biegu.",
    },
    longRunShare: {
      method:
        "Udział to długość długiego biegu podzielona przez kilometry całego tygodnia, razy sto. Pasmo 25–35 % to często przywoływana orientacja, nie przepis: pokazujemy, ile kilometrów miałby długi bieg, gdyby zajmował 25 i 35 % Twojego tygodnia.",
      caveats:
        "To tylko rachunek na liczbach, które wpiszesz. Nie ocenia, czy bieg jest dla Ciebie odpowiedni, bo nie zna Twojego zdrowia ani doświadczenia. Przy małym kilometrażu udział jednego biegu z natury wychodzi wysoki. Wpisujesz same liczby, bez danych osobowych.",
    },
    loopLaps: {
      method:
        "Liczba pętli to dystans docelowy podzielony przez długość pętli. Zaokrąglona w górę mówi, ile okrążeń trzeba, żeby dobiec do celu, a w dół, ile pełnych okrążeń mieści się bez jego przekroczenia. Dystans to liczba pętli razy długość pętli, a przekroczenie to różnica względem celu.",
      caveats:
        "Długość pętli wpisujesz sam: sprawdź ją na zegarku albo w mapie, bo ścieżki parkowe i bieżnie bywają inne niż w opisie. Nie uwzględniamy startu poza pętlą ani dobiegu do niej. Wpisujesz same liczby, bez danych osobowych.",
    },
    weeklyVolume: {
      method:
        "Czas w tygodniu to kilometry razy średnie tempo. Dystans i czas jednego biegu to wartości tygodniowe podzielone przez liczbę biegów. Sumy roczne to wartości tygodniowe razy 52, bez przerw na urlop czy kontuzje.",
      caveats:
        "To rachunek przy stałym średnim tempie i równych biegach: w praktyce długi bieg bywa dłuższy, a rozbieganie wolniejsze. Wpisujesz tylko liczby, bez danych osobowych. To nie jest plan treningowy ani porada zdrowotna.",
    },
    personalExponent: {
      method:
        "Wzór Riegela przewiduje czas na innym dystansie jako T2 = T1 × (D2/D1)^k, zwykle z k = 1,06. Z dwóch Twoich wyników odwracamy go: k = ln(T2/T1) / ln(D2/D1). Wykładnik poniżej 1,04 oznacza wolniejsze „siadanie” tempa na dłuższych dystansach, powyżej 1,08 — szybsze. Prognozy liczymy od dłuższego z dwóch wyników.",
      caveats:
        "To orientacyjna zależność z dwóch punktów: zależy od formy w dniach obu startów, trasy i pogody, a nie ocenia zdrowia ani nie jest planem treningowym. Wpisujesz tylko liczby, bez danych osobowych, i niczego nie zapisujemy.",
    },
    paceGain: {
      method:
        "Czas na dystansie to tempo razy dystans. Zysk to zmiana tempa (s/km) razy dystans: 10 s/km na maratonie to ok. 7 minut. Dystanse: 5 km, 10 km, półmaraton 21,0975 km i maraton 42,195 km.",
      caveats:
        "To rachunek przy stałym tempie: pokazuje, ile dałaby zmiana tempa, nie czy da się ją utrzymać. Nie prognozuje formy ani nie jest planem treningowym. Wpisujesz tylko liczby, bez danych osobowych. To nie jest porada treningowa ani zdrowotna.",
    },
    trackSplits: {
      method:
        "Czas odcinka to tempo (sekundy na kilometr) razy dystans odcinka w kilometrach, np. 400 m to 0,4 km. Wyniki podajemy w pełnych sekundach.",
      caveats:
        "To czasy przy stałym tempie: nie uwzględniają rozbiegu, zmęczenia ani toru (bieg po zewnętrznym torze jest dłuższy). Wpisujesz tylko tempo, bez danych osobowych. To nie jest porada treningowa ani zdrowotna.",
    },
    wind: {
      method:
        "Model fizyczny: moc biegu to koszt biegu w ciszy (ok. 1 kcal na kg i km) plus dodatkowy opór powietrza, który rośnie z kwadratem prędkości względem powietrza (sylwetka biegacza, CdA ok. 0,24 m², sprawność mięśni 25%). Z kąta i prędkości wiatru bierzemy składową wzdłuż trasy, a tempo po korekcie to takie, przy którym moc jest równa mocy z planu w ciszy. Wiatr w plecy liczymy z połową składowej, bo pomaga mniej, niż wiatr w twarz przeszkadza. Założenia: masa 70 kg, wiatr jednakowy na całej trasie.",
      caveats:
        "To szacunek, nie pomiar: nie uwzględnia osłon terenu, porywów, zmian kierunku ani drafting za innymi biegaczami. Przy trasie tam i z powrotem wiatr w plecy nie odrabia strat z wiatru w twarz, więc w sumie bywa wolniej. Wynik dotyczy tylko tempa; nie jest poradą zdrowotną ani oceną bezpieczeństwa biegu w silnym wietrze.",
    },
    heat: {
      method:
        "Reguła trenerska „temperatura plus punkt rosy”: obie wartości w °F sumujemy, a spowolnienie rośnie z sumy — od 0% poniżej 100, przez 3% przy 140, do 12% przy 190 (między punktami liczymy liniowo). Punkt rosy liczymy z temperatury i wilgotności wzorem Magnusa. To popularna reguła praktyczna, nie wynik badania na konkretnej osobie.",
      caveats:
        "To szacunek tempa dla zdrowego, zaaklimatyzowanego biegacza, nie porada zdrowotna. Nie podpowiada nawodnienia ani tego, czy w danych warunkach biegać; słońce, wiatr i zmęczenie zmieniają odczucia. Jeśli czujesz się źle, zwolnij lub przerwij bieg.",
    },
    pbGap: {
      method:
        "Różnica to życiówka minus cel. Dzielimy ją przez dystans, żeby zobaczyć, o ile szybciej trzeba przebiec każdy kilometr. Indeks formy liczymy wzorem Danielsa–Gilberta dla obu czasów — różnica pokazuje, o ile musi wzrosnąć wydolność.",
      caveats:
        "Nie podajemy, w ile tygodni cel jest realny — to zależy od stażu, objętości i zdrowia. Im dłużej trenujesz, tym trudniej o każdą sekundę.",
    },
  },
  faq: {
    tenPace: {
      q1: "Jaki czas na 10 km daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 10. Tempo 5:00 min/km daje 50:00. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 55 minutach na 10 km?",
      a2: "Żeby zmieścić się w 55 minutach, potrzeba średnio 5:30 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    fivePace: {
      q1: "Jaki czas na 5 km daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 5. Tempo 5:00 min/km daje 25:00. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 25 minutach na 5 km?",
      a2: "Żeby zmieścić się w 25 minutach, potrzeba średnio 5:00 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    fiveTarget: {
      q1: "Jakie tempo na 5 km daje czas 25:00?",
      a1: "Podziel czas przez 5: 25:00 to średnio 5:00 min/km. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 22:30 na 5 km?",
      a2: "Żeby zmieścić się w 22:30, potrzeba średnio 4:30 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    tenTarget: {
      q1: "Jakie tempo na 10 km daje czas 50:00?",
      a1: "Podziel czas przez 10: 50:00 to średnio 5:00 min/km. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 55:00 na 10 km?",
      a2: "Żeby zmieścić się w 55:00, potrzeba średnio 5:30 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    halfTarget: {
      q1: "Jakie tempo na półmaraton daje czas 1:45:00?",
      a1: "Podziel czas przez 21,0975 km: 1:45:00 to średnio 4:59 min/km. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 1:50:00 na półmaraton?",
      a2: "Żeby zmieścić się w 1:50:00, potrzeba średnio 5:13 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    marathonTarget: {
      q1: "Jakie tempo na maraton daje czas 4:00:00?",
      a1: "Podziel czas przez 42,195 km: 4:00:00 to średnio 5:41 min/km. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 4:30:00 na maraton?",
      a2: "Żeby zmieścić się w 4:30:00, potrzeba średnio 6:24 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    fifteenPace: {
      q1: "Jaki czas na 15 km daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 15. Tempo 5:00 min/km daje 1:15:00. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 1:30:00 na 15 km?",
      a2: "Żeby zmieścić się w 1:30:00, potrzeba średnio 6:00 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    twentyPace: {
      q1: "Jaki czas na 20 km daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 20. Tempo 5:00 min/km daje 1:40:00. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 1:40:00 na 20 km?",
      a2: "Żeby zmieścić się w 1:40:00, potrzeba średnio 5:00 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    thirtyPace: {
      q1: "Jaki czas na 30 km daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 30. Tempo 5:00 min/km daje 2:30:00. Kalkulator liczy to dokładnie i dodaje międzyczasy.",
      q2: "Jakie tempo trzeba utrzymać, żeby zmieścić się w 3 godzinach na 30 km?",
      a2: "Żeby zmieścić się w 3 godzinach, potrzeba średnio 6:00 min/km.",
      q3: "Czy tempo z kalkulatora uwzględnia podbiegi i pogodę?",
      a3: "Nie. To tempo średnie na płaskiej trasie; na pagórkach lub w upale utrzymanie takiego tempa bywa trudniejsze.",
    },
    fitnessIndex: {
      q1: "Czym jest indeks formy (VDOT)?",
      a1: "To jedna liczba opisująca Twoją aktualną formę na podstawie wyniku z zawodów. Z niej wyliczamy równoważne czasy na innych dystansach i tempa treningowe.",
      q2: "Z jakiego wyniku liczyć indeks?",
      a2: "Z niedawnego startu lub testu biegniętego na pełnych możliwościach, najlepiej na dystansie od 5 km do półmaratonu.",
      q3: "Czy indeks formy to ocena zdrowia lub wydolności?",
      a3: "Nie. To orientacyjny wskaźnik sportowy z wyniku biegowego, nie badanie ani porada medyczna.",
    },
    progression: {
      q1: "Ile można zwiększyć kilometraż w kolejnym tygodniu?",
      a1: "Często przyjmuje się wzrost nieprzekraczający około 10% względem ostatnich tygodni. To ogólna wskazówka, nie reguła dla każdego.",
      q2: "Dlaczego kalkulator podaje widełki, a nie jedną liczbę?",
      a2: "Bo tydzień zależy od samopoczucia, snu i pracy. Widełki pokazują, kiedy dołożyć, utrzymać albo odpuścić.",
      q3: "Czy to plan treningowy?",
      a3: "Nie. To orientacyjne widełki na podstawie ostatnich czterech tygodni; przy bólu lub przemęczeniu skonsultuj się z trenerem lub lekarzem.",
    },
    taper: {
      q1: "Co to jest taper?",
      a1: "To zmniejszenie objętości treningu w ostatnich tygodniach przed głównym startem, żeby dojść do niego wypoczętym.",
      q2: "Ile kilometrów biegać w taperze?",
      a2: "Orientacyjnie około 80%, 60% i 40% szczytowego tygodnia w kolejnych trzech tygodniach przed startem. Intensywność zwykle zostaje, maleje objętość.",
      q3: "Czy taper jest taki sam przed każdym dystansem?",
      a3: "Nie. Przed krótszymi startami wystarcza zwykle krótszy taper. Kalkulator jest ogólny i nie zna Twojego stażu ani samopoczucia.",
    },
    annualGoal: {
      q1: "Jak rozpisać roczny cel kilometrów na tygodnie?",
      a1: "Podziel cel przez 52 tygodnie. Cel 1000 km daje około 19 km na tydzień; kalkulator liczy też km na jeden bieg.",
      q2: "Skąd wiem, czy jestem przed planem?",
      a2: "Kalkulator porównuje przebiegnięte dotąd kilometry z tym, ile powinno być o tej porze roku przy równym tempie realizacji celu.",
      q3: "Co jeśli tydzień wypadnie słabiej?",
      a3: "Nic się nie dzieje. Pozostałe tygodnie można lekko zwiększyć, ale bez gwałtownych skoków kilometrażu.",
    },
    midRace: {
      q1: "Do czego służy kalkulator „na trasie”?",
      a1: "Podajesz cel, dystans i czas w punkcie pomiaru, a kalkulator pokazuje różnicę wobec planu i tempo potrzebne do mety.",
      q2: "Co to jest cel B?",
      a2: "To realistyczny wynik, jeśli plan A się oddala: czas liczony z tempa, które da się jeszcze utrzymać do mety.",
      q3: "Czy mam gonić stratę na trasie?",
      a3: "Zwykle nie za wszelką cenę. Zbyt szybkie nadrabianie często kończy się osłabnięciem; decyzja zależy od samopoczucia i trasy.",
    },
    treadmill: {
      q1: "Jak przeliczyć nachylenie bieżni na tempo po płaskim?",
      a1: "Wpisz prędkość lub tempo i nachylenie w procentach. Kalkulator poda równoważne tempo na płaskiej trasie.",
      q2: "Czy 1% nachylenia imituje bieg na dworze?",
      a2: "Często przyjmuje się, że niewielkie nachylenie około 1% rekompensuje brak oporu powietrza na bieżni. To przybliżenie.",
      q3: "Czy wynik jest dokładny?",
      a3: "To szacunek. Rzeczywisty koszt wysiłku zależy od techniki, bieżni i Twojej budowy.",
    },
    slopePace: {
      q1: "Jak policzyć tempo na podbiegu?",
      a1: "Wpisz tempo, które trzymasz po płaskim, i nachylenie w procentach. Kalkulator poda tempo na podbiegu przy takim samym wysiłku.",
      q2: "Dlaczego na podbiegu nie da się utrzymać tempa z płaskiego?",
      a2: "Bieg pod górę kosztuje więcej energii na każdy metr. Żeby wysiłek został ten sam, tempo musi być wolniejsze — na 10% nachylenia tempo wychodzi wolniejsze o około dwie trzecie (np. 6:00 → ok. 10:00).",
      q3: "Czy zbieg zawsze jest szybszy?",
      a3: "Łagodny zbieg (kilka procent) przyspiesza, ale na stromych zbiegach rośnie obciążenie mięśni, więc tempo trzeba ograniczać. Model tego nie uwzględnia.",
    },
    kmEffort: {
      q1: "Co to jest km-effort?",
      a1: "To dystans powiększony o przewyższenie: każde 100 m podbiegu liczymy jak dodatkowy kilometr. Trasa 50 km z 2500 m D+ ma 75 km-effort.",
      q2: "Do czego służy km-effort?",
      a2: "Do porównania trudności tras o różnym profilu i do orientacyjnego oceniania tempa na trasach górskich.",
      q3: "Czy km-effort przewidzi mój czas?",
      a3: "Nie dokładnie. To reguła przybliżona: nie uwzględnia zbiegów, terenu ani zmęczenia. Czas na trasie z przewyższeniem policzysz też w kalkulatorze korekty trasy.",
    },
    cutoff: {
      q1: "Jak policzyć, czy zdążę na punkt kontrolny?",
      a1: "Wpisz dystans i D+ do punktu oraz limit czasu. Dostaniesz wymagane średnie tempo; z własnym tempem na km-effort zobaczysz też zapas lub brak minut.",
      q2: "Skąd wziąć swoje tempo na km-effort?",
      a2: "Z kalkulatora km-effort: wpisz dystans, przewyższenie i czas swojego dłuższego biegu w górach.",
      q3: "Czy zapas jest pewny?",
      a3: "Nie. To przybliżenie bez zbiegów, postojów na punktach i zmęczenia; zostaw sobie margines i sprawdź limity w regulaminie biegu.",
    },
    aidSplits: {
      q1: "Jak liczymy czas na punktach?",
      a1: "Dzielimy Twój czas docelowy między odcinki proporcjonalnie do km-effort, czyli km plus D+/100. Odcinki z podbiegiem dostają więcej czasu.",
      q2: "Skąd wziąć km i D+ punktów?",
      a2: "Z regulaminu lub strony biegu (profil trasy z punktami żywieniowymi) albo z pliku trasy w zegarku. Wpisujesz wartości narastająco od startu.",
      q3: "Czy plan jest dokładny?",
      a3: "Nie. To przybliżenie bez zbiegów, postojów na punktach i zmęczenia; traktuj je jak orientację i dopasuj do samopoczucia.",
    },
    shoeMileage: {
      q1: "Po ilu kilometrach wymienić buty biegowe?",
      a1: "Często podaje się zakres 600–700 km, ale to tylko przybliżenie. Zależy od modelu buta, nawierzchni, masy ciała i stylu biegu, więc kalkulator pozwala wpisać własny limit.",
      q2: "Czy kalkulator ocenia, czy moje buty są zużyte?",
      a2: "Nie. Liczy wyłącznie kilometry i datę. Stan butów oceniasz sam, patrząc na podeszwę, amortyzację i dopasowanie.",
      q3: "Czy kalkulator zapisuje moje dane?",
      a3: "Nie. Liczy na Twoim urządzeniu i niczego nie wysyła ani nie zapisuje. Przebieg butów z treningów liczy automatycznie dziennik po założeniu konta.",
    },
    handicap: {
      q1: "Jak biec razem, gdy jedno z nas jest szybsze?",
      a1: "Szybsza osoba startuje później o tyle, ile zyskałaby na dystansie. Wtedy obie dobiegają do mety w tej samej chwili, a wolniejsza ma przez cały bieg „zająca” przed sobą.",
      q2: "Jak policzyć punkt spotkania na trasie tam i z powrotem?",
      a2: "Obie osoby startują jednocześnie z dwóch końców trasy. Szybsza przebiega dłuższy odcinek; kalkulator pokazuje, w którym kilometrze się miniecie.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu, a w linku do udostępnienia są tylko tempa i dystans — bez imion.",
    },
    daylight: {
      q1: "O której zachodzi słońce w grudniu w Polsce?",
      a1: "Na przełomie listopada i grudnia około 15:20–16:00, a najkrótszy dzień (21 grudnia) w Warszawie trwa ok. 7 godzin 45 minut. Dokładną godzinę dla Twojego miasta i dnia pokazuje kalkulator.",
      q2: "Co to jest zmierzch cywilny?",
      a2: "To okres po zachodzie, gdy Słońce jest do 6° pod horyzontem i na zewnątrz jest jeszcze w miarę jasno. Przy tej godzinie na trasie bez latarń robi się już ciemno, więc przydaje się czołówka.",
      q3: "Czy kalkulator pyta o moją lokalizację?",
      a3: "Nie. Wybierasz miasto z listy, a obliczenia robimy na Twoim urządzeniu, bez wysyłania i zapisywania danych.",
    },
    monthChallenge: {
      q1: "Ile kilometrów tygodniowo to 100 km w miesiącu?",
      a1: "W miesiącu z 31 dniami to ok. 22,6 km tygodniowo, w lutym (28 dni) 25 km. Kalkulator liczy to dla wybranego miesiąca.",
      q2: "Ile razy w tygodniu trzeba biec?",
      a2: "Tyle, ile jest dla Ciebie realne. Wpisz własną liczbę biegów w tygodniu, a kalkulator pokaże, ile km wychodzi na jeden bieg.",
      q3: "Czy kalkulator zapisuje moje dane?",
      a3: "Nie. Liczy na Twoim urządzeniu i niczego nie wysyła ani nie zapisuje.",
    },
    verticalSpeed: {
      q1: "Co to jest prędkość pionowa?",
      a1: "To liczba metrów przewyższenia, które pokonujesz w górę w ciągu godziny. 600 m w godzinę to 600 m/h.",
      q2: "Do czego służy?",
      a2: "Do porównywania własnych podbiegów między sobą, niezależnie od ich długości i nachylenia.",
      q3: "Czy wynik przewidzi czas na zawodach?",
      a3: "Nie dokładnie. To średnia z jednego podbiegu; na długim dystansie tempo spada ze zmęczeniem. Trasę policzysz też w kalkulatorze km-effort.",
    },
    naismith: {
      q1: "Co to jest reguła Naismitha?",
      a1: "Stary, prosty sposób liczenia czasu marszu w górach: 5 km/h na płaskim i godzina dodatkowo za każde 600 m podejścia. Opracował ją szkocki alpinista William Naismith w 1892 roku.",
      q2: "Czy to dobre do biegów górskich?",
      a2: "Do odcinków, które przechodzisz marszem — tak, jako szybka orientacja. Na odcinkach biegowych użyj km-effort albo kalkulatora tempa na podbiegach.",
      q3: "Czy wynik jest dokładny?",
      a3: "Nie. To przybliżenie bez zbiegów, terenu, pogody i zmęczenia. Własną prędkość marszu wpisz w polu opcjonalnym.",
    },
    stopsPace: {
      q1: "Ile kosztuje mnie postój na punkcie odżywiania?",
      a1: "Tyle sekund, ile trwa: 15 s postoju na 10 km to 1,5 s na kilometr do odrobienia. Kalkulator podsumowuje wszystkie postoje naraz.",
      q2: "Czy lepiej nie zatrzymywać się wcale?",
      a2: "Na krótkich dystansach zwykle tak. Na długich picie i jedzenie często wygrywa z kilkoma sekundami, więc wpisz realną liczbę postojów i zobacz, jakie tempo to oznacza.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    runWalkPace: {
      q1: "Jak policzyć średnie tempo marszobiegu?",
      a1: "Nie wystarczy uśrednić dwóch temp. Dodaj dystans przebiegnięty i przemaszerowany w jednym cyklu, a łączny czas cyklu podziel przez ten dystans. Kalkulator robi to za Ciebie.",
      q2: "Czy dłuższy marsz mocno zmienia wynik?",
      a2: "Tak: marsz jest wolniejszy, więc każda dodatkowa sekunda marszu podnosi średnie tempo. Zmień długość odcinków i zobacz różnicę na dystansie.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    watchPace: {
      q1: "Dlaczego zegarek pokazuje więcej niż oficjalny dystans?",
      a1: "Mierzy faktyczną drogę z zakrętami i zmianą toru, a trasa jest mierzona po najkrótszej linii. Na maratonie różnica to często ok. 0,5–1%, w mieście między wysokimi budynkami bywa większa.",
      q2: "Skąd wziąć nadwyżkę zegarka?",
      a2: "Z poprzedniego startu na podobnej trasie: podziel dystans z zegarka przez oficjalny, odejmij 1 i pomnóż przez 100. Bez danych przyjmij 0,5–1%.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    stepsDistance: {
      q1: "Ile km to 10 000 kroków?",
      a1: "Przy kroku 75 cm to ok. 7,5 km, a przy kroku 65 cm ok. 6,5 km. Dokładny wynik zależy od Twojej długości kroku.",
      q2: "Skąd wziąć długość kroku?",
      a2: "Z kalkulatora kadencji i długości kroku (z tempa i kadencji) albo zmierz: przejdź znany dystans i podziel go przez liczbę kroków.",

      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    runCommute: {
      q1: "Ile kilometrów w roku to bieganie do pracy 2 razy w tygodniu?",
      a1: "Przy 5 km w jedną stronę to 20 km w tygodniu, czyli ok. 920 km w roku przy 46 tygodniach.",
      q2: "Czy liczyć powrót?",
      a2: "Tak, kalkulator liczy każdy dzień jako drogę tam i z powrotem. Jeśli wracasz inaczej (np. komunikacją), policz jedną stronę jako dwa razy mniej dni.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    intervalSession: {
      q1: "Dlaczego przerw jest o jedną mniej niż odcinków?",
      a1: "Bo po ostatnim odcinku seria się kończy. Przy 6 odcinkach liczymy 5 przerw.",
      q2: "Czy kalkulator liczy rozgrzewkę?",
      a2: "Nie. Pokazuje samą serię; rozgrzewkę i schłodzenie dolicz osobno.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    intensitySplit: {
      q1: "Co znaczy bieganie spokojnie i mocno?",
      a1: "Spokojnie to tempo, w którym da się swobodnie rozmawiać. Mocno to akcenty: tempo startowe, interwały lub podbiegi. Kalkulator tylko dzieli kilometry w tygodniu.",
      q2: "Czy muszę trzymać się 80/20?",
      a2: "Nie. To punkt odniesienia. Możesz wpisać mniejszy udział mocnego biegania, także zero, jeśli dopiero zaczynasz.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    shoeCost: {
      q1: "Ile kilometrów wytrzymują buty do biegania?",
      a1: "Nie ma jednej liczby: zależy od modelu, wagi biegacza i nawierzchni. Wpisz własne założenie albo przebieg, który podaje producent, i porównaj kilka wariantów.",
      q2: "Czy droższe buty wychodzą drożej na kilometr?",
      a2: "Niekoniecznie. Para za 800 zł na 800 km kosztuje tyle samo na kilometr co para za 400 zł na 400 km. Policz oba warianty.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    distanceGoal: {
      q1: "Do czego przyda się ten kalkulator?",
      a1: "Do dowolnego celu w kilometrach: roczny przebieg, wyzwanie klubowe, przebieg pary butów. Wpisz, ile już masz i ile biegasz w tygodniu.",
      q2: "Dlaczego wynik jest w pełnych tygodniach?",
      a2: "Zaokrąglamy w górę, bo ostatni tydzień zwykle nie wymaga pełnego dystansu. Realnie możesz dobiec do celu kilka dni wcześniej.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    altitudePace: {
      q1: "Od jakiej wysokości trzeba zwolnić?",
      a1: "W naszym modelu zmiana zaczyna się powyżej 600 m n.p.m. i rośnie z każdą setką metrów. Poniżej tej wysokości liczymy tempo bez zmian.",
      q2: "Czy to dokładny wynik?",
      a2: "Nie, to orientacyjne przybliżenie na ten sam wysiłek. Po aklimatyzacji różnica bywa mniejsza, a każdy organizm reaguje inaczej.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    raceBudget: {
      q1: "Co wliczyć do kosztu startu?",
      a1: "Wpisowe, dojazd (paliwo, bilety, parking), nocleg i drobiazgi: jedzenie, depozyt, pamiątki. Im uczciwiej wpiszesz, tym bliżej prawdy będzie wynik.",
      q2: "Po co koszt kilometra?",
      a2: "Pozwala porównać bieg na 5 km z maratonem na tej samej skali. Nie mówi, który start jest lepszy, tylko ile płacisz za każdy kilometr trasy.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    mile1500: {
      q1: "Ile to 1500 m w odniesieniu do mili?",
      a1: "1500 m to około 93,2 % mili. Ten sam bieg w tym samym tempie trwa o około 6,8 % krócej.",
      q2: "Czy to prognoza wyniku?",
      a2: "Nie. To przelicznik tempa. Do prognozy na inny dystans użyj kalkulatora prognozy wyniku.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    splitBalance: {
      q1: "Co to jest ujemny podział?",
      a1: "Druga połowa biegu jest szybsza od pierwszej. Wielu biegaczy dąży do niego na dłuższych dystansach, bo łatwiej nie opaść z sił pod koniec.",
      q2: "Kiedy podział jest równy?",
      a2: "Gdy różnica połówek nie przekracza pół procenta czasu pierwszej połowy. Na 10 km w 50 minut to około 7 sekund.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    longRunShare: {
      q1: "Jaki procent tygodnia powinien mieć długi bieg?",
      a1: "Często podaje się orientacyjnie 25–35 %, ale to nie reguła. Kalkulator pokazuje tylko, gdzie wypada Twój bieg względem tego pasma.",
      q2: "Czy kilometry długiego biegu wliczam do tygodnia?",
      a2: "Tak. Wpisz łączny kilometraż tygodnia, razem z długim biegiem.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    loopLaps: {
      q1: "Jak policzyć pętle w backyard ultra?",
      a1: "Wpisz długość pętli 6,7064 km, a jako cel dystans, który chcesz przebiec. Każda pętla to jedna godzina startowa, więc liczba pętli to także liczba godzin.",
      q2: "Co znaczy „ponad cel o”?",
      a2: "Jeśli dystans nie dzieli się równo przez długość pętli, ostatnie okrążenie wychodzi poza cel. To różnica między dystansem pełnych pętli a celem.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    weeklyVolume: {
      q1: "Ile godzin w tygodniu zajmuje bieganie 30 km?",
      a1: "W tempie 6:00/km to 3 godziny, a w tempie 5:00/km 2,5 godziny. Dolicz dojazd, rozgrzewkę i prysznic.",
      q2: "Czemu suma roczna to 52 tygodnie?",
      a2: "Dla prostoty. Jeśli planujesz przerwy, pomnóż wynik tygodniowy przez liczbę tygodni, w których realnie biegasz.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    personalExponent: {
      q1: "Co to jest wykładnik wytrzymałości?",
      a1: "To własny wykładnik we wzorze Riegela. Standardowo wynosi 1,06; Twój pokazuje, o ile szybciej lub wolniej niż zwykle tempo „siada” na dłuższych dystansach.",
      q2: "Dlaczego kalkulator odrzuca moje wyniki?",
      a2: "Dystanse muszą różnić się co najmniej 1,5 raza, a wykładnik musi mieścić się między 1,00 a 1,20. Sprawdź, czy czasy są wpisane przy właściwych dystansach.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    paceGain: {
      q1: "Ile czasu zyskam, biegnąc o 10 sekund na km szybciej?",
      a1: "Na 5 km to 50 sekund, na 10 km 1:40, w półmaratonie ok. 3:31, a w maratonie ok. 7:02.",
      q2: "Czy dam radę utrzymać szybsze tempo?",
      a2: "Kalkulator tylko liczy zysk. Realny cel sprawdzisz w kalkulatorze prognozy wyniku albo w planie treningowym.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    trackSplits: {
      q1: "Jaki czas na 400 m to tempo 4:00 min/km?",
      a1: "Tempo 4:00 min/km to 1:36 na 400 m, 3:12 na 800 m i 4:00 na 1000 m.",
      q2: "Czy to czas na okrążenie po pierwszym torze?",
      a2: "Tak, 400 m liczymy jako dokładnie 0,4 km. Na dalszych torach okrążenie jest dłuższe, więc czas będzie nieco większy.",
      q3: "Czy wysyłam komuś swoje dane?",
      a3: "Nie. Liczymy na Twoim urządzeniu i niczego nie zapisujemy.",
    },
    wind: {
      q1: "O ile wiatr spowalnia bieg?",
      a1: "Zależy od siły wiatru i tempa: im szybciej biegniesz, tym większy udział oporu powietrza. Wiatr 5–6 m/s w twarz to zwykle kilka procent wolniej na ten sam wysiłek; kalkulator pokazuje wynik dla Twojego planu.",
      q2: "Czy wiatr w plecy równoważy wiatr w twarz?",
      a2: "Nie do końca. Wiatr w twarz kosztuje więcej, niż wiatr w plecy oddaje, więc na trasie tam i z powrotem tracisz w sumie trochę czasu. Dlatego liczymy wiatr w plecy z połową składowej.",
      q3: "Skąd założenia modelu?",
      a3: "Z podstaw biomechaniki biegu: koszt energetyczny biegu w ciszy oraz opór powietrza (Pugh, 1971). To przybliżenie dla przeciętnej sylwetki, nie pomiar. Kalkulator liczy na Twoim urządzeniu i niczego nie zapisuje.",
    },
    heat: {
      q1: "O ile zwolnić na upale?",
      a1: "Według reguły „temperatura plus punkt rosy” od 0 do ok. 12 % (przy bardzo dużym upale i wilgotności), zależnie od temperatury i punktu rosy. Kalkulator pokazuje tempo po korekcie dla Twojego planu.",
      q2: "Dlaczego wilgotność ma znaczenie?",
      a2: "Przy wysokiej wilgotności pot paruje wolniej, więc ciało gorzej się chłodzi. Dlatego liczymy też punkt rosy.",
      q3: "Czy kalkulator zapisuje moje dane?",
      a3: "Nie. Liczy na Twoim urządzeniu i niczego nie wysyła ani nie zapisuje.",
    },
    netTime: {
      q1: "Czym różni się czas netto od brutto?",
      a1: "Brutto liczy się od sygnału startu, netto od chwili, gdy przekroczysz linię startu. W tłumie różnica to często kilkadziesiąt sekund.",
      q2: "Który czas jest oficjalny?",
      a2: "Zależy od regulaminu biegu. Wiele biegów podaje oba czasy; ranking bywa liczony według brutto albo netto.",
      q3: "Skąd wziąć opóźnienie przekroczenia linii?",
      a3: "Z wyników biegu z pomiarem chipowym (czas brutto minus czas netto) albo z własnego pomiaru zegarkiem od sygnału do linii.",
    },
    shortPace: {
      q1: "Jak przeliczyć czas na 1000 m na tempo?",
      a1: "Czas na 1000 m jest zarazem tempem na kilometr: 4:00 na 1000 m to tempo 4:00 min/km. Dla innych dystansów kalkulator dzieli czas przez liczbę kilometrów.",
      q2: "Ile kilometrów ma mila?",
      a2: "1,609344 km. Czas na milę to tempo na kilometr pomnożone przez tę liczbę.",
      q3: "Czy z czasu na 1000 m wyliczę czas na 5 km?",
      a3: "Nie wprost. To samo tempo trudno utrzymać na dłuższym dystansie; do prognozy użyj kalkulatora „Prognoza wyniku”.",
    },
    outfit: {
      q1: "Jak dobrać ubiór do temperatury?",
      a1: "Wpisz temperaturę, wiatr i opad. Kalkulator policzy temperaturę odczuwalną i podpowie warstwy na tułów, nogi, głowę i dłonie.",
      q2: "Dlaczego warto ubrać się lżej, niż podpowiada termometr?",
      a2: "W trakcie biegu ciało się nagrzewa. Na starcie ma być lekko chłodno, a nie ciepło.",
      q3: "Czy kalkulator zapisuje moje dane?",
      a3: "Nie. Liczy na Twoim urządzeniu i niczego nie wysyła ani nie zapisuje.",
    },
    pace: {
      q1: "Jak policzyć tempo biegu?",
      a1: "Podziel czas przez dystans. Na przykład 50:00 na 10 km to 5:00 min/km. Kalkulator robi to samo i pokazuje też prędkość w km/h.",
      q2: "Jak zamienić tempo min/km na prędkość w km/h?",
      a2: "Podziel 60 przez tempo w minutach. Tempo 5:00 min/km to 12 km/h, a 6:00 min/km to 10 km/h.",
      q3: "Czy kalkulator uwzględnia mile?",
      a3: "Tak. Możesz podać dystans w kilometrach albo milach i odczytać tempo w drugiej jednostce.",
    },
    predict: {
      q1: "Jak przewidzieć czas na zawodach z wyniku na innym dystansie?",
      a1: "Podaj wynik z jednego dystansu, a kalkulator oszacuje czas na innym wzorem Riegela i indeksem formy. To szacunek, nie obietnica.",
      q2: "Dlaczego prognoza na maraton bywa zbyt optymistyczna?",
      a2: "Wzory zakładają podobny poziom przygotowania do obu dystansów. Do maratonu potrzeba zwykle większej objętości treningu niż do 10 km, więc różnica bywa duża.",
      q3: "Z jakiego wyniku najlepiej liczyć prognozę?",
      a3: "Z niedawnego, w pełni wysiłkowego startu lub testu na dystansie zbliżonym do docelowego.",
    },
    marathon: {
      q1: "Jak policzyć przewidywany czas maratonu?",
      a1: "Wpisz wynik z krótszego dystansu, na przykład półmaratonu. Kalkulator przeliczy go na maraton i poda przewidywany czas oraz tempo.",
      q2: "Z jakiego dystansu prognoza maratonu jest najbardziej wiarygodna?",
      a2: "Najlepiej z półmaratonu biegniętego niedawno na pełnych możliwościach. Im krótszy dystans wyjściowy, tym większa niepewność.",
      q3: "Czy prognoza uwzględnia trasę i pogodę?",
      a3: "Nie. Profil trasy, upał i wiatr wpływają na wynik; do trasy z przewyższeniami możesz użyć kalkulatora korekty trasy.",
    },
    marathonPace: {
      q1: "Jaki czas maratonu daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 42,195. Tempo 5:00 min/km daje około 3:31:00. Kalkulator liczy to dokładnie.",
      q2: "Jakie tempo daje maraton poniżej 4 godzin?",
      a2: "Około 5:41 min/km przez cały dystans. Na starcie warto zostawić kilka sekund zapasu na punkty z napojami.",
      q3: "Czy równe tempo to najlepsza strategia?",
      a3: "Dla wielu biegaczy równe lub lekko negatywne tempo (druga połowa odrobinę szybsza) jest bezpieczne, ale to zależy od przygotowania i trasy.",
    },
    halfPace: {
      q1: "Jaki czas półmaratonu daje dane tempo?",
      a1: "Pomnóż tempo na kilometr przez 21,0975. Tempo 5:00 min/km daje około 1:45:30.",
      q2: "Jakie tempo daje półmaraton poniżej 2 godzin?",
      a2: "Około 5:41 min/km przez cały dystans.",
      q3: "Jak policzyć tempo, gdy znam cel czasowy?",
      a3: "Podziel docelowy czas przez dystans — albo wpisz czas w kalkulatorze tempa, czasu i dystansu.",
    },
    trainingPaces: {
      q1: "Do czego służą tempa treningowe?",
      a1: "Pomagają dobrać tempo spokojnych biegów, biegów tempowych i interwałów do aktualnej formy, zamiast biegać wszystko tak samo.",
      q2: "Skąd kalkulator zna moją formę?",
      a2: "Z wyniku, który podasz z niedawnego startu lub testu. Z niego liczy indeks formy i tempa dla kolejnych rodzajów treningu.",
      q3: "Jak często aktualizować tempa?",
      a3: "Po każdym nowym, w pełni wysiłkowym wyniku lub gdy forma wyraźnie się zmieni — zwykle co kilka tygodni treningu.",
    },
    hrZones: {
      q1: "Jak policzyć strefy tętna?",
      a1: "Z tętna maksymalnego (wzór Tanaki lub własny pomiar) i, w metodzie Karvonena, tętna spoczynkowego. Kalkulator podaje zakresy pięciu stref w uderzeniach na minutę.",
      q2: "Czy wzór na tętno maksymalne jest dokładny?",
      a2: "To przybliżenie dla populacji; indywidualne wartości mogą się od niego wyraźnie różnić. Strefy traktuj orientacyjnie, a nie jako zalecenie zdrowotne.",
      q3: "Czym różni się metoda Karvonena od procentu tętna maksymalnego?",
      a3: "Karvonen uwzględnia tętno spoczynkowe (rezerwę tętna), więc strefy są dopasowane do kondycji. Metoda procentowa jest prostsza.",
    },
    speed: {
      q1: "Jak zamienić min/km na km/h?",
      a1: "Podziel 60 przez tempo w minutach: 5:30 min/km to około 10,9 km/h.",
      q2: "Jak zamienić km/h na min/km?",
      a2: "Podziel 60 przez prędkość: 12 km/h to 5:00 min/km.",
      q3: "Jak zamienić m/s na min/km?",
      a3: "Podziel 1000 przez prędkość w m/s, a wynik w sekundach zamień na minuty: 3,0 m/s to 5:33 min/km. W drugą stronę: 5:00 min/km to 3,33 m/s. Mile i mph pokazuje ten sam kalkulator.",
    },
    pbGap: {
      q1: "Co pokazuje kalkulator „ile do życiówki”?",
      a1: "Różnicę między obecnym wynikiem a celem: o ile czas ma być krótszy i o ile szybciej trzeba biec na każdym kilometrze.",
      q2: "Ile tygodni potrzeba, żeby poprawić życiówkę?",
      a2: "Tego nie da się policzyć jednym wzorem — zależy od stażu, objętości treningu i regeneracji. Kalkulator pokazuje tylko, jak duża to zmiana.",
      q3: "Czy mała poprawa tempa to dużo?",
      a3: "Kilka sekund na kilometrze na 10 km oznacza już kilkadziesiąt sekund na mecie, dlatego warto liczyć cel dokładnie.",
    },
    cooper: {
      q1: "Na czym polega test Coopera?",
      a1: "Biegniesz 12 minut na maksymalnie równym wysiłku i zapisujesz przebyty dystans. Z niego kalkulator szacuje VO2max.",
      q2: "Jak policzyć VO2max z testu Coopera?",
      a2: "Wzór: (dystans w metrach − 504,9) ÷ 44,73. Kalkulator robi to za Ciebie.",
      q3: "Czy wynik to pomiar laboratoryjny?",
      a3: "Nie, to szacunek z testu terenowego. Dokładny pomiar wymaga badania w laboratorium.",
    },
    runKcal: {
      q1: "Ile kalorii spala bieg?",
      a1: "Orientacyjnie około 0,9 kcal na kilogram masy ciała na każdy przebiegnięty kilometr. Kalkulator mnoży masę przez dystans i tej wartości nie zmienia tempo — to przybliżenie rzędu wielkości, nie pomiar.",
      q2: "Dlaczego wynik różni się od zegarka sportowego?",
      a2: "Każde urządzenie używa innego modelu i danych; wynik to oszacowanie, a nie pomiar.",
      q3: "Czy to zalecenie żywieniowe?",
      a3: "Nie. To informacja orientacyjna; o diecie warto rozmawiać z dietetykiem.",
    },
    course: {
      q1: "Po co korekta tempa na trasie z podbiegami?",
      a1: "Ten sam wysiłek daje wolniejsze tempo pod górę i szybsze w dół. Korekta pokazuje, jakie tempo odpowiada równemu wysiłkowi.",
      q2: "Na czym opiera się korekta?",
      a2: "Na modelu kosztu energetycznego biegu po nachyleniu (Minetti i in.). To przybliżenie, nie dokładny pomiar.",
      q3: "Czy trzeba znać dokładny profil trasy?",
      a3: "Wystarczy przybliżone nachylenie odcinka; kalkulator pokazuje, jak zmienia się tempo przy danym nachyleniu.",
    },
    carbo: {
      q1: "Co to jest ładowanie węglowodanów?",
      a1: "To zwiększenie ilości węglowodanów w posiłkach na 1–3 dni przed długim startem (trwającym ok. 90 minut lub dłużej), żeby zapełnić zapasy glikogenu w mięśniach.",
      q2: "Ile gramów węglowodanów na kilogram masy ciała?",
      a2: "Kalkulator przy starcie trwającym ok. 90 minut lub dłużej liczy ostrożnie 8–10 g/kg masy ciała na dobę, przez 1–3 dni przed startem; w literaturze sportowej podawane są też wyższe wartości. Przy krótszym biegu wystarczy dzień przed startem jak dzień z akcentem (6–7 g/kg).",
      q3: "Czy to plan dietetyczny?",
      a3: "Nie. To wartość orientacyjna ze źródeł naukowych; przy chorobach lub szczególnych potrzebach skonsultuj plan z dietetykiem.",
    },
    gels: {
      q1: "Ile żeli energetycznych zabrać na bieg?",
      a1: "Zależy od czasu biegu i ilości węglowodanów, jaką tolerujesz — zwykle 30–60 g na godzinę, a w biegach dłuższych niż ok. 2,5 h do 90 g/h (Jeukendrup, 2014). Kalkulator liczy liczbę żeli z Twoich danych.",
      q2: "Kiedy zacząć przyjmować żele?",
      a2: "Kalkulator wstawia pierwszy żel nie wcześniej niż w 20. minucie, a kolejne w równych odstępach — regularnie, zamiast czekać na zmęczenie.",
      q3: "Czy trzeba przetestować żele przed startem?",
      a3: "Tak, warto je sprawdzić na treningach, bo tolerancja jest indywidualna.",
    },
    milesKm: {
      q1: "Jak zamienić kilometry na mile?",
      a1: "Pomnóż kilometry przez 0,6214. Na przykład 10 km to około 6,2 mili, a maraton (42,195 km) to 26,2 mili.",
      q2: "Jak zamienić tempo min/km na min/milę?",
      a2: "Pomnóż tempo na kilometr przez 1,609. Tempo 5:00 min/km to około 8:03 min/milę.",
      q3: "Po co biegaczowi mile?",
      a3: "Wiele zagranicznych zawodów, planów i zegarków podaje dystans i tempo w milach. Kalkulator pozwala porównać je ze swoimi kilometrami.",
    },
    trackLaps: {
      q1: "Ile okrążeń bieżni to 5 km?",
      a1: "Na standardowej bieżni 400 m to 12,5 okrążenia. Kalkulator liczy okrążenia i czas jednego okrążenia dla Twojego tempa.",
      q2: "Jak policzyć czas okrążenia z tempa?",
      a2: "Pomnóż tempo na kilometr przez 0,4. Tempo 5:00 min/km daje okrążenie 400 m w 2:00.",
      q3: "A jeśli bieżnia ma inną długość?",
      a3: "Wpisz własną długość okrążenia. Przy biegu zewnętrzną linią okrążenie jest dłuższe, więc tempo na kilometr wyjdzie nieco wolniejsze.",
    },
    cadence: {
      q1: "Czym jest kadencja biegowa?",
      a1: "To liczba kroków na minutę. Razem z długością kroku daje prędkość biegu: im szybciej, tym zwykle wyższa kadencja i dłuższy krok.",
      q2: "Czy jest idealna kadencja?",
      a2: "Nie ma jednej liczby dla wszystkich. Zależy od wzrostu, tempa i techniki, dlatego traktuj wynik jako informację o sobie, nie cel do osiągnięcia.",
      q3: "Jak policzyć długość kroku?",
      a3: "Podziel prędkość w metrach na minutę przez kadencję. Kalkulator robi to z Twojego tempa i liczby kroków na minutę.",
    },
    segments: {
      q1: "Jak policzyć średnie tempo z kilku odcinków?",
      a1: "Zsumuj czasy i dystanse wszystkich odcinków, a potem podziel łączny czas przez łączny dystans. Zwykła średnia temp byłaby błędna, gdy odcinki mają różną długość.",
      q2: "Czy do średniej liczą się przerwy?",
      a2: "Tylko jeśli je wpiszesz. Dodaj przerwę jako osobny odcinek z jej czasem i dystansem, aby zobaczyć tempo z odpoczynkiem.",
      q3: "Do czego to się przydaje?",
      a3: "Do treningów interwałowych, biegów z podziałem na części i porównania, jak równo pokonano cały dystans.",
    },
  },
  sources: {
    riegel: "Riegel P. S. (1981). Athletic records and human endurance. American Scientist, 69(3), 285–290.",
    danielsGilbert: "Daniels J., Gilbert J. (1979). Oxygen Power: Performance Tables for Distance Runners. Tempe, Arizona.",
    minetti:
      "Minetti A. E. i in. (2002). Energy cost of walking and running at extreme uphill and downhill slopes. Journal of Applied Physiology, 93(3), 1039–1046.",
    karvonen:
      "Karvonen M., Kentala E., Mustala O. (1957). The effects of training on heart rate: a longitudinal study. Annales Medicinae Experimentalis et Biologiae Fenniae 35, 307–315 — tętno docelowe z rezerwy tętna.",
    friel: "Friel J. (2016). The Triathlete's Training Bible, wyd. 4. VeloPress — strefy od tętna progowego (LTHR).",
    tanaka:
      "Tanaka H., Monahan K. D., Seals D. R. (2001). Age-predicted maximal heart rate revisited. Journal of the American College of Cardiology, 37(1), 153–156.",
    burke: "Burke L. M. i in. (2011). Carbohydrates for training and competition. Journal of Sports Sciences, 29(sup1), S17–S27.",
    acsm: "Thomas D. T., Erdman K. A., Burke L. M. (2016). Nutrition and Athletic Performance (stanowisko ACSM, AND i DC). Medicine & Science in Sports & Exercise, 48(3), 543–568.",
    jeukendrup:
      "Jeukendrup A. (2014). A step towards personalized sports nutrition: carbohydrate intake during exercise. Sports Medicine, 44(Suppl 1), S25–S33.",
    cooper: "Cooper K. H. (1968). A means of assessing maximal oxygen intake. JAMA, 203(3), 201–204.",
    kmEffortRule:
      "Konwencja km-effort stosowana w biegach górskich (m.in. UTMB): 100 m przewyższenia w górę liczy się jak 1 km. To umowna miara do porównywania tras, nie wynik pomiaru wysiłku.",
    nielsen:
      "Nielsen R. O. i in. (2014). Excessive progression in weekly running distance and risk of running-related injuries. Journal of Orthopaedic & Sports Physical Therapy, 44(10), 739–747. Reguła +10% na tydzień to praktyka trenerska, nie próg wykazany w badaniach.",
    bosquet:
      "Bosquet L. i in. (2007). Effects of tapering on performance: a meta-analysis. Medicine & Science in Sports & Exercise, 39(8), 1358–1365 — redukcja objętości o 41–60% przy zachowanej intensywności i częstotliwości.",
    mujika:
      "Mujika I., Padilla S. (2003). Scientific bases for precompetition tapering strategies. Medicine & Science in Sports & Exercise, 35(7), 1182–1187. Schemat 80/60/40% to uproszczenie Wydolni.",
    sonntag:
      "Sonntag D. (1990). Important new values of the physical constants of 1986, vapour pressure formulations based on the ITS-90, and psychrometer formulae. Zeitschrift für Meteorologie, 40(5), 340–344 — stałe wzoru Magnusa na punkt rosy (a = 17,62; b = 243,12 °C).",
    heatRule:
      "Tabela spowolnienia: popularne zestawienia trenerskie (suma temperatury i punktu rosy w °F) — przybliżenie, nie wynik badania; progi czekają na weryfikację merytoryczną.",
    coefficients: "Współczynniki stref Wydolni — opracowanie własne na podstawie praktyki trenerskiej; tabela współczynników na tej stronie.",
  },
  // Hub /tempo: tabele celów dla maratonu, półmaratonu, 10 km i 5 km.
  tempoHub: {
    title: "Tempo pod cel: maraton, półmaraton, 10 km i 5 km",
    description: "Jakie tempo na maraton, półmaraton, 10 km i 5 km, żeby zmieścić się w czasie? Tabele tempa i przebiegówki co 5 km, min/km i km/h dla celów co 5 minut.",
    lead: "Wybierz dystans i czas, który chcesz osiągnąć — tabela pokazuje średnie tempo na kilometr i prędkość w km/h.",
    crumb: "Tempo pod cel",
    colTarget: "Czas docelowy",
    colPace: "Tempo (min/km)",
    colSpeed: "Prędkość (km/h)",
    colPage: "Szczegóły",
    details: "Międzyczasy",
    paceUnit: "/km",
    cardsTitle: "Strony celów z międzyczasami",
    cardsLead: "Dla tych celów przygotowaliśmy tabele międzyczasów (co kilometr na 5 i 10 km, co 5 km na dłuższych dystansach) i wariant z negative splitem.",
    faqTitle: "Najczęstsze pytania",
    disclaimer: "Tabele są informacją orientacyjną: wynik zależy od trasy, pogody i formy. Nie zastępują planu treningowego ani porady lekarza lub trenera.",
    linksTitle: "Przydatne kalkulatory",
    distances: {
      marathon: { name: "Maraton (42,195 km)", short: "Maraton" },
      hm: { name: "Półmaraton (21,0975 km)", short: "Półmaraton" },
      "10k": { name: "10 km", short: "10 km" },
      "5k": { name: "5 km", short: "5 km" },
    },
    faq1q: "Jak policzyć tempo na dany czas mety?",
    faq1a: "Podziel czas docelowy przez dystans w kilometrach. Maraton w 4:00:00 to ok. 5:41 na kilometr. Tabele na tej stronie liczy ten sam kod co kalkulator tempa.",
    faq2q: "Czym różni się tempo od prędkości?",
    faq2a: "Tempo mówi, ile czasu zajmuje kilometr (np. 5:41 min/km), a prędkość — ile kilometrów pokonujesz w godzinę (np. 10,5 km/h). To ta sama informacja w dwóch postaciach.",
    faq3q: "Czy mogę biec cały dystans w równym tempie?",
    faq3a: "Równe tempo to prosty punkt odniesienia, ale trasa, wiatr i zmęczenie je zmieniają. Sprawdź swoje tempo na dłuższych treningach przed startem.",
    faq4q: "Skąd wiem, czy cel jest dla mnie realny?",
    faq4a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek orientacyjny, nie obietnica.",
  },
  // Strony „pod cel” (/tempo/<slug>): tempo i międzyczasy co 5 km.
  targets: {
    homeCrumb: "Tempo pod cel",
    avgPace: "Średnie tempo",
    paceUnit: "/km",
    print: "Drukuj kartkę (A4)",
    tableEven: "Międzyczasy co {step} km (równe tempo)",
    tableNegative: "Wariant z negative splitem (druga połowa ok. 2% szybsza)",
    colKm: "Dystans",
    colElapsed: "Czas od startu",
    colPace: "Tempo na odcinku",
    finish: "Meta",
    kmLabel: "{km} km",
    finishLabel: "Meta ({km} km)",
    disclaimer: "Tabela jest informacją orientacyjną: wynik zależy od trasy, pogody i formy. Nie zastępuje planu treningowego ani porady lekarza lub trenera.",
    cta: "Policz własny cel",
    ctaLead: "Wpisz swój wynik z innego dystansu i sprawdź, czy ten cel jest realny.",
    faqTitle: "Najczęstsze pytania",
    linksTitle: "Przydatne kalkulatory",
    others: "Inne cele",
    items: {
      "polmaraton-2-00": {
        title: "Półmaraton w 2:00 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2 godziny: średnie tempo 5:41 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:00",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:00:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2 godziny?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,5 km/h. Dla równego tempa 5 km mija po ok. 28:26.",
        faq2q: "Lepiej biec równo czy negative split?",
        faq2a: "Oba podejścia są stosowane. Równe tempo jest prostsze do trzymania; negative split oznacza wolniejszy start i szybszą drugą połowę. Wybierz to, co sprawdzisz na treningach.",
        faq3q: "Skąd wiem, czy 2:00 jest dla mnie realne?",
        faq3a: "Wpisz wynik z 5 lub 10 km do kalkulatora prognozy wyniku. To tylko szacunek, nie obietnica.",
      },
      "polmaraton-1-50": {
        title: "Półmaraton w 1:50 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:50: średnie tempo 5:13 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:50",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:50:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:50?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,5 km/h.",
        faq2q: "Czy warto zacząć wolniej?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej niż średnia i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 1:50 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "maraton-4-00": {
        title: "Maraton w 4 godziny — tempo i przebiegówka co 5 km",
        description: "Maraton w 4:00:00: średnie tempo 5:41 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 4:00",
        lead: "Aby przebiec maraton (42,195 km) w 4:00:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 4 godziny?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,5 km/h. Połowa dystansu (21,1 km) przy równym tempie to ok. 2:00:00.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Co z żywieniem podczas biegu?",
        faq3a: "Plan żeli i węglowodanów policzysz w osobnym kalkulatorze. To wiedza ogólna — przy wątpliwościach zdrowotnych skonsultuj się ze specjalistą.",
      },
      "maraton-3-30": {
        title: "Maraton w 3:30 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:30:00: średnie tempo 4:59 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:30",
        lead: "Aby przebiec maraton (42,195 km) w 3:30:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:30?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,1 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:30 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "polmaraton-1-45": {
        title: "Półmaraton w 1:45 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:45:00: średnie tempo 4:59 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:45",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:45:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:45?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,1 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Jak sprawdzić, czy 1:45 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-2-15": {
        title: "Półmaraton w 2:15 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2:15:00: średnie tempo 6:24 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:15",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:15:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2:15?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 9,4 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Jak sprawdzić, czy 2:15 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "maraton-3-45": {
        title: "Maraton w 3:45 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:45:00: średnie tempo 5:20 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:45",
        lead: "Aby przebiec maraton (42,195 km) w 3:45:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:45?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,3 km/h.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Czy 3:45 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "maraton-4-30": {
        title: "Maraton w 4:30 — tempo i przebiegówka co 5 km",
        description: "Maraton w 4:30:00: średnie tempo 6:24 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 4:30",
        lead: "Aby przebiec maraton (42,195 km) w 4:30:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 4:30?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 9,4 km/h.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Czy 4:30 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "polmaraton-1-55": {
        title: "Półmaraton w 1:55 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:55:00: średnie tempo 5:27 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:55",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:55:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:55?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,0 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:55 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-2-05": {
        title: "Półmaraton w 2:05 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2:05:00: średnie tempo 5:55 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:05",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:05:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2:05?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,1 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 2:05 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "maraton-3-20": {
        title: "Maraton w 3:20 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:20:00: średnie tempo 4:44 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:20",
        lead: "Aby przebiec maraton (42,195 km) w 3:20:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:20?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,7 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:20 jest realne?",
        faq3a: "Użyj kalkulatora prognozy maratonu z wynikiem z półmaratonu. To szacunek, nie gwarancja.",
      },
      "maraton-3-10": {
        title: "Maraton w 3:10 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:10:00: średnie tempo 4:30 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:10",
        lead: "Aby przebiec maraton (42,195 km) w 3:10:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:10?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 13,3 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:10 jest realne?",
        faq3a: "Użyj kalkulatora prognozy maratonu z wynikiem z półmaratonu. To szacunek, nie gwarancja.",
      },
      "maraton-3-25": {
        title: "Maraton w 3:25 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:25:00: średnie tempo 4:52 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:25",
        lead: "Aby przebiec maraton (42,195 km) w 3:25:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:25?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,3 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:25 jest realne?",
        faq3a: "Użyj kalkulatora prognozy maratonu z wynikiem z półmaratonu. To szacunek, nie gwarancja.",
      },
      "maraton-3-40": {
        title: "Maraton w 3:40 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:40:00: średnie tempo 5:13 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:40",
        lead: "Aby przebiec maraton (42,195 km) w 3:40:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:40?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,5 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:40 jest realne?",
        faq3a: "Użyj kalkulatora prognozy maratonu z wynikiem z półmaratonu. To szacunek, nie gwarancja.",
      },
      "maraton-4-15": {
        title: "Maraton w 4:15 — tempo i przebiegówka co 5 km",
        description: "Maraton w 4:15:00: średnie tempo 6:03 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 4:15",
        lead: "Aby przebiec maraton (42,195 km) w 4:15:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 4:15?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 9,9 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 4:15 jest realne?",
        faq3a: "Użyj kalkulatora prognozy maratonu z wynikiem z półmaratonu. To szacunek, nie gwarancja.",
      },
      "polmaraton-1-40": {
        title: "Półmaraton w 1:40 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:40:00: średnie tempo 4:44 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:40",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:40:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:40?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,7 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:40 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-1-35": {
        title: "Półmaraton w 1:35 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:35:00: średnie tempo 4:30 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:35",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:35:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:35?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 13,3 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:35 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-1-25": {
        title: "Półmaraton w 1:25 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:25:00: średnie tempo 4:02 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:25",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:25:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:25?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 14,9 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:25 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-2-10": {
        title: "Półmaraton w 2:10 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2:10:00: średnie tempo 6:10 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:10",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:10:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2:10?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 9,7 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 2:10 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-2-30": {
        title: "Półmaraton w 2:30 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2:30:00: średnie tempo 7:07 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:30",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:30:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2:30?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 8,4 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 2:30 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "polmaraton-1-30": {
        title: "Półmaraton w 1:30 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:30:00: średnie tempo 4:16 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:30",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:30:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:30?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 14,1 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:30 jest realne?",
        faq3a: "Użyj kalkulatora prognozy wyniku z rezultatem z krótszego dystansu. To szacunek, nie gwarancja.",
      },
      "maraton-3-15": {
        title: "Maraton w 3:15 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:15:00: średnie tempo 4:37 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:15",
        lead: "Aby przebiec maraton (42,195 km) w 3:15:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:15?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 13,0 km/h.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Czy 3:15 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "maraton-3-00": {
        title: "Maraton w 3:00 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:00:00: średnie tempo 4:16 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:00",
        lead: "Aby przebiec maraton (42,195 km) w 3:00:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:00?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 14,1 km/h.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Czy 3:00 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "maraton-5-00": {
        title: "Maraton w 5:00 — tempo i przebiegówka co 5 km",
        description: "Maraton w 5:00:00: średnie tempo 7:07 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 5:00",
        lead: "Aby przebiec maraton (42,195 km) w 5:00:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 5:00?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 8,4 km/h.",
        faq2q: "Czy na maratonie warto biec negative split?",
        faq2a: "To popularna strategia, bo ogranicza ryzyko zbyt szybkiego startu. Tabela pokazuje ją obok równego tempa; to informacja, nie zalecenie.",
        faq3q: "Czy 5:00 jest realne?",
        faq3a: "Wpisz wynik z półmaratonu do kalkulatora prognozy maratonu. To szacunek, który zależy od przygotowania.",
      },
      "5-km-30-min": {
        title: "5 km w 30 minut — tempo i przebiegówka co km",
        description: "5 km w 30 minut: średnie tempo 6:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 30 minut",
        lead: "Aby przebiec 5 km w 30:00, trzeba biec średnio {pace} na kilometr, czyli równe 10 km/h.",
        faq1q: "Jakie tempo na 5 km w 30 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 10,0 km/h. Przy równym tempie po 2 km masz 12:00 na zegarku, a po 4 km 24:00.",
        faq2q: "Czy 30 minut na 5 km to dobry cel dla początkującego?",
        faq2a: "To często stawiany pierwszy cel: wielu biegaczy po kilku tygodniach regularnego biegania dochodzi do 5 km w ok. 30 minut. Plan „Od zera do 5 km” pokazuje spokojną drogę dojścia do dystansu.",
        faq3q: "Skąd wiem, czy 30 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa, pogoda i forma zmieniają czas.",
      },
      "5-km-28-min": {
        title: "5 km w 28 minut — tempo i przebiegówka co km",
        description: "5 km w 28 minut: średnie tempo 5:36 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 28 minut",
        lead: "Aby przebiec 5 km w 28:00, trzeba biec średnio {pace} na kilometr, czyli ok. 10,7 km/h.",
        faq1q: "Jakie tempo na 5 km w 28 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,7 km/h. Przy równym tempie po 2 km masz 11:12 na zegarku, a po 4 km 22:24.",
        faq2q: "Czym 28 minut różni się od 30 minut na 5 km?",
        faq2a: "To o 24 sekundy szybciej na każdym kilometrze (5:36 zamiast 6:00). Na krótkim dystansie taka różnica jest wyraźna, więc przebiegówka co kilometr pomaga pilnować tempa.",
        faq3q: "Jak sprawdzić, czy 28 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja.",
      },
      "5-km-35-min": {
        title: "5 km w 35 minut — tempo i przebiegówka co km",
        description: "5 km w 35 minut: średnie tempo 7:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 35 minut",
        lead: "Aby przebiec 5 km w 35:00, trzeba biec średnio {pace} na kilometr, czyli ok. 8,6 km/h.",
        faq1q: "Jakie tempo na 5 km w 35 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 8,6 km/h. Przy równym tempie po 2 km masz 14:00 na zegarku, a po 4 km 28:00.",
        faq2q: "Czy do 5 km w 35 minut można dojść marszobiegiem?",
        faq2a: "Wielu początkujących łączy bieg z marszem, a tempo 7:00 na km to średnia z całego dystansu, także z odcinkami marszu. W pierwszych tygodniach pomaga plan „Od zera do 5 km”.",
        faq3q: "Jak sprawdzić, czy 35 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja.",
      },
      "10-km-55-min": {
        title: "10 km w 55 minut — tempo i przebiegówka co km",
        description: "10 km w 55 minut: średnie tempo 5:30 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 55 minut",
        lead: "Aby przebiec 10 km w 55:00, trzeba biec średnio {pace} na kilometr, czyli ok. 10,9 km/h.",
        faq1q: "Jakie tempo na 10 km w 55 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,9 km/h. Przy równym tempie 5 km mija po 27:30.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 55 minut jest realne?",
        faq3a: "Wpisz wynik z 5 km do kalkulatora prognozy wyniku. To szacunek, nie obietnica.",
      },
      "10-km-60-min": {
        title: "10 km w godzinę — tempo i przebiegówka co km",
        description: "10 km w 60 minut: średnie tempo 6:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w godzinę",
        lead: "Aby przebiec 10 km w 1:00:00, trzeba biec średnio {pace} na kilometr, czyli równe 10 km/h.",
        faq1q: "Jakie tempo na 10 km w godzinę?",
        faq1a: "Średnio {pace} na kilometr, czyli 10,0 km/h. Przy równym tempie 5 km mija po 30:00, a 8 km po 48:00.",
        faq2q: "Czy 10 km w godzinę to dobry cel?",
        faq2a: "To popularny, okrągły cel, często pierwszy na tym dystansie. Plan „Pierwsze 10 km” w poradnikach pokazuje, jak spokojnie dojść do dystansu.",
        faq3q: "Jak sprawdzić, czy godzina jest realna?",
        faq3a: "Wpisz wynik z 5 km do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-25-min": {
        title: "5 km w 25 minut — tempo i przebiegówka co km",
        description: "5 km w 25 minut: średnie tempo 5:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 25 minut",
        lead: "Aby przebiec 5 km w 25:00, trzeba biec średnio {pace} na kilometr, czyli równe 12 km/h.",
        faq1q: "Jakie tempo na 5 km w 25 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 12,0 km/h. Przy równym tempie po 2 km masz 10:00 na zegarku, a po 4 km 20:00.",
        faq2q: "Czym 25 minut różni się od 28 minut na 5 km?",
        faq2a: "To o 36 sekund szybciej na każdym kilometrze (5:00 zamiast 5:36). Tabela z międzyczasami co kilometr pomaga pilnować równego tempa.",
        faq3q: "Jak sprawdzić, czy 25 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa, pogoda i forma zmieniają czas.",
      },
      "5-km-20-min": {
        title: "5 km w 20 minut — tempo i przebiegówka co km",
        description: "5 km w 20 minut: średnie tempo 4:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 20 minut",
        lead: "Aby przebiec 5 km w 20:00, trzeba biec średnio {pace} na kilometr, czyli równe 15 km/h.",
        faq1q: "Jakie tempo na 5 km w 20 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 15,0 km/h. Przy równym tempie po 2 km masz 8:00 na zegarku, a po 4 km 16:00.",
        faq2q: "Czy 20 minut na 5 km to cel dla każdego?",
        faq2a: "To ambitny cel, który wymaga solidnego przygotowania; wielu biegaczy dochodzi do niego przez lata regularnego treningu. Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi.",
        faq3q: "Jak sprawdzić, czy 20 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica.",
      },
      "10-km-50-min": {
        title: "10 km w 50 minut — tempo i przebiegówka co km",
        description: "10 km w 50 minut: średnie tempo 5:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 50 minut",
        lead: "Aby przebiec 10 km w 50:00, trzeba biec średnio {pace} na kilometr, czyli równe 12 km/h.",
        faq1q: "Jakie tempo na 10 km w 50 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 12,0 km/h. Przy równym tempie 5 km mija po 25:00, a 8 km po 40:00.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 50 minut jest realne?",
        faq3a: "Wpisz wynik z 5 km do kalkulatora prognozy wyniku. To szacunek, nie obietnica.",
      },
      "10-km-45-min": {
        title: "10 km w 45 minut — tempo i przebiegówka co km",
        description: "10 km w 45 minut: średnie tempo 4:30 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 45 minut",
        lead: "Aby przebiec 10 km w 45:00, trzeba biec średnio {pace} na kilometr, czyli ok. 13,3 km/h.",
        faq1q: "Jakie tempo na 10 km w 45 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 13,3 km/h. Przy równym tempie 5 km mija po 22:30, a 8 km po 36:00.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 45 minut jest realne?",
        faq3a: "Wpisz wynik z 5 km do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-65-min": {
        title: "10 km w 65 minut — tempo i przebiegówka co km",
        description: "10 km w 65 minut: średnie tempo 6:30 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 65 minut",
        lead: "Aby przebiec 10 km w 1:05:00, trzeba biec średnio {pace} na kilometr, czyli ok. 9,2 km/h.",
        faq1q: "Jakie tempo na 10 km w 65 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 9,2 km/h. Przy równym tempie 5 km mija po 32:30, a 8 km po 52:00.",
        faq2q: "Czy 65 minut na 10 km to dobry cel na początek?",
        faq2a: "To częsty cel osób, które przebiegły już 10 km w nieco ponad godzinę. Plan „Pierwsze 10 km” w poradnikach pokazuje, jak spokojnie dojść do dystansu.",
        faq3q: "Jak sprawdzić, czy 65 minut jest realne?",
        faq3a: "Wpisz wynik z 5 km do kalkulatora prognozy wyniku. To szacunek, nie obietnica.",
      },
      "10-km-40-min": {
        title: "10 km w 40 minut — tempo i przebiegówka co km",
        description: "10 km w 40 minut: średnie tempo 4:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 40 minut",
        lead: "Aby przebiec 10 km w 40:00, trzeba biec średnio {pace} na kilometr, czyli równe 15 km/h.",
        faq1q: "Jakie tempo na 10 km w 40 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 15,0 km/h. Przy równym tempie 5 km mija po 20:00, a 8 km po 32:00.",
        faq2q: "Czy 40 minut na 10 km to cel dla każdego?",
        faq2a: "To bardzo ambitny cel, który wymaga wieloletniego, regularnego treningu. Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi.",
        faq3q: "Jak sprawdzić, czy 40 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-70-min": {
        title: "10 km w 70 minut — tempo i przebiegówka co km",
        description: "10 km w 70 minut: średnie tempo 7:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 70 minut",
        lead: "Aby przebiec 10 km w 1:10:00, trzeba biec średnio {pace} na kilometr, czyli ok. 8,6 km/h.",
        faq1q: "Jakie tempo na 10 km w 70 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 8,6 km/h. Przy równym tempie 5 km mija po 35:00, a 8 km po 56:00.",
        faq2q: "Czy 70 minut na 10 km to dobry cel na początek?",
        faq2a: "To realny cel dla osób, które mają już za sobą kilka tygodni regularnego biegania. Plan „Pierwsze 10 km” w poradnikach pokazuje, jak spokojnie dojść do dystansu.",
        faq3q: "Jak sprawdzić, czy 70 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-40-min": {
        title: "5 km w 40 minut — tempo i przebiegówka co km",
        description: "5 km w 40 minut: średnie tempo 8:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 40 minut",
        lead: "Aby przebiec 5 km w 40:00, trzeba biec średnio {pace} na kilometr, czyli 7,5 km/h.",
        faq1q: "Jakie tempo na 5 km w 40 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 7,5 km/h. Przy równym tempie 2 km mija po 16:00, a 4 km po 32:00.",
        faq2q: "Czy 40 minut na 5 km to wolno?",
        faq2a: "Nie — to tempo zwykle oznacza bieg z krótkimi marszami lub spokojny początek przygody z bieganiem. Ważniejsze od tempa jest regularne wracanie na trasę.",
        faq3q: "Jak sprawdzić, czy 40 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-45-min": {
        title: "5 km w 45 minut — tempo i przebiegówka co km",
        description: "5 km w 45 minut: średnie tempo 9:00 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 45 minut",
        lead: "Aby przebiec 5 km w 45:00, trzeba biec średnio {pace} na kilometr, czyli 6,7 km/h.",
        faq1q: "Jakie tempo na 5 km w 45 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 6,7 km/h. Przy równym tempie 2 km mija po 18:00, a 4 km po 36:00.",
        faq2q: "Czy 45 minut na 5 km to dobry start?",
        faq2a: "To tempo często oznacza marszobieg albo bardzo spokojne bieganie. Ważniejsze od tempa jest regularne wracanie na trasę.",
        faq3q: "Jak sprawdzić, czy 45 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-22-min": {
        title: "5 km w 22 minuty — tempo i przebiegówka co km",
        description: "5 km w 22 minuty: średnie tempo 4:24 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 22 minuty",
        lead: "Aby przebiec 5 km w 22:00, trzeba biec średnio {pace} na kilometr, czyli 13,6 km/h.",
        faq1q: "Jakie tempo na 5 km w 22 minuty?",
        faq1a: "Średnio {pace} na kilometr, czyli 13,6 km/h. Przy równym tempie 2 km mija po 8:48, a 4 km po 17:36.",
        faq2q: "Czy 22 minuty na 5 km to ambitny cel?",
        faq2a: "To szybkie tempo, które zwykle wymaga kilku miesięcy regularnego treningu. Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi.",
        faq3q: "Jak sprawdzić, czy 22 minuty to realny cel?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-75-min": {
        title: "10 km w 75 minut — tempo i przebiegówka co km",
        description: "10 km w 75 minut: średnie tempo 7:30 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 75 minut",
        lead: "Aby przebiec 10 km w 1:15:00, trzeba biec średnio {pace} na kilometr, czyli 8,0 km/h.",
        faq1q: "Jakie tempo na 10 km w 75 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 8,0 km/h. Przy równym tempie 5 km mija po 37:30, a 8 km po 1:00:00.",
        faq2q: "Czy 75 minut na 10 km to dobry cel na początek?",
        faq2a: "To realny cel dla osób, które mają za sobą kilka tygodni regularnego biegania. Poradnik „Pierwsze 10 km” pokazuje, jak spokojnie dojść do dystansu.",
        faq3q: "Jak sprawdzić, czy 75 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-24-min": {
        title: "5 km w 24 minuty — tempo i przebiegówka co km",
        description: "5 km w 24 minuty: średnie tempo 4:48 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 24 minuty",
        lead: "Aby przebiec 5 km w 24:00, trzeba biec średnio {pace} na kilometr, czyli 12,5 km/h.",
        faq1q: "Jakie tempo na 5 km w 24 minuty?",
        faq1a: "Średnio {pace} na kilometr, czyli 12,5 km/h. Przy równym tempie 2 km mija po 9:36, a 4 km po 19:12.",
        faq2q: "Czy 24 minuty na 5 km to ambitny cel?",
        faq2a: "Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi; to nie jest ocena ani zalecenie treningowe.",
        faq3q: "Jak sprawdzić, czy 24 minuty to realny cel?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-27-min": {
        title: "5 km w 27 minut — tempo i przebiegówka co km",
        description: "5 km w 27 minut: średnie tempo 5:24 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 27 minut",
        lead: "Aby przebiec 5 km w 27:00, trzeba biec średnio {pace} na kilometr, czyli 11,1 km/h.",
        faq1q: "Jakie tempo na 5 km w 27 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 11,1 km/h. Przy równym tempie 2 km mija po 10:48, a 4 km po 21:36.",
        faq2q: "Czy 27 minut na 5 km to dobry cel?",
        faq2a: "Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi; to nie jest ocena ani zalecenie treningowe.",
        faq3q: "Jak sprawdzić, czy 27 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-48-min": {
        title: "10 km w 48 minut — tempo i przebiegówka co km",
        description: "10 km w 48 minut: średnie tempo 4:48 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 48 minut",
        lead: "Aby przebiec 10 km w 48:00, trzeba biec średnio {pace} na kilometr, czyli 12,5 km/h.",
        faq1q: "Jakie tempo na 10 km w 48 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 12,5 km/h. Przy równym tempie 5 km mija po 24:00, a 8 km po 38:24.",
        faq2q: "Czy 48 minut na 10 km to ambitny cel?",
        faq2a: "Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi; to nie jest ocena ani zalecenie treningowe.",
        faq3q: "Jak sprawdzić, czy 48 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-58-min": {
        title: "10 km w 58 minut — tempo i przebiegówka co km",
        description: "10 km w 58 minut: średnie tempo 5:48 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 58 minut",
        lead: "Aby przebiec 10 km w 58:00, trzeba biec średnio {pace} na kilometr, czyli 10,3 km/h.",
        faq1q: "Jakie tempo na 10 km w 58 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 10,3 km/h. Przy równym tempie 5 km mija po 29:00, a 8 km po 46:24.",
        faq2q: "Czy 58 minut na 10 km to dobry cel?",
        faq2a: "Kalkulator tylko pokazuje, jakie tempo odpowiada czasowi; to nie jest ocena ani zalecenie treningowe.",
        faq3q: "Jak sprawdzić, czy 58 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "polmaraton-1-20": {
        title: "Półmaraton w 1:20 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:20:00: średnie tempo 3:48 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:20",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:20:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:20?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 15,8 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:20 jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-18-min": {
        title: "5 km w 18 minut — tempo i przebiegówka co km",
        description: "5 km w 18 minut: średnie tempo 3:36 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 18 minut",
        lead: "Aby przebiec 5 km w 18:00, trzeba biec średnio {pace} na kilometr, czyli ok. 16,7 km/h.",
        faq1q: "Jakie tempo na 5 km w 18 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 16,7 km/h. Przy równym tempie po 2 km masz na zegarku 7:12, a po 4 km 14:24.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 18 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-26-min": {
        title: "5 km w 26 minut — tempo i przebiegówka co km",
        description: "5 km w 26 minut: średnie tempo 5:12 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 26 minut",
        lead: "Aby przebiec 5 km w 26:00, trzeba biec średnio {pace} na kilometr, czyli ok. 11,5 km/h.",
        faq1q: "Jakie tempo na 5 km w 26 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 11,5 km/h. Przy równym tempie po 2 km masz na zegarku 10:24, a po 4 km 20:48.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 26 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "5-km-32-min": {
        title: "5 km w 32 minut — tempo i przebiegówka co km",
        description: "5 km w 32 minut: średnie tempo 6:24 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "5 km w 32 minut",
        lead: "Aby przebiec 5 km w 32:00, trzeba biec średnio {pace} na kilometr, czyli ok. 9,4 km/h.",
        faq1q: "Jakie tempo na 5 km w 32 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 9,4 km/h. Przy równym tempie po 2 km masz na zegarku 12:48, a po 4 km 25:36.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 32 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-35-min": {
        title: "10 km w 35 minut — tempo i przebiegówka co km",
        description: "10 km w 35 minut: średnie tempo 3:30 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 35 minut",
        lead: "Aby przebiec 10 km w 35:00, trzeba biec średnio {pace} na kilometr, czyli ok. 17,1 km/h.",
        faq1q: "Jakie tempo na 10 km w 35 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 17,1 km/h. Przy równym tempie po 5 km masz na zegarku 17:30, a po 8 km 28:00.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 35 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-42-min": {
        title: "10 km w 42 minut — tempo i przebiegówka co km",
        description: "10 km w 42 minut: średnie tempo 4:12 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 42 minut",
        lead: "Aby przebiec 10 km w 42:00, trzeba biec średnio {pace} na kilometr, czyli ok. 14,3 km/h.",
        faq1q: "Jakie tempo na 10 km w 42 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 14,3 km/h. Przy równym tempie po 5 km masz na zegarku 21:00, a po 8 km 33:36.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 42 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "10-km-52-min": {
        title: "10 km w 52 minut — tempo i przebiegówka co km",
        description: "10 km w 52 minut: średnie tempo 5:12 na km, tabela międzyczasów co kilometr i wariant z negative splitem. Darmowy kalkulator, bez konta.",
        name: "10 km w 52 minut",
        lead: "Aby przebiec 10 km w 52:00, trzeba biec średnio {pace} na kilometr, czyli ok. 11,5 km/h.",
        faq1q: "Jakie tempo na 10 km w 52 minut?",
        faq1a: "Średnio {pace} na kilometr, czyli 11,5 km/h. Przy równym tempie po 5 km masz na zegarku 26:00, a po 8 km 41:36.",
        faq2q: "Czy warto zacząć wolniej niż średnia?",
        faq2a: "Wielu biegaczy zaczyna odrobinę wolniej i przyspiesza w drugiej połowie. Tabela pokazuje oba warianty — sprawdź je na treningu przed startem.",
        faq3q: "Jak sprawdzić, czy 52 minut jest realne?",
        faq3a: "Wpisz wynik z innego dystansu do kalkulatora prognozy wyniku. To szacunek, nie obietnica; trasa i pogoda zmieniają czas.",
      },
      "polmaraton-1-42": {
        title: "Półmaraton w 1:42 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:42:00: średnie tempo 4:50 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:42",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:42:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:42?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 12,4 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:42 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "polmaraton-1-47": {
        title: "Półmaraton w 1:47 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 1:47:00: średnie tempo 5:04 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 1:47",
        lead: "Aby przebiec półmaraton (21,0975 km) w 1:47:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 1:47?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,8 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 1:47 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "polmaraton-2-20": {
        title: "Półmaraton w 2:20 — tempo i przebiegówka co 5 km",
        description: "Półmaraton w 2:20:00: średnie tempo 6:38 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Półmaraton w 2:20",
        lead: "Aby przebiec półmaraton (21,0975 km) w 2:20:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na półmaraton w 2:20?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 9,0 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 2:20 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "maraton-3-35": {
        title: "Maraton w 3:35 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:35:00: średnie tempo 5:06 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:35",
        lead: "Aby przebiec maraton (42,195 km) w 3:35:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:35?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,8 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:35 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "maraton-3-50": {
        title: "Maraton w 3:50 — tempo i przebiegówka co 5 km",
        description: "Maraton w 3:50:00: średnie tempo 5:27 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 3:50",
        lead: "Aby przebiec maraton (42,195 km) w 3:50:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 3:50?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 11,0 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 3:50 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "maraton-4-10": {
        title: "Maraton w 4:10 — tempo i przebiegówka co 5 km",
        description: "Maraton w 4:10:00: średnie tempo 5:55 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 4:10",
        lead: "Aby przebiec maraton (42,195 km) w 4:10:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 4:10?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 10,1 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 4:10 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
      "maraton-4-45": {
        title: "Maraton w 4:45 — tempo i przebiegówka co 5 km",
        description: "Maraton w 4:45:00: średnie tempo 6:45 na km, przebiegówka (tabela międzyczasów) co 5 km i wariant z negative splitem. Darmowy kalkulator.",
        name: "Maraton w 4:45",
        lead: "Aby przebiec maraton (42,195 km) w 4:45:00, trzeba biec średnio {pace} na kilometr.",
        faq1q: "Jakie tempo na maraton w 4:45?",
        faq1a: "Średnio {pace} na kilometr, czyli ok. 8,9 km/h.",
        faq2q: "Jak pilnować tempa na trasie?",
        faq2a: "Użyj tabeli międzyczasów co 5 km jako punktów kontrolnych; zegarek lub opaska na nadgarstek wystarczy.",
        faq3q: "Czy 4:45 jest realne?",
        faq3a: "Wpisz wynik z krótszego dystansu do kalkulatora prognozy wyniku. To szacunek, nie gwarancja; trasa i pogoda zmieniają czas.",
      },
    },
  },
  // Strony „tabela tempa” (/tabela-tempa/<dystans>): tempo na km → czas mety.
  paceTable: {
    homeCrumb: "Tabele tempa",
    sectionTitle: "Tabele tempa",
    sectionLead: "Wybierz dystans i sprawdź, jaki czas mety daje każde tempo na kilometr.",
    hubLink: "Tempo pod cel czasowy: wszystkie dystanse",
    colPace: "Tempo (min/km)",
    colTime: "Czas mety",
    colSpeed: "Prędkość (km/h)",
    print: "Drukuj tabelę (A4)",
    printFooter: "Wydolni — za darmo, bez konta: wydolni.pl",
    caption: "Tempo na kilometr i czas na mecie",
    disclaimer: "Tabela jest informacją orientacyjną: wynik zależy od trasy, pogody i formy. Nie zastępuje planu treningowego ani porady lekarza lub trenera.",
    linksTitle: "Przydatne kalkulatory",
    others: "Inne dystanse",
    linkPace: "Kalkulator tempa, czasu i dystansu",
    linkPredict: "Prognoza wyniku na zawodach",
    linkShort: "Tempo na krótkich dystansach",
    linkCooper: "Test Coopera i VO2max",
    linkTargets: "Tempo pod cel: półmaraton i maraton",
    // Strony „ile km w X minut” (/tabela-tempa/ile-km-w-<X>-minut): tempo → dystans.
    distanceInTime: {
      title: "Ile km przebiegnę w {minutes} minut? Tabela",
      description: "Ile km przebiegniesz w {minutes} minut przy tempie od 4:00 do 8:00 min/km? Tabela dystansu co 15 sekund. Darmowy kalkulator tempa, bez konta.",
      name: "Ile km w {minutes} minut",
      lead: "Biegniesz {minutes} minut w stałym tempie — ile to kilometrów? Sprawdź dystans dla tempa od 4:00 do 8:00 na kilometr.",
      caption: "Tempo na kilometr i dystans w {minutes} minut",
      colDistance: "Dystans (km)",
      disclaimer: "Tabela jest informacją orientacyjną: przy stałym tempie. Prawdziwy dystans zależy od trasy, pogody i formy. Nie zastępuje planu treningowego ani porady lekarza lub trenera.",
      faqTitle: "Najczęstsze pytania",
      faq1q: "Ile km przebiegnę w {minutes} minut?",
      faq1a: "To zależy od tempa: w tempie 6:00 min/km w {minutes} minut przebiegniesz {at6} km. Znajdź swoje tempo w tabeli powyżej.",
      faq2q: "Jak to policzyć samemu?",
      faq2a: "Dystans = czas ÷ tempo. Zamień czas na sekundy ({seconds} s), podziel przez tempo w sekundach na kilometr i otrzymasz kilometry.",
      faq3q: "A jeśli moje tempo nie jest stałe?",
      faq3a: "Tabela zakłada stałe tempo. Przy zmiennym tempie użyj kalkulatora tempa, czasu i dystansu albo prognozy wyniku na zawodach.",
      otherTimes: "Inne czasy biegu",
      linkTimeName: "Ile km w {minutes} minut",
    },
    items: {
      "5-km": {
        title: "Tempo na 5 km: tabela czasów",
        description: "Tempo na 5 km i czas mety: tabela od 3:30 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa.",
        name: "Tempo na 5 km",
        lead: "Ile trwa 5 km przy danym tempie? Sprawdź czas mety dla tempa od 3:30 do 8:00 na kilometr.",
      },
      "10-km": {
        title: "Tempo na 10 km: tabela czasów",
        description: "Tempo na 10 km i czas mety: tabela od 3:45 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa.",
        name: "Tempo na 10 km",
        lead: "Ile trwa 10 km przy danym tempie? Sprawdź czas mety dla tempa od 3:45 do 8:00 na kilometr.",
      },
      "15-km": {
        title: "Tempo na 15 km: tabela czasów",
        description: "Tempo na 15 km i czas mety: tabela od 3:45 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa.",
        name: "Tempo na 15 km",
        lead: "Ile trwa 15 km przy danym tempie? Sprawdź czas mety dla tempa od 3:45 do 8:00 na kilometr.",
      },
      "20-km": {
        title: "Tempo na 20 km: tabela czasów",
        description: "Tempo na 20 km i czas mety: tabela od 4:00 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa.",
        name: "Tempo na 20 km",
        lead: "Ile trwa 20 km przy danym tempie? Sprawdź czas mety dla tempa od 4:00 do 8:00 na kilometr.",
      },
      polmaraton: {
        title: "Tempo na półmaraton: tabela czasów",
        description: "Tempo na półmaraton (21,0975 km) i czas mety: tabela od 4:00 do 8:00 min/km co 5 sekund. Darmowy kalkulator tempa.",
        name: "Tempo na półmaraton",
        lead: "Ile trwa półmaraton (21,0975 km) przy danym tempie? Sprawdź czas mety dla tempa od 4:00 do 8:00 na kilometr.",
      },
      "30-km": {
        title: "Tempo na 30 km: tabela czasów",
        description: "Tempo na 30 km i czas mety: tabela od 4:15 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa.",
        name: "Tempo na 30 km",
        lead: "Ile trwa 30 km przy danym tempie? Sprawdź czas mety dla tempa od 4:15 do 8:00 na kilometr.",
      },
      maraton: {
        title: "Tempo na maraton: tabela czasów",
        description: "Tempo na maraton (42,195 km) i czas mety: tabela od 4:15 do 8:00 min/km co 5 sekund. Darmowy kalkulator tempa.",
        name: "Tempo na maraton",
        lead: "Ile trwa maraton (42,195 km) przy danym tempie? Sprawdź czas mety dla tempa od 4:15 do 8:00 na kilometr.",
      },
      "3-km": {
        title: "Tempo na 3 km: tabela czasów",
        description: "Tempo na 3 km i czas mety: tabela od 3:00 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa, bez konta.",
        name: "Tempo na 3 km",
        lead: "Ile trwa 3 km przy danym tempie? Sprawdź czas dla tempa od 3:00 do 8:00 na kilometr — przydatne np. przy testach i zawodach szkolnych.",
      },
      "1500-m": {
        title: "Tempo na 1500 m: tabela czasów",
        description: "Tempo na 1500 m i czas mety: tabela od 3:00 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowy kalkulator tempa, bez konta.",
        name: "Tempo na 1500 m",
        lead: "Ile trwa 1500 m (3,75 okrążenia bieżni) przy danym tempie? Sprawdź czas dla tempa od 3:00 do 8:00 na kilometr.",
      },
      mila: {
        title: "Tempo na milę: tabela czasów",
        description: "Ile minut trwa mila (1609 m) przy danym tempie na km: tabela od 3:00 do 8:00 min/km co 5 sekund, z prędkością w km/h. Darmowa.",
        name: "Tempo na milę",
        lead: "Ile trwa mila (1,609344 km) przy danym tempie? Sprawdź czas dla tempa od 3:00 do 8:00 na kilometr.",
      },
    },
  },
} as const;
