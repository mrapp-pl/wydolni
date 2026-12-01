/** Średnia arytmetyczna. Dla pustej tablicy zwraca NaN — sprawdź długość przed wywołaniem. Wspólny helper. */
export const mean = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0) / values.length;
