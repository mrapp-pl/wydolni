// Weekly nutrition summary: plain numbers about how the week went (no advice). Pure functions, no I/O.

import { isoWeekday } from "./calendar";
import { addDays } from "./local-day";
import { dayCompleteness } from "./nutrition-calendar";
import { round1 } from "./round";

/** One day of a week as the summary needs it. `logged` = at least one meal was entered that day. */
export interface NutritionWeekDay {
  /** local date YYYY-MM-DD */
  date: string;
  logged: boolean;
  /** today, still being logged: counted as logged for coverage but left out of averages and checks */
  open?: boolean;
  eatenKcal: number;
  eatenProteinG: number;
  eatenCarbsG: number;
  /** day target in kcal; null = no target known for that day */
  targetKcal: number | null;
  /** key day (quality, long run, race): carbs have priority on these days */
  hard: boolean;
  /** day protein target in g; null/undefined = unknown (then the day is left out of the protein consistency count) */
  targetProteinG?: number | null;
  /** lower bound of the carbohydrate range for that day (g); null = unknown */
  carbsMinG: number | null;
  /** number of meals logged that day; lets the summary spot probably partly logged days (undefined = unknown, never flagged) */
  mealCount?: number;
  /** fibre / sodium summed over the meals that know them; null/undefined = no meal that day had a value (never zero) */
  fiberG?: number | null;
  sodiumMg?: number | null;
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
  /** logged days with a target whose intake is within ±`IN_RANGE_TOLERANCE` of that day's target; null when too few such days */
  inRange: { within: number; total: number } | null;
  /** logged days whose protein reached `PROTEIN_MET_RATIO` of that day's protein target; null when no logged day has a target */
  proteinDays: { met: number; total: number } | null;
  /** finished logged days that look partly logged (`dayCompleteness`): the averages include them, so they may read low */
  partialDays: number;
  /** average fibre and sodium over days that have values; null = fewer than MIN_DAYS_FOR_MICROS such days */
  micros: WeeklyMicros;
  /** plain "kcal left this week" arithmetic; null without any day target */
  energyLeft: WeekEnergyLeft | null;
}

export interface WeeklyMicros {
  fiber: { avgG: number; days: number; referenceG: number; per1000Kcal: number | null } | null;
  sodium: { avgMg: number; days: number; referenceMg: number } | null;
}

/** Plain reference values shown next to the averages: common adult fibre guidance and the sodium limit used for the day status. */
export const FIBER_REFERENCE_G = 25;
export const SODIUM_REFERENCE_MG = 2300;
/** Fibre/sodium averages need values on at least this many finished days. */
export const MIN_DAYS_FOR_MICROS = 4;
/** Fibre per 1000 kcal needs fibre and kcal on at least this many finished days. */
export const MIN_DAYS_FOR_FIBER_DENSITY = 3;

/** Sum of fibre ÷ sum of kcal × 1000 over finished, logged days that have both; null with fewer than `MIN_DAYS_FOR_FIBER_DENSITY` such days. */
export function fiberPer1000Kcal(days: readonly NutritionWeekDay[]): number | null {
  const usable = days.filter(
    (d) => d.logged && d.open !== true && typeof d.fiberG === "number" && Number.isFinite(d.fiberG) && d.fiberG >= 0 && d.eatenKcal > 0,
  );
  if (usable.length < MIN_DAYS_FOR_FIBER_DENSITY) return null;
  const fiber = usable.reduce((a, d) => a + (d.fiberG ?? 0), 0);
  const kcal = usable.reduce((a, d) => a + d.eatenKcal, 0);
  return Math.round((fiber / kcal) * 1000);
}

/**
 * Average fibre and sodium per day over finished, logged days that carry a value. A day without values is skipped,
 * never counted as zero (labels are often missing). Null per nutrient with fewer than `MIN_DAYS_FOR_MICROS` days.
 */
