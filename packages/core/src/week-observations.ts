// Weekly observations: up to 3 plain-language notes picked by explicit rules (the model computes nothing).
// Each observation is a rule id + a message key + numeric params; Polish texts live in translation files.
// Neutral tone, no medical wording and no injury-risk claims. Thin data -> no observations.

import { addDays } from "./calendar";
import { dayRange } from "./local-day";
import { isLongOrHardSession } from "./recovery-meal";
import { type DayTypeIntake, type WeekendPattern } from "./nutrition-week";
import { round1 } from "./round";
import { hrvTrend } from "./signal-baseline";
import { type LoadActivity, loadSeries, loadStatus, sessionLoad } from "./training-load";
import type { TrendDay } from "./trends";
import { type WeightTrend, weightTrend } from "./wellness";

export const OBSERVATION_RULES = {
  /** fewer logged days (any data) than this -> stay silent */
  minLoggedDays: 3,
  /** volume change vs the previous week that is worth a note (fraction) */
  volumeChange: 0.3,
  /** ignore volume comparison when the previous week is below this (km) — percentages of tiny numbers mislead */
  minPrevKm: 5,
  /** acute:chronic above this matches `loadStatus().spike` (training-load.ts) */
  loadSpike: 1.5,
  /** acute:chronic band regarded as steady load */
  loadSteady: { min: 0.8, max: 1.3 },
  /** runs in the week for the "consistent" note */
  consistentRuns: 3,
  /** logged kcal days needed to compare with the target */
  minNutritionDays: 3,
  /** average intake vs target: outside this fraction -> note */
  nutritionBand: 0.1,
  /** weight change over the window that is worth a note (kg) */
  weightChangeKg: 0.5,
  /** weeks of load data needed for the ramp note (3 rises need 4 weeks) */
  rampMinWeeks: 4,
  /** each of the last 3 weeks must rise by more than this fraction */
  rampRise: 0.1,
  /** any week-to-week fall of at least this fraction counts as an easier week */
  rampDeload: 0.15,
  /** days looked back (including today) for pairs of hard days in a row */
  hardPairWindowDays: 14,
  /** consecutive local days with a logged activity (ending today or yesterday) that earn the "no rest day" note */
  noRestStreakDays: 7,
  /** share of the week's distance in the longest run above which one run dominates the week (fraction, strictly above) */
  longRunShare: 0.5,
  /** runs needed in the week before the long-run share is judged (with fewer, one long run is simply the plan) */
  longRunMinRuns: 3,
  /** nights with logged sleep needed in the 7-day window before the sleep note can fire */
  sleepMinNights: 4,
  /** nights with logged sleep needed in the baseline window (the 28 days before the 7-day window) */
  sleepBaselineMinNights: 14,
  /** 7-day average sleep this many minutes (or more) below the user's own baseline -> note */
  sleepShortMin: 45,
  /** training load change vs the previous 7 days that is worth a note (fraction) */
  loadChange: 0.25,
  /** ignore the load comparison when the previous week's load (minutes × RPE) is below this — percentages of tiny numbers mislead */
  minPrevLoad: 100,
  /** nights with logged sleep needed in each of the two compared weeks */
  sleepChangeMinNights: 4,
  /** average sleep change vs the previous 7 days (minutes) worth a note, inclusive */
  sleepChangeMin: 30,
  /** resting HR: days with a value needed in the 28-day baseline before the 7-day window */
  rhrBaselineMinDays: 14,
  /** resting HR counts as elevated from baseline median + max(this many bpm, 1 SD) */
  rhrElevatedMinBpm: 3,
  /** consecutive elevated days (ending today or yesterday) that earn the note — only with a second signal */
  rhrElevatedDays: 3,
} as const;

