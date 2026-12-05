import { addMonths, isIsoDate, monthGrid, startOfMonth } from "./calendar";
import { type BalanceStatus, dayBalance } from "./meals";

/** What the log knows about one day; `targetKcal` is null when the day target cannot be computed (no profile). */
export interface NutritionDayFacts {
  eatenKcal: number;
  mealCount: number;
  targetKcal: number | null;
  /** did the user log a run or a workout that day (marker only) */
  trained?: boolean;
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
  weightKg: number | null;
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
export function nutritionCalendarMonth(date: string, facts: ReadonlyMap<string, NutritionDayFacts>): NutritionCalendarMonth {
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
        weightKg: f?.weightKg != null && Number.isFinite(f.weightKg) ? f.weightKg : null,
      };
    }),
  );
  return { month, weeks, summary: { loggedDays, onTargetDays, averageKcal: loggedDays > 0 ? Math.round(kcalSum / loggedDays) : null } };
}
