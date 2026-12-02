// Poranek startu: godziny pobudki, wyjścia z domu, przyjazdu, rozgrzewki i ustawienia w strefie startu,
// liczone wstecz od godziny startu. Tylko logistyka (czas), bez porad żywieniowych i treningowych.
// Czyste funkcje; godziny z clockAfter. Import: `@wydolni/core/race-morning`.

import { clockAfter } from "./calculators";

/** Stały czas na ustawienie się w strefie startu (min). */
export const RACE_MORNING_PEN_MIN = 10;

/** Dozwolone zakresy pól (min); poza nimi plan = null. */
export const RACE_MORNING_RANGE = {
  travelMin: { min: 0, max: 480 },
  prepMin: { min: 0, max: 240 },
  venueMin: { min: 0, max: 180 },
  warmupMin: { min: 0, max: 60 },
} as const;

export type RaceMorningStepId = "wake" | "leave" | "arrive" | "warmup" | "pen" | "start";

export type RaceMorningStep = {
  readonly id: RaceMorningStepId;
  /** Minuty przed startem (0 dla startu). */
  readonly minutesBefore: number;
  /** Godzina dnia „HH:MM:SS”. */
  readonly clock: string;
  /** true, gdy krok wypada przed północą, czyli dzień wcześniej niż start. */
  readonly previousDay: boolean;
};

const inRange = (value: number, range: { min: number; max: number }) =>
  Number.isInteger(value) && value >= range.min && value <= range.max;

/**
 * Plan poranka od pobudki do startu. `startSeconds` to godzina startu w sekundach od północy (0–86399).
 * Każde pole minutowe musi być liczbą całkowitą w `RACE_MORNING_RANGE`; inaczej null.
 */
export function raceMorningPlan(input: {
  startSeconds: number;
  travelMin: number;
  prepMin: number;
  venueMin: number;
  warmupMin: number;
}): RaceMorningStep[] | null {
  const { startSeconds, travelMin, prepMin, venueMin, warmupMin } = input;
  const R = RACE_MORNING_RANGE;
  if (!Number.isInteger(startSeconds) || startSeconds < 0 || startSeconds > 86399) return null;
  if (!inRange(travelMin, R.travelMin) || !inRange(prepMin, R.prepMin) || !inRange(venueMin, R.venueMin) || !inRange(warmupMin, R.warmupMin)) return null;

  const pen = RACE_MORNING_PEN_MIN;
  const warmup = pen + warmupMin;
  const arrive = warmup + venueMin;
  const leave = arrive + travelMin;
  const wake = leave + prepMin;
  const steps: [RaceMorningStepId, number][] = [
    ["wake", wake],
    ["leave", leave],
    ["arrive", arrive],
    ["warmup", warmup],
    ["pen", pen],
    ["start", 0],
  ];
  return steps.map(([id, minutesBefore]) => ({
    id,
    minutesBefore,
    clock: clockAfter(startSeconds, -minutesBefore * 60),
    previousDay: startSeconds - minutesBefore * 60 < 0,
  }));
}
