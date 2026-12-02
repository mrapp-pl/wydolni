// Przeliczanie czasu na minuty dziesiętne (zegarki, arkusze) i z powrotem oraz sumowanie czasów.
// Wejście w sekundach; do wyświetlenia przez formatDuration/formatDecimal. Tekst parsują parseClock/parseDecimal.
// Import: `@wydolni/core/time-convert`.

import { parseClock } from "./calculators";
import { round2 } from "./round";

/** Największy sensowny czas (100 godzin) — chroni przed absurdalnymi wartościami z linku lub wklejki. */
export const TIME_CONVERT_MAX_SECONDS = 100 * 3600;

/** Najwięcej czasów w jednej sumie. */
export const TIME_SUM_MAX_ITEMS = 200;

const validSeconds = (s: number) => Number.isFinite(s) && s > 0 && s <= TIME_CONVERT_MAX_SECONDS;

/** Sekundy → minuty dziesiętne z dwoma miejscami ("4:30" = 270 s → 4,5). null dla nieskończonych, ≤ 0 i zbyt dużych. */
export function toDecimalMinutes(seconds: number): number | null {
  return validSeconds(seconds) ? round2(seconds / 60) : null;
}

/** Minuty dziesiętne → pełne sekundy (4,5 → 270; 4,99 → 299). null dla nieskończonych, ≤ 0 i zbyt dużych. */
export function fromDecimalMinutes(minutes: number): number | null {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const seconds = Math.round(minutes * 60);
  return validSeconds(seconds) ? seconds : null;
}

/** Suma czasów w pełnych sekundach. null dla pustej listy, zbyt długiej, z błędnym elementem albo sumy powyżej limitu. */
export function sumTimes(seconds: readonly number[]): number | null {
  if (seconds.length === 0 || seconds.length > TIME_SUM_MAX_ITEMS) return null;
  let total = 0;
  for (const s of seconds) {
    if (!validSeconds(s)) return null;
    total += Math.round(s);
  }
  return validSeconds(total) ? total : null;
}

/**
 * Tekst z czasami rozdzielonymi spacją, średnikiem albo nową linią ("25:10 24:50;1:02:03") → sekundy.
 * Przecinek jest przecinkiem dziesiętnym, więc nie rozdziela. Każdy element przez parseClock ("4:60" → null);
 * jeden błędny element unieważnia całość. Pusty tekst → null.
 */
export function parseTimeList(input: string): number[] | null {
  const parts = input.split(/[\s;]+/).filter((p) => p !== "");
  if (parts.length === 0 || parts.length > TIME_SUM_MAX_ITEMS) return null;
  const out: number[] = [];
  for (const p of parts) {
    const s = parseClock(p);
    if (s === null) return null;
    out.push(s);
  }
  return out;
}
