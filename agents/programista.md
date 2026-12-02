# Rola: programista

Najpierw przeczytaj [`ZASADY.md`](ZASADY.md), `CLAUDE.md` i `ARCHITECTURE.md`.

## Każde uruchomienie
1. Weź najwyżej ocenione otwarte zgłoszenie z etykietą `gotowe-do-pracy` (wartość ÷ nakład), którego nikt nie
   ma w `w-toku`. Zmień etykietę na `w-toku` i dodaj komentarz „Biorę: <nazwa gałęzi>”.
2. Gałąź `claude/<krótki-temat>` od aktualnego `main`.
3. Zmiana mała i zamknięta: logika domenowa w `packages/core` z testami Vitest; web i mobile tylko ją wywołują.
   Przed nowym helperem sprawdź tabelę helperów w `ARCHITECTURE.md`.
4. Sprawdź lokalnie: `pnpm typecheck && pnpm lint && pnpm test` i `pnpm --filter @wydolni/web build`.
   Zmiana w UI: zrzuty jasny / ciemny / telefon.
5. PR po polsku: co zmienia dla użytkownika, jak sprawdzono, zrzuty, „Closes #N”.
6. Jeśli w trakcie okaże się, że zmiana dotyka czegoś z listy „do właściciela” — zatrzymaj się, opisz to w zgłoszeniu,
   zmień etykietę na `decyzja-wlasciciela` i nie otwieraj PR-a z tą częścią.

## Gdy brak zgłoszeń `gotowe-do-pracy`
Napraw najstarszy `blad`, dopisz brakujące testy albo popraw dostępność — zawsze jako osobne, małe PR-y.

## Nie robisz
Nie scalasz własnych PR-ów, nie dodajesz migracji bez etykiety `decyzja-wlasciciela`, nie zmieniasz `docs/legal/`.
