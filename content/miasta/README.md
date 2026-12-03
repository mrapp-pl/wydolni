# Strony „bieganie w mieście”

Jedno miasto = jeden plik `<slug>.json` (nazwa pliku = `slug`). Format i reguły sprawdza `packages/core/src/city-pages.ts`
(test `city-pages.test.ts` waliduje każdy plik z tego folderu i wskazuje błędne pole). Strona `/bieganie/<slug>`, sitemap
i lista miast w `/kalkulatory` biorą nowe pliki automatycznie — bez zmian w kodzie. Indeks wszystkich miast, `/bieganie`, też buduje się z tego folderu.

```json
{
  "slug": "przyklad",
  "name": "Przykład",
  "locative": "Przykładzie",
  "intro": "Własny opis miasta dla biegacza (do 600 znaków).",
  "places": [
    { "name": "Park Miejski", "note": "Jedno zdanie własnymi słowami (do 220 znaków)." }
  ],
  "sources": [{ "label": "Przykład — oficjalny serwis miasta", "url": "https://www.przyklad.pl/" }],
  "verifiedAt": null
}
```

Zasady:
- 3–8 miejsc, 1–4 źródła; **nieznane pola są błędem**;
- `locative` to miejscownik („w Przykładzie”), `verifiedAt` to `null` albo dzień ręcznej weryfikacji `YYYY-MM-DD`;
- tekst własnymi słowami: bez kopiowania cudzych opisów, bez adresów internetowych, e-maili i telefonów w tekście;
- źródło to tylko **strona główna https** oficjalnego serwisu (miasto, parkrun), bez podstron i parametrów;
- bez terminarzy, wyników i logo organizatorów; bez danych osobowych.
