# Regulamin serwisu Wydolni

> **SZKIC DO PRZEGLĄDU PRZEZ PRAWNIKA. To nie jest porada prawna ani dokument obowiązujący.**
> Przygotował Claude (agent AI) dla mrAPP s.c. 2026-11-02 na podstawie `docs/research/prawo_i_licencje.md`,
> `docs/PLAN_DZIALANIA.md` i szablonów z `docs/baza-wiedzy/10-szablony-dokumentow-prawnych/`.
> Nie publikować przed przeglądem prawnika i decyzją właścicieli (Rafał, Maciej).
> Znaczniki: `[DO UZUPEŁNIENIA: …]` to brakujące dane, `[DO DECYZJI: …]` to wybór właścicieli lub prawnika,
> „⚖️ Uwaga dla prawnika” to pytanie lub wątpliwość. Wspólna lista terminów: `docs/legal/README.md`.

Wersja: szkic 0.2 z 2026-11-16 · Obowiązuje od: [DO UZUPEŁNIENIA: data wejścia w życie]

Regulamin jest regulaminem świadczenia usług drogą elektroniczną w rozumieniu art. 8 ustawy o świadczeniu usług
drogą elektroniczną (UŚUDE). Określa zasady korzystania z Serwisu, także zasady moderacji treści wymagane przez
art. 14 DSA. Szczegółowe zasady społeczności są w Regulaminie społeczności, który jest częścią Regulaminu.

---

## § 1. Postanowienia ogólne

1. Serwis prowadzi **mrAPP s.c.** [DO UZUPEŁNIENIA: pełna nazwa spółki cywilnej, imiona i nazwiska wspólników, adres siedziby, NIP, REGON] (dalej: **Usługodawca**).
2. Kontakt z Usługodawcą: kontakt@mrapp.pl (**Punkt kontaktowy**). Ten sam adres służy
   do Reklamacji, spraw dotyczących danych osobowych, Zgłoszeń, Odwołań oraz kontaktu z organami państw członkowskich UE,
   Komisją Europejską i Europejską Radą ds. Usług Cyfrowych (art. 11 i 12 DSA). Korespondencję prowadzimy po polsku
   i po angielsku.
3. Usługi w Serwisie są **nieodpłatne**. Usługodawca nie pobiera opłat za Konto ani za żadną funkcję opisaną w § 3.
4. Regulamin udostępniamy nieodpłatnie przed zawarciem umowy na Stronie i w Aplikacji w formie, która pozwala go
   pobrać, utrwalić i wydrukować (plik PDF).
5. Dokumenty powiązane, które Użytkownik akceptuje lub o których jest informowany:
   1. Regulamin społeczności (`regulamin-spolecznosci.md`) — część Regulaminu;
   2. Polityka prywatności (`polityka-prywatnosci.md`) — informacja o przetwarzaniu danych, nie umowa;
   3. Zastrzeżenia zdrowotne (`zastrzezenia-zdrowotne.md`) — informacja o charakterze Serwisu.

> ⚖️ Uwaga dla prawnika: (a) Spółka cywilna nie ma osobowości prawnej, więc formalnie usługodawcami
> i współadministratorami danych są wspólnicy. Jak to zapisać w § 1 i w Polityce prywatności (art. 5 UŚUDE,
> art. 13 RODO)? (b) Otwarta decyzja D6/pytanie 18: czy platformę prowadzić w osobnej spółce celowej (sp. z o.o.),
> żeby oddzielić ryzyko RODO/DSA od KosztorysAPP i uzyskać osobowość prawną potrzebną do konta organizacji
> w Apple Developer. Jeśli tak — zmienia się Usługodawca we wszystkich Dokumentach i trzeba to zrobić przed
> publicznym startem.

## § 2. Definicje

Terminy pisane wielką literą znaczą:

1. **Usługodawca** — podmiot wskazany w § 1 ust. 1.
2. **Serwis** — platforma Wydolni: Strona i Aplikacja wraz z usługami opisanymi w § 3.
3. **Strona** — serwis internetowy pod adresem wydolni.app wraz z domenami, które na niego przekierowują.
4. **Aplikacja** — aplikacja mobilna Wydolni na systemy iOS i Android.
5. **Gość** — osoba, która korzysta z Serwisu bez Konta.
6. **Użytkownik** — osoba fizyczna, która ukończyła 16 lat i ma Konto. Trener i Zawodnik są Użytkownikami.
7. **Konto** — indywidualne konto Użytkownika w Serwisie, chronione hasłem albo logowaniem przez Apple lub Google.
8. **Zawodnik** — Użytkownik, który wysłał Zaproszenie Trenerowi (w relacji z tym Trenerem).
9. **Trener** — Użytkownik, który przyjął Zaproszenie od Zawodnika.
10. **Zaproszenie** — zaproszenie wysłane przez Zawodnika Trenerowi, z wybranym zakresem uprawnień; obowiązuje,
    dopóki którakolwiek ze stron go nie cofnie.