export function weeklyMicros(days: readonly NutritionWeekDay[]): WeeklyMicros {
  const finished = days.filter((d) => d.logged && d.open !== true);
  const avg = (pick: (d: NutritionWeekDay) => number | null | undefined) => {
    const values = finished.map(pick).filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0);
    return values.length >= MIN_DAYS_FOR_MICROS ? { avg: mean(values), days: values.length } : null;
  };
  const f = avg((d) => d.fiberG);
  const n = avg((d) => d.sodiumMg);
  return {
    fiber: f ? { avgG: Math.round(f.avg), days: f.days, referenceG: FIBER_REFERENCE_G, per1000Kcal: fiberPer1000Kcal(days) } : null,
    sodium: n ? { avgMg: Math.round(n.avg / 10) * 10, days: n.days, referenceMg: SODIUM_REFERENCE_MG } : null,
  };
}

/** Below this many logged days the summary would be misleading, so it is not shown. */
export const MIN_LOGGED_DAYS_FOR_SUMMARY = 3;
/** Protein per kg is an average over the week, so it needs a little more data than the rest of the summary. */
export const MIN_LOGGED_DAYS_FOR_PROTEIN = 4;

/** A day counts as "within range" when intake is within this fraction of the day's kcal target (inclusive). */
export const IN_RANGE_TOLERANCE = 0.1;
/** Logged days with a target needed before "N of M days within range" is shown (fewer would be anecdote). */
export const MIN_LOGGED_DAYS_FOR_IN_RANGE = 4;

export interface LoggingCoverage {
  /** distinct logged days in the 7 days ending today (today included) */
  last7: number;
  /** distinct logged days in the 14 days ending today */
  last14: number;
  /** how many more logged days the weekly summary needs; 0 once enough */
  missingForSummary: number;
}

/**
 * Neutral logging coverage for "3 of 7 days logged" lines. `loggedDays` are local YYYY-MM-DD dates with at least one
 * meal (duplicates and dates outside the window are ignored); `today` is the local date. Counts only; no judgement.
 */
export function loggingCoverage(loggedDays: Iterable<string>, today: string): LoggingCoverage {
  const set = new Set(loggedDays);
  const count = (n: number) => {
    let c = 0;
    for (let i = 0; i < n; i++) if (set.has(addDays(today, -i))) c += 1;
    return c;
  };
  const last7 = count(7);
  return { last7, last14: count(14), missingForSummary: Math.max(0, MIN_LOGGED_DAYS_FOR_SUMMARY - last7) };
}

/**
 * What to tell the user while the weekly summary is still hidden. `loggedDays` counts every day with a meal
 * (today included), `finishedLogged` only closed days (the summary leaves today out). When today completes the count
 * but the summary still waits for today to close, the answer is "tomorrow", never "0 more days".
 */
export type SummaryPending = { kind: "more"; n: number } | { kind: "tomorrow" };

export function summaryPending(loggedDays: number, finishedLogged: number): SummaryPending {
  const n = Math.max(0, MIN_LOGGED_DAYS_FOR_SUMMARY - loggedDays);
  if (n === 0 && finishedLogged < MIN_LOGGED_DAYS_FOR_SUMMARY) return { kind: "tomorrow" };
  return { kind: "more", n: Math.max(1, n) };
}

export type LoggingCoverageLine = { logged: number; total: number };

/**
 * View model for the neutral "N of the last 7 days" line: counts only, null (hidden) while nothing was logged.
 * A missed day just lowers the count; nothing resets and no judgement is attached.
 */
export function loggingCoverageLine(loggedDays: Iterable<string>, today: string): LoggingCoverageLine | null {
  const { last7 } = loggingCoverage(loggedDays, today);
  return last7 > 0 ? { logged: last7, total: 7 } : null;
}

/**
 * Consistency, not average: how many logged days landed within ±`tolerance` of that day's kcal target. Unlogged and
 * `open` days are left out of the denominator, as are days without a target. Null with fewer than
 * `MIN_LOGGED_DAYS_FOR_IN_RANGE` countable days (and so hidden without a target).
 */
