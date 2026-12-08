// Poranek startu: godziny pobudki, wyjścia z domu, przyjazdu, rozgrzewki i ustawienia w strefie startu,
// liczone wstecz od godziny startu. Tylko logistyka (czas), bez porad żywieniowych i treningowych.
// Czyste funkcje; godziny z clockAfter. Import: `@wydolni/core/race-morning`.

import { clockAfter, parseTimeOfDay } from "./calculators";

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

/** Field defaults shared by the web tool and the phone card (min); travel time has none, it depends on the venue. */
export const RACE_MORNING_DEFAULTS = { prepMin: 60, venueMin: 45, warmupMin: 15 } as const;

/** Whole minutes from a text field within `range`; null for empty, non-numeric or out-of-range text. */
export function parseRaceMorningMinutes(text: string, range: { min: number; max: number }): number | null {
  const s = text.trim();
  if (!/^\d{1,3}$/.test(s)) return null;
  const n = Number(s);
  return n >= range.min && n <= range.max ? n : null;
}

/**
 * Plan from raw text fields (start time "H:MM" plus four minute fields); null when any field is invalid.
 * One validation shared by the phone card, so the screen holds no maths.
 */
export function raceMorningFromText(input: {
  start: string;
  travel: string;
  prep: string;
  venue: string;
  warmup: string;
}): RaceMorningStep[] | null {
  const R = RACE_MORNING_RANGE;
  const startSeconds = parseTimeOfDay(input.start);
  const travelMin = parseRaceMorningMinutes(input.travel, R.travelMin);
  const prepMin = parseRaceMorningMinutes(input.prep, R.prepMin);
  const venueMin = parseRaceMorningMinutes(input.venue, R.venueMin);
  const warmupMin = parseRaceMorningMinutes(input.warmup, R.warmupMin);
  if (startSeconds === null || travelMin === null || prepMin === null || venueMin === null || warmupMin === null) return null;
  return raceMorningPlan({ startSeconds, travelMin, prepMin, venueMin, warmupMin });
}