11. **Notatka Trenera** — uwaga Trenera do dnia planu lub aktywności Zawodnika; widzą ją tylko Zawodnik i Trener.
12. **Dane treningowe** — aktywności (czas, dystans, tempo, przewyższenie, moc, kadencja, trasy GPS), plan
    treningowy, starty i wyniki, buty, strefy tempa.
13. **Dane o zdrowiu** — dane, z których można wnioskować o stanie zdrowia: tętno (także w aktywnościach) i strefy
    tętna, HRV, tętno spoczynkowe, sen, gotowość, waga, samopoczucie, notatki o kontuzjach i chorobach, flagi
    regeneracji, odpowiedzi w ankiecie zdrowia oraz Dane żywieniowe. Są to dane szczególnej kategorii
    z art. 9 RODO.
14. **Dane żywieniowe** — posiłki, produkty, przepisy, kalorie, makroskładniki i cele żywieniowe. Są częścią Danych
    o zdrowiu, ale wymagają osobnej zgody.
15. **Zgody zdrowotne** — odrębne, wyraźne zgody z art. 9 ust. 2 lit. a RODO:
    1. **Zgoda zdrowotna** — na przetwarzanie Danych o zdrowiu poza Danymi żywieniowymi;
    2. **Zgoda żywieniowa** — na przetwarzanie Danych żywieniowych;
    3. **Zgoda na wgląd Trenera** — na udostępnienie Danych o zdrowiu konkretnemu Trenerowi, wyrażana osobno
       dla każdego Zaproszenia.
16. **Import pliku** — wczytanie przez Użytkownika pliku FIT lub GPX z aktywnością albo trasą.
17. **Integracja** — połączenie Konta z zewnętrznym źródłem danych: Health Connect (Android), Apple Zdrowie
    (HealthKit), Garmin Connect albo Strava.
18. **Dane ze Stravy** — dane pobrane przez Integrację ze Stravą; Serwis oznacza je jako pochodzące ze Stravy.
19. **Profil publiczny** — opcjonalna, domyślnie wyłączona, publicznie dostępna strona Użytkownika, na której
    widać tylko pola zaznaczone przez Użytkownika.
20. **Strefa prywatności** — obszar wokół miejsca wskazanego przez Użytkownika (np. domu), w którym trasy GPS są
    ukrywane we wszystkich widokach poza widokiem samego Użytkownika.
21. **Komentarz** — publiczny wpis Użytkownika pod Wpisem na Blogu.
22. **Treści Użytkownika** — Komentarze, pola Profilu publicznego (nazwa, zdjęcie, opis), Notatki Trenera
    i inne treści, które Użytkownik zamieszcza w Serwisie.
23. **Treści redakcyjne** — treści przygotowane przez Usługodawcę: Wpisy na Blogu, Katalog jednostek, opisy
    kalkulatorów, słownik pojęć, karty butów.
24. **Blog** i **Wpis** — publiczna część Strony z Treściami redakcyjnymi i pojedynczy artykuł na Blogu.
25. **Katalog jednostek** — biblioteka jednostek treningowych Usługodawcy.
26. **Redakcja** — osoby działające w imieniu Usługodawcy, które weryfikują i zatwierdzają Treści redakcyjne.
27. **Agenci AI** — narzędzia sztucznej inteligencji, których Usługodawca używa na zapleczu do zbierania faktów
    i przygotowywania szkiców Treści redakcyjnych. Nie mają dostępu do danych Użytkowników.
28. **Zgłoszenie** — zawiadomienie o treści, która zdaniem zgłaszającego jest nielegalna albo niezgodna
    z Regulaminem lub Regulaminem społeczności (art. 16 DSA).
29. **Blokada** — funkcja, którą Użytkownik ogranicza kontakt innego Użytkownika z sobą.
30. **Środek moderacyjny** — decyzja Usługodawcy, która ogranicza widoczność Treści Użytkownika albo możliwość
    korzystania z Serwisu.