export function daysInRange(
  days: readonly NutritionWeekDay[],
  tolerance: number = IN_RANGE_TOLERANCE,
): { within: number; total: number } | null {
  const counted = days.filter((d) => d.logged && d.open !== true && d.targetKcal !== null && Number.isFinite(d.targetKcal) && d.targetKcal > 0);
  if (counted.length < MIN_LOGGED_DAYS_FOR_IN_RANGE) return null;
  const within = counted.filter((d) => Math.abs(clean(d.eatenKcal) - (d.targetKcal as number)) <= (d.targetKcal as number) * tolerance + 1e-9).length;
  return { within, total: counted.length };
}

/** A day counts as "met" when the logged protein reaches this share of the day's protein target. */
export const PROTEIN_MET_RATIO = 0.9;

/**
 * Consistency, not average: how many logged days reached `PROTEIN_MET_RATIO` of the user's own protein target.
 * Unlogged and `open` days and days without a target are left out of the denominator, so a day that was simply not
 * logged is never counted as a miss. Null when no countable day exists (line hidden). Coverage ("N of M logged days")
 * comes from `total`.
 */
export function proteinConsistency(days: readonly NutritionWeekDay[], ratio: number = PROTEIN_MET_RATIO): { met: number; total: number } | null {
  const counted = days.filter((d) => d.logged && d.open !== true && typeof d.targetProteinG === "number" && Number.isFinite(d.targetProteinG) && d.targetProteinG > 0);
  if (counted.length === 0) return null;
  const met = counted.filter((d) => clean(d.eatenProteinG) >= (d.targetProteinG as number) * ratio - 1e-9).length;
  return { met, total: counted.length };
}

/**
 * How many finished, logged days probably were not logged completely (a few meals far below the day's target, see
 * `dayCompleteness`). Days still open (today), unlogged days, days without a target and days without a meal count
 * are never counted. A hint for wording only.
 */
export function partlyLoggedDays(days: readonly NutritionWeekDay[]): number {
  return days.filter((d) => {
    if (!d.logged || d.open === true || typeof d.mealCount !== "number") return false;
    const ratio = d.targetKcal !== null && Number.isFinite(d.targetKcal) && d.targetKcal > 0 ? clean(d.eatenKcal) / d.targetKcal : null;
    return dayCompleteness({ logged: true, open: false, mealCount: d.mealCount, ratio }) === "partial";
  }).length;
}

export interface WeekEnergyLeft {
  /** sum of the day targets over the whole week (days without a target use the mean of the known ones) */
  targetKcal: number;
  /** kcal logged so far in the week, open day included */
  eatenKcal: number;
  /** targetKcal − eatenKcal, rounded; negative = more than the week's target was logged */
  leftKcal: number;
  /** days with at least one meal (open day included) out of the days in the input */
  loggedDays: number;
  totalDays: number;
}

/**
 * Display-only arithmetic: the week's kcal target minus what was logged so far. No redistribution advice. Unlogged days
 * contribute 0 kcal, so `loggedDays`/`totalDays` must be shown next to it as coverage. The open day (today) counts
 * what is logged. Null for an empty input or when no day has a target.
 */
export function weekEnergyLeft(days: readonly NutritionWeekDay[]): WeekEnergyLeft | null {
  if (days.length === 0) return null;
  const known = days.map((d) => d.targetKcal).filter((v): v is number => v !== null && Number.isFinite(v) && v > 0);
  if (known.length === 0) return null;
  const fallback = mean(known);
  const targetKcal = days.reduce((sum, d) => sum + (d.targetKcal !== null && Number.isFinite(d.targetKcal) && d.targetKcal > 0 ? d.targetKcal : fallback), 0);
  const eatenKcal = days.reduce((sum, d) => sum + (d.logged ? clean(d.eatenKcal) : 0), 0);
  return { targetKcal: Math.round(targetKcal), eatenKcal: Math.round(eatenKcal), leftKcal: Math.round(targetKcal - eatenKcal), loggedDays: days.filter((d) => d.logged).length, totalDays: days.length };
}

const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const clean = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Summarises a week of nutrition. Returns null when fewer than `MIN_LOGGED_DAYS_FOR_SUMMARY` finished days were logged (an `open` day is ignored) —
 * an empty day is "not logged", never "ate nothing", so unlogged days never lower the averages.
 */
