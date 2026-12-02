// Kibic na trasie: o której biegacz minie wybrane punkty trasy przy równym tempie i docelowym czasie mety.
// Czyste funkcje; czasy do wyświetlenia przez formatDuration, godziny z clockAfter.
// Import: `@wydolni/core/spectator`.

import { clockAfter, parseDecimal } from "./calculators";
import { round2 } from "./round";

/** Najwięcej punktów kibica (bez mety). */
export const SPECTATOR_MAX_POINTS = 12;

export type SpectatorRow = {
  /** Punkt na trasie w km (ostatni wiersz = meta). */
  readonly km: number;
  /** Czas od startu w pełnych sekundach. */
  readonly elapsedSeconds: number;
  /** Godzina dnia „HH:MM:SS” albo null, gdy nie podano godziny startu. */
  readonly clock: string | null;
  readonly isFinish: boolean;
};

/** Sensowne punkty dla dystansu, gdy człowiek jeszcze nic nie wpisał (km, bez mety). */
export function defaultWatchPoints(distanceKm: number): number[] {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return [];
  if (distanceKm >= 40) return [10, 21.1, 30, 35].filter((p) => p < distanceKm);
  if (distanceKm >= 20) return [5, 10, 15].filter((p) => p < distanceKm);
  if (distanceKm >= 8) return [5];
  return [];
}

/**
 * Tekst „10 21,1 35” (spacja albo średnik; przecinek to przecinek dziesiętny) → posortowane, unikalne punkty
 * w km, każdy w przedziale (0, distanceKm) — meta jest dodawana sama. Pusty tekst → []. Błędny element,
 * punkt na mecie albo za metą lub za dużo punktów → null.
 */
export function parseWatchPoints(input: string, distanceKm: number): number[] | null {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return null;
  const parts = input.split(/[\s;]+/).filter((p) => p !== "");
  if (parts.length > SPECTATOR_MAX_POINTS) return null;
  const points = new Set<number>();
  for (const part of parts) {
    const km = parseDecimal(part);
    if (km === null || km <= 0 || km >= distanceKm) return null;
    points.add(round2(km));
  }
  return [...points].sort((a, b) => a - b);
}

/**
 * Czasy mijania punktów przy równym tempie: `finishSeconds` * km / dystans. Godzina startu (sekundy od północy)
 * jest opcjonalna. Nieprawidłowe dane (dystans, czas ≤ 0 lub nieskończone, punkt poza trasą) → null.
 */
export function spectatorTimes(input: {
  distanceKm: number;
  finishSeconds: number;
  pointsKm: readonly number[];
  startSeconds?: number | null;
}): SpectatorRow[] | null {
  const { distanceKm, finishSeconds, pointsKm, startSeconds = null } = input;
  if (!(distanceKm > 0) || !Number.isFinite(distanceKm) || !(finishSeconds > 0) || !Number.isFinite(finishSeconds)) return null;
  if (pointsKm.length > SPECTATOR_MAX_POINTS) return null;
  if (pointsKm.some((p) => !Number.isFinite(p) || p <= 0 || p >= distanceKm)) return null;
  const sorted = [...new Set(pointsKm)].sort((a, b) => a - b);
  return [...sorted, distanceKm].map((km) => {
    const elapsedSeconds = Math.round((finishSeconds * km) / distanceKm);
    return {
      km,
      elapsedSeconds,
      clock: startSeconds === null ? null : clockAfter(startSeconds, elapsedSeconds),
      isFinish: km === distanceKm,
    };
  });
}