31. **Uzasadnienie** — informacja o Środku moderacyjnym i jego przyczynach (art. 17 DSA).
32. **Odwołanie** — wniosek o ponowne rozpatrzenie Środka moderacyjnego albo decyzji w sprawie Zgłoszenia.
33. **Reklamacja** — zgłoszenie, że usługa nie działa zgodnie z Regulaminem lub umową.
34. **Beta zamknięta** — okres testów Serwisu przed publicznym startem, z rejestracją tylko na zaproszenie.
    **Tester** — Użytkownik korzystający z Serwisu w Becie zamkniętej.
35. **Eksport danych** — pobranie przez Użytkownika kopii jego danych z Serwisu.
36. **Usunięcie Konta** — rozwiązanie umowy przez Użytkownika wraz z usunięciem jego danych (§ 18).
37. **Dokumenty** — Regulamin, Regulamin społeczności, Polityka prywatności i Zastrzeżenia zdrowotne.
38. **Konsument** — Użytkownik, który korzysta z Serwisu niezwiązanie bezpośrednio ze swoją działalnością
    gospodarczą lub zawodową (art. 22¹ Kodeksu cywilnego).
39. **RODO**, **DSA**, **AI Act**, **UŚUDE**, **UPK** — odpowiednio: rozporządzenie (UE) 2016/679, rozporządzenie
    (UE) 2022/2065 o usługach cyfrowych, rozporządzenie (UE) 2024/1689 o sztucznej inteligencji, ustawa
    o świadczeniu usług drogą elektroniczną, ustawa o prawach konsumenta.

## § 3. Usługi

1. **Bez Konta** (Gość) Serwis udostępnia:
   1. kalkulatory biegowe (tempo, czas, dystans, prognoza wyniku, strefy tętna, tempa treningowe, korekta trasy,
      ładowanie węglowodanami, plan żeli, nawodnienie);
   2. Katalog jednostek i słownik pojęć;
   3. Blog, w tym możliwość czytania Komentarzy;
   4. formularz Zgłoszenia.
2. **Z Kontem** (Użytkownik) Serwis udostępnia dodatkowo:
   1. profil treningowy, strefy tętna i tempa z historią zmian;
   2. dziennik treningowy: wpis ręczny, Import pliku, analiza aktywności;
   3. plan treningowy: kalendarz, generator planu pod start, porównanie planu z wykonaniem;
   4. kalendarz startów, prognozę, plan tempa na trasie i zapis wyniku;
   5. regenerację: wagę, sen, tętno spoczynkowe, HRV, gotowość i flagi regeneracji — po wyrażeniu Zgody zdrowotnej;
   6. żywienie: posiłki, produkty, przepisy i cel dnia — po wyrażeniu Zgody żywieniowej;
   7. buty: przebieg, rotację i przypomnienia o wymianie;
   8. współpracę z Trenerem (§ 8);
   9. Komentarze i Profil publiczny (Regulamin społeczności);
   10. Integracje (§ 9);
   11. Eksport danych i Usunięcie Konta.
3. Obliczenia w Serwisie (strefy, tempa, prognozy, cele żywieniowe, flagi regeneracji) wykonuje deterministyczny
   kod według opisanych wzorów. W obecnej wersji Serwis **nie udostępnia Użytkownikom funkcji sztucznej
   inteligencji** i nie przekazuje ich danych do modeli AI.
4. Usługodawca może udostępniać funkcje stopniowo. Funkcja, której jeszcze nie uruchomiono (np. Integracja
   z Garmin Connect lub ze Stravą), nie jest częścią usługi, dopóki nie pojawi się w Serwisie.
5. Serwis ma charakter sportowy i wellness. Nie jest wyrobem medycznym, nie diagnozuje, nie leczy i nie zastępuje
   porady lekarza, fizjoterapeuty ani dietetyka (Zastrzeżenia zdrowotne).

> ⚖️ Uwaga dla prawnika: art. 3 ust. 1 pkt 11 i rozdz. 5b UPK — usługa jest nieodpłatna, ale Użytkownik
> dostarcza dane osobowe. Czy przepisy o usługach cyfrowych (zgodność z umową, zmiany usługi) stosujemy w pełni?
> Szkic zakłada, że tak (§ 16, § 20).

## § 4. Wymagania techniczne i zagrożenia

1. Do korzystania z Serwisu potrzebne są: urządzenie z dostępem do Internetu, aktualna przeglądarka
   (Chrome, Firefox, Safari lub Edge w wersji wspieranej przez producenta) z włączonym JavaScriptem albo
   Aplikacja na [DO UZUPEŁNIENIA: minimalne wersje iOS i Android], a do Konta — aktywny adres e-mail.
