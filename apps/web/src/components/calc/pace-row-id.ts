/** Id wiersza tabeli tempa, który `PaceFinder` oznacza `aria-current` (osobny plik: wołany też z komponentu serwerowego). */
export const paceRowId = (paceSecPerKm: number): string => `pace-row-${paceSecPerKm}`;