export function weeklyNutritionSummary(days: readonly NutritionWeekDay[], weightKg?: number | null): WeeklyNutritionSummary | null {
  const logged = days.filter((d) => d.logged && d.open !== true);
  if (logged.length < MIN_LOGGED_DAYS_FOR_SUMMARY) return null;

  const avgKcal = mean(logged.map((d) => clean(d.eatenKcal)));
  const withTarget = logged.filter((d) => d.targetKcal !== null && Number.isFinite(d.targetKcal) && d.targetKcal > 0);
  const avgTargetKcal = withTarget.length > 0 ? mean(withTarget.map((d) => d.targetKcal as number)) : null;
  const avgDiffKcal = withTarget.length > 0 ? mean(withTarget.map((d) => clean(d.eatenKcal) - (d.targetKcal as number))) : null;

  const validWeight = typeof weightKg === "number" && Number.isFinite(weightKg) && weightKg > 0 ? weightKg : null;
  const avgProteinGPerKg = validWeight && logged.length >= MIN_LOGGED_DAYS_FOR_PROTEIN ? mean(logged.map((d) => clean(d.eatenProteinG))) / validWeight : null;

  const hard = logged.filter((d) => d.hard && d.carbsMinG !== null && Number.isFinite(d.carbsMinG));
  const hardDays = hard.length > 0 ? { met: hard.filter((d) => clean(d.eatenCarbsG) >= (d.carbsMinG as number)).length, total: hard.length } : null;

  return { totalDays: days.length, loggedDays: logged.length, avgKcal, avgTargetKcal, avgDiffKcal, avgProteinGPerKg, hardDays, inRange: daysInRange(days), proteinDays: proteinConsistency(days), partialDays: partlyLoggedDays(days), micros: weeklyMicros(days), energyLeft: weekEnergyLeft(days) };
}

/** Grams per kilogram of body weight, one decimal; null without a finite, positive weight or with a negative/non-finite amount. */
export function gramsPerKg(grams: number, weightKg: number | null | undefined): number | null {
  if (typeof weightKg !== "number" || !Number.isFinite(weightKg) || weightKg <= 0) return null;
  if (!Number.isFinite(grams) || grams < 0) return null;
  return round1(grams / weightKg);
}

/** Carbohydrate periodisation needs this many finished logged days in each of the two groups. */
export const MIN_DAYS_PER_CARB_GROUP = 2;

export interface CarbsPerKgByDayType {
  hardDays: number;
  otherDays: number;
  /** average carbohydrate intake in g/kg on hard days */
  hardGPerKg: number;
  /** average carbohydrate intake in g/kg on all other days */
  otherGPerKg: number;
}

/**
 * Average carbs in g/kg on hard days vs the other days of the week. Only finished, logged days count (`open` and
 * unlogged days are left out, never zero). Null without a valid weight or with fewer than `MIN_DAYS_PER_CARB_GROUP`
 * days in either group. A fact with no verdict: no threshold on the difference.
 */
export function carbsPerKgByDayType(days: readonly NutritionWeekDay[], weightKg: number | null | undefined): CarbsPerKgByDayType | null {
  const counted = days.filter((d) => d.logged && d.open !== true);
  const hard = counted.filter((d) => d.hard);
  const other = counted.filter((d) => !d.hard);
  if (hard.length < MIN_DAYS_PER_CARB_GROUP || other.length < MIN_DAYS_PER_CARB_GROUP) return null;
  const hardG = gramsPerKg(mean(hard.map((d) => clean(d.eatenCarbsG))), weightKg);
  const otherG = gramsPerKg(mean(other.map((d) => clean(d.eatenCarbsG))), weightKg);
  if (hardG === null || otherG === null) return null;
  return { hardDays: hard.length, otherDays: other.length, hardGPerKg: hardG, otherGPerKg: otherG };
}