2. Integracje wymagają konta u dostawcy (Garmin, Strava) albo aplikacji systemowej (Health Connect, Apple Zdrowie).
3. Zgodnie z art. 6 UŚUDE informujemy o szczególnych zagrożeniach korzystania z usług drogą elektroniczną:
   przejęcie hasła (phishing), złośliwe oprogramowanie na urządzeniu, korzystanie z niezabezpieczonych sieci Wi-Fi,
   dostęp osób trzecich do odblokowanego telefonu. Zalecamy silne, unikalne hasło, blokadę ekranu i aktualne
   oprogramowanie.
4. Aplikacja może przechowywać część danych na urządzeniu (pamięć podręczna do pracy offline). Usunięcie Aplikacji
   albo wylogowanie usuwa te dane z urządzenia.

## § 5. Konto i zawarcie umowy

1. Konto może założyć osoba, która **ukończyła 16 lat**. Przy rejestracji Użytkownik podaje datę urodzenia
   i oświadcza, że ma co najmniej 16 lat. Usługodawca może usunąć Konto, jeśli poweźmie wiarygodną informację,
   że należy do osoby młodszej.
2. Konto zakłada się przez podanie adresu e-mail i hasła albo przez logowanie z Apple lub Google. Konto
   z adresem e-mail wymaga potwierdzenia adresu linkiem.
3. Do założenia Konta trzeba zaakceptować Regulamin (wraz z Regulaminem społeczności) i potwierdzić zapoznanie się
   z Polityką prywatności. Zgody zdrowotne nie są warunkiem założenia Konta (§ 7).
4. Umowa o świadczenie usług zostaje zawarta z chwilą założenia Konta, na czas nieokreślony.
5. Jedna osoba może mieć jedno Konto. Konto jest osobiste: nie wolno go udostępniać ani przenosić na inne osoby.
6. Użytkownik dba o poufność hasła i niezwłocznie informuje Punkt kontaktowy o podejrzeniu przejęcia Konta.
7. Gość korzysta z usług z § 3 ust. 1 bez zawierania umowy o Konto; korzystanie z tych usług oznacza akceptację
   Regulaminu w zakresie, który ich dotyczy.

> ⚖️ Uwaga dla prawnika: czy dla funkcji zdrowotnych i żywieniowych podnieść próg do 18 lat (raport prawny § 4.6)?
> Szkic przyjmuje 16+ dla Konta i blokadę celów redukcyjnych dla osób poniżej 18 lat (§ 14 ust. 3).

## § 6. Beta zamknięta

1. Do czasu publicznego startu Serwis działa w Becie zamkniętej. Konto może wtedy założyć tylko osoba
   z zaproszeniem od Usługodawcy.
2. W Becie zamkniętej:
   1. funkcje mogą się zmieniać, być niedostępne lub działać z błędami;
   2. Usługodawca może poprosić Testera o opinie; udział w ankietach jest dobrowolny;
   3. jeśli zmiana techniczna wymaga usunięcia lub przeniesienia danych Testerów, Usługodawca uprzedza
      o tym e-mailem co najmniej [DO DECYZJI: liczba dni, propozycja 14] dni wcześniej i umożliwia Eksport danych.
3. Prawa Testera dotyczące danych osobowych, Zgód zdrowotnych, Eksportu danych i Usunięcia Konta są takie same jak
   po publicznym starcie.
4. Z chwilą publicznego startu Konta Testerów działają dalej na zasadach Regulaminu obowiązującego w dniu startu.
   Jeśli Regulamin się zmieni, stosuje się § 20.

## § 7. Zgody zdrowotne

1. Dane o zdrowiu przetwarzamy wyłącznie na podstawie Zgód zdrowotnych. Każdą z nich Użytkownik wyraża osobno,
   przez zaznaczenie pola, które domyślnie jest puste.
2. Zgody zdrowotne nie są warunkiem zawarcia ani wykonania umowy. Bez nich Użytkownik korzysta z Serwisu
   w zakresie, który nie wymaga Danych o zdrowiu (np. plan, starty, buty, kalkulatory, dziennik bez tętna).
3. Użytkownik może wycofać każdą Zgodę zdrowotną w ustawieniach Konta równie łatwo, jak ją wyraził. Skutki
   wycofania opisuje Polityka prywatności (§ 5).
