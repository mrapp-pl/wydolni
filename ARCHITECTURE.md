# Wydolni — mapa repozytorium

Szczegóły decyzji: `docs/decisions/`.

## Szukam X → idę do…

| Szukam | Gdzie |
|---|---|
| Strona WWW, kalkulatory publiczne, blog, panel WWW, panel admina | `apps/web/src/app/` (Next.js App Router) |
| Ekrany aplikacji mobilnej | `apps/mobile/src/app/` (Expo Router; każdy plik = ekran) |
| Logika: tempa, strefy, prognozy, reguły planu, żywienie, analiza aktywności | `packages/core/src/` |
| Pulpit (pierwsza strona panelu): kafle celów, dziś, tydzień | `apps/web/src/components/dashboard/` (`model.ts` wybiera kafle wg trybu i zgód, `charts.tsx` — pierścień, kolumny i pasek w kolorach obszarów) |
| Menu panelu zależne od trybu (bieganie / lifestyle / oba) | `apps/web/src/lib/navigation.ts` (`panelNav(type)`), `apps/web/src/lib/user-type.ts` (`useUserType`, `saveUserType`); przełącznik: `components/panel/ModeCard.tsx` (Profil) |
| Kolory, fonty, odstępy (jasny/ciemny), kolory obszarów, teksty UI (i18n) — zasady: `docs/design/IDENTYFIKACJA.md` | `packages/ui-tokens/src/index.ts` (web: zmienne CSS generuje `src/css.ts`, `globals.css` tylko je mapuje); teksty: `packages/ui-tokens/src/i18n/pl.ts` + `t()`/`tp()` z `@wydolni/ui-tokens/i18n` |
| Schemat bazy, RLS, typy | `packages/db/`, `supabase/` |
| Odczyt i zapis danych w aplikacjach (tryb lokalny, później Supabase) | `packages/data/` (repozytorium per dziedzina: `src/<dziedzina>.ts`, import `@wydolni/data/<dziedzina>`), adaptery: `apps/web/src/lib/data.ts`, `apps/mobile/src/lib/data.ts` |
| Teksty modułów (PL) | osobny plik na moduł: `packages/ui-tokens/src/i18n/pl-<moduł>.ts` (calc, journal, plan, races, nutrition, shoes, blog, settings) |
| Eksport i usunięcie danych (tryb lokalny), rejestr kolekcji | `packages/data/src/account.ts` (nowa kolekcja = wpis w `LOCAL_COLLECTIONS`, inaczej test-zapadka czerwony) |
| Agenci zaplecza (newsy, blog) | `packages/agents/` |
| Asystent AI w panelu i panel trenera (etap „tylko właściciel”) | logika bez dostawcy: `packages/assistant/` (bramka, koszty, wycinanie danych osobowych, narzędzia liczące, instrukcje, umowa żądania); wywołanie Anthropic — tylko `apps/web/src/lib/ai/` i `apps/web/src/app/api/ai/`; dane: `packages/data/src/coach.ts`, `assistant-context.ts`; ekrany: `apps/web/src/components/assistant/`; decyzje i instrukcja włączenia: `docs/sesje/2026-11-12-asystent-trener.md` |
| Prowadzenie podopiecznego (trener ↔ sportowiec: lista, karta z sekcjami, układanie planu biegowego i notatka trenera, rozmowa pod treningiem) | ekrany: `apps/web/src/components/coach/` (`/app/trener/podopieczni`), wątek: `components/journal/ActivityComments.tsx`; dane: `packages/data/src/coach-athletes.ts` (`listCoachAthletes`, `athleteStore` — magazyn podopiecznego tylko do odczytu dla istniejących repozytoriów, `setCoachNote`), `coach-plan.ts` (trening w planie podopiecznego: dodaj, zmień, przenieś, usuń — zapis tylko na wersji, którą trener widział), `activity-comments.ts`; logika: `packages/core/src/coach-hub.ts`, `activity-comments.ts` |
| Decyzje architektoniczne (ADR) | `docs/decisions/` |
| Wiedza wewnętrzna, analizy, notatki sesji | repozytorium wewnętrznym `mrapp-pl/wydolni-wewnetrzne` (prywatne) |

## Zależności między pakietami

```
apps/web ─┐
apps/mobile ─┼──> @wydolni/core      (czysta logika, bez zależności)
packages/agents ─┘   @wydolni/ui-tokens (tylko stałe)
                     @wydolni/db        (typy bazy — od sesji S3)

apps/web ──> @wydolni/assistant ──> @wydolni/core   (asystent AI: bez bazy, bez dostawcy, bez UI)
```

`@wydolni/assistant` nie importuje `@wydolni/data`, `@wydolni/db` ani SDK dostawcy — dostaje gotowy tekst
kontekstu i zwraca instrukcje, narzędzia i wycenę. Pilnują tego zapadki w `packages/db/test/code-guards.test.ts`.

`core` i `ui-tokens` nie importują niczego z `apps/*`. Pakiety są eksportowane jako źródła TS
(`main: ./src/index.ts`); web je transpiluje (`transpilePackages` w `next.config.ts`), Metro robi to samo w Expo.

## Baza danych (Supabase)

Schemat: `supabase/migrations/` (jedna migracja na gałąź, rollback w `supabase/rollback/`), testy RLS:
`supabase/tests/database/` (pgTAP; bez Dockera uruchamia je `pnpm test` przez PGlite), typy: `@wydolni/db`.

- **Kto co widzi:** właściciel wszystko swoje; trener tylko przy aktywnym `coach_links` i w zakresie `permissions`
  (`private.coach_can`); `meals` tylko właściciel; `wellness_days` trener wyłącznie z `wellness_read`.
  Wyniki badań i strefy (`athlete_zones`): trener widzi je z `zones_read`, a dodaje nową wersję tylko z osobną zgodą
  (`zones_write`, `allow_coach_zones_write` / `withdraw_coach_zones_write`); żadnej wersji nie zmienia ani nie usuwa,
  a wynik bazowy i tempa sportowca kopiuje do niej baza (`private.guard_coach_zones_insert`).
- **Publicznie:** tabele `catalog_units` i `posts`/`post_sources` (opublikowane) oraz widoki `public_*`
  (profil, starty, wyniki, buty, komentarze bloga) — tylko rekordy i pola oznaczone przez użytkownika, nigdy dane zdrowotne.
- **Strava:** wiersze `source = 'strava'` widzi tylko właściciel (nigdy trener, inni, widoki ani AI); zapisuje je
  tylko serwer, cache ≤ 7 dni (`private.purge_expired_strava_cache`).
- **Admin:** `app_metadata.role = 'admin'` w JWT — treści, newsy, przebiegi agentów, moderacja.
- **Konta 16+:** rok urodzenia + oświadczenie; bez tego RLS nie pozwala zapisać danych (`private.age_verified`).
- **Asystent i karty podopiecznych** (`coach_athletes`, `ai_sessions`, `ai_messages`, `ai_settings`, `ai_usage`):
  czyta tylko właściciel wiersza, a nowe wiersze zapisuje wyłącznie admin (etap „tylko właściciel”); trener
  z zaproszeniem ich nie widzi. `ai_usage` to licznik kosztów AI: rezerwacja → jednorazowe rozliczenie, bez usuwania.
- **Zapis przez funkcje:** zaproszenia trenera (`create_coach_invite`, `accept_coach_invite`), zgody i akceptacje
  (`record_consent`, `record_document_acceptance`); `consents`/`legal_events` append-only, bez kaskad.
