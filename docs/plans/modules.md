# Moduły aplikacji — stan docelowy (analiza z 10.12.2026)

Źródło analizy: typowy arkusz trenera biegowego prowadzącego też siłownię (zakładki „SIŁOWNIA” i „DANE”). Arkusz
pokazuje, czego naprawdę używa zawodnik z trenerem. Plan modułu siłowego: [`strength-training.md`](strength-training.md),
decyzje: [003](../decisions/003-app-features-first.md), [004](../decisions/004-strength-module.md).

## 1. Co jest w arkuszu i gdzie to trafia

| Część arkusza | Co zawiera | Moduł | Stan |
|---|---|---|---|
| Ćwiczenia siłowe w grupach (przód biodra, IT band, rotacja biodra, staw skokowy, lądowania, bok biodra, czworogłowy, tył uda, wyprost biodra, łydka) | ~420 nazw po angielsku ze skrótami (SL, SA, SQ, DB, BB, KB, MB, RDL) i film do każdej | Siłownia | **Gotowe:** katalog 448 ćwiczeń z polskimi nazwami, kategorią, sprzętem i aliasami w pisowni trenera; własna biblioteka z filmami |
| Ćwiczenia według sprzętu (TRX, FitBall, sztanga, guma, kettlebell, landmine, piłka lekarska, box, ławka, drążek, wyciąg) | te same ćwiczenia, inny podział | Siłownia | **Gotowe:** pole `equipment` w katalogu |
| Rozciąganie, aktywacja, stabilizacja, izometria, plyometria, drile biegowe | rozgrzewki i bloki dodatkowe | Siłownia (kategorie) | **Gotowe:** `category` w katalogu; brak gotowych zestawów (§3) |
| „Skipy zestaw 1–6”, „Rozciąganie zestaw 1–6” | stałe bloki wielokrotnego użytku | Siłownia | **Brak:** szablony zestawów |
| Fazy siłowni: adaptacja anatomiczna, hipertrofia, konwersja; oznaczenia faz i tygodni rozładowania | periodyzacja programu | Siłownia | **Częściowo:** tygodnie i kopiowanie z progresją są; nazwy faz — tylko w tytule/notatce |
| Biblioteka biegów: BS, BD, marszobieg, „M” maratońska, „P” próg, „I” VO2max, „R” rytmy, np. `15min BS + 6x3min P /1min + 10min BS` | kilkadziesiąt gotowych jednostek | Bieganie | **Brak:** parser zapisu trenera; struktura kroków i eksport na zegarek już są (`workout.ts`, `workout-fit.ts`) |

## 2. Moduły docelowo — zostają cztery

`APP_MODULES` = `running`, `nutrition`, `strength`, `coach`. **Nie dodajemy nowych modułów.** Mobilność, aktywacja,
plyometria i drile to część treningu siłowego (kategorie w tym samym planie i tym samym zapisie serii). Biblioteka
biegów to część biegania. Osobne moduły rozbiłyby jeden trening na kilka ekranów i kilka menu.

| Moduł | Dla kogo | Co włącza | Domyślnie |
|---|---|---|---|
| Bieganie | każdy biegacz | plan, dziennik, zawody, strefy, kalkulatory | tak (konta „biegacz” i „oba”) |
| Siłownia | zawodnik z planem siłowym albo trenujący sam | `/app/silownia`, edytor planu, biblioteka ćwiczeń, karta „Najbliższy trening siłowy” | **nie** — włącza się świadomie |
| Żywienie | kto liczy posiłki | dziennik posiłków, przepisy, woda | tak (konta „lifestyle” i „oba”) |
| Prowadzę podopiecznych | trener | panel trenera; po fazie 3 — podopieczni z zaproszeń | nie |

Rekomendacja dla zawodnika z trenerem biegowo-siłowym: **Bieganie + Siłownia** (+ Żywienie, jeśli prowadzi dziennik
posiłków). „Prowadzę podopiecznych” włącza trener, nie zawodnik. Moduły zmienia się w Ustawieniach, a wyłączenie tylko
chowa menu i nie kasuje danych.

## 3. Czego brakuje, żeby wprowadzanie było szybkie (kolejność)

1. **Siłownia — zestawy (szablony bloków).** „Skipy zestaw 3” albo „Rozciąganie zestaw 2” wstawiane jednym ruchem do
   treningu. Lokalnie bez migracji, jak biblioteka.
2. **Siłownia — podpowiedzi i biblioteka na telefonie** (dziś wklejanie planu na telefonie działa, podpowiedzi są
   tylko w edytorze webowym).
3. **Bieganie — zapis trenera → kroki treningu.** Parser `15min BS + 6x3min P /1min + 10min BS` w `packages/core`
   (kody BS, BD, M, P, I, R, marsz → strefy tempa z profilu), potem biblioteka gotowych jednostek i wysyłka na zegarek.
   Model wybiera, kod liczy: tempa ze stref, nigdy z AI.
4. **Siłownia — faza programu** jako pole programu (adaptacja, hipertrofia, siła, konwersja, roztrenowanie), widoczne
   w nagłówku tygodnia.
5. **Moduły w onboardingu i w aplikacji mobilnej** (#2004).
6. **Synchronizacja między urządzeniami** — tabele siłowni, biblioteka ćwiczeń i `profiles.modules` w jednej migracji
   (#2006, decyzja właściciela). Do tego czasu plan, biblioteka i wybór modułów zostają w tej przeglądarce.
7. **Trener w koncie zawodnika** (faza 3: zaproszenia, zgoda, kontrola prawna — decyzja właściciela). Przygotowane 14.12: wąska ścieżka tylko do planu siłowego — [`strength-training.md` §4a](strength-training.md#4a-coach-invite--strength-plan-only-prepared-14122026-owner-decision).

Import `.xlsx` (plan siłowni §6) schodzi na dalszy plan: arkusz trenera to głównie lista ćwiczeń z filmami, a ją
wkleja się do biblioteki w kilka sekund.