4. Dane o zdrowiu nigdy nie są publiczne, nie służą reklamie i nie są przekazywane Agentom AI.

## § 8. Trener

1. Współpracę z Trenerem rozpoczyna zawsze Zawodnik, wysyłając Zaproszenie. Trener musi mieć Konto.
2. W Zaproszeniu Zawodnik wybiera zakres uprawnień Trenera: podgląd dziennika i planu, edycja planu, Notatki
   Trenera. Wgląd w Dane o zdrowiu wymaga dodatkowo Zgody na wgląd Trenera dla tego Trenera.
3. Zawodnik i Trener mogą w każdej chwili cofnąć Zaproszenie. Trener traci dostęp natychmiast.
4. Trener nie widzi Danych ze Stravy ani tras GPS w obrębie Stref prywatności Zawodnika.
5. Trener może korzystać z danych Zawodnika wyłącznie w Serwisie i wyłącznie po to, by z nim współpracować.
   Nie wolno mu ich kopiować, pobierać, udostępniać ani wykorzystywać w innym celu.
6. Usługodawca nie jest stroną relacji Zawodnik–Trener, nie weryfikuje kwalifikacji Trenera i nie odpowiada
   za jego zalecenia. Ewentualne rozliczenia między nimi odbywają się poza Serwisem.

> ⚖️ Uwaga dla prawnika: Trener działający zawodowo może być wobec danych Zawodnika odrębnym administratorem.
> Czy wystarczy zobowiązanie z ust. 5, czy potrzebne są osobne warunki dla Trenerów (np. oświadczenie przy
> przyjęciu Zaproszenia)? Czy Trener-przedsiębiorca nadal jest „Użytkownikiem” w rozumieniu § 2 pkt 6?

## § 9. Import plików i Integracje

1. Użytkownik może dodawać aktywności przez Import pliku albo wpis ręczny. Dane z Importu pliku należą do
   Użytkownika i są przetwarzane jak pozostałe Dane treningowe.
2. Integracje działają na podstawie regulaminów ich dostawców (Google, Apple, Garmin, Strava). Użytkownik
   łączy i odłącza Integrację w ustawieniach Konta. Usługodawca nie odpowiada za przerwy w działaniu usług
   dostawców ani za zmiany ich interfejsów.
3. Health Connect i Apple Zdrowie: Serwis prosi tylko o uprawnienia potrzebne do funkcji wybranych przez
   Użytkownika i nie zapisuje do nich danych, które nie pochodzą z pomiaru lub wpisu Użytkownika.
4. **Dane ze Stravy** (funkcja planowana):
   1. widzi wyłącznie Użytkownik, który połączył Integrację; nie są pokazywane Trenerowi, na Profilu publicznym,
      w Komentarzach ani innym Użytkownikom;
   2. nie są przekazywane żadnym narzędziom ani modelom sztucznej inteligencji;
   3. są przechowywane w pamięci podręcznej najwyżej 7 dni; zmiany i usunięcia dokonane w Stravie uwzględniamy
      w ciągu 48 godzin;
   4. po odłączeniu Integracji albo Usunięciu Konta usuwamy je niezwłocznie, najpóźniej w 30 dni.
5. **Garmin Connect** (funkcja planowana): dane z Garmina oznaczamy nazwą źródła i modelu urządzenia, także
   w Eksporcie danych.

> ⚖️ Uwaga dla prawnika: raport § 3.1 i pytanie 6 — czy zakaz cache powyżej 7 dni (Strava API Policy pkt 6.2)
> obejmuje trwałe przechowywanie aktywności w dzienniku? Szkic przyjmuje wariant bezpieczny: Dane ze Stravy
> to podgląd, a dziennik opiera się na Imporcie pliku, Health Connect/HealthKit i Garminie.

## § 10. Zasady korzystania

1. Użytkownik i Gość korzystają z Serwisu zgodnie z prawem, Dokumentami i dobrymi obyczajami.
2. Zabronione jest w szczególności:
   1. zamieszczanie treści bezprawnych oraz treści zabronionych przez Regulamin społeczności (§ 2 tego dokumentu);
   2. podawanie cudzych danych osobowych bez podstawy prawnej, w tym cudzych Danych o zdrowiu;
   3. podszywanie się pod inne osoby, w tym pod Redakcję lub Trenera;
   4. zakładanie Kont automatycznie, korzystanie z cudzego Konta i obchodzenie Blokad lub Środków moderacyjnych;
   5. automatyczne pobieranie treści Serwisu (scraping), w tym Katalogu jednostek, bez zgody Usługodawcy;
   6. ingerowanie w działanie Serwisu, obchodzenie zabezpieczeń, wprowadzanie złośliwego oprogramowania;
   7. wprowadzanie do Serwisu danych zmyślonych w celu wprowadzenia w błąd innych Użytkowników (np. fałszywych
      wyników na Profilu publicznym);
   8. reklama, linki afiliacyjne i spam bez zgody Usługodawcy.
