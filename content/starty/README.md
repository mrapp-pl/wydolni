# Katalog startów biegowych

Jeden start = jeden plik `<id>.json` (nazwa pliku = `id`). Format i reguły sprawdza `packages/core/src/race-catalog.ts`
(test `race-catalog.test.ts` waliduje każdy plik z tego folderu).

```json
{
  "id": "polmaraton-przyklad-2027",
  "name": "Półmaraton Przykładowy",
  "city": "Przykładowo",
  "date": "2027-04-18",
  "distancesKm": [21.0975, 10],
  "sourceUrl": "https://strona-organizatora.example/",
  "checkedAt": "2026-11-30"
}
```

Pola opcjonalne o trasie (tylko gdy organizator je podaje): `timeLimitMinutes` (limit czasu, minuty, liczba całkowita),
`surface` (`road` / `trail` / `mixed`), `profile` (`flat` / `rolling` / `hilly`), `courseNote` (≤ 280 znaków, bez adresów
internetowych i danych kontaktowych). Wpisy bez tych pól nadal są poprawne.

Zasady (decyzja właściciela z 30.11):
- tylko publiczne fakty o zawodach; **źródłem jest strona organizatora** (`sourceUrl`, https), a `checkedAt` to dzień,
  w którym ktoś porównał dane z tą stroną;
- nic nie przepisujemy z cudzych baz i kalendarzy, nie podajemy danych kontaktowych ani osobowych;
- dane nieświeże (starsze niż 90 dni od `checkedAt`) trzeba odświeżyć albo usunąć;
- nowy start można zgłosić przez szablon zgłoszenia „Brakuje startu”.