export type ObservationRule =
  | "LOAD_SPIKE"
  | "LOAD_RAMP"
  | "HARD_DAYS_BACK_TO_BACK"
  | "NO_REST_DAYS"
  | "RHR_ELEVATED"
  | "LONG_RUN_DOMINATES"
  | "WEIGHT_LOSS_FAST"
  | "NUTRITION_UNDER"
  | "NUTRITION_OVER"
  | "VOLUME_UP"
  | "VOLUME_DOWN"
  | "WEIGHT_CHANGE"
  | "SLEEP_SHORT"
  | "LOAD_UP"
  | "LOAD_DOWN"
  | "SLEEP_UP"
  | "SLEEP_DOWN"
  | "WEEKEND_HIGHER"
  | "WEEKEND_LOWER"
  | "HARD_DAYS_MORE"
  | "HARD_DAYS_LESS"
  | "PROTEIN_SPREAD"
  | "LOAD_STEADY"
  | "CONSISTENT"
  | "NUTRITION_ON_TARGET";

/** Ranking: earlier = more important (things to look at first, then neutral changes, then positives). */
export const OBSERVATION_PRIORITY: readonly ObservationRule[] = [
  "LOAD_SPIKE",
  "LOAD_RAMP",
  "HARD_DAYS_BACK_TO_BACK",
  "NO_REST_DAYS",
  "RHR_ELEVATED",
  "LONG_RUN_DOMINATES",
  "WEIGHT_LOSS_FAST",
  "NUTRITION_UNDER",
  "NUTRITION_OVER",
  "VOLUME_UP",
  "VOLUME_DOWN",
  "WEIGHT_CHANGE",
  "SLEEP_SHORT",
  "LOAD_UP",
  "LOAD_DOWN",
  "SLEEP_DOWN",
  "SLEEP_UP",
  "PROTEIN_SPREAD",
  "WEEKEND_HIGHER",
  "WEEKEND_LOWER",
  "HARD_DAYS_MORE",
  "HARD_DAYS_LESS",
  "LOAD_STEADY",
  "CONSISTENT",
  "NUTRITION_ON_TARGET",
];

export interface Observation {
  rule: ObservationRule;
  /** translation key, `weekObs.<rule>` */
  messageKey: string;
  params: Record<string, number>;
}

export interface WeekObservationsInput {
  /** days of the week with any logged data (activity, meal, wellness) */
  loggedDays: number;
  volume?: { km: number; prevKm: number | null };
  /** from `loadStatus().acuteChronic` */
  acuteChronic?: number | null;
  /** weekly training load, oldest first, the last entry is the current week; `null` = no data for that week */
  weeklyLoads?: readonly (number | null)[];
  runDays?: number;
  nutrition?: { loggedDays: number; avgKcal: number; targetKcal: number } | null;
  /** from `weightTrend()` */
  weight?: WeightTrend | null;
  /** from `proteinSpreadObservation()`; null/undefined = not enough data or well spread */
  proteinSpread?: { days: number; dominantDays: number } | null;
  /** from `sleepBelowBaseline()`; null/undefined = thin data or no clear drop */
  sleepShort?: SleepShort | null;
  /** from `loadChangeVsPrev()`; null/undefined = thin data or no noticeable change */
  loadChange?: LoadChange | null;
  /** from `sleepChangeVsPrev()`; null/undefined = thin data or no noticeable change */
  sleepChange?: SleepChange | null;
  /** from `hardDayPairs()`; 0/undefined = none */
  hardDayPairs?: number;
  /** from `trainingStreakDays()`; 0/undefined = none */
  trainingStreak?: number;
  /** from `restingHrElevated()`; shown only together with a second signal (short sleep, load spike/ramp, `hrvBelow`) */
  rhrElevated?: RhrElevated | null;
  /** the 7-day HRV mean is below the user's normal band (`hrvTrend`) — a second signal for `rhrElevated` */
  hrvBelow?: boolean;
  /** from `longRunDominance()`; null/undefined = not applicable or the week is not over */
  longRunDominance?: LongRunDominance | null;
  /** from `weekendPattern()`; null/undefined = thin data or no clear difference */
  weekendPattern?: WeekendPattern | null;
  /** from `dayTypeIntake()`; null/undefined = thin data or no clear difference */
  dayTypeIntake?: DayTypeIntake | null;
}

export interface LongRunDominance {
  /** longest run as a percentage of the week's distance, rounded */
  sharePct: number;
  longestKm: number;
  totalKm: number;
}

