// Today's readiness verdict (easy / normal / rest) from the user's own baseline and recent load.
// Advisory training guidance only: no diagnosis, never "rest" from a single weak signal.
// Built on `recoveryForDay` (flags against personal thresholds) and `loadStatus` (training load).

import { type RecoveryFlagCode } from "./recovery";
import type { LoadStatus } from "./training-load";
import { type WellnessRow, personalThresholds, recoveryForDay } from "./wellness";

export type ReadinessVerdict = "easy" | "normal" | "rest";
export type ReadinessReason = RecoveryFlagCode | "LOAD_SPIKE" | "LOAD_HIGH";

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