3. Zakaz z ust. 2 pkt 2 nie dotyczy danych, które Użytkownik wprowadza o sobie.

## § 11. Treści Użytkownika

1. Użytkownik odpowiada za Treści Użytkownika i zachowuje do nich prawa.
2. Zamieszczając Komentarz lub publikując Profil publiczny, Użytkownik udziela Usługodawcy nieodpłatnej,
   niewyłącznej licencji bez ograniczeń terytorialnych na wyświetlanie i przechowywanie tych treści w Serwisie,
   w zakresie potrzebnym do świadczenia usługi, na czas ich publikacji. Licencja nie obejmuje Danych o zdrowiu
   i nie uprawnia do wykorzystania treści poza Serwisem (np. w reklamie) bez osobnej zgody.
3. Użytkownik może usunąć swoje Komentarze i wyłączyć Profil publiczny w każdej chwili.

## § 12. Moderacja (art. 14 DSA)

1. Usługodawca moderuje Treści Użytkownika według Regulaminu społeczności. Moderacja obejmuje:
   1. przyjmowanie Zgłoszeń od każdej osoby, także bez Konta;
   2. automatyczny filtr słów i limit liczby Komentarzy, który może wstrzymać Komentarz do przeglądu przez
      człowieka — filtr nie podejmuje decyzji o usunięciu;
   3. przegląd przez osoby działające w imieniu Usługodawcy;
   4. Środki moderacyjne opisane w Regulaminie społeczności (§ 7), od ukrycia Komentarza do rozwiązania umowy.
2. Każdy Środek moderacyjny ma Uzasadnienie, a od każdej decyzji przysługuje Odwołanie
   (Regulamin społeczności § 8–9).
3. Przy moderacji Usługodawca działa starannie, obiektywnie i proporcjonalnie, z poszanowaniem wolności
   wypowiedzi i innych praw podstawowych (art. 14 ust. 4 DSA).
4. Usługodawca nie odpowiada za Treści Użytkownika, o których bezprawnym charakterze nie wiedział; po uzyskaniu
   wiarygodnej wiadomości (np. ze Zgłoszenia) niezwłocznie uniemożliwia do nich dostęp (art. 6 DSA).

## § 13. Treści redakcyjne i sztuczna inteligencja

1. Treści redakcyjne mają charakter edukacyjny i informacyjny.
2. Część Treści redakcyjnych przygotowujemy z pomocą Agentów AI. Każdy taki tekst przed publikacją weryfikuje
   i zatwierdza Redakcja, która ponosi za niego odpowiedzialność redakcyjną. Takie teksty oznaczamy dopiskiem
   „Tekst przygotowany z pomocą narzędzi AI i zweryfikowany przez redakcję”. Obrazy wygenerowane przez AI zawsze
   oznaczamy.
3. Redaktor odpowiedzialny: [DO UZUPEŁNIENIA: redaktor odpowiedzialny — imię i nazwisko].
4. Agenci AI nie mają dostępu do danych Użytkowników, Treści Użytkownika ani Danych ze Stravy.
5. Prawa do Treści redakcyjnych, Katalogu jednostek, kodu i wyglądu Serwisu przysługują Usługodawcy lub jego
   licencjodawcom. [DO DECYZJI: licencja Katalogu jednostek — „wszystkie prawa zastrzeżone” albo CC BY-NC dla opisów]. Dane produktów spożywczych pochodzą m.in. z Open Food Facts (licencja ODbL) — oznaczamy to przy danych.
6. Błędy w Treściach redakcyjnych i wnioski o usunięcie danych osobowych z Wpisu można zgłaszać na Punkt
   kontaktowy. Wydawców i autorów, którzy uważają, że naruszamy ich prawa, prosimy o kontakt — odpowiadamy
   w ciągu 48 godzin.

> ⚖️ Uwaga dla prawnika: (a) AI Act art. 50 ust. 4 — czy proces „Agent przygotowuje szkic, Redakcja
> merytorycznie weryfikuje i zatwierdza, zatwierdzenie jest logowane” spełnia wyjątek kontroli redakcyjnej
> (pytanie 4)? Oznaczamy dobrowolnie mimo wyjątku. (b) Czy Blog z cotygodniowym przeglądem jest „prasą”
> (rejestracja tytułu, redaktor naczelny) — pytanie 3.

