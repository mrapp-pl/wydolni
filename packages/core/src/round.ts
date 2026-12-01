/** Zaokrągla do 1 miejsca po przecinku (np. 12,34 → 12,3). Wspólny helper — nie definiuj lokalnych kopii. */
export const round1 = (value: number): number => Math.round(value * 10) / 10;

/** Zaokrągla do 2 miejsc po przecinku (np. 12,345 → 12,35 wg Math.round). Wspólny helper — nie definiuj lokalnych kopii. */
export const round2 = (value: number): number => Math.round(value * 100) / 100;
