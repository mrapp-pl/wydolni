# Katalog biegów cyklicznych

Jeden bieg = jeden plik `<id>.json`. Format i reguły sprawdza `packages/core/src/recurring-runs.ts`
(test w `apps/web/src/lib/recurring-runs-files.test.ts` waliduje każdy plik z tego folderu).

```json
{
  "id": "bieg-przyklad",
  "name": "Bieg Przykładowy",
  "city": "Przykładowo",
  "weekday": 6,
  "time": "09:00",
  "startPlace": "Park Miejski, główna brama",
  "sourceUrl": "https://strona-organizatora.example/",
  "checkedAt": "2026-12-04",
  "free": true
}
```

`weekday`: 1 = poniedziałek … 7 = niedziela. Zasady: tylko publiczne fakty, **źródłem jest strona organizatora**
(https), żadnych danych osobowych ani kontaktowych, nic z cudzych baz; dane starsze niż 90 dni od `checkedAt`
znikają ze strony, dopóki ktoś ich nie sprawdzi ponownie. Dopóki katalog jest pusty, `/biegi-cykliczne` ma `noindex`
i nie ma go w sitemap.