## § 14. Charakter Serwisu i zdrowie

1. Serwis wspiera trening i nawyki zdrowego stylu życia. Wyniki obliczeń są orientacyjne i opierają się na
   wzorach populacyjnych oraz danych z urządzeń, które mogą być niedokładne.
2. Użytkownik dostosowuje trening i żywienie do swojego stanu zdrowia i w razie wątpliwości konsultuje je
   z lekarzem. Sytuacje, w których trzeba przerwać trening i szukać pomocy, opisują Zastrzeżenia zdrowotne.
3. Osobom poniżej 18 lat Serwis nie pozwala ustawić celu redukcji masy ciała ani deficytu kalorycznego.

## § 15. Odpowiedzialność

1. Usługodawca odpowiada wobec Użytkowników na zasadach ogólnych. Postanowienia Regulaminu nie wyłączają ani nie
   ograniczają odpowiedzialności Usługodawcy wobec Konsumenta w zakresie, w jakim prawo na to nie pozwala, w tym
   za szkodę na osobie i szkodę wyrządzoną umyślnie.
2. Usługodawca nie odpowiada za:
   1. Treści Użytkownika na zasadach § 12 ust. 4;
   2. zalecenia Trenera i ustalenia między Zawodnikiem a Trenerem;
   3. dokładność pomiarów urządzeń i danych dostarczonych przez dostawców Integracji;
   4. przerwy w działaniu Serwisu spowodowane siłą wyższą lub działaniem osób trzecich, za które nie odpowiada.

> ⚖️ Uwaga dla prawnika: pytanie 12 — jak sformułować ust. 2, żeby nie był klauzulą niedozwoloną
> (art. 385³ pkt 1 i 2 KC)? Czy potrzebne jest ubezpieczenie OC?

## § 16. Dostępność i zmiany Serwisu

1. Usługodawca dąży do ciągłej dostępności Serwisu, ale może go czasowo wyłączyć z powodu prac technicznych,
   aktualizacji lub zagrożenia bezpieczeństwa; o planowanych przerwach dłuższych niż [DO DECYZJI: liczba godzin, propozycja 4] godziny informujemy z wyprzedzeniem w Serwisie.
2. Usługodawca dostarcza aktualizacje potrzebne do zachowania zgodności usługi z umową i bezpieczeństwa.
3. Usługodawca może zmieniać funkcje Serwisu z uzasadnionych przyczyn (rozwój produktu, zmiana przepisów, zmiana
   warunków dostawców Integracji, bezpieczeństwo). Jeśli zmiana istotnie i negatywnie wpływa na dostęp do usługi
   lub korzystanie z niej, informujemy o niej z wyprzedzeniem co najmniej [DO DECYZJI: liczba dni, propozycja 14] dni,
   a Konsument może wypowiedzieć umowę ze skutkiem natychmiastowym i pobrać Eksport danych.
4. O zakończeniu świadczenia usług w całości informujemy co najmniej [DO DECYZJI: liczba dni, propozycja 60] dni
   wcześniej i umożliwiamy Eksport danych do dnia zakończenia.

## § 17. Reklamacje

1. Reklamację można złożyć na Punkt kontaktowy albo przez formularz w Serwisie.
2. Reklamacja powinna zawierać: adres e-mail Konta (jeśli dotyczy Konta), opis problemu i oczekiwany sposób
   rozwiązania. Jeśli brakuje informacji potrzebnych do rozpatrzenia, poprosimy o uzupełnienie.
3. Odpowiadamy w ciągu **14 dni** od otrzymania Reklamacji, na adres e-mail, z którego ją wysłano.
4. Konsument może skorzystać z pozasądowych sposobów rozwiązywania sporów, m.in. pomocy miejskiego lub powiatowego
   rzecznika konsumentów, organizacji konsumenckich i wojewódzkiego inspektoratu Inspekcji Handlowej.
5. Reklamacja nie ogranicza praw Konsumenta wynikających z UPK, w tym z przepisów o usługach cyfrowych.

> ⚖️ Uwaga dla prawnika: unijna platforma ODR została zlikwidowana w 2025 r. — potwierdzić, że Regulamin nie musi
> już do niej odsyłać, i sprawdzić aktualną listę podmiotów z ust. 4.

