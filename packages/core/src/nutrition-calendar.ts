import { addMonths, isIsoDate, monthGrid, startOfMonth } from "./calendar";
import { type BalanceStatus, dayBalance } from "./meals";

/** What the log knows about one day; `targetKcal` is null when the day target cannot be computed (no profile). */
export interface NutritionDayFacts {
  eatenKcal: number;
  mealCount: number;
  targetKcal: number | null;
  /** did the user log a run or a workout that day (marker only) */
  trained?: boolean;
  /** a planned workout exists for the day (done or not); with `trained` false and a past date it counts as missed */
  trainingPlanned?: boolean;
  weightKg?: number | null;
}

export interface NutritionCalendarCell {
  date: string;
  inMonth: boolean;
  logged: boolean;
  eatenKcal: number;
  targetKcal: number | null;
  /** null when nothing was logged or there is no target */
  status: BalanceStatus | null;
  /** eaten / target, null when there is no target */
  ratio: number | null;
  trained: boolean;
  /** done = trained, missed = planned in the past and not done, planned = planned today or later, null = no plan */
  training: TrainingMarker | null;
  weightKg: number | null;
}

export type TrainingMarker = "done" | "missed" | "planned";

/** Training marker for a day; `today` decides whether an undone planned workout is still ahead or already missed. */
export function trainingMarker(date: string, facts: Pick<NutritionDayFacts, "trained" | "trainingPlanned"> | undefined, today: string | null): TrainingMarker | null {
  if (facts?.trained === true) return "done";
  if (facts?.trainingPlanned !== true) return null;
  return today !== null && date < today ? "missed" : "planned";
}

export interface NutritionCalendarMonth {
  /** first day of the month (YYYY-MM-01) */
  month: string;
  weeks: NutritionCalendarCell[][];
  summary: {
    loggedDays: number;
    onTargetDays: number;
    /** mean eaten kcal over logged days in the month (rounded), null when none */
    averageKcal: number | null;
  };
}

/**
 * Month grid (Monday-first full weeks) with one cell per date: eaten vs target, status and markers.
 * Pure: the caller supplies per-day facts (resolved target, summed meals); days outside `facts` are "not logged".
 * A day with a non-finite or negative value is treated as not logged rather than shown as 0 kcal.
 */
export function nutritionCalendarMonth(date: string, facts: ReadonlyMap<string, NutritionDayFacts>, today: string | null = null): NutritionCalendarMonth {
  if (!isIsoDate(date)) throw new Error(`Invalid date: ${date}`);
  const month = startOfMonth(date);
  const next = addMonths(month, 1);
  let loggedDays = 0;
  let onTargetDays = 0;
  let kcalSum = 0;
  const weeks = monthGrid(month).map((week) =>
    week.map((d): NutritionCalendarCell => {
      const f = facts.get(d);
      const inMonth = d >= month && d < next;
      const valid = !!f && f.mealCount > 0 && Number.isFinite(f.eatenKcal) && f.eatenKcal >= 0;
      const target = f && f.targetKcal !== null && Number.isFinite(f.targetKcal) && f.targetKcal > 0 ? f.targetKcal : null;
      const balance = valid && target !== null ? dayBalance(target, f.eatenKcal) : null;
      if (inMonth && valid) {
        loggedDays += 1;
        kcalSum += f.eatenKcal;
        if (balance?.status === "onTarget") onTargetDays += 1;
      }
      return {
        date: d,
        inMonth,
        logged: valid,
        eatenKcal: valid ? Math.round(f.eatenKcal) : 0,
        targetKcal: target === null ? null : Math.round(target),
        status: balance?.status ?? null,
        ratio: balance ? balance.ratio : null,
        trained: f?.trained === true,
        training: trainingMarker(d, f, today),
        weightKg: f?.weightKg != null && Number.isFinite(f.weightKg) ? f.weightKg : null,
      };
    }),
  );
  return { month, weeks, summary: { loggedDays, onTargetDays, averageKcal: loggedDays > 0 ? Math.round(kcalSum / loggedDays) : null } };
}

/** The Monday-first week row of a month grid that contains `date`, or null when the grid does not include it. */
export function calendarWeekOf(month: NutritionCalendarMonth, date: string): NutritionCalendarCell[] | null {
  return month.weeks.find((w) => w.some((c) => c.date === date)) ?? null;
}