/**
 * One run holding most of the week's distance. Judged only for a finished week (`weekOver`) with at least
 * `longRunMinRuns` runs; the share must be strictly above `longRunShare` (exactly 50% stays silent).
 * Invalid or non-positive distances are ignored. Returns null when the rule does not apply.
 */
export function longRunDominance(runKm: readonly number[], weekOver: boolean): LongRunDominance | null {
  if (!weekOver) return null;
  const km = runKm.filter((k) => Number.isFinite(k) && k > 0);
  if (km.length < OBSERVATION_RULES.longRunMinRuns) return null;
  const total = km.reduce((sum, k) => sum + k, 0);
  const longest = Math.max(...km);
  if (longest / total <= OBSERVATION_RULES.longRunShare) return null;
  return { sharePct: Math.round((longest / total) * 100), longestKm: round1(longest), totalKm: round1(total) };
}

export interface SleepShort {
  /** average sleep over the last 7 days, hours (one decimal) */
  avgHours: number;
  /** the user's own usual, hours (one decimal) */
  usualHours: number;
  /** how far below the usual, minutes */
  diffMin: number;
}

/**
 * The last 7 days' average sleep against the user's own average over the 28 days before that window.
 * Needs `sleepMinNights` nights in the week and `sleepBaselineMinNights` in the baseline; fires only when the week is
 * `sleepShortMin` minutes or more below the usual. States the fact only — never advice on its own. Null otherwise.
 */
export function sleepBelowBaseline(
  nights: readonly { day: string; sleepHours?: number | null }[],
  today: string,
): SleepShort | null {
  const R = OBSERVATION_RULES;
  const week = new Set(dayRange(today, 7));
  const base = new Set(dayRange(addDays(today, -7), 28));
  const valid = (n: { sleepHours?: number | null }): n is { sleepHours: number } =>
    typeof n.sleepHours === "number" && Number.isFinite(n.sleepHours) && n.sleepHours > 0;
  const inWeek = nights.filter((n) => week.has(n.day) && valid(n)).map((n) => (n as { sleepHours: number }).sleepHours);
  const inBase = nights.filter((n) => base.has(n.day) && valid(n)).map((n) => (n as { sleepHours: number }).sleepHours);
  if (inWeek.length < R.sleepMinNights || inBase.length < R.sleepBaselineMinNights) return null;
  const avg = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const diffMin = Math.round((avg(inBase) - avg(inWeek)) * 60);
  if (diffMin < R.sleepShortMin) return null;
  return { avgHours: round1(avg(inWeek)), usualHours: round1(avg(inBase)), diffMin };
}

export interface LoadChange {
  /** signed change of the weekly load vs the previous week, whole percent (rounded) */
  pct: number;
}

/**
 * Training load of the current week against the previous one (both minutes × RPE totals). Silent when either value is
 * missing/invalid, the previous week is below `minPrevLoad`, or the change is smaller than `loadChange` (inclusive edge).
 */
export function loadChangeVsPrev(load: number | null | undefined, prevLoad: number | null | undefined): LoadChange | null {
  const R = OBSERVATION_RULES;
  if (load == null || prevLoad == null || !Number.isFinite(load) || !Number.isFinite(prevLoad)) return null;
  if (load < 0 || prevLoad < R.minPrevLoad) return null;
  const change = load / prevLoad - 1;
  if (Math.abs(change) < R.loadChange - 1e-9) return null;
  return { pct: Math.round(change * 100) };
}

export interface SleepChange {
  /** average sleep over the last 7 days, hours (one decimal) */
  avgHours: number;
  /** average sleep over the 7 days before, hours (one decimal) */
  prevHours: number;
  /** signed change, minutes (negative = shorter than the week before) */
  diffMin: number;
}

/**
 * Average sleep of the 7 days ending `today` against the 7 days before. Needs `sleepChangeMinNights` logged nights in
 * each window; fires only when the averages differ by `sleepChangeMin` minutes or more. States the fact only.
 */
