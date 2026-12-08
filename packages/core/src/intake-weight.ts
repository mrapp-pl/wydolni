// "Why is my weight not moving?": one neutral comparison of logged intake with the estimated need and the weight trend.
// Returns data and reason codes only — the UI writes the sentence. Today is excluded (the day is not over yet),
// days without a food log are skipped (never counted as 0 kcal). Informational only: it changes no target.

import { addDays, daysBetween } from "./calendar";
import { linearFit, type EnergyDay } from "./adaptive-tdee";

export const INTAKE_WEIGHT = {
  /** intake window: the 7 completed days before `today` */
  intakeWindowDays: 7,
  minLoggedDays: 4,
  /** weight window: the 14 completed days before `today` */
  weightWindowDays: 14,
  minWeighIns: 3,
  /** at least this many days between first and last weigh-in in the window */
  minWeightSpanDays: 6,
  /** within ± this many kcal of the estimated need counts as "near" */
  nearKcal: 100,
  /** weight trend within ± this many kg/week counts as flat */
  flatKgPerWeek: 0.1,
  /** below this many logged days of 7 the line carries a coverage caveat */
  fullCoverageDays: 6,
} as const;

export type IntakeLevel = "above" | "near" | "below";
export type WeightTrendLevel = "up" | "flat" | "down";

export type IntakeWeightHidden =
  | "no-tdee"
  | "few-logged-days"
  | "few-weigh-ins"
  | "short-weight-span";

export interface IntakeWeightLine {
  show: true;
  intake: IntakeLevel;
  trend: WeightTrendLevel;
  /** average logged intake minus estimated need, rounded to 10 kcal */
  gapKcal: number;
  avgIntakeKcal: number;
  tdeeKcal: number;
  loggedDays: number;
  windowDays: number;
  weighIns: number;
  /** regression slope, rounded to 0.01 kg/week */
  trendKgPerWeek: number;
  /** true when the logging covers fewer days than `fullCoverageDays` — the UI should add the caveat */
  partialLogging: boolean;
  /** true when the weight moves the way the intake gap predicts (or both are flat/near) */
  consistent: boolean;
}

export type IntakeWeightResult = IntakeWeightLine | { show: false; reason: IntakeWeightHidden };

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const round = (v: number, step: number) => Math.round(v / step) * step;

/**
 * @param days daily intake and weigh-ins (any order, any range)
 * @param today `YYYY-MM-DD` local date; excluded from both windows
 * @param tdeeKcal estimated need (adaptive or formula); null/≤0 → hidden
 */
export function intakeVsWeight(days: readonly EnergyDay[], today: string, tdeeKcal: number | null): IntakeWeightResult {
  const C = INTAKE_WEIGHT;
  if (!finite(tdeeKcal) || tdeeKcal <= 0) return { show: false, reason: "no-tdee" };

  const end = addDays(today, -1);
  const intakeFrom = addDays(end, -(C.intakeWindowDays - 1));
  const weightFrom = addDays(end, -(C.weightWindowDays - 1));

  const intakeByDay = new Map<string, number>();
  for (const d of days) {
    if (d.day >= intakeFrom && d.day <= end && finite(d.intakeKcal) && d.intakeKcal > 0) intakeByDay.set(d.day, d.intakeKcal);
  }
  if (intakeByDay.size < C.minLoggedDays) return { show: false, reason: "few-logged-days" };

  const weights = days
    .filter((d) => d.day >= weightFrom && d.day <= end && finite(d.weightKg) && d.weightKg > 0)
    .map((d) => ({ x: daysBetween(weightFrom, d.day), y: d.weightKg as number }));
  const fit = linearFit(weights);
  if (weights.length < C.minWeighIns || !fit) return { show: false, reason: "few-weigh-ins" };
  const xs = weights.map((w) => w.x);
  if (Math.max(...xs) - Math.min(...xs) < C.minWeightSpanDays) return { show: false, reason: "short-weight-span" };

  const values = [...intakeByDay.values()];
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const gap = avg - tdeeKcal;
  const kgPerWeek = fit.slope * 7;

  const intake: IntakeLevel = gap > C.nearKcal ? "above" : gap < -C.nearKcal ? "below" : "near";
  const trend: WeightTrendLevel = kgPerWeek > C.flatKgPerWeek ? "up" : kgPerWeek < -C.flatKgPerWeek ? "down" : "flat";
  const expected: WeightTrendLevel = intake === "above" ? "up" : intake === "below" ? "down" : "flat";

  return {
    show: true,
    intake,
    trend,
    gapKcal: round(gap, 10),
    avgIntakeKcal: Math.round(avg),
    tdeeKcal: Math.round(tdeeKcal),
    loggedDays: intakeByDay.size,
    windowDays: C.intakeWindowDays,
    weighIns: weights.length,
    trendKgPerWeek: round(kgPerWeek, 0.01),
    partialLogging: intakeByDay.size < C.fullCoverageDays,
    consistent: trend === expected,
  };
}