/** One logged item as the protein-spread check needs it. `slot` = the meal it belongs to (breakfast, lunch, …). */
export interface ProteinSpreadMeal {
  slot: string;
  proteinG: number;
  /** a rough estimate (e.g. a photo guess); such items are left out of the check */
  lowConfidence?: boolean;
}

export interface ProteinSpread {
  /** days with at least MIN_MEALS_FOR_SPREAD meals that carry protein */
  days: number;
  /** of those, days where the largest meal holds more than SPREAD_DOMINANT_SHARE of the day's protein */
  dominantDays: number;
}

/** A day needs at least this many protein-carrying meals before its spread says anything. */
export const MIN_MEALS_FOR_SPREAD = 3;
/** At least this many such days in the week are needed to say anything about the pattern. */
export const MIN_DAYS_FOR_SPREAD = 4;
/** The largest meal holding more than this share of the day's protein counts as "one dominant meal". */
export const SPREAD_DOMINANT_SHARE = 0.5;

/**
 * Whether protein tends to land in one meal. Takes the logged items of each day (an empty day is "not logged" and
 * skipped). Returns a result only when the pattern holds on most qualifying days (strictly more than half) and there
 * are at least `MIN_DAYS_FOR_SPREAD` of them; otherwise null — thin or balanced data stays silent.
 */
export function proteinSpreadObservation(days: readonly (readonly ProteinSpreadMeal[])[]): ProteinSpread | null {
  let counted = 0;
  let dominant = 0;
  for (const items of days) {
    const bySlot = new Map<string, number>();
    for (const m of items) {
      if (m.lowConfidence) continue;
      const g = clean(m.proteinG);
      if (g > 0) bySlot.set(m.slot, (bySlot.get(m.slot) ?? 0) + g);
    }
    if (bySlot.size < MIN_MEALS_FOR_SPREAD) continue;
    const values = [...bySlot.values()];
    const total = values.reduce((a, b) => a + b, 0);
    counted += 1;
    if (Math.max(...values) / total > SPREAD_DOMINANT_SHARE) dominant += 1;
  }
  if (counted < MIN_DAYS_FOR_SPREAD || dominant * 2 <= counted) return null;
  return { days: counted, dominantDays: dominant };
}

/** A single day needs at least this much protein logged before its distribution says anything. */
export const MIN_PROTEIN_FOR_DAY_SPREAD_G = 40;
/** A day needs at least this many protein-carrying meals to be judged. */
export const MIN_MEALS_FOR_DAY_SPREAD = 2;
/** One meal holding strictly more than this share of the day's protein is flagged. */
export const DAY_SPREAD_DOMINANT_SHARE = 0.6;

/** A meal counts as a useful protein portion from this many grams (training guidance, not a dietary prescription). */
export const USEFUL_MEAL_PROTEIN_G = 20;

export interface ProteinDistribution {
  /** grams of protein per meal slot, in order of first appearance (slots without protein are left out) */
  bySlot: { slot: string; proteinG: number }[];
  totalG: number;
  /** the slot holding more than `DAY_SPREAD_DOMINANT_SHARE` of the day's protein; null = nothing to flag */
  dominant: { slot: string; sharePct: number } | null;
  /** how many of the slots reach `USEFUL_MEAL_PROTEIN_G` */
  usefulMeals: number;
}

/**
 * Protein per meal slot for one day, plus a flag when one slot holds most of it. `dayOver` must be false for today
 * (a partial day is never judged: grams are still returned, but `dominant` stays null). Less than
 * `MIN_MEALS_FOR_DAY_SPREAD` meals or `MIN_PROTEIN_FOR_DAY_SPREAD_G` g -> no flag. Low-confidence items are left out.
 * Returns null for a day without protein.
 */