export function sleepChangeVsPrev(
  nights: readonly { day: string; sleepHours?: number | null }[],
  today: string,
): SleepChange | null {
  const R = OBSERVATION_RULES;
  const hoursIn = (days: string[]) => {
    const set = new Set(days);
    return nights
      .filter((n) => set.has(n.day) && typeof n.sleepHours === "number" && Number.isFinite(n.sleepHours) && n.sleepHours > 0)
      .map((n) => n.sleepHours as number);
  };
  const cur = hoursIn(dayRange(today, 7));
  const prev = hoursIn(dayRange(addDays(today, -7), 7));
  if (cur.length < R.sleepChangeMinNights || prev.length < R.sleepChangeMinNights) return null;
  const avg = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;
  const diffMin = Math.round((avg(cur) - avg(prev)) * 60);
  if (Math.abs(diffMin) < R.sleepChangeMin) return null;
  return { avgHours: round1(avg(cur)), prevHours: round1(avg(prev)), diffMin };
}

const obs = (rule: ObservationRule, params: Record<string, number> = {}): Observation => ({
  rule,
  messageKey: `weekObs.${rule}`,
  params,
});

/**
 * Load ramp: weekly load rose by more than 10% in each of the last 3 weeks and no week-to-week fall of 15% or more
 * happened in the series. Needs 4 consecutive weeks with data (a gap or a zero week -> silent).
 * Returns the total rise over the 3 weeks in percent, or null when the rule does not apply.
 */
export function loadRampPct(weeklyLoads: readonly (number | null)[] | undefined): number | null {
  const R = OBSERVATION_RULES;
  if (!weeklyLoads || weeklyLoads.length < R.rampMinWeeks) return null;
  const last = weeklyLoads.slice(-R.rampMinWeeks);
  if (last.some((v) => v === null || !Number.isFinite(v) || v <= 0)) return null;
  const w = last as number[];
  const at = (arr: readonly (number | null)[], i: number) => arr[i] ?? null;
  for (let i = 1; i < w.length; i++) if ((w[i] ?? 0) / (w[i - 1] ?? 1) - 1 <= R.rampRise) return null;
  for (let i = 1; i < weeklyLoads.length; i++) {
    const x = at(weeklyLoads, i - 1);
    const y = at(weeklyLoads, i);
    if (x !== null && y !== null && Number.isFinite(x) && Number.isFinite(y) && x > 0 && y / x - 1 <= -R.rampDeload) return null;
  }
  return Math.round(((w[w.length - 1] ?? 0) / (w[0] ?? 1) - 1) * 100);
}

/** Weekly training load (minutes × RPE) for `weeks` weeks starting at `firstMonday`; `null` for a week without any activity. */
export function weeklyLoadTotals(activities: readonly LoadActivity[], firstMonday: string, weeks: number): (number | null)[] {
  return Array.from({ length: weeks }, (_, i) => {
    const from = addDays(firstMonday, i * 7);
    const to = addDays(from, 6);
    const inWeek = activities.filter((a) => a.date >= from && a.date <= to);
    return inWeek.length === 0 ? null : Math.round(inWeek.reduce((sum, a) => sum + sessionLoad(a).load, 0));
  });
}

/**
 * Pairs of consecutive local days that both hold a long or hard session (`isLongOrHardSession`, the one shared
 * definition) within the `hardPairWindowDays` days ending on `today`. Three hard days in a row = 2 pairs.
 * Sessions of unknown intensity (no valid duration, or neither long nor hard) are ignored.
 */
export function hardDayPairs(
  sessions: readonly { date: string; durationMin: number; distanceKm?: number | null; rpe?: number | null }[],
  today: string,
): number {
  const window = new Set(dayRange(today, OBSERVATION_RULES.hardPairWindowDays));
  const hard = new Set(
    sessions.filter((s) => window.has(s.date) && isLongOrHardSession({ startMin: 0, durationMin: s.durationMin, distanceKm: s.distanceKm, rpe: s.rpe })).map((s) => s.date),
  );
  let pairs = 0;
  for (const d of hard) if (hard.has(addDays(d, 1))) pairs++;
  return pairs;
}

export interface RhrElevated {
  /** consecutive days with resting HR above the user's usual, ending today (or yesterday when today has no value) */
  days: number;
  /** the user's usual resting HR (median of the 28 days before the 7-day window), whole bpm */
  usualBpm: number;
}