## § 18. Usunięcie Konta i rozwiązanie umowy

1. Użytkownik może w każdej chwili usunąć Konto w Aplikacji i na Stronie (Ustawienia → Usuń konto). Przed usunięciem
   Serwis proponuje Eksport danych. Usunięcie Konta jest równoznaczne z wypowiedzeniem umowy ze skutkiem
   natychmiastowym.
2. Skutki Usunięcia Konta:
   1. natychmiast: wylogowanie na wszystkich urządzeniach, wyłączenie Profilu publicznego, ukrycie Komentarzy,
      cofnięcie Zaproszeń, odłączenie Integracji;
   2. w ciągu [DO DECYZJI: liczba dni, propozycja 7] dni: trwałe usunięcie danych z bazy i plików, w tym
      Komentarzy [DO DECYZJI: Komentarze usuwane czy anonimizowane jako „Użytkownik usunięty” — propozycja: usuwane];
   3. z kopii zapasowych: po ich rotacji, najpóźniej po [DO UZUPEŁNIENIA: okres rotacji kopii zapasowych];
   4. zachowujemy w postaci pseudonimizowanej tylko dowody akceptacji Dokumentów i wyrażenia lub wycofania zgód
      oraz dane potrzebne do rozpatrzenia toczących się Reklamacji, Zgłoszeń i Odwołań — na okres wskazany
      w Polityce prywatności (§ 6).
3. Usługodawca może wypowiedzieć umowę:
   1. ze skutkiem natychmiastowym — przy rażącym naruszeniu Regulaminu (np. treści nielegalne, przejęcie cudzego
      Konta, ataki na Serwis) albo powtarzających się naruszeniach mimo ostrzeżeń, jako Środek moderacyjny
      z Uzasadnieniem i prawem do Odwołania;
   2. z zachowaniem [DO DECYZJI: liczba dni, propozycja 30] dni wypowiedzenia — z innych ważnych przyczyn
      (zakończenie świadczenia usług, zmiana przepisów uniemożliwiająca świadczenie usługi).
4. Konto nieaktywne przez [DO DECYZJI: propozycja 24 miesiące] usuwamy po uprzedzeniu e-mailem co najmniej
   [DO DECYZJI: propozycja 30] dni wcześniej. Zalogowanie się przed tym terminem zatrzymuje usunięcie.

## § 19. Dane osobowe

Zasady przetwarzania danych osobowych, w tym Danych o zdrowiu, opisuje Polityka prywatności.

## § 20. Zmiany Regulaminu

1. Usługodawca może zmienić Regulamin z ważnych przyczyn: zmiana przepisów lub orzecznictwa, decyzja organu,
   zmiana funkcji Serwisu, zmiana warunków dostawców Integracji lub podmiotów przetwarzających, bezpieczeństwo,
   przeciwdziałanie nadużyciom, publiczny start Serwisu po Becie zamkniętej, zmiana Usługodawcy w wyniku
   przeniesienia działalności.
2. O zmianie informujemy e-mailem i w Serwisie co najmniej **[DO DECYZJI: liczba dni, propozycja 14] dni** przed jej
   wejściem w życie, z wyróżnieniem zmienionych postanowień. Termin liczymy w dniach kalendarzowych, bez dnia
   zawiadomienia.
3. Krótszy termin stosujemy tylko, gdy wymaga tego prawo lub decyzja organu, bezpieczeństwo albo gdy zmiana jest
   wyłącznie korzystna dla Użytkowników. Powód skrócenia terminu podajemy w zawiadomieniu.
4. Użytkownik, który nie akceptuje zmian, może przed ich wejściem w życie usunąć Konto (§ 18). Do tego czasu
   obowiązuje dotychczasowy Regulamin. Po wejściu zmian w życie Serwis prosi Użytkownika o wyraźną akceptację
   nowej wersji przy następnym logowaniu.
5. Archiwalne wersje Regulaminu są dostępne pod stałymi adresami na Stronie.

## § 21. Postanowienia końcowe

1. Do umowy stosuje się prawo polskie. Wybór prawa nie pozbawia Konsumenta ochrony, którą zapewniają mu
   bezwzględnie obowiązujące przepisy państwa jego zwykłego pobytu.
2. Spory rozstrzyga sąd właściwy według przepisów ogólnych.
3. Jeśli któreś postanowienie Regulaminu okaże się nieważne, pozostałe obowiązują nadal.
4. Regulamin wchodzi w życie [DO UZUPEŁNIENIA: data wejścia w życie].