export function proteinDistribution(items: readonly ProteinSpreadMeal[], dayOver: boolean): ProteinDistribution | null {
  const bySlot = new Map<string, number>();
  for (const m of items) {
    if (m.lowConfidence) continue;
    const g = clean(m.proteinG);
    if (g > 0) bySlot.set(m.slot, (bySlot.get(m.slot) ?? 0) + g);
  }
  if (bySlot.size === 0) return null;
  const rows = [...bySlot].map(([slot, proteinG]) => ({ slot, proteinG }));
  const totalG = rows.reduce((sum, r) => sum + r.proteinG, 0);
  const top = rows.reduce((best, r) => (r.proteinG > best.proteinG ? r : best));
  const flag = dayOver && rows.length >= MIN_MEALS_FOR_DAY_SPREAD && totalG >= MIN_PROTEIN_FOR_DAY_SPREAD_G && top.proteinG / totalG > DAY_SPREAD_DOMINANT_SHARE;
  return { bySlot: rows, totalG, dominant: flag ? { slot: top.slot, sharePct: Math.round((top.proteinG / totalG) * 100) } : null, usefulMeals: rows.filter((r) => r.proteinG >= USEFUL_MEAL_PROTEIN_G).length };
}

/** Weekend vs weekday intake needs this many logged weekend days (Sat/Sun) in the window. */
export const MIN_WEEKEND_DAYS = 3;
/** ...and this many logged weekdays (Mon-Fri). */
export const MIN_WEEKDAY_DAYS = 8;
/** Smallest relative difference between the two means worth a note (fraction of the weekday mean). */
export const WEEKEND_DIFF_MIN = 0.15;

export interface WeekendPattern {
  weekendDays: number;
  weekdayDays: number;
  weekendAvgKcal: number;
  weekdayAvgKcal: number;
  /** weekend minus weekday, in percent of the weekday mean (rounded, signed) */
  diffPct: number;
}

/**
 * Compares mean intake of logged weekend days with logged weekdays over a window (the caller passes ~4 weeks).
 * Only logged days count — an unlogged day is "not logged", never zero kcal. Returns null when data is thin
 * or the difference is below `WEEKEND_DIFF_MIN`.
 */
export function weekendPattern(days: readonly { date: string; logged: boolean; eatenKcal: number }[]): WeekendPattern | null {
  const logged = days.filter((d) => d.logged && Number.isFinite(d.eatenKcal) && d.eatenKcal > 0);
  const weekend = logged.filter((d) => isoWeekday(d.date) >= 6);
  const weekday = logged.filter((d) => isoWeekday(d.date) <= 5);
  if (weekend.length < MIN_WEEKEND_DAYS || weekday.length < MIN_WEEKDAY_DAYS) return null;
  const wkAvg = mean(weekend.map((d) => d.eatenKcal));
  const wdAvg = mean(weekday.map((d) => d.eatenKcal));
  if (wdAvg <= 0) return null;
  const diff = Math.round((wkAvg / wdAvg - 1) * 1e6) / 1e6; // rounded so exactly 15% is not lost to float error
  if (Math.abs(diff) < WEEKEND_DIFF_MIN) return null;
  return {
    weekendDays: weekend.length,
    weekdayDays: weekday.length,
    weekendAvgKcal: Math.round(wkAvg),
    weekdayAvgKcal: Math.round(wdAvg),
    diffPct: Math.round(diff * 100),
  };
}

/** Hard-day vs easy-day intake needs this many logged days in each group. */
export const MIN_DAYS_PER_DAY_TYPE_GROUP = 3;
/** Smallest relative difference between the two means worth a note (fraction of the easy-day mean). */
export const DAY_TYPE_DIFF_MIN = 0.05;

export interface DayTypeIntake {
  hardDays: number;
  easyDays: number;
  hardAvgKcal: number;
  easyAvgKcal: number;
  /** hard minus easy, rounded kcal (signed) */
  diffKcal: number;
}

/**
 * Compares mean intake on hard/long-session days with days without one over a window (the caller passes ~28 days).
 * Only finished, logged days count (`open` and unlogged days are left out — never zero kcal). Returns null with fewer
 * than `MIN_DAYS_PER_DAY_TYPE_GROUP` days in either group, or when the difference is below `DAY_TYPE_DIFF_MIN`.
 */