/**
 * Resting HR above the user's own usual for at least `rhrElevatedDays` days in a row. Usual = median of the 28 days
 * before the last 7 (needs `rhrBaselineMinDays` values); elevated = at least usual + max(`rhrElevatedMinBpm`, 1 SD).
 * A day without a value ends the streak. States the fact only; `weekObservations` shows it only with a second signal.
 */
export function restingHrElevated(days: readonly { day: string; rhr?: number | null }[], today: string): RhrElevated | null {
  const R = OBSERVATION_RULES;
  const byDay = new Map<string, number>();
  for (const d of days) if (typeof d.rhr === "number" && Number.isFinite(d.rhr) && d.rhr > 0) byDay.set(d.day, d.rhr);
  const base = dayRange(addDays(today, -7), 28)
    .map((d) => byDay.get(d))
    .filter((v): v is number => v !== undefined);
  if (base.length < R.rhrBaselineMinDays) return null;
  const sorted = [...base].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
  const mean = base.reduce((a, b) => a + b, 0) / base.length;
  const sd = Math.sqrt(base.reduce((a, b) => a + (b - mean) ** 2, 0) / base.length);
  const threshold = median + Math.max(R.rhrElevatedMinBpm, sd);
  let day = byDay.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (streak < 7) {
    const v = byDay.get(day);
    if (v === undefined || v < threshold) break;
    streak++;
    day = addDays(day, -1);
  }
  return streak >= R.rhrElevatedDays ? { days: streak, usualBpm: Math.round(median) } : null;
}

/**
 * Length of the unbroken run of local days with at least one logged activity, counted back from `today`.
 * A streak still counts when today has no activity yet but yesterday does; one that ended 2+ days ago is 0.
 * Invalid dates are ignored and several activities on one day count once.
 */
