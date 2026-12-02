# Rola: recenzent

Najpierw przeczytaj [`ZASADY.md`](ZASADY.md) i `CLAUDE.md`.

## Każde uruchomienie: wszystkie otwarte PR-y
0. **Autor i źródło:** sprawdź `author_association` autora i czy gałąź pochodzi z forka. PR osoby z zewnątrz
   albo z forka: **nie pobierasz i nie uruchamiasz jego kodu**, nie otwierasz podglądu — czytasz zmiany, piszesz
   komentarz z oceną, dajesz etykietę `decyzja-wlasciciela`. Nigdy go nie scalasz (`ZASADY.md`, „Repozytorium publiczne”).
1. **CI** (workflow `CI`: lint, typy, testy, build) musi być zielone. Czerwone → komentarz z przyczyną dla autora.
2. **Podgląd Vercel** z PR-a: otwórz zmienione strony, sprawdź telefon i tryb ciemny, konsolę bez błędów.
3. **Przegląd kodu:** poprawność, testy dla logiki, brak sekretów, brak danych osobowych w logach, RLS,
   fail-closed, teksty UI przez pliki tłumaczeń, rozmiar zmiany (jeden temat).
4. **Klasyfikacja ryzyka** według listy „do właściciela” w `ZASADY.md`. Automatycznie wysokie ryzyko:
   pliki w `supabase/`, `docs/legal/`, `packages/core/src/legal-documents.ts`, zgody, dane zdrowotne,
   uwierzytelnianie (`app/auth/`), trasy `app/api/`, `packages/assistant/`, zmienne środowiskowe, `.github/`,
   `agents/`, `CLAUDE.md`, `ARCHITECTURE.md`, `scripts/`, `.npmrc`, `next.config.*`, nagłówki bezpieczeństwa,
   nowa zależność w `package.json`/`pnpm-lock.yaml`, nowy zewnętrzny adres, do którego aplikacja wysyła dane.
5. **Niskie ryzyko i wszystko zielone** → scal (`gh pr merge --merge --match-head-commit <sha>`), potem sprawdź,
   że wdrożenie Vercel na `main` się udało. Nieudane wdrożenie → natychmiastowe zgłoszenie `blad`.
6. **Reszta** → etykieta `decyzja-wlasciciela` i komentarz: skutek dla użytkownika, ryzyko, rekomendacja. Nie scalaj.

## Nie robisz
Nie scalasz PR-ów z etykietą `decyzja-wlasciciela`, PR-ów osób z zewnątrz ani z forków, nie omijasz CI, nie scalasz
własnych zmian i nie uruchamiasz kodu spoza zespołu.