export function dayTypeIntake(
  days: readonly { logged: boolean; open?: boolean; eatenKcal: number; hard: boolean }[],
): DayTypeIntake | null {
  const counted = days.filter((d) => d.logged && d.open !== true && Number.isFinite(d.eatenKcal) && d.eatenKcal > 0);
  const hard = counted.filter((d) => d.hard);
  const easy = counted.filter((d) => !d.hard);
  if (hard.length < MIN_DAYS_PER_DAY_TYPE_GROUP || easy.length < MIN_DAYS_PER_DAY_TYPE_GROUP) return null;
  const hardAvg = mean(hard.map((d) => d.eatenKcal));
  const easyAvg = mean(easy.map((d) => d.eatenKcal));
  const diff = Math.round((hardAvg / easyAvg - 1) * 1e6) / 1e6; // rounded so exactly 5% is not lost to float error
  if (Math.abs(diff) < DAY_TYPE_DIFF_MIN) return null;
  return {
    hardDays: hard.length,
    easyDays: easy.length,
    hardAvgKcal: Math.round(hardAvg),
    easyAvgKcal: Math.round(easyAvg),
    diffKcal: Math.round(hardAvg) - Math.round(easyAvg),
  };
}

export interface RunRestAverages {
  kcal: number;
  carbsG: number;
  proteinG: number;
}

export interface RunRestIntake {
  runDays: number;
  restDays: number;
  run: RunRestAverages;
  rest: RunRestAverages;
  /** run-day minus rest-day averages, rounded (signed) */
  diff: RunRestAverages;
}

/** Run-day vs rest-day kcal differences below this (kcal) read as "about the same". */
export const RUN_REST_SAME_BELOW_KCAL = 50;

/** Which wording the run/rest difference line uses: `more` / `less` run-day kcal, or `same` under the threshold. */
export function runRestDiffKind(diffKcal: number): "same" | "more" | "less" {
  if (!Number.isFinite(diffKcal) || Math.abs(diffKcal) < RUN_REST_SAME_BELOW_KCAL) return "same";
  return diffKcal > 0 ? "more" : "less";
}

/**
 * Side-by-side mean intake on days with a logged run and on days without one (the caller passes ~28 days).
 * Only finished, logged days with food count (`open` and unlogged days are left out — never zero). Returns null with
 * fewer than `MIN_DAYS_PER_DAY_TYPE_GROUP` days in either group. Descriptive only: no threshold on the difference.
 */
export function runRestIntake(
  days: readonly { logged: boolean; open?: boolean; eatenKcal: number; eatenCarbsG: number; eatenProteinG: number; run: boolean }[],
): RunRestIntake | null {
  const counted = days.filter((d) => d.logged && d.open !== true && Number.isFinite(d.eatenKcal) && d.eatenKcal > 0);
  const run = counted.filter((d) => d.run);
  const rest = counted.filter((d) => !d.run);
  if (run.length < MIN_DAYS_PER_DAY_TYPE_GROUP || rest.length < MIN_DAYS_PER_DAY_TYPE_GROUP) return null;
  const avg = (list: typeof counted): RunRestAverages => ({
    kcal: Math.round(mean(list.map((d) => d.eatenKcal))),
    carbsG: Math.round(mean(list.map((d) => (Number.isFinite(d.eatenCarbsG) ? d.eatenCarbsG : 0)))),
    proteinG: Math.round(mean(list.map((d) => (Number.isFinite(d.eatenProteinG) ? d.eatenProteinG : 0)))),
  });
  const a = avg(run);
  const b = avg(rest);
  return {
    runDays: run.length,
    restDays: rest.length,
    run: a,
    rest: b,
    diff: { kcal: a.kcal - b.kcal, carbsG: a.carbsG - b.carbsG, proteinG: a.proteinG - b.proteinG },
  };
}

/** One finished day for `mealGapObservation`: the day's target and kcal eaten per meal type (`meal_type`). */
export interface MealGapDay {
  /** local date YYYY-MM-DD */
  date: string;
  targetKcal: number | null;
  mealCount: number;
  /** kcal eaten per meal type that day; types without a meal may be missing (= 0) */
  kcalByType: Readonly<Record<string, number>>;
}

