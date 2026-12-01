# Trasy od biegaczy

Jedna trasa = plik `content/trasy/<citySlug>/<id>.json`. Format i reguły sprawdza `packages/core/src/route-catalog.ts`
(test `route-catalog.test.ts` waliduje każdy plik z tego folderu). Na razie katalog jest pusty — brak zweryfikowanych danych.

Warunki z decyzji Rafała (#346, 30.11):
- w pliku **żadnych danych osobowych autora** (nieznane pola są błędem; w opisie bez e-maili, telefonów i adresów www);
- ślad (opcjonalny, tylko własny — nie z Stravy ani map komercyjnych) to lista `{lat, lon}` **przycięta** funkcją
  `trimRouteTrack`: bez punktów w promieniu 200 m od startu i mety;
- pole `"license": "CC-BY-4.0"` oznacza zgodę autora na licencję wkładu (tekst zgody w szablonie zgłoszenia — decyzja prawna osobno);
- moderacja przed publikacją; nadużycia i usunięcie trasy zgłasza się przez zgłoszenie w repo (DSA).
