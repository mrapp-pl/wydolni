# Identyfikacja wizualna Wydolni — paleta „Leśna” + Figtree + „kokpit”

Decyzje właściciela: 2026-11-02 (paleta, font, logo) i 2026-11-09 („kokpit z kolorami obszarów”: gęściej, kafle,
pierścienie postępu, kolor na obszar). Wartości są w `packages/ui-tokens/src/index.ts` (jedyne źródło);
ten plik opisuje zasady i powody.

## Charakter

Płasko i „jak dziennik biegacza na papierze”, z inspiracją Stravą: ciepłe złamane biele, prawie czarny tusz,
**jeden** kolor sygnałowy. Zamiast pomarańczu Stravy — leśna zieleń (bieganie w terenie, polskie lasy;
odróżnia nas od Spotify, Duolingo i Androida). Bez gradientów i cieni; głębię daje kolor powierzchni
i cienkie linie. Promienie: pola 8 px, kafle i karty 14 px, arkusze 16 px; przyciski i plakietki to pigułki.

### Kokpit (2026-11-09)
Pierwsza wersja była „za duża i nieczytelna” (dużo przewijania, typowe przyciski). Zasady kokpitu:
- **Ekran ma się mieścić bez przewijania** tam, gdzie to możliwe: pulpit = kafle celów + dziś + tydzień na jednym ekranie.
- **Liczba przed opisem:** kafel to ikona obszaru + nazwa (12 px), duża liczba, jedna linia kontekstu, pierścień postępu.
  Opisy i wyjaśnienia tylko tam, gdzie bez nich nie da się działać; resztę chowamy pod rozwijane „Więcej” / „Jak to liczymy”.
- **Kontrolki niższe na myszce (32–40 px), pełne 44 px na dotyku** (`pointer-coarse:min-h-11`).
- **Akcje drugorzędne schowane:** w wierszu widać jedną akcję (np. „Zrobione”), reszta pod „Więcej”.

## Kolory

| Token | Jasny | Ciemny | Do czego |
|---|---|---|---|
| `bg` | `#F7F6F1` papier | `#0E1411` | tło strony/ekranu |
| `surface` | `#FFFFFF` | `#161D19` | karty, panele |
| `ink` | `#151A16` tusz | `#ECEFEA` | tekst główny |
| `muted` | `#5E655F` | `#9AA39C` | tekst pomocniczy |
| `line` | `#E0E2DC` | `#27302A` | linie, obramowania |
| `accent` | `#0A7D4F` leśna zieleń | `#3DD68C` | przycisk główny, aktywna nawigacja, linki, wykresy |
| `accentSoft` | `#EAF6EF` | `#13291E` | tło zaznaczenia, plakietki |
| `onAccent` | `#FFFFFF` | `#0E1411` | tekst na `accent` |
| `warn` / `warnSoft` | `#9A6100` / `#FBF0D9` | `#E8B34A` / `#33280F` | ostrzeżenia (bursztyn) |
| `bad` / `badSoft` | `#B42318` / `#FCE7E4` | `#FF8577` / `#3B1D19` | błędy, alarmy |
| `ok` / `okSoft` | = `accent` | = `accent` | stan „w porządku” — **zawsze z ikoną lub tekstem** |

Kontrast tekstu ≥ 4,5:1 (WCAG AA) w obu motywach pilnuje test `packages/ui-tokens/src/tokens.test.ts`.
Dla porównania: biały na pomarańczu Stravy `#FC5200` ma tylko 3,3:1.

### Kolory obszarów
Każdy obszar życia ma kolor — na pulpicie od razu widać, co jest czym:

| Token | Jasny | Ciemny | Obszar |
|---|---|---|---|
| `move` / `moveSoft` | `#0A7D4F` / `#EAF6EF` | `#3DD68C` / `#13291E` | ruch: bieganie, kroki (= zieleń marki) |
| `food` / `foodSoft` | `#D27908` / `#FBF1E0` | `#D9731F` / `#35210D` | żywienie |
| `body` / `bodySoft` | `#129FD3` / `#E3F4FB` | `#65B0F9` / `#12283B` | waga i ciało |
| `rest` / `restSoft` | `#7244C5` / `#F0EAFB` | `#9166E0` / `#241C3D` | sen i regeneracja |

- **Kolor obszaru niosą znaki** (pierścień, słupek, pasek, tło ikony) — tekst i liczby zostają w `ink` / `muted`.
- Obok koloru zawsze jest ikona i nazwa obszaru (kolor nie jest jedynym nośnikiem znaczenia).
- Tor pod wypełnieniem to ten sam kolor w 22% (`bg-move/22`); tokeny `…Soft` są na tła, nie na tory.
- Ikona na pełnym kolorze obszaru ma kolor `onAccent`.
- Zestawy sprawdzone walidatorem palet dla wszystkich par: w jasnym komplet testów (daltonizm ΔE ≥ 8, kontrast z kartą
  ≥ 3:1); w ciemnym pary są rozróżnialne (daltonizm ΔE ≥ 13), ale zieleń marki i błękit są jaśniejsze niż zalecane
  pasmo — świadomie: zieleń to token marki, a jasność błękitu rozdziela go od fioletu przy daltonizmie.
