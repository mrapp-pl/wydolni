// Readiness card model for the Today screen: maps the user's own recent wellness days to the verdict from
// `@wydolni/core/readiness` plus up to three reasons with their numbers. No new maths here — only mapping.

import type { Readiness, ReadinessReason, ReadinessVerdict } from "@wydolni/core/readiness";
import { readiness } from "@wydolni/core/readiness";
import type { TrendDay } from "@wydolni/core/trends";
import { personalThresholds, type WellnessRow } from "@wydolni/core/wellness";

export interface ReadinessReasonView {
  code: ReadinessReason;
  /** numbers for the Polish message, e.g. today's value and the personal baseline */
  values: { value?: number; baseline?: number };
}

export type ReadinessView =
  | { kind: "none" }
  | { kind: "ready"; verdict: ReadinessVerdict; confidence: Readiness["confidence"]; reasons: ReadinessReasonView[] };

const MAX_REASONS = 3;

/** TrendDay (hours, rhr, hrv) -> the row shape core expects. */
export function toWellnessRows(days: readonly TrendDay[]): WellnessRow[] {
  return days.map((d) => ({
    day: d.day,
    resting_hr: d.rhr ?? null,
    hrv_ms: d.hrv ?? null,
    sleep_minutes: typeof d.sleepHours === "number" ? Math.round(d.sleepHours * 60) : null,
    weight_kg: d.weightKg ?? null,
    steps: d.steps ?? null,
  }));
}

/** `none` when today has no wellness entry: we never judge a day by other days' data. */
export function readinessView(days: readonly TrendDay[], today: string): ReadinessView {
  const rows = toWellnessRows(days);
  const result = readiness(rows, today);
  if (!result) return { kind: "none" };
  const todayRow = rows.find((r) => r.day === today);
  const thresholds = personalThresholds(rows, today);
  const reasons = result.reasons.slice(0, MAX_REASONS).map((code): ReadinessReasonView => {
    if (code === "RHR_HIGH") return { code, values: { value: todayRow?.resting_hr ?? undefined, baseline: thresholds.rhrBaseline } };
    if (code === "HRV_LOW") return { code, values: { value: todayRow?.hrv_ms ?? undefined, baseline: thresholds.hrvBaseline } };
    return { code, values: {} };
  });
  return { kind: "ready", verdict: result.verdict, confidence: result.confidence, reasons };
}