- **Pliki FIT/GPX:** prywatny bucket `activity-files`, ścieżka `{user_id}/{activity_id}/{plik}`.
- Id i `created_at` nadaje serwer; listy sortuj po `[created_at, id]`; daty dnia to `date` liczone przez `@wydolni/core`.

## Strefy zakazane / tylko do odczytu

- Nie czytaj i nie edytuj: `node_modules/`, `.next/`, `.expo/`, `.turbo/`, `apps/mobile/ios|android/` (generowane), `.env*`.
- Strefy „jeden właściciel naraz” (zapowiedz przed zmianą): `supabase/migrations/`, `packages/db/`, `CLAUDE.md`, `turbo.json`, `pnpm-workspace.yaml`.

## Wspólne helpery (przed nowym — sprawdź tutaj)

| Helper | Plik | Do czego |
|---|---|---|
| `mean` | `packages/core/src/stats.ts` | średnia arytmetyczna (pusta tablica → NaN; sprawdź długość); nie definiuj lokalnych kopii |
| `SITE_DEFAULT_URL`, `resolveSiteUrl`, `SITE_REDIRECT_HOSTS`, `printSiteUrl` | `packages/core/src/site.ts` | adres kanoniczny serwisu (www.wydolni.pl) i hosty przekierowywane 308; nie wpisuj domeny ręcznie; `printSiteUrl(path)` = adres do stopki wydruku (`PrintFooter`), bez parametrów |
| `parseDuration`, `formatDuration`, `formatPace`, `paceFrom`, `approxDuration` | `packages/core/src/time.ts` | czas i tempo; jedyne miejsce zaokrąglania sekund; `approxDuration` = czas „na oko” (do 5 min, godziny + minuty) do planu dnia |
| `round1`, `round2` | `packages/core/src/round.ts` | zaokrąglenie do 1 lub 2 miejsc po przecinku (liczby, nie czas/tempo); nie definiuj lokalnych kopii |
| `sources(dir, opts)` | `apps/web/src/test/sources.ts` | lista plików TS/TSX pod katalogiem dla testów-zapadek skanujących źródła (opcje `tsxOnly`, `includeTests`); nie kopiuj lokalnie |
| `t10kFromResult`, `trainingPaces`, `zonePace`, `PACE_COEFFICIENTS` | `packages/core/src/paces.ts` | T10K z wyniku (10K / 5K / HM / test 30 min) i tempa stref E…R (s/km) |
| `fitnessIndex`, `timeForFitnessIndex`, `paceAtFitnessFraction`, `thresholdPace` | `packages/core/src/paces.ts` | wzór Danielsa–Gilberta liczony (nie tabela; bez nazwy „VDOT”), tempo progowe: badanie > wzór > współczynniki |
| `suggestFitnessUpdate` | `packages/core/src/fitness-update.ts` | propozycja nowego T10K z najlepszych wysiłków (`bestEfforts`): tylko wysoka pewność, próg +2% / −4%, uzasadnienie PL; niczego nie zapisuje |
| `karvonenZones` (strefy 1–5 z rezerwy tętna), `resolveHrZones`, `hrZonesFromHrmax`, `hrZonesFromLthr`, `hrZonesFromLab`, `checkHrReportLimits`, `hrZonesFromReport`, `readHrReportLimits` | `packages/core/src/zones.ts` | strefy HR; granice pięciu stref przepisane z raportu (`athlete_zones.hr_zones.report`) wygrywają ze wszystkim (1–2 → E/L, 3 → Z2, 4 → Q, 5 → I), potem LT1/LT2 z badania, LTHR, HRmax; każda strefa ma `source` |
| `midRaceAdjust` (gdzie jestem względem planu w trakcie biegu: różnica, tempo do mety, scenariusze A/B/C), `riegel`, `predictFromFormula`, `predictRace`, `courseCorrection`, `calibratePredictions`, `applyCalibration` | `packages/core/src/predict.ts` | prognozy, korekta trasy za przewyższenie (s), kalibracja prognoza vs wynik |
| `annualGoal` (cel roczny: km/tydzień, km/bieg, kamienie milowe, odchylenie od planu na dziś) | `packages/core/src/annual-goal.ts` | rozkład rocznego celu kilometrów |
| `CATALOG`, `getUnit`, `unitsFor`, `unitPaces`, `isRotatedUnit`, `LEVEL_AVOID` | `packages/core/src/catalog.ts` | katalog jednostek E/P/V/S/K/D/G (bez temp/HR/dat; tempa z profilu) |
| `validateWeek`, `validateBlock`, `trainingLevel`, `scaleReps`, `weekVolumeKm`, `progressionRange` | `packages/core/src/rules.ts` | reguły tygodnia i bloku → lista naruszeń (kod + opis PL); poziomy A/B/C |
| `bmrMifflin`, `dailyEnergy`, `weeklyTargets`, `redistributedDeficit`, `deficitFloorKcal`, `macroTargets`, `macroReferenceWeightKg`, `carboLoading`, `gelPlan`, `sodiumStatus` | `packages/core/src/nutrition.ts` | TDEE, deficyt z wyjątkami i podłogą TDEE − 600, BMR oraz 1200 / 1500 kcal (brak redukcji < 18 lat), makro (białko, tłuszcz i zakres węglowodanów wg dnia od masy najwyżej jak przy BMI 25; koszt biegu od rzeczywistej masy), start; uzasadnienie stałych: `docs/research/zywienie-zasady-a-zrodla-2026-11.md` |
| `assessRecovery`, `isQualityDeclined` | `packages/core/src/recovery.ts` | flagi RHR/HRV/sen/gotowość/infekcja/spadek akcentów; progi indywidualne w parametrach |
| `todayLocal`, `addDays`, `daysBetween`, `dayRange`, `isoWeekday`, `startOfWeek`, `weekDates`, `monthGrid`, `isIsoDate` | `packages/core/src/calendar.ts` | **jedyne** źródło dat dnia Europe/Warsaw (`local-day.ts`, `activity-model.ts`, `agents/date.ts` tylko re-eksportują) |
| `sha256Hex`, `sha256HexBytes`, `utf8Bytes` | `packages/core/src/sha256.ts` | **jedyna** implementacja SHA-256 i UTF-8 (hash zgód/dokumentów, długość hasła); `hash.ts` tylko re-eksportuje — nie pisz trzeciej |
| `workoutFormOf`, `readWorkoutAmount`, `sameWorkout`, `coachEditLock`, `coachRemoveLock`, `coachDayError`, `planSlot` | `packages/core/src/workout-form.ts` | formularz jednego treningu w planie (jednostka + km albo minuty) wspólny dla sportowca i trenera; co trener może zmienić, a co zostaje sportowca |
| `workoutFields`, `workoutFormFields`, `isFromCoach`, `applyPatches` (repozytorium planu) | `packages/data/src/plan.ts` | formularz → kolumny dnia planu (zawsze z danych właściciela planu); rozpoznanie dnia od trenera, którego nowy blok nie usuwa; zapis propozycji zmian z kontrolą wersji |
| `WriteGuard`, `RowChangedError` | `packages/data/src/collection.ts` | zapis tylko na wersji, którą widać na ekranie (`updated_at`) — dla wierszy, które zmienia też ktoś inny (trener ↔ sportowiec) |
| `coachHubSections`, `coachSharedAreas`, `parseCoachPermissions`, `pickCoachHubSection`, `canWriteCoachNote`, `canEditRunningPlan`, `canAddZones`, `canEditStrengthPlan` | `packages/core/src/coach-hub.ts` | które sekcje karty podopiecznego pokazać trenerowi z uprawnień `coach_links` (bramą jest RLS; tu tylko widok) |
| `linkifyComment`, `safeHttpsUrl`, `commentBody`, `sortThread`, `commentAuthor`, `countUnreadComments`, `lastCommentAt` | `packages/core/src/activity-comments.ts` | prywatny wątek pod treningiem: tylko linki `https://` klikalne, limit 4000 znaków, kolejność i nieprzeczytane |
| `PRERENDERED`, `prerenderSubset` | `apps/web/src/lib/prerender.ts` | które strony programowe (`/tempo`, `/tabela-tempa`, `/slownik`, `/katalog`, `/kalkulatory`, `/app/kalkulatory`) prerenderować przy budowie; reszta renderuje się przy pierwszym wejściu (ISR) — limit 10 GB wdrożeń na Vercel Hobby. Nowa długa lista stron z danych w kodzie → podzbiór tutaj, nie pełna lista w `generateStaticParams` |
| `formatDayLong` | `apps/web/src/lib/format-day.ts` | `YYYY-MM-DD` → „18 kwietnia 2027” (UTC, bez przesunięcia dnia); używają `/starty`, `/starty/[slug]`, `/zmiany` |
| `adaptAfterBreak`, `BREAK_RULES` | `packages/core/src/plan-adapt.ts` | łagodny powrót po przerwie: liczba pominiętych dni (3/7/14/28) → propozycja skrócenia biegów i truchtu zamiast akcentów + zdanie „zmieniliśmy X, bo Y”; nic nie zapisuje, start zostaje |
| `isRecapWindow`, `weightChangeKg` | `packages/core/src/week-recap.ts` | okno karty „Ostatni tydzień” (pn–śr) i zmiana wagi w tygodniu (sortowanie po dniu); pulpit tylko wywołuje |
| `blogSitemapEntries` | `packages/core/src/sitemap.ts` | ścieżki i `lastModified` wpisów bloga dla `app/sitemap.ts` (pusta lista → brak pozycji) |
| `verticalSpeed` (prędkość pionowa m/h i czas na 1000 m D+) | `packages/core/src/calculators.ts` | trail/ultra: orientacyjna miara tempa na podbiegach |
| `naismithTime` (reguła Naismitha: dystans/5 km/h + 1 h na 600 m D+, opcjonalna własna prędkość marszu) | `packages/core/src/calculators.ts` | trail/ultra: czas marszu na podejściach; `/kalkulatory/czas-marszu-naismith` |
| `courseTimeRange`, `courseCostAtGrade`, `COURSE_RANGE_GRADES` | `packages/core/src/calculators.ts` | korekta trasy jako przedział: koszt podbiegu Minettiego (2002) dla nachyleń 3 % i 12 %, zwrot zbiegu ≤ 4,5 m; `/kalkulatory/korekta-trasy` |
| `kmEffort` (km-effort: dystans + D+/100, tempo na km-effort) | `packages/core/src/calculators.ts` | trail/ultra: szybka orientacja trudności trasy, bez prognozy czasu |
| `cutoffMargin` (limit czasowy na punkcie kontrolnym: wymagane tempo i zapas względem własnego tempa na km-effort; opcjonalne postoje na punktach) | `packages/core/src/calculators.ts` | trail/ultra: orientacja, bez postojów na punktach i zbiegów; kalkulator `/kalkulatory/limit-czasowy` |
| `effortSplits` (międzyczasy na punktach trasy górskiej: czas proporcjonalnie do km-effort odcinków) | `packages/core/src/calculators.ts` | trail/ultra: orientacja bez GPX, bez zbiegów i postojów; kalkulator `/kalkulatory/miedzyczasy-trail` |
| `runKcalEstimate` (kalorie w biegu, ta sama stała co `runCost`), `solvePaceTimeDistance`, `evenSplits`, `negativeSplits`, `predictionTable`, `courseAdjustedTime`, `pbGap`, `parseClock`, `formatDistance` … | `packages/core/src/calculators.ts` | logika kalkulatorów publicznych |
| `groupPaces`, `staggerStarts`, `formatGroupAnnouncement` | `packages/core/src/group-session.ts` | trening grupowy: to samo zadanie (N×dystans, strefa, przerwa) dla 1–5 grup A–E z wynikiem na 10 km → tempa i czasy odcinków; opóźnienia startu, by grupy kończyły odcinek razem (najwolniejsza 0); `formatGroupAnnouncement` — krótkie ogłoszenie PL (termin, miejsce, tempa grup A–E, plan B) |
| `weekWithAvailableSessions` | `packages/core/src/plan-availability.ts` | „Plan B na tydzień”: z tygodnia planu zostawia 1/2/3 najważniejsze dni (start > akcent > długi bieg > reszta), bez trudnych pod rząd, niczego nie nadrabia; import z `@wydolni/core/plan-availability` |
| `outfitFor`, `windChillC` | `packages/core/src/outfit.ts` | ubiór na bieg: temperatura + wiatr (km/h) + deszcz → odczuwalna temperatura (wiatrochłon), temperatura do ubioru (+10 °C) i warstwy góra/dół/głowa/dłonie; `null` poza zakresem; źródła: `docs/research/ubior-na-bieg.md` |
| `treadmillEquivalent`, `treadmillEquivalentFromPace` | `packages/core/src/treadmill.ts` | bieżnia: prędkość/tempo + nachylenie 0–15 % → równoważne tempo na płaskim (Minetti 2002, ta sama moc); `null` poza zakresem 6–25 km/h |
| `slopePace`, `slopePaceTable` | `packages/core/src/treadmill.ts` | trail: tempo po płaskim + nachylenie −30…+30 % → tempo na podbiegu/zbiegu przy tym samym wysiłku (Minetti 2002); `null` poza zakresem |
| `buildRunWalkSession` (obok `runWalkPlan`) | `packages/core/src/run-walk.ts` | „Marszobieg na dziś”: poziom (pierwszy-raz/dobrze/powrot) × 20/30/40 min → rozgrzewka (marsz), odcinki bieg/marsz z drabiny etapów, schłodzenie; suma = czas sesji, bez temp i HR |
| `targetPaceTable` | `packages/core/src/calculators.ts` | czas celu → tempo i prędkość dla stałego dystansu; kalkulatory `/kalkulatory/tempo-na-5-km`, `…-10-km`, `…-polmaraton` i `…-maraton` |
| `intervalSetKm` | `packages/core/src/calculators.ts` | dystans szybkich odcinków zestawu „powtórzenia × odcinek” (poradnik `/poradniki/interwaly-biegowe`) |
| `shoeReplacementForecast` (km/tydz. + przebieg → tygodnie i data limitu przebiegu butów) | `packages/core/src/shoes.ts` | kalkulator `/kalkulatory/przebieg-butow`; rozszerza helpery butów, data przez `todayLocal`/`addDays` |
| `restingHrBand` (tętno spoczynkowe vs własny zakres: mediana 28 dni sprzed ostatniego tygodnia ± max(3 ud./min, SD); seria ≥ 3 dni nad/pod zakresem) | `packages/core/src/rhr-trend.ts` | karta na Trendach (web `RhrBandCard`, telefon `trendy.tsx`); jeden sygnał — nie podstawa do „odpoczynku”, patrz `restingHrElevated` w `signal-baseline.ts` |
| `lapsForDistance`, `distanceForLaps`, `trackLapsTable`, `TRACK_RANGE` | `packages/core/src/calculators.ts` | okrążenia bieżni ↔ dystans; kalkulator `/kalkulatory/okrazenia-biezni` |
| `stepLengthM`, `cadenceFromStep`, `stepsPerKm`, `cadenceTable`, `CADENCE_RANGE` | `packages/core/src/calculators.ts` | kadencja (kroki/min) ↔ długość kroku przy danym tempie; kalkulator `/kalkulatory/kadencja-dlugosc-kroku` |
| `outlineMessage` | `packages/core/src/outline-message.ts` | konspekt zajęć jako tekst wiadomości do grupy: wiersze z godzinami + link; teksty PL podaje wywołujący |
| `handicapStart`, `meetingPoint` | `packages/core/src/handicap-start.ts` | start z handicapem: opóźnienie szybszego i punkt spotkania; kalkulator `/kalkulatory/start-z-handicapem` |
| `combineSegments`, `MAX_SEGMENTS` | `packages/core/src/calculators.ts` | średnie tempo z kilku odcinków (łączny czas ÷ łączny dystans); kalkulator `/kalkulatory/srednie-tempo-z-odcinkow` |
| `paceBand`, `paceBandScenarios` | `packages/core/src/calculators.ts` | opaska tempa: `paceBand` = tabela międzyczasów (równo / negative split), `paceBandScenarios` = 3 scenariusze startu (cel, ostrożny +3%, zły dzień +7% od 25. km) z czasami co 5 km, na półmetku i na mecie |
| `encodeCalcState`, `decodeCalcState`, `defaultCalcState`, `CALC_STATE_SPECS` | `packages/core/src/calc-state.ts` | stan kalkulatora publicznego w adresie URL („Udostępnij wynik”): pola znanego kalkulatora, walidacja tymi samymi parserami co formularz, złe/obce parametry → wartość domyślna; import `@wydolni/core/calc-state` |
| `raceReview`, `raceFacts` (bez planu: same połówki i załamanie) | `packages/core/src/race-review.ts` | „Po starcie”: połówki (negatywny/równy/pozytywny split), punkt załamania (km >8% wolniejszy od mediany do mety), odchylenie od planu co 5 km, 2–3 zdania PL i wejście do `calibratePredictions`; wiersze Stravy → null |
| `parseGpx`, `parseActivityFile` (FIT tylko z wstrzykniętym `parseFit`), `detectActivityFile` | `packages/core/src/activity-gpx.ts`, `activity-import.ts`, `activity-fit.ts` | import plików; **`activity-fit.ts` (Garmin FIT SDK) wyłącznie na serwerze** — licencja SDK, pkt 2c |
| `listZipEntries`, `readZipEntries`, `readZipEntry`, `planZipImport`, `createDuplicateIndex`, `isDuplicateActivity` | `packages/core/src/activity-zip.ts` | archiwa ZIP (także ZIP64) w pamięci albo kawałkami (`ZipSource` = `File.slice`), plan importu (`.fit/.gpx/.tcx`, `.gz`, zagnieżdżone `.zip`), duplikat = start ±60 s i dystans ±1 % |
| `gunzipActivity`, `isGzip` | `packages/core/src/activity-gzip.ts` | pliki `.fit.gz`/`.gpx.gz` (archiwum Stravy): limity rozmiaru i proporcji kompresji na rozpakowanym rozmiarze, CRC |
| `parseStravaActivitiesCsv`, `applyStravaMeta`, `findStravaActivitiesCsv` | `packages/core/src/strava-export.ts` | `activities.csv` z WŁASNEGO archiwum Stravy → nazwa i rodzaj treningu (decyzja właściciela 21.12.2026: pliki z eksportu = własne pliki, źródło fit/gpx; bez API Stravy) |
| `xmlElements`, `tagText`, `tagNumber`, `attrNumber`, `openTag` | `packages/core/src/activity-gpx.ts` | czytanie XML bez DOMParser (GPX, TCX, trasa startu) skanem liniowym — nie pisz regexu `<a>([\s\S]*?)</a>`/g (czas kwadratowy przy otwarciach bez zamknięć); limity `MAX_ACTIVITY_POINTS`, `MAX_ACTIVITY_LAPS` w `activity-model.ts` |
| `prepareImport`, `summarizeActivity`, `downsampleSamples`, `routeEndpoints`, `hideRouteNear`, `warsawLocalDate`, `groupByWeek` | `packages/core/src/activity-model.ts` | model aktywności, strumień ~1/5 s, punkty start/meta pod strefy prywatności |
| `analyticsUrl` | `packages/core/src/analytics-url.ts` | adres strony do statystyk odwiedzin (Vercel Web Analytics): bez parametrów, bez `/auth`, `/admin`, `/api`, `/witaj`, identyfikatory rekordów panelu → `[id]`; GA4 dokłada filtr stron publicznych w `apps/web/src/lib/google-analytics.ts` (`shouldLoadGa`, `gaPageLocation`) |
| `readLimited` | `packages/core/src/body-limit.ts` | odczyt ciała żądania z limitem bajtów (także bez `Content-Length`) — każda trasa POST w `apps/web/src/app/api` |
| `createRateLimiter`, `clientKey`, `retryAfterSeconds` | `packages/core/src/rate-limit.ts` | ogranicznik zapytań na adres (okno przesuwne, pamięć ograniczona, `retryAfterMs` → nagłówek `Retry-After`) — publiczne trasy POST w `apps/web/src/app/api`; klient czyta `Retry-After` przez `retryAfterSeconds` |
| `personalRecords`, `isDistanceRecord`, `RECORD_DISTANCES` | `packages/core/src/records.ts` | rekordy życiowe z całych aktywności (1/5/10/HM/maraton z tolerancją −1/+3%, najdłuższy, najlepszy tydzień); bez Stravy; widok tylko prywatny |
| `detectWins`, `COMEBACK_MIN_DAYS` | `packages/core/src/small-wins.ts` | „Mała wygrana”: zwycięstwa względem siebie po treningu (pierwszy trening, rekord dystansu, najdłuższy, powrót po ≥ 14 dniach, N-ty trening w tygodniu pon–nd), zdania PL zawsze pozytywne, wiersze Stravy pomijane |
| `yearReview`, `reviewYears`, `defaultReviewYear`, `yearRecords` | `packages/core/src/year-review.ts` | „Twój rok”: km, godziny, najlepszy miesiąc, seria tygodni (bez Stravy i danych zdrowotnych); `yearRecords` = rekordy życiowe ustanowione w danym roku (przez `personalRecords`) |
| `bestEfforts` | `packages/core/src/best-efforts.ts` | najszybsze okna 5 km / 10 km (czas) i 20 / 30 min (dystans) z surowego strumienia; pomija okna z pauzą i skokiem GPS; pewność wysoka/średnia/niska (nachylenie > 3%); wejście bez wierszy Stravy (filtr u wywołującego) |
| `splits`, `chartSeries`, `hrDrift`, `detectIntervals`, `timeInHrZones` | `packages/core/src/activity-analysis.ts` | analiza z surowych strumieni; odcinki: najpierw `options.laps` (struktura z zegarka), potem prędkość |
| `lapStructure`, `indoorDistancesUsable` | `packages/core/src/lap-intervals.ts` | odcinki i przerwy z okrążeń zegarka (kroki treningu, etykiety praca/przerwa, przycisk); same auto-okrążenia → `null` |
| `stepTestFromSamples`, `hrAtPace`, `paceAtHr`, `compareStepTests`, `lactateReading` | `packages/core/src/step-test.ts` | „Test progu” (stopnie coraz szybsze z krótką przerwą): stopnie z `detectIntervals`, tętno z ostatnich 60 s, porównanie testów przy tym samym tempie, tempo przy znanym LT2; mleczan opcjonalny (stałe 4 mmol/l, Dmax). Bez mleczanu nie wyznacza progu. Wcześniejsze testy: `earlierStepTests` w `packages/data/src/step-tests.ts` |
| `generateBlock`, `blockPhases`, `checkRaceSpacing`, `recoveryAfterRace` | `packages/core/src/generator.ts` | blok pod start A (fazy wstecz od startu, rotacja, −20% co 4. tydzień, zero naruszeń `rules.ts`) |
| `taperPlan`, `TAPER_SHARES` | `packages/core/src/taper.ts` | taper wstecz od startu: km tygodni 80/60/40% szczytu (start za <3 tyg. → ostatnie tygodnie), kształt tygodni sprawdzony `validateBlock`; bez dat i UI, intensywność zostaje (generator bloku: `generateBlock`) |
| `goalToIcs`, `GOAL_ICS_MIN_WEEKS` | `packages/core/src/goal-ics.ts` | plan na cel: walidacja wejścia (5 km/10 km/półmaraton, poziom A/B, 6–30 tyg.) + plik .ics z dniami bloku (całodniowe, stałe UID); bez kont i zapisu |
| `weeklySlotsToIcs`, `WeeklySlot` | `packages/core/src/weekly-slots-ics.ts` | „Moje stałe terminy”: powtarzalne terminy tygodniowe (dzień + godzina) → plik .ics z RRULE co tydzień (strefa Europe/Warsaw); używa `buildICalendar` (`ICalEvent.weeklyCount`); bez kont i zapisu; opcja `note` (plan B w opisie); UI: `WeeklySlotsTool` na /kalkulatory/wyzwanie-4-tygodnie |
| `relayPlan`, `encodeRelayState`, `decodeRelayState` | `packages/core/src/relay.ts` | sztafeta: czas każdej zmiany (pełne sekundy), godziny przekazań od startu, suma i średnie tempo zespołu; stan w adresie `#sz=…` (tylko liczby, bez imion); UI: `/narzedzia/sztafeta` |
| `weeklySlotsToIcs`, `WeeklySlot` | `packages/core/src/weekly-slots-ics.ts` | „Moje stałe terminy”: powtarzalne terminy tygodniowe (dzień + godzina) → plik .ics z RRULE co tydzień (strefa Europe/Warsaw); używa `buildICalendar` (`ICalEvent.weeklyCount`); bez kont i zapisu |
| `afterChallengeOptions` | `packages/core/src/after-challenge.ts` | „Co dalej po 4 tygodniach?”: 0–3 kroki po ukończonym wyzwaniu (utrzymaj rytm, 5 km, wybierz start); pusto przed ukończeniem; bez kont |
| `parseResultList`, `splitIntoPaceGroups` | `packages/core/src/pace-groups.ts` | podział na grupy tempa z wklejonej listy wyników: parser „imię; mm:ss” z błędami wg numeru linii, 2–5 grup równolicznych lub wg progów, tempo grupy z dystansu; imiona tylko w pamięci wywołującego |
| `resolutionPlan`, `RESOLUTION_GOALS` | `packages/core/src/resolution-plan.ts` | „Postanowienie biegowe”: km/tydz. dziś + cel + termin → etapy miesiąc po miesiącu (+10%/tydz., lżejszy tydzień po 3 wzrostach, z `WEEK_RULES`), flaga „zbyt ambitny” i najbliższy realny cel; bez zapisu |
| `parseResolutionState`, `serializeResolutionState`, `defaultResolutionState` | `packages/core/src/resolution-url.ts` | „Postanowienie biegowe”: stan strony `/postanowienie` w adresie (`?km=&cel=&do=`), odporny parser; UI: `ResolutionTool` |
| `raceToIcs` | `packages/core/src/race-ics.ts` | start z katalogu → plik .ics: start (całodniowy lub z godziną Europe/Warsaw), opcjonalnie koniec zapisów i podwyżka opłaty; nad `buildICalendar`, `null` dla błędnych dat |
| `stopsPace`, `STOPS_RANGE` | `packages/core/src/stops-pace.ts` | tempo „w ruchu” potrzebne do celu przy postojach (cel − liczba × długość postoju) ÷ dystans; `null`, gdy postoje zjadają cel albo wejście poza zakresem; kalkulator `/kalkulatory/tempo-z-postojami` |
| `runWalkPace`, `runWalkTime`, `RUN_WALK_PACE_RANGE` | `packages/core/src/run-walk-pace.ts` | średnie tempo marszobiegu (czas cyklu ÷ dystans cyklu) i czas na dystansie z niepełnym ostatnim cyklem; `null` poza zakresem; kalkulator `/kalkulatory/tempo-marszobiegu` |
| `watchPace`, `watchOvershootPct`, `WATCH_RANGE` | `packages/core/src/watch-pace.ts` | tempo „na zegarku GPS” (zegarek pokazuje 0–5% więcej niż oficjalny dystans): tempo celu przeliczone na dystans z zegarka, nadwyżka z poprzedniego startu; `null` poza zakresem; kalkulator `/kalkulatory/tempo-na-zegarku-gps` |
| `stepsToKm`, `kmToSteps`, `STEPS_RANGE` | `packages/core/src/steps-distance.ts` | kroki ↔ kilometry przy podanej długości kroku (1–1 000 000 kroków, krok 0,3–3 m); `null` poza zakresem; kalkulator `/kalkulatory/kroki-na-kilometry` (liczby kroków na dystans stałe są w `stepsOnDistances`) |
| `runCommute`, `RUN_COMMUTE_RANGE` | `packages/core/src/run-commute.ts` | bieganie do pracy: czas dnia (tam i z powrotem), km w tygodniu i w roku, czas w roku; `null` poza zakresem; kalkulator `/kalkulatory/bieganie-do-pracy` |
| `intervalSession`, `INTERVAL_SESSION_RANGE` | `packages/core/src/interval-session.ts` | seria „powtórzenia × odcinek”: dystans, czas pracy, przerw (o jedną mniej niż odcinków) i całej serii, stosunek praca:przerwa; `null` poza zakresem; kalkulator `/kalkulatory/sesja-interwalowa` |
| `intensitySplit`, `INTENSITY_SPLIT_RANGE` | `packages/core/src/intensity-split.ts` | podział km w tygodniu na spokojne i mocne (udział % wybiera użytkownik, np. 80/20) i dystans jednej mocnej jednostki; `null` poza zakresem; kalkulator `/kalkulatory/spokojnie-i-mocno-w-tygodniu` |
| `shoeCost`, `SHOE_COST_RANGE` | `packages/core/src/shoe-cost.ts` | koszt kilometra w butach: zł/km, koszt 10 km, tygodnie życia pary i wydatek roczny z ceny, założonego przebiegu i km w tygodniu; `null` poza zakresem; kalkulator `/kalkulatory/koszt-kilometra-butow` |
| `distanceGoal`, `DISTANCE_GOAL_RANGE` | `packages/core/src/distance-goal.ts` | tygodnie do celu w km (cel, dotychczasowy przebieg, km w tygodniu), pozostały dystans i procent; `null` poza zakresem lub gdy przebieg > cel; kalkulator `/kalkulatory/kiedy-dobiegne-do-celu-km` |
| `altitudePace`, `ALTITUDE_PACE_RANGE` | `packages/core/src/altitude-pace.ts` | tempo na wysokości (uproszczony model: bez zmiany do 600 m, potem 0,35 % na każde 100 m): zmiana % i s/km, ten sam wysiłek; `null` poza zakresem; kalkulator `/kalkulatory/tempo-na-wysokosci` |
| `raceBudget`, `RACE_BUDGET_RANGE` | `packages/core/src/race-budget.ts` | koszt startu: wpisowe + dojazd + nocleg + dodatki, zł/km biegu, udział wpisowego i suma na sezon (liczba startów); `null` poza zakresem lub dla niecałkowitej liczby startów; kalkulator `/kalkulatory/budzet-startu` |
| `mileTo1500`, `from1500ToMile`, `MILE_1500_RANGE`, `FIFTEEN_HUNDRED_PER_MILE` | `packages/core/src/mile-1500.ts` | czas mili ↔ 1500 m w tym samym tempie (proporcja dystansów 1500 / 1609,344), wspólne tempo i różnica; `null` poza zakresem; kalkulator `/kalkulatory/mila-i-1500-m` |
| `splitBalance`, `SPLIT_BALANCE_RANGE`, `EVEN_SPLIT_PERCENT` | `packages/core/src/split-balance.ts` | porównanie pierwszej i drugiej połowy biegu (dystans + dwa czasy): rodzaj podziału (ujemny/równy/dodatni, równy do 0,5 %), tempa połówek, różnica w s i %; `null` poza zakresem; kalkulator `/kalkulatory/pierwsza-i-druga-polowa` |
| `longRunShare`, `LONG_RUN_SHARE_RANGE`, `LONG_RUN_SHARE_BAND` | `packages/core/src/long-run-share.ts` | udział długiego biegu w tygodniowym kilometrażu (%), reszta tygodnia, długość biegu dla pasma orientacyjnego 25–35 %; `null` poza zakresem lub gdy bieg dłuższy niż tydzień; kalkulator `/kalkulatory/dlugi-bieg-w-tygodniu` |
| `loopLaps`, `LOOP_LAPS_RANGE`, `BACKYARD_LOOP_KM` | `packages/core/src/loop-laps.ts` | liczba pętli do dystansu (w dół i w górę), dystans pętli i przekroczenie celu; dopasowanie dokładnych wielokrotności; `null` poza zakresem; kalkulator `/kalkulatory/ile-petli` |
| `weeklyVolume`, `WEEKLY_VOLUME_RANGE`, `WEEKS_PER_YEAR` | `packages/core/src/weekly-volume.ts` | czas biegania w tygodniu z km i tempa, dystans/czas jednego biegu, sumy roczne (52 tyg.); `null` poza zakresem; kalkulator `/kalkulatory/czas-biegania-w-tygodniu` |
| `paceGainTable`, `PACE_GAIN_RANGE` | `packages/core/src/pace-gain.ts` | czas przed/po/zysk na 5 km, 10 km, HM i maratonie dla tempa i zmiany tempa (s/km); `null` poza zakresem; kalkulator `/kalkulatory/ile-zyskam-szybszym-tempem` |
| `personalExponent`, `PERSONAL_EXPONENT` | `packages/core/src/personal-exponent.ts` | własny wykładnik Riegela z dwóch wyników (1,00–1,20; dystanse ≥ 1,5×), profil wytrzymałościowy/typowy/szybkościowy i prognozy 5 km–maraton vs standardowe 1,06; `null` przy błędnych danych |
| `PersonalExponentCalc` | `apps/web/src/components/calc/PersonalExponentCalc.tsx` | kalkulator `/kalkulatory/wykladnik-wytrzymalosci` — dwa wyniki → własny wykładnik Riegela (`personalExponent`) |
| `trackSplits`, `TRACK_SPLITS_RANGE` | `packages/core/src/track-splits.ts` | czasy odcinków 200–1600 m z tempa (interwały na bieżni); `null` poza zakresem; kalkulator `/kalkulatory/czasy-odcinkow-biezni` |
| `windPaceAdjust`, `WIND_RANGE` | `packages/core/src/wind-pace.ts` | korekta tempa na wiatr: składowa czołowa/tylna, ten sam wysiłek, 0–20 m/s, `null` poza zakresem; kalkulator `/kalkulatory/tempo-na-wietrze` |
| `heatPaceAdjust`, `dewPointC`, `HEAT_RANGE` | `packages/core/src/heat-pace.ts` | korekta tempa na upał: reguła „temperatura + punkt rosy”, 5–35 °C, wilgotność 1–100%, `null` poza zakresem; tylko tempo, bez porad zdrowotnych; kalkulator `/kalkulatory/tempo-upal` |
| `PLAN_PAGES`, `samplePlan`, `PUBLISHED_PLAN_SLUGS` | `packages/core/src/plan-page.ts` | strony `/plany/<dystans>`: przykładowy tydzień z `generateBlock` na stałym wejściu (deterministyczny, bez AI) |
| `sessionLoad`, `loadSeries`, `loadStatus` | `packages/core/src/training-load.ts` | obciążenie = minuty × wysiłek (1–10) ze źródłem: tętno → ocena RPE → szacunek; kondycja, zmęczenie, świeżość |
| `resolveHrLoadInputs`, `hrEffort` | `packages/core/src/hr-load.ts` | wysiłek z tętna na skali RPE (Banister, rezerwa tętna); odczyt danych: `loadHrLoadInputs` w `packages/data/src/hr-load.ts` |
| `loadBasis` | `packages/core/src/load-basis.ts` | opis źródeł i założeń pod kartą „Forma i zmęczenie” (web, telefon, trener) |
| `racePrediction`, `pacingPlan`, `t10kFromRace`, `proposeZonesFromRace`, `resultVsPrediction` | `packages/core/src/race-plan.ts` | prognoza startu (**nie w panelu web** — decyzja z 22.12.2026), plan tempa km po km, kalibracja po wyniku |
| `startCard` | `packages/core/src/start-card.ts` | karta startu: tabela co 5 km (tempo, czas, żele) + plan dnia, z pacingPlan/fuelPlan/raceDayPlan |
| `weekShareCard`, `WEEK_SHARE_FIELDS` | `packages/core/src/week-share.ts` | karta „Mój tydzień” do udostępnienia: zamknięta lista pól (km, treningi, najdłuższy bieg, seria), bez danych zdrowotnych; obraz: `journal/weekImage.ts`, udostępnianie: `journal/shareImage.ts` |
| `shareMessage`, `shareChannelUrl` | `packages/core/src/share-message.ts` | gotowa wiadomość „zdanie: link” i linki `wa.me` / `sms:` / `mailto:` (kodowanie URL); użyte w `components/calc/share.tsx` |
| `startChecklist`, `currentChecklistPhase` | `packages/core/src/start-checklist.ts` | „Torba startowa”: lista logistyki T-7 / T-1 / dzień startu wg dystansu i pogody (pozycje jako dane, teksty po id) |
| `racePredictionFor`, `raceCourse`, `raceStrategy`, `raceBlockSummary`, `raceBlockStart` | `packages/core/src/race-hub.ts` | „Mój start”: strategia na czas docelowy; prognoza z korektą trasy (profil GPX > ręczne przewyższenie) tylko na telefonie — panel web nie prognozuje wyniku i liczy z `raceTargetS` (`packages/data/src/goals.ts`: cel wpisany przy starcie albo w Celach); blok pod start (przyszłe dni planu zawsze, przeszłość ≤ 16 tyg.) |
| `planWeekViolations`, `weekNumbers`, `dayHrLimit`, `estimateWorkKm`, `estimateDayDurationS` | `packages/core/src/plan-week.ts` | tydzień planu: naruszenia, liczby, limity HR, szacowany czas treningu (praca w swojej strefie, reszta w E/L) |
| `athleteZones`, `isAllowedBirthYear`, `isAllowedHeightCm` | `packages/core/src/athlete.ts` | strefy i tempa z profilu; konta 16+; wzrost 120–230 cm |
| `scaleFood`, `recipePerServing`, `mealTotals`, `dayKindFromPlan`, `isDeficitExemptKind`, `dayTarget`, `dayBalance` | `packages/core/src/meals.ts` | posiłki, cel dnia wg typu dnia (z planu albo ręcznie); `dayTarget` przyjmuje deficyt albo nadwyżkę (`surplusPerDay`); dni treningowe: węglowodany przed deficytem, dzień wolny: deficyt przed węglowodanami (nie mniej niż `REST_DAY_MIN_CARBS_G`); `carbsTargetLabel` do pokazania celu węglowodanów |
| `goalKcalChangeForNutrition`, `recentAverageSteps`, `weightGoalPlan({ weekDeficit })` (core), `activeGoalEnergy`, `goalChangeOn`, `goalKcalChangeFor`, `loadGoalWeek`, `weekDeficitFor`, `weightGoalPlanForWeek` (data) | `packages/core/src/goal-plan.ts`, `packages/data/src/goal-energy.ts` | **jedyny** most Cele → Żywienie: aktywny cel wagowy ustawia deficyt/nadwyżkę celu dnia (`resolveNutritionDay({ goalKcalChange, goalFrom, week })`); z danymi tygodnia (`repo.weekFor`) deficyt z dni akcentu, długiego biegu i startu przechodzi na dni wolne i spokojne (`deficitShift`); w drugą stronę termin celu w Celach liczy się z realnego deficytu tygodnia (`weightGoalPlanForWeek` — używaj go zamiast gołego `weightGoalPlan` na ekranach); wołać tylko przy zgodzie na Dane o zdrowiu |
| `requiredConsent`, `consentAllows`, `consentScopedDays`, `CONSENT_COLLECTIONS`, `HEALTH_GOAL_KINDS` | `packages/core/src/consent-scope.ts` | zakres zgód art. 9: która kolekcja / rodzaj celu wymaga której zgody; dni trendu bez pól spoza zgody |
| `personalThresholds`, `recoveryForDay`, `weightTrend` | `packages/core/src/wellness.ts` | progi RHR/HRV z 28 dni historii, trend wagi |
| `summarizeShoes`, `shoeWear`, `defaultShoeId` | `packages/core/src/shoes.ts` | przebieg butów z dziennika, ostrzeżenia od limitu − 50 km, podpowiedź pary (ostatnio używana przy tym typie treningu) |
| `loadShoesForJournal`, `shoeChoices`, `suggestShoeId`, `shoeName` | `packages/data/src/shoes.ts` | pole „Buty” w dzienniku (null = brak modułu butów → pole ukryte) |
| `settingsWithProfile`, `profileBody` (repo żywienia) | `packages/data/src/nutrition.ts` | rok urodzenia i wzrost: profil > zapasowy wpis `nutrition_settings` |
| `planDayHeadline` | `packages/data/src/plan.ts` | nagłówek karty dnia planu: rozpiska na dziś + etykieta katalogu (`/katalog/[kod]`) |
| `aiGate`, `usdPlnRate`, `AI_MODELS` | `packages/assistant/src/gate.ts` | bramka AI fail-closed: dostawca + akceptacja dostawcy + klucz + limit kosztów (≥ zapas na żądanie); `fake` tylko poza produkcją |
| `usageCostUsd`, `monthSpendPln`, `budgetStatus`, `costliestModel`, `REQUEST_RESERVE_PLN`, `MODEL_PRICING_USD_PER_MTOK` | `packages/assistant/src/cost.ts` | koszt AI z tokenów przy odczycie, miesiąc rozliczeniowy Europe/Warsaw, rezerwacja = pełny zapas; **zmiana cennika dostawcy = zmiana tylko tutaj** |
| `redactPii` | `packages/assistant/src/redact.ts` | e-mail, telefon, PESEL, numer konta i sekrety wycinane z tekstu przed wysłaniem do AI (liczby treningowe zostają) |
| `ASSISTANT_TOOLS`, `runAssistantTool` | `packages/assistant/src/tools.ts` | „model wybiera, kod liczy”: tempo/czas/dystans, tempa stref, prognoza, strefy tętna, zapotrzebowanie — zawsze przez `@wydolni/core`; nowe liczenie dla AI = nowe narzędzie tutaj, nigdy rachunek w instrukcjach |
| `systemPrompt`, `athleteContext`, `athleteAiAllowed`, `chatRequestSchema`, `trimHistory`, `AI_LIMITS` | `packages/assistant/src/prompt.ts`, `context.ts`, `protocol.ts` | instrukcje asystenta, karta podopiecznego jako tekst (samo imię; sesja dopiero po zgodzie podopiecznego), umowa żądania i zdarzeń strumienia |
| `loadOwnContext`, `isStravaRow` | `packages/data/src/assistant-context.ts` | **jedyna** droga własnych danych do AI: bez wierszy ze Stravy, dane regeneracji i cele zdrowotne tylko przy zgodzie na Dane o zdrowiu |
| `cleanRecognition`, `mergeCandidates`, `matchPrompt`, `applyChoices`, `offQueries`, `mealRequestSchema`, `mealResponseSchema` | `packages/assistant/src/meal.ts` | posiłek z opisu/zdjęcia: model podaje produkty i gramy, potem wybiera kandydata po identyfikatorze z listy (nieznany = brak dopasowania); kalorie liczy panel przez `scaleFood` |
| `GENERIC_FOODS`, `genericFood`, `GENERIC_FOODS_SOURCE` | `packages/core/src/generic-foods.ts` (+ `generic-foods.data.ts`) | 185 produktów podstawowych (banan, jajko, ryż gotowany…) z wartościami USDA FoodData Central (CC0); dane **tylko z generatora** `packages/core/scripts/generic-foods/` (wybór i polskie nazwy w `mapping.cjs`), kod produktu stały |
| `genericToFoodInput`, `findOrAddFood` | `packages/data/src/nutrition-day.ts`, `nutrition.ts` | produkt podstawowy → własny produkt (z wagą sztuki), bez duplikatów przy kolejnych posiłkach |
| `rankFoods` (obok `filterFoods`) | `packages/data/src/nutrition.ts` | luźne dopasowanie nazwy z AI do własnych produktów (rodzaj produktu najważniejszy) |
| `searchOff` | `apps/web/src/lib/off-server.ts` | **jedyne** zapytania do Open Food Facts z serwera: wspólny limit (10 wyszukiwań/min) i pamięć wyników 5 min dla `/api/off` i `/api/ai/meal` |
| `openAiRequest`, `settleAiRequest`, `refuseAi` | `apps/web/src/lib/ai/request.ts` | wspólny początek i koniec płatnego żądania AI (obca strona, bramka, rozmiar, Zod, rezerwacja, limit; rozliczenie tokenów) — każda nowa trasa AI używa tego, nie własnej kopii |
| `createCoachRepo`, `sessionTitleFrom`, `COACH_LIMITS` | `packages/data/src/coach.ts` | karty podopiecznych, rozmowy, wiadomości, własne instrukcje asystenta |
| `localCollection`, `memoryStore`, `webStorage`, `LOCAL_USER_ID` | `packages/data/src/` | tryb lokalny; repozytoria: `activities`, `plan`, `races`, `profile`, `nutrition`, `wellness`, `shoes` (`@wydolni/data/<nazwa>`) |