- Kontrast pilnuje test `tokens.test.ts` („domain colours”).
- Ostrzeżenia (`warn`, bursztyn) są ciemniejsze niż `food` i zawsze mają ikonę — nie mylić z kolorem żywienia.

### Zasady użycia
- Na ekranie jeden przycisk w kolorze `accent`; reszta z miękkim wypełnieniem lub tekstowa.
- Kolor nigdy nie jest jedynym nośnikiem znaczenia (ok/warn/bad zawsze z ikoną lub słowem).
- Liczby (tempo, czas, dystans) neutralne w `ink`; kierunek zmiany pokazuje mały znacznik w kolorze.
- Wykresy: seria główna w kolorze swojego obszaru, porównawcza w `muted`.

### Kontrolki (jak w Stravie; runda design-refine 2026-11-02)
- Przyciski (pigułki, rozmiary `md` 40 px i `sm` 32 px): `primary` pełny `accent` + tekst 600 (jeden na ekran),
  `secondary` miękkie wypełnienie `lane` bez obrysu, `ghost` tekst w `ink`, `danger` tekst w `bad`
  (usuwanie — nigdy zieleń marki). Mobile: ten sam kształt (pigułka, secondary = wypełnienie `lane`).
- Przełączniki (segmented, typ dnia, wybór opcji, pasek kalkulatorów): pigułki na tle `lane`; wybrana opcja
  wypełniona `ink` z tekstem `bg`, bez zieleni.
- Komunikaty: informacja neutralna (`zebra` + linia + ikona „i”); ok/warn/bad zawsze z ikoną.
- Aktywna pozycja nawigacji: `accent`, waga 600 (tło `accentSoft` w bocznym menu).

## Typografia

**Figtree** (Google Fonts, licencja OFL, darmowa) — jedna rodzina na całą aplikację, jak Boathouse w Stravie:
geometryczny, ostry charakter, polskie znaki, cyfry tabelaryczne (`tabular-nums`, sprawdzone: „1111” i „0000”
mają tę samą szerokość). Wagi: 400 tekst, 500 etykiety, 600 nagłówki i liczby, 700 tytuły.
Skala: 12 / 14 / 15 / 18 / 24 / 32 px (tekst główny 15 px, pomocniczy 14 px, `xs` 12 px tylko na etykiety kafli i osi).
Duże pojedyncze liczby (kafle, wynik kalkulatora) bez cyfr tabelarycznych; `font-numeric` zostaje dla kolumn i tabel.

- web: `next/font/google` w `apps/web/src/app/layout.tsx`, klasa `font-numeric` dla liczb;
- mobile: `@expo-google-fonts/figtree`, nazwy w `nativeFontFamily`, liczby przez `fontVariant: ["tabular-nums"]`.

## Źródła analizy
- Styl Stravy: https://styles.refero.design/style/efdd6d8f-4488-4312-86a7-4ee8e016c83a
- Skill ui-ux-pro-max (zasady priorytetów: kontrast, dotyk 44 px, tokeny): https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- Proces dopracowania: design-refinement (kubre/skills) — zrzuty jasny/ciemny/telefon, poprawki w rundach.

## Logo

Znak: **W z punktem mety** — litera W jako linia biegu zakończona kropką (punkt GPS / meta; pętla start → plan → wynik).
Decyzja właściciela 2026-11-02. Pliki źródłowe: `docs/design/logo/`.

| Plik | Użycie |
|---|---|
| `wydolni-mark.svg` / `-dark.svg` / `-white.svg` / `-ink.svg` | sam znak: na jasnym, na ciemnym, na zieleni, wersja jednokolorowa |
| `wydolni-icon.svg` | ikona z zaokrąglonym tłem (favicon web: `apps/web/src/app/icon.svg`) |
| `wydolni-icon-square.svg` | ikona bez zaokrągleń (iOS i `apple-icon.png` — system sam zaokrągla) |
| `android-foreground.svg` | warstwa ikony adaptacyjnej Androida (znak w strefie bezpiecznej 66%) i ikona jednokolorowa |
| `wydolni-mark-512.png` | podgląd/raster znaku |

- W interfejsie web: komponent `Logo` / `LogoMark` (`apps/web/src/components/ui/Logo.tsx`), kolor znaku = `accent`.
- Ikony mobile (`apps/mobile/assets/images/`) i favicon są renderowane z tych SVG w Chrome bez okna
  (1024 px; ikona iOS bez przezroczystości). Przy zmianie znaku — wyrenderuj ponownie wszystkie.
- Minimalny rozmiar znaku: 16 px; pole ochronne: ¼ wysokości znaku z każdej strony.
- Nie zmieniaj proporcji, nie dodawaj cieni ani gradientów, nie stawiaj zielonego znaku na zielonym tle (wtedy `-white`).