export function trainingStreakDays(dates: readonly string[], today: string): number {
  const days = new Set(dates);
  let day = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(day) && streak < 366) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function weekObservations(input: WeekObservationsInput): Observation[] {
  const R = OBSERVATION_RULES;
  if (!Number.isFinite(input.loggedDays) || input.loggedDays < R.minLoggedDays) return [];
  const found: Observation[] = [];

  const { volume } = input;
  if (volume && volume.prevKm !== null && volume.prevKm >= R.minPrevKm && volume.km >= 0) {
    const change = (volume.km - volume.prevKm) / volume.prevKm;
    const pct = Math.round(Math.abs(change) * 100);
    if (change >= R.volumeChange) found.push(obs("VOLUME_UP", { pct, km: round1(volume.km), prevKm: round1(volume.prevKm) }));
    else if (change <= -R.volumeChange) found.push(obs("VOLUME_DOWN", { pct, km: round1(volume.km), prevKm: round1(volume.prevKm) }));
  }

  const ac = input.acuteChronic;
  if (ac !== null && ac !== undefined && Number.isFinite(ac)) {
    if (ac > R.loadSpike) found.push(obs("LOAD_SPIKE", { ratio: round1(ac) }));
    else if (ac >= R.loadSteady.min && ac <= R.loadSteady.max) found.push(obs("LOAD_STEADY", { ratio: round1(ac) }));
  }

  const rise = loadRampPct(input.weeklyLoads);
  if (rise !== null) found.push(obs("LOAD_RAMP", { weeks: 3, pct: rise }));

  if ((input.runDays ?? 0) >= R.consistentRuns) found.push(obs("CONSISTENT", { runs: input.runDays as number }));

  const n = input.nutrition;
  if (n && n.loggedDays >= R.minNutritionDays && n.targetKcal > 0 && n.avgKcal > 0) {
    const ratio = n.avgKcal / n.targetKcal;
    const params = { avgKcal: Math.round(n.avgKcal), targetKcal: Math.round(n.targetKcal), pct: Math.round(Math.abs(ratio - 1) * 100) };
    if (ratio < 1 - R.nutritionBand) found.push(obs("NUTRITION_UNDER", params));
    else if (ratio > 1 + R.nutritionBand) found.push(obs("NUTRITION_OVER", params));
    else found.push(obs("NUTRITION_ON_TARGET", params));
  }

  const w = input.weight;
  if (w && w.changeKg !== null) {
    if (w.lossTooFast) found.push(obs("WEIGHT_LOSS_FAST", { changeKg: w.changeKg }));
    else if (Math.abs(w.changeKg) >= R.weightChangeKg) found.push(obs("WEIGHT_CHANGE", { changeKg: w.changeKg }));
  }

  if (input.sleepShort) {
    found.push(obs("SLEEP_SHORT", { avgHours: input.sleepShort.avgHours, usualHours: input.sleepShort.usualHours, diffMin: input.sleepShort.diffMin }));
  }

  const lc = input.loadChange;
  // a same-direction kilometre note already says it; do not repeat the same fact as a load line
  const sameVolume = found.some((o) => o.rule === (lc && lc.pct > 0 ? "VOLUME_UP" : "VOLUME_DOWN"));
  if (lc && lc.pct !== 0 && !sameVolume) found.push(obs(lc.pct > 0 ? "LOAD_UP" : "LOAD_DOWN", { pct: Math.abs(lc.pct) }));

  const sc = input.sleepChange;
  // the "shorter than usual" note already says it; do not repeat the same fact as a week-on-week line
  if (sc && sc.diffMin !== 0 && !(sc.diffMin < 0 && input.sleepShort)) {
    found.push(obs(sc.diffMin > 0 ? "SLEEP_UP" : "SLEEP_DOWN", { avgHours: sc.avgHours, prevHours: sc.prevHours, diffMin: Math.abs(sc.diffMin) }));
  }

  if ((input.hardDayPairs ?? 0) >= 1) found.push(obs("HARD_DAYS_BACK_TO_BACK", { pairs: input.hardDayPairs as number }));

  if ((input.trainingStreak ?? 0) >= R.noRestStreakDays) found.push(obs("NO_REST_DAYS", { days: input.trainingStreak as number }));

  // Never on resting HR alone: it needs short sleep, a load spike or ramp, or an HRV week below the usual band.
  const rhr = input.rhrElevated;
  const second = Boolean(input.sleepShort) || (ac !== null && ac !== undefined && ac > R.loadSpike) || rise !== null || input.hrvBelow === true;
  if (rhr && second) found.push(obs("RHR_ELEVATED", { days: rhr.days, usualBpm: rhr.usualBpm }));

  const lr = input.longRunDominance;
  if (lr) found.push(obs("LONG_RUN_DOMINATES", { pct: lr.sharePct, longestKm: lr.longestKm, totalKm: lr.totalKm }));

  if (input.proteinSpread) found.push(obs("PROTEIN_SPREAD", { days: input.proteinSpread.days, dominantDays: input.proteinSpread.dominantDays }));

  const wp = input.weekendPattern;
  if (wp) {
    found.push(
      obs(wp.diffPct > 0 ? "WEEKEND_HIGHER" : "WEEKEND_LOWER", {
        pct: Math.abs(wp.diffPct),
        weekendKcal: wp.weekendAvgKcal,
        weekdayKcal: wp.weekdayAvgKcal,
      }),
    );
  }

  const dt = input.dayTypeIntake;
  if (dt) {
    found.push(
      obs(dt.diffKcal > 0 ? "HARD_DAYS_MORE" : "HARD_DAYS_LESS", {
        kcal: Math.abs(dt.diffKcal),
        hardDays: dt.hardDays,
        easyDays: dt.easyDays,
      }),
    );
  }

  return found
    .sort((a, b) => OBSERVATION_PRIORITY.indexOf(a.rule) - OBSERVATION_PRIORITY.indexOf(b.rule))
    .slice(0, 3);
}

export interface NutritionWeekObservationsInput {
  /** logged meal days / average kcal / average target over logged days with a target (from `weeklyNutritionSummary`) */
  summary: { loggedDays: number; avgKcal: number; avgTargetKcal: number | null };
  /** runs of the week; `prevKm` only for a finished week (a partial week would compare unequal spans) */
  runs: { km: number; prevKm: number | null; runDays: number };
  /** weekly load, oldest first, ending with a finished week (see `weeklyLoadTotals`) */
  weeklyLoads?: readonly (number | null)[];
  /** from `proteinSpreadObservation()` */
  proteinSpread?: { days: number; dominantDays: number } | null;
  /** from `longRunDominance()` (finished weeks only) */
  longRunDominance?: LongRunDominance | null;
  /** from `weekendPattern()` over the last ~4 weeks */
  weekendPattern?: WeekendPattern | null;
  /** from `dayTypeIntake()` over the last ~4 weeks */
  dayTypeIntake?: DayTypeIntake | null;
}

