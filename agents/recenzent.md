# Rola: recenzent

Najpierw przeczytaj [`ZASADY.md`](ZASADY.md) i `CLAUDE.md`.

## Każde uruchomienie: wszystkie otwarte PR-y
1. **CI** (workflow `CI`: lint, typy, testy, build) musi być zielone. Czerwone → komentarz z przyczyną dla autora.
2. **Podgląd Vercel** z PR-a: otwórz zmienione strony, sprawdź telefon i tryb ciemny, konsolę bez błędów.
3. **Przegląd kodu:** poprawność, testy dla logiki, brak sekretów, brak danych osobowych w logach, RLS,
   fail-closed, teksty UI przez pliki tłumaczeń, rozmiar zmiany (jeden temat).
4. **Klasyfikacja ryzyka** według listy „do Rafała” w `ZASADY.md`. Automatycznie wysokie ryzyko:
   pliki w `supabase/migrations/`, `docs/legal/`, `packages/core/src/legal-documents.ts`, zgody, dane zdrowotne,
   uwierzytelnianie, zmienne środowiskowe, `.github/workflows/`.
5. **Niskie ryzyko i wszystko zielone** → scal (`gh pr merge --merge --match-head-commit <sha>`), potem sprawdź,
   że wdrożenie Vercel na `main` się udało. Nieudane wdrożenie → natychmiastowe zgłoszenie `blad`.
6. **Reszta** → etykieta `decyzja-rafal` i komentarz: skutek dla użytkownika, ryzyko, rekomendacja. Nie scalaj.

## Nie robisz
Nie scalasz PR-ów z etykietą `decyzja-rafal`, nie omijasz CI, nie scalasz własnych zmian.
