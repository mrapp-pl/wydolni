// Today's readiness verdict (easy / normal / rest) from the user's own baseline and recent load.
// Advisory training guidance only: no diagnosis, never "rest" from a single weak signal.
// Built on `recoveryForDay` (flags against personal thresholds) and `loadStatus` (training load).

import { type RecoveryFlagCode } from "./recovery";
import { type HrvTrend, hrvTrend } from "./signal-baseline";
import type { LoadStatus } from "./training-load";
import { type WellnessRow, personalThresholds, recoveryForDay } from "./wellness";

export type ReadinessVerdict = "easy" | "normal" | "rest";
export type ReadinessReason = RecoveryFlagCode | "HRV_TREND_LOW" | "LOAD_SPIKE" | "LOAD_HIGH";

export interface Readiness {
  verdict: ReadinessVerdict;
  /** Signals behind the verdict (UI maps each code to a Polish message key). */
  reasons: ReadinessReason[];
  /**
   * `low` when the personal baseline is too thin (neither RHR nor HRV baseline has enough samples)
   * or today has fewer than two measured signals. Show a softer wording then.
   */
  confidence: "low" | "ok";
}

/** Signal counts that move the verdict. A signal = one recovery flag or one load signal. */
export const READINESS_RULES = {
  /** this many signals (or more) -> easy */
  easyAt: 2,
  /** this many signals (or more) -> rest */
  restAt: 3,
  /** today needs at least this many measured values for `ok` confidence */
  minMeasured: 2,
} as const;

/**
 * Verdict for `day`. Returns null without a wellness row for that day (we never judge a day by other days' data).
 * `illness` (user note) alone means rest. `recentLoad` is optional: without it only recovery signals count.
 */
export function readiness(
  rows: WellnessRow[],
  day: string,
  recentLoad?: LoadStatus | null,
  opts: { illness?: boolean } = {},
): Readiness | null {
  const today = rows.find((r) => r.day === day);
  if (!today) return null;
  const assessment = recoveryForDay(rows, day);
  if (!assessment) return null;

  const reasons: ReadinessReason[] = assessment.flags.map((f) => f.code);
  // HRV trend (#2109): a 7-day mean below the user's normal band is one signal when today's single morning is not
  // already flagged (the dip lasts even if this morning looks fine). It never adds a second HRV signal.
  if (!reasons.includes("HRV_LOW") && hrvTrend(rows, day).state === "below") reasons.push("HRV_TREND_LOW");
  if (opts.illness && !reasons.includes("ILLNESS")) reasons.push("ILLNESS");
  if (recentLoad && recentLoad.state !== "noData") {
    if (recentLoad.spike) reasons.push("LOAD_SPIKE");
    if (recentLoad.state === "overreaching") reasons.push("LOAD_HIGH");
  }

  const signals = reasons.filter((r) => r !== "ILLNESS").length;
  let verdict: ReadinessVerdict = "normal";
  if (reasons.includes("ILLNESS") || signals >= READINESS_RULES.restAt) verdict = "rest";
  else if (signals >= READINESS_RULES.easyAt) verdict = "easy";

  const thresholds = personalThresholds(rows, day);
  const hasBaseline = thresholds.rhrBaseline !== undefined || thresholds.hrvBaseline !== undefined;
  const measured = [today.resting_hr, today.hrv_ms, today.sleep_minutes, today.readiness].filter(
    (v) => v !== null && v !== undefined && Number.isFinite(v),
  ).length;
  const confidence = hasBaseline && measured >= READINESS_RULES.minMeasured ? "ok" : "low";

  return { verdict, reasons, confidence };
}

export interface ReadinessReasonView {
  code: ReadinessReason;
  /** numbers for the Polish message, e.g. today's value and the personal baseline (HRV trend: 7-day mean, band low, days below) */
  values: { value?: number; baseline?: number; days?: number };
}

export type ReadinessView =
  | { kind: "none" }
  | { kind: "ready"; verdict: ReadinessVerdict; confidence: Readiness["confidence"]; reasons: ReadinessReasonView[] };

const MAX_REASONS = 3;

/**
 * Card model shared by web and phone: verdict plus up to three reasons with their numbers.
 * `none` when `day` has no wellness entry: we never judge a day by other days' data.
 */
export function readinessView(rows: WellnessRow[], day: string, recentLoad?: LoadStatus | null): ReadinessView {
  const result = readiness(rows, day, recentLoad);
  if (!result) return { kind: "none" };
  const todayRow = rows.find((r) => r.day === day);
  const thresholds = personalThresholds(rows, day);
  const reasons = result.reasons.slice(0, MAX_REASONS).map((code): ReadinessReasonView => {
    if (code === "RHR_HIGH") return { code, values: { value: todayRow?.resting_hr ?? undefined, baseline: thresholds.rhrBaseline } };
    if (code === "HRV_LOW") return { code, values: { value: todayRow?.hrv_ms ?? undefined, baseline: thresholds.hrvBaseline } };
    if (code === "HRV_TREND_LOW") {
      const trend = hrvTrend(rows, day);
      return { code, values: { value: trend.mean7, baseline: trend.low, days: trend.daysBelow } };
    }
    return { code, values: {} };
  });
  return { kind: "ready", verdict: result.verdict, confidence: result.confidence, reasons };
}

