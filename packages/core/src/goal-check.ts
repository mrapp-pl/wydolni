// „Czy cel jest realny?” (#1285): porównanie celu czasowego na dystansach 5 km – półmaraton z prognozą z ostatnich
// własnych biegów. Czysta funkcja (bez Stravy, bez AI, bez zapisu); wynik to widełki i werdykt orientacyjny,
// nigdy obietnica. Maraton ma własną „próbę generalną” (`longRunReadiness`) — tu go nie obsługujemy.

import type { LongRunInput } from "./long-run-readiness";
import { daysBetween, isIsoDate } from "./calendar";
import { type TimeRange, predictRace } from "./predict";

/** Okno: ostatnie 8 tygodni. */
export const GOAL_CHECK_WINDOW_DAYS = 56;
/** Do prognozy bierzemy biegi od 3 km i nie dłuższe niż 2× dystans celu; krótsze niż 30% dystansu celu są za słabym dowodem. */
export const GOAL_CHECK_MIN_KM = 3;
export const GOAL_CHECK_MIN_SHARE = 0.3;
export const GOAL_CHECK_MAX_RATIO = 2;
/** Dystanse celu obsługiwane przez funkcję (km). */
export const GOAL_CHECK_DISTANCE_RANGE = { min: 3, max: 25 } as const;
/** Co najmniej tyle biegów z okna musi się nadawać do oceny. */
export const GOAL_CHECK_MIN_RUNS = 2;
/** Trening jest spokojniejszy niż start: dolną krawędź widełek skracamy o ok. 3% (założenie orientacyjne). */
export const GOAL_CHECK_RACE_ALLOWANCE = 0.03;
/** Cel szybszy od dolnej krawędzi o mniej niż 5% = „ambitnie”; więcej = „daleko od formy”. */
export const GOAL_CHECK_AMBITIOUS_MARGIN = 0.05;
/** Bieg z długimi przerwami (czas całkowity > czas ruchu o więcej niż 15%) nie nadaje się do prognozy. */
export const GOAL_CHECK_MAX_PAUSE_RATIO = 0.15;
const PACE_SANITY = { min: 150, max: 720 } as const;

export type GoalCheckVerdict = "within_reach" | "ambitious" | "far_off" | "not_enough_data";

export interface GoalCheck {
  verdict: GoalCheckVerdict;
  /** widełki czasu na dystansie celu (s); null bez danych */
  range: TimeRange | null;
  /** biegi, z których policzono widełki (najlepszy dowód formy) */
  basis: { date: string; distanceKm: number; durationS: number } | null;
  /** ile biegów z okna nadawało się do oceny */
  usedCount: number;
  /** ile biegów pominięto z powodu długich przerw */
  skippedPaused: number;
}

/**
 * Ocena celu z ostatnich biegów. Zły cel, dystans spoza zakresu albo zła data → null (karta się nie pokazuje).
 * Mniej niż `GOAL_CHECK_MIN_RUNS` nadających się biegów → „not_enough_data” (bez widełek).
 */
export function goalCheck(
  runs: readonly LongRunInput[],
  goal: { distanceKm: number; timeS: number },
  today: string,
): GoalCheck | null {
  const { distanceKm, timeS } = goal;
  if (!Number.isFinite(timeS) || timeS <= 0 || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < GOAL_CHECK_DISTANCE_RANGE.min || distanceKm > GOAL_CHECK_DISTANCE_RANGE.max || !isIsoDate(today)) return null;

  const minKm = Math.max(GOAL_CHECK_MIN_KM, distanceKm * GOAL_CHECK_MIN_SHARE);
  const maxKm = distanceKm * GOAL_CHECK_MAX_RATIO;
  let skippedPaused = 0;
  const usable: { run: LongRunInput; range: TimeRange }[] = [];
  for (const run of runs) {
    if (!isIsoDate(run.date) || run.source === "strava") continue;
    if (run.sport && run.sport !== "run" && run.sport !== "trail_run" && run.sport !== "treadmill") continue;
    const age = daysBetween(run.date, today);
    if (age < 0 || age >= GOAL_CHECK_WINDOW_DAYS) continue;
    if (!(run.distanceKm >= minKm) || run.distanceKm > maxKm || !(run.durationS > 0)) continue;
    const pace = run.durationS / run.distanceKm;
    if (pace < PACE_SANITY.min || pace > PACE_SANITY.max) continue;
    if (run.elapsedS && run.elapsedS > run.durationS * (1 + GOAL_CHECK_MAX_PAUSE_RATIO)) {
      skippedPaused++;
      continue;
    }
    const p = predictRace(run.durationS, run.distanceKm, distanceKm);
    if (p) usable.push({ run, range: p.range });
  }
  if (usable.length < GOAL_CHECK_MIN_RUNS) {
    return { verdict: "not_enough_data", range: null, basis: null, usedCount: usable.length, skippedPaused };
  }

  const best = usable.reduce((a, b) => (b.range.slow < a.range.slow ? b : a));
  const range: TimeRange = { fast: Math.round(best.range.fast * (1 - GOAL_CHECK_RACE_ALLOWANCE)), slow: Math.round(best.range.slow) };
  const verdict: GoalCheckVerdict =
    timeS >= range.fast ? "within_reach" : timeS >= range.fast * (1 - GOAL_CHECK_AMBITIOUS_MARGIN) ? "ambitious" : "far_off";
  return {
    verdict,
    range,
    basis: { date: best.run.date, distanceKm: best.run.distanceKm, durationS: best.run.durationS },
    usedCount: usable.length,
    skippedPaused,
  };
}