## Moduły i ekrany (stan 2026-11-09)

| Moduł | Web | Mobile | Uwagi |
|---|---|---|---|
| Kalkulatory, katalog | `/kalkulatory/[slug]` (11), `/katalog/[kod]` (70), `/app/kalkulatory` (od razu pierwszy kalkulator; pasek `CalcTabs` przełącza resztę) | `wiecej/kalkulatory`, `wiecej/kalkulator/[id]` (8 z 8), `wiecej/katalog`, `katalog/[kod]` (główny Stack) | SEO: sitemap, robots, JSON-LD bez ocen |
| Narzędzia publiczne (od 2026-11-30) | `/narzedzia/{marszobieg,karta-startu,czasy-odcinkow,tabliczka-tempa,trening-grupowy}`, `/slownik`, `/tempo`, `/tabela-tempa`, `/tabela-przeliczen-wynikow` | — | logika w `core` (`startCard`, `runWalkTimeline`, `segmentAt`, `couchChallenge`, `forgivingStreak`); lista zmian dla użytkowników: `docs/zmiany/` (+ wpisy na `/zmiany`) |
| Co weszło od was (od 2026-11-30) | `/zmiany` — wpisy w `packages/core/src/changelog.data.ts` (walidacja i sortowanie: `changelog.ts`); podpis osoby tylko za jej zgodą (`credit`) | — | stan pusty bez przykładowych danych; teksty: `pl-changes.ts` |
| Mapa rozwoju (od 2026-11-30) | `/roadmapa` — pozycje w `packages/core/src/roadmap.data.ts` (walidacja: `roadmap.ts` — bez terminów, numerów zgłoszeń w tekście i obietnic; opcjonalne `issue` tylko jako link „Zagłosuj 👍”); tylko odczyt | — | teksty: `pl-roadmap.ts`; treść zatwierdza właściciel przy scaleniu |
| Pulpit (web, od 2026-11-09) | `/app` | — (mobile ma jeszcze „Dziś”) | kafle celów w kolorach obszarów, karta „Dziś” z szacowanym czasem treningu, wykres tygodnia; zawartość i menu wg trybu z profilu; dane o zdrowiu tylko po zgodzie |
| Profil, plan, starty | `/app/profil` (tryb aplikacji), `/app/plan`, `/app/starty` | `(tabs)/index`, `plan`, `starty`, `wiecej/profil` | id jednostek katalogu deterministyczne z kodu (`catalogUnitId`) — seed `catalog_units` musi użyć tych samych |
| Aktywności (dawniej „Dziennik”; adres bez zmian) | `/app/dziennik`, `/app/dziennik/[id]`, `POST /api/activities/parse` (FIT) | `(tabs)/dziennik`, `dziennik/[id]` (tylko GPX) | plik źródłowy nie jest zapisywany |
| Żywienie, regeneracja, buty | `/app/zywienie`, `/app/buty`, `GET /api/off` (Open Food Facts, ODbL) | `(tabs)/zywienie` (zakładka; skaner kodów, expo-camera), `wiecej/buty` | ulubione, szablony, kopiowanie dnia, woda, ocena posiłku (`core/meal-score.ts`), eksport XLSX (`data/monthly-export.ts`) |
| Konta i synchronizacja (F2-1) | `/logowanie`, `/rejestracja`, `/witaj`, `/auth/callback` | `logowanie`, `rejestracja`, `reset-hasla`, `nowe-haslo`, `witaj`, `auth/callback` | bez env Supabase = tryb lokalny; `data/remote.ts` (`withRemote`), `data/supabase.ts` (`TABLE_SPECS`, `DEVICE_ONLY_COLLECTIONS`), `data/migrate.ts` (`MIGRATION_PLAN`); instrukcja: `docs/sesje/2026-11-02-f2-auth.md` |
| Prawo w aplikacji (F2-2) | `/regulamin`, `/prywatnosc`, `/zasady-spolecznosci`, `/zastrzezenia`, zgody w `/app/ustawienia` | `wiecej/dokumenty` | rejestr wersji z hashem, `legalGateBlockers()` (fail-closed), `ConsentGate` (Żywienie, Cele, Trendy; „Dziś”: `ConsentInvite`), `HealthDisclaimer`; `LEGAL_DOCS_FINAL=false` = baner „wersja robocza”; akceptacja na „Witaj”: `core/legal-documents.ts` (`RECORDED_DOCUMENTS`, `missingAcceptances`) + `data/account-remote.ts` (`pendingAcceptances`, `recordAcceptances`), brak akceptacji bieżącej wersji → bramka konta kieruje na „Witaj” |
| Cele i trendy (F2-3) | `/app/cele`, `/app/trendy` | `(tabs)/cele`, `trendy` | `core/goals.ts`, `core/adaptive-tdee.ts` (TDEE z trendu wagi), nawyki, nastrój; „Dziś” wg typu użytkownika |
| Trasy od biegaczy (od 2026-11-30) | `/trasy` (noindex i poza sitemap, dopóki katalog pusty) | — | `content/trasy/<miasto>/<id>.json` czytane przez `lib/route-catalog-files.ts`; walidacja `core/route-catalog.ts`; teksty `pl-trasy.ts` |
| Mój start (F2-5) | `/app/starty/[id]`, `POST /api/workouts/fit` (FIT tylko na serwerze) | szczegóły startu | profil trasy z GPX, tempo na wysiłek, `core/fueling.ts`, plan dnia startu, eksport `.ics` |
| Blog, redakcja | `/blog`, `/blog/[slug]`, `/blog/rss.xml`, `/admin` (tylko dev / `ADMIN_LOCAL=true`) | — | treści w `content/`; agenci: `packages/agents`, skill `.claude/skills/przeglad-tygodnia` |
| Asystent AI, panel trenera (od 2026-11-12) | `/app/asystent`, `/app/trener`, `/app/trener/[id]`, `POST /api/ai/chat` (strumień), `POST /api/ai/meal` (posiłek z opisu/zdjęcia — zakładka „Opis lub zdjęcie” w „Dodaj posiłek”, `components/nutrition/AiMealPanel.tsx`), `GET /api/ai/status` | — | widoczne tylko dla admina (menu dostaje pozycje po odpowiedzi `/api/ai/status`); domyślnie wyłączone — cztery zmienne w `.env.example`; lokalnie bez klucza: konfiguracja `web-ai-test` w `.claude/launch.json` (odpowiedzi testowe) |
| Ustawienia, Twoje dane | `/app/ustawienia` (eksport JSON, usunięcie z potwierdzeniem „USUŃ”, motyw) | `wiecej/ustawienia` (eksport przez udostępnienie, usunięcie) | rejestr kolekcji: `packages/data/src/account.ts` |

## Komendy

| Komenda | Co robi |
|---|---|
| `pnpm install` | zależności całego monorepo (`node-linker=hoisted` wymagany przez Expo) |
| `pnpm dev:web` | Next.js na http://localhost:3000 |
| `pnpm dev:mobile` | Expo (Expo Go / development build) |
| `pnpm typecheck` / `pnpm lint` / `pnpm test` | weryfikacja całości przez Turborepo |
