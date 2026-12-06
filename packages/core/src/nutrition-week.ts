// Weekly nutrition summary: plain numbers about how the week went (no advice). Pure functions, no I/O.

/** One day of a week as the summary needs it. `logged` = at least one meal was entered that day. */
export interface NutritionWeekDay {
  /** local date YYYY-MM-DD */
  date: string;
  logged: boolean;
  eatenKcal: number;
  eatenProteinG: number;
  eatenCarbsG: number;
  /** day target in kcal; null = no target known for that day */
  targetKcal: number | null;
  /** key day (quality, long run, race): carbs have priority on these days */
  hard: boolean;
  /** lower bound of the carbohydrate range for that day (g); null = unknown */
  carbsMinG: number | null;
}

export interface WeeklyNutritionSummary {
  /** days in the input (a week is 7, a partial week is fewer) */
  totalDays: number;
  loggedDays: number;
  /** average kcal eaten over logged days */
  avgKcal: number;
  /** average target over logged days that have a target; null = no target on any logged day */
  avgTargetKcal: number | null;
  /** avgKcal − avgTargetKcal over logged days with a target; null when there is no target */
  avgDiffKcal: number | null;
  /** average protein in g per kg of body weight over logged days; null without a valid weight or with fewer than MIN_LOGGED_DAYS_FOR_PROTEIN logged days */
  avgProteinGPerKg: number | null;
  /** logged hard days that reached the lower carbohydrate bound; null when no logged hard day has a range */
  hardDays: { met: number; total: number } | null;
}

/** Below this many logged days the summary would be misleading, so it is not shown. */
export const MIN_LOGGED_DAYS_FOR_SUMMARY = 3;
/** Protein per kg is an average over the week, so it needs a little more data than the rest of the summary. */
export const MIN_LOGGED_DAYS_FOR_PROTEIN = 4;

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const clean = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Summarises a week of nutrition. Returns null when fewer than `MIN_LOGGED_DAYS_FOR_SUMMARY` days were logged —
 * an empty day is "not logged", never "ate nothing", so unlogged days never lower the averages.
 */
export function weeklyNutritionSummary(days: readonly NutritionWeekDay[], weightKg?: number | null): WeeklyNutritionSummary | null {
  const logged = days.filter((d) => d.logged);
  if (logged.length < MIN_LOGGED_DAYS_FOR_SUMMARY) return null;

  const avgKcal = mean(logged.map((d) => clean(d.eatenKcal)));
  const withTarget = logged.filter((d) => d.targetKcal !== null && Number.isFinite(d.targetKcal) && d.targetKcal > 0);
  const avgTargetKcal = withTarget.length > 0 ? mean(withTarget.map((d) => d.targetKcal as number)) : null;
  const avgDiffKcal = withTarget.length > 0 ? mean(withTarget.map((d) => clean(d.eatenKcal) - (d.targetKcal as number))) : null;

  const validWeight = typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null;
  const avgProteinGPerKg = validWeight && logged.length >= MIN_LOGGED_DAYS_FOR_PROTEIN ? mean(logged.map((d) => clean(d.eatenProteinG))) / validWeight : null;

  const hard = logged.filter((d) => d.hard && d.carbsMinG !== null && Number.isFinite(d.carbsMinG));
  const hardDays = hard.length > 0 ? { met: hard.filter((d) => clean(d.eatenCarbsG) >= (d.carbsMinG as number)).length, total: hard.length } : null;

  return { totalDays: days.length, loggedDays: logged.length, avgKcal, avgTargetKcal, avgDiffKcal, avgProteinGPerKg, hardDays };
}
