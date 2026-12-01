// Nawyki z serią dni: „8000 kroków” (zaliczany sam z kroków dnia), „woda 2 l”, „rozciąganie”, własne.
// Seria trwa, dopóki dzień się nie skończył: niezaliczone „dziś” nie przerywa serii do wczoraj.

import { addDays, dayRange } from "./calendar";

export type HabitKind = "steps" | "water" | "stretching" | "custom";
export const HABIT_KINDS: readonly HabitKind[] = ["steps", "water", "stretching", "custom"];

/** Domyślne cele gotowych nawyków (kroki na dzień, litry wody). */
export const HABIT_DEFAULTS: Record<HabitKind, number | null> = {
  steps: 8000,
  water: 2,
  stretching: null,
  custom: null,
};

export interface HabitDayInput {
  kind: HabitKind;
  target?: number | null;
  /** ręczne odhaczenie tego dnia */
  checked: boolean;
  /** kroki dnia (z „Waga i regeneracja” / zegarka) */
  steps?: number | null;
}

/** Czy nawyk jest zaliczony danego dnia. Kroki: ręcznie albo automatycznie po osiągnięciu celu. */
export function isHabitDone(input: HabitDayInput): boolean {
  if (input.checked) return true;
  if (input.kind === "steps") {
    const target = input.target ?? HABIT_DEFAULTS.steps!;
    return typeof input.steps === "number" && Number.isFinite(input.steps) && input.steps >= target;
  }
  return false;
}

export interface HabitStreak {
  /** bieżąca seria (dni z rzędu do dziś albo do wczoraj, jeśli dziś jeszcze niezaliczone) */
  current: number;
  best: number;
  /** zaliczone w ostatnich 7 dniach (z dziś) */
  last7: number;
  doneToday: boolean;
}

/** Seria dni z listy dni zaliczonych ("YYYY-MM-DD"); dni z przyszłości są pomijane. */
export function habitStreak(doneDays: Iterable<string>, today: string): HabitStreak {
  const done = new Set([...doneDays].filter((d) => d <= today));
  const doneToday = done.has(today);
  let current = 0;
  for (let day = doneToday ? today : addDays(today, -1); done.has(day); day = addDays(day, -1)) current++;

  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of [...done].sort()) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  const last7 = dayRange(today, 7).filter((d) => done.has(d)).length;
  return { current, best, last7, doneToday };
}