export type ReadinessSignalKey = "rhr" | "hrv" | "sleep" | "load";
export type ReadinessSignalState = "noData" | "ok" | "flagged";

export interface ReadinessSignalRow {
  key: ReadinessSignalKey;
  state: ReadinessSignalState;
  /** today's value: bpm (rhr), ms (hrv), hours (sleep); absent for load or without data */
  value?: number;
  /** the user's own baseline for the same unit; absent while the baseline is too thin */
  baseline?: number;
  /** HRV only, when there is enough history: the 7-day mean vs the user's normal band */
  trend?: Omit<HrvTrend, "state"> & { state: Exclude<HrvTrend["state"], "insufficient"> };
}

/**
 * Every signal behind the verdict, today vs the user's own baseline. Missing signals are listed as `noData`
 * (never hidden). Guidance only: a flag here is one input, the verdict still needs several (see `readiness`).
 * `recentLoad` is optional; without it the load row is `noData`.
 */
export function readinessBreakdown(rows: WellnessRow[], day: string, recentLoad?: LoadStatus | null): ReadinessSignalRow[] | null {
  const result = readiness(rows, day, recentLoad);
  const todayRow = rows.find((r) => r.day === day);
  if (!result || !todayRow) return null;
  const thresholds = personalThresholds(rows, day);
  const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);
  const row = (key: ReadinessSignalKey, value: number | undefined, baseline: number | undefined, flagged: boolean): ReadinessSignalRow => {
    const out: ReadinessSignalRow = { key, state: value === undefined ? "noData" : flagged ? "flagged" : "ok" };
    if (value !== undefined) out.value = value;
    if (baseline !== undefined) out.baseline = baseline;
    return out;
  };
  const sleepHours = has(todayRow.sleep_minutes) ? Math.round((todayRow.sleep_minutes / 60) * 10) / 10 : undefined;
  const loadRow: ReadinessSignalRow = {
    key: "load",
    state: !recentLoad || recentLoad.state === "noData" ? "noData" : result.reasons.some((r) => r === "LOAD_SPIKE" || r === "LOAD_HIGH") ? "flagged" : "ok",
  };
  return [
    row("rhr", has(todayRow.resting_hr) ? todayRow.resting_hr : undefined, thresholds.rhrBaseline, result.reasons.includes("RHR_HIGH")),
    hrvRow(rows, day, has(todayRow.hrv_ms) ? todayRow.hrv_ms : undefined, thresholds.hrvBaseline, result.reasons),
    row("sleep", sleepHours, undefined, result.reasons.includes("SLEEP_SHORT")),
    loadRow,
  ];
}

export interface ReadinessRuleView {
  verdict: ReadinessVerdict;
  /** recovery and load signals that count towards the verdict (a recorded illness note is counted separately) */
  signals: number;
  illness: boolean;
  /** how many signals move the verdict to easy / rest (same constants the verdict uses) */
  easyAt: number;
  restAt: number;
}

/**
 * The rule that produced the verdict, for the "how it was counted" line. No new maths: it repeats the counts
 * `readiness` already used. Null without a wellness entry for `day`.
 */
export function readinessRuleView(
  rows: WellnessRow[],
  day: string,
  recentLoad?: LoadStatus | null,
  opts: { illness?: boolean } = {},
): ReadinessRuleView | null {
  const result = readiness(rows, day, recentLoad, opts);
  if (!result) return null;
  const illness = result.reasons.includes("ILLNESS");
  return {
    verdict: result.verdict,
    signals: result.reasons.filter((r) => r !== "ILLNESS").length,
    illness,
    easyAt: READINESS_RULES.easyAt,
    restAt: READINESS_RULES.restAt,
  };
}

/** HRV row of the breakdown: today vs the baseline, plus the 7-day trend when there is enough history (#2109). */
function hrvRow(rows: WellnessRow[], day: string, today: number | undefined, baseline: number | undefined, reasons: readonly ReadinessReason[]): ReadinessSignalRow {
  // The row is about today's morning (flagged only by `HRV_LOW`); the `trend` below it says where the week is, so a
  // fine morning in a low week is not marked as "off your normal".
  const out: ReadinessSignalRow = { key: "hrv", state: today === undefined ? "noData" : reasons.includes("HRV_LOW") ? "flagged" : "ok" };
  if (today !== undefined) out.value = today;
  if (baseline !== undefined) out.baseline = baseline;
  const trend = hrvTrend(rows, day);
  if (trend.state !== "insufficient") out.trend = { state: trend.state, mean7: trend.mean7, low: trend.low, high: trend.high, daysBelow: trend.daysBelow };
  return out;
}