/** Observations for the weekly nutrition card: up to 3, in `OBSERVATION_PRIORITY` order; empty when data is thin. */
export function nutritionWeekObservations(input: NutritionWeekObservationsInput): Observation[] {
  const { summary, runs } = input;
  return weekObservations({
    loggedDays: summary.loggedDays,
    volume: { km: runs.km, prevKm: runs.prevKm },
    runDays: runs.runDays,
    weeklyLoads: input.weeklyLoads,
    proteinSpread: input.proteinSpread,
    longRunDominance: input.longRunDominance,
    weekendPattern: input.weekendPattern,
    dayTypeIntake: input.dayTypeIntake,
    nutrition:
      summary.avgTargetKcal !== null
        ? { loggedDays: summary.loggedDays, avgKcal: summary.avgKcal, targetKcal: summary.avgTargetKcal }
        : null,
  });
}

export interface TrendsObservationsInput {
  /** daily rows (any metric may be null) */
  days: readonly TrendDay[];
  /** executed runs; enough history before the week makes the load ratio available */
  runs: readonly { date: string; distanceKm: number; durationS: number }[];
  /** last day of the 7-day window (local `YYYY-MM-DD`) */
  today: string;
}

const hasValue = (d: TrendDay) =>
  [d.weightKg, d.intakeKcal, d.steps, d.sleepHours, d.rhr, d.hrv, d.mood, d.energy].some((v) => typeof v === "number" && Number.isFinite(v));

/**
 * Observations for the phone Trends screen: the last 7 days against the 7 before them, from runs, load and weight
 * (kcal needs a target the trends data does not carry, so nutrition is left out). Up to 3, thin data -> empty.
 */
export function trendsObservations(input: TrendsObservationsInput): Observation[] {
  const week = new Set(dayRange(input.today, 7));
  const prev = new Set(dayRange(addDays(input.today, -7), 7));
  const km = (set: Set<string>) => input.runs.filter((r) => set.has(r.date)).reduce((s, r) => s + r.distanceKm, 0);
  const runDays = new Set(input.runs.filter((r) => week.has(r.date)).map((r) => r.date));
  const logged = new Set([...input.days.filter((d) => week.has(d.day) && hasValue(d)).map((d) => d.day), ...runDays]);
  const prevKm = km(prev);
  const series = loadSeries(
    input.runs.map((r) => ({ date: r.date, durationS: r.durationS, rpe: null, sport: "run" })),
    addDays(input.today, -27),
    input.today,
  );
  const load = (set: Set<string>) =>
    input.runs
      .filter((r) => set.has(r.date))
      .reduce((s, r) => s + sessionLoad({ date: r.date, durationS: r.durationS, rpe: null, sport: "run" }).load, 0);
  return weekObservations({
    loggedDays: logged.size,
    volume: { km: km(week), prevKm: prevKm > 0 ? prevKm : null },
    loadChange: loadChangeVsPrev(load(week), load(prev)),
    sleepChange: sleepChangeVsPrev(input.days, input.today),
    acuteChronic: loadStatus(series).acuteChronic,
    runDays: runDays.size,
    hardDayPairs: hardDayPairs(
      input.runs.map((r) => ({ date: r.date, durationMin: r.durationS / 60, distanceKm: r.distanceKm })),
      input.today,
    ),
    trainingStreak: trainingStreakDays(
      input.runs.map((r) => r.date),
      input.today,
    ),
    weight: weightTrend(
      input.days.map((d) => ({ day: d.day, weight_kg: d.weightKg })),
      input.today,
      7,
    ),
    sleepShort: sleepBelowBaseline(input.days, input.today),
    rhrElevated: restingHrElevated(input.days, input.today),
    hrvBelow: hrvTrend(input.days.map((d) => ({ day: d.day, hrv_ms: d.hrv ?? null })), input.today).state === "below",
  });
}
