// Weekly observations: up to 3 plain-language notes picked by explicit rules (the model computes nothing).
// Each observation is a rule id + a message key + numeric params; Polish texts live in translation files.
// Neutral tone, no medical wording and no injury-risk claims. Thin data -> no observations.

import { addDays, dayRange } from "./local-day";
import { round1 } from "./round";
import { loadSeries, loadStatus } from "./training-load";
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
} as const;

export type ObservationRule =
  | "LOAD_SPIKE"
  | "WEIGHT_LOSS_FAST"
  | "NUTRITION_UNDER"
  | "NUTRITION_OVER"
  | "VOLUME_UP"
  | "VOLUME_DOWN"
  | "WEIGHT_CHANGE"
  | "LOAD_STEADY"
  | "CONSISTENT"
  | "NUTRITION_ON_TARGET";

/** Ranking: earlier = more important (things to look at first, then neutral changes, then positives). */
export const OBSERVATION_PRIORITY: readonly ObservationRule[] = [
  "LOAD_SPIKE",
  "WEIGHT_LOSS_FAST",
  "NUTRITION_UNDER",
  "NUTRITION_OVER",
  "VOLUME_UP",
  "VOLUME_DOWN",
  "WEIGHT_CHANGE",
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
  runDays?: number;
  nutrition?: { loggedDays: number; avgKcal: number; targetKcal: number } | null;
  /** from `weightTrend()` */
  weight?: WeightTrend | null;
}

const obs = (rule: ObservationRule, params: Record<string, number> = {}): Observation => ({
  rule,
  messageKey: `weekObs.${rule}`,
  params,
});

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

  return found
    .sort((a, b) => OBSERVATION_PRIORITY.indexOf(a.rule) - OBSERVATION_PRIORITY.indexOf(b.rule))
    .slice(0, 3);
}

export interface NutritionWeekObservationsInput {
  /** logged meal days / average kcal / average target over logged days with a target (from `weeklyNutritionSummary`) */
  summary: { loggedDays: number; avgKcal: number; avgTargetKcal: number | null };
  /** runs of the week; `prevKm` only for a finished week (a partial week would compare unequal spans) */
  runs: { km: number; prevKm: number | null; runDays: number };
}

/** Observations for the weekly nutrition card: up to 3, in `OBSERVATION_PRIORITY` order; empty when data is thin. */
export function nutritionWeekObservations(input: NutritionWeekObservationsInput): Observation[] {
  const { summary, runs } = input;
  return weekObservations({
    loggedDays: summary.loggedDays,
    volume: { km: runs.km, prevKm: runs.prevKm },
    runDays: runs.runDays,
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
  return weekObservations({
    loggedDays: logged.size,
    volume: { km: km(week), prevKm: prevKm > 0 ? prevKm : null },
    acuteChronic: loadStatus(series).acuteChronic,
    runDays: runDays.size,
    weight: weightTrend(
      input.days.map((d) => ({ day: d.day, weight_kg: d.weightKg })),
      input.today,
      7,
    ),
  });
}