/** Thresholds for `mealGapObservation`; small or evenly spread gaps say nothing. */
export const MEAL_GAP_RULES = {
  /** look-back window of finished days */
  windowDays: 14,
  /** complete days with a target needed in the window */
  minDays: 7,
  /** average |eaten − target| over those days below this → no line */
  minAvgGapKcal: 150,
  /** a day "missed" the target when it is more than this share away from it, in the window's direction; within it = "on target" */
  dayTolerance: 0.1,
  /** days needed on each side (missed vs the rest) to compare */
  minEachGroup: 3,
  /** the leading meal type must differ by at least this many kcal on average… */
  minMealKcal: 100,
  /** …and hold at least this share of the summed per-meal differences */
  minShare: 0.5,
} as const;

export interface MealGap {
  /** under = days below target, over = days above it */
  direction: "under" | "over";
  /** meal type (`meal_type`) that differs most between missed days and the rest */
  mealType: string;
  /** average kcal difference at that meal, rounded to 10 */
  kcal: number;
  /** complete days the comparison used */
  days: number;
}

/**
 * Where in the day the gap to the target comes from, from the user's own days: over the finished, complete days with a
 * target, the days that missed the target (in the window's direction) are compared with the days on target (within
 * ±`dayTolerance`), meal type by meal type; days off target the other way are in neither group. No assumed split of the target across meals. Null with thin data, a small average gap, or a gap spread
 * across meals. Partly logged days (`dayCompleteness`) are left out: a forgotten dinner is not a small dinner.
 */
export function mealGapObservation(days: readonly MealGapDay[], rules: typeof MEAL_GAP_RULES = MEAL_GAP_RULES): MealGap | null {
  const complete = days.filter((d): d is MealGapDay & { targetKcal: number } => {
    if (d.mealCount <= 0 || d.targetKcal === null || d.targetKcal <= 0) return false;
    const eaten = sumKcal(d.kcalByType);
    return dayCompleteness({ logged: true, open: false, mealCount: d.mealCount, ratio: eaten / d.targetKcal }) !== "partial";
  });
  if (complete.length < rules.minDays) return null;
  const gaps = complete.map((d) => sumKcal(d.kcalByType) - d.targetKcal);
  const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  if (Math.abs(avgGap) < rules.minAvgGapKcal) return null;
  const direction = avgGap < 0 ? "under" : "over";
  const sign = direction === "under" ? -1 : 1;
  const missed = complete.filter((d, i) => sign * (gaps[i] ?? 0) > rules.dayTolerance * d.targetKcal);
  // Compared with days ON target (within ±dayTolerance), not with every other day: a day off the other way is
  // left out, so the sentence "… niż w dni na celu" is literally true.
  const rest = complete.filter((d, i) => Math.abs(gaps[i] ?? 0) <= rules.dayTolerance * d.targetKcal);
  if (missed.length < rules.minEachGroup || rest.length < rules.minEachGroup) return null;
  const types = [...new Set(complete.flatMap((d) => Object.keys(d.kcalByType)))].sort();
  const avgAt = (list: readonly MealGapDay[], type: string) => list.reduce((s, d) => s + (d.kcalByType[type] ?? 0), 0) / list.length;
  // Positive = this meal moves in the direction of the gap on missed days (smaller when under, bigger when over).
  const diffs = types.map((type) => ({ type, diff: sign * (avgAt(missed, type) - avgAt(rest, type)) }));
  const positive = diffs.filter((d) => d.diff > 0);
  const total = positive.reduce((s, d) => s + d.diff, 0);
  const top = positive.reduce<{ type: string; diff: number } | null>((best, d) => (best === null || d.diff > best.diff ? d : best), null);
  if (!top || top.diff < rules.minMealKcal || top.diff / total < rules.minShare) return null;
  return { direction, mealType: top.type, kcal: Math.round(top.diff / 10) * 10, days: complete.length };
}

function sumKcal(byType: Readonly<Record<string, number>>): number {
  return Object.values(byType).reduce((s, v) => s + v, 0);
}
