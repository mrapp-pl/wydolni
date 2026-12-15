// Readiness card model for the Today screen: maps the user's own recent wellness days to the verdict from
// `@wydolni/core/readiness` plus up to three reasons with their numbers. No new maths here — only mapping.

import { type LongRunDayHint, type LongRunPlannedSession, longRunDayHint } from "@wydolni/core/long-run-day-hint";
import { catalogCodeFromId, type PlanDayRow } from "@wydolni/data/plan";
import {
  readiness as coreReadiness,
  readinessBreakdown as coreReadinessBreakdown,
  readinessRuleView as coreReadinessRuleView,
  type ReadinessRuleView,
  readinessView as coreReadinessView,
  type ReadinessReasonView,
  type ReadinessSignalRow,
  type ReadinessView,
} from "@wydolni/core/readiness";
import { readinessInputsCheck, type ReadinessInputsCheck } from "@wydolni/core/readiness-inputs";
import { type SignalVsBaseline, signalVsBaseline } from "@wydolni/core/signal-baseline";
import type { LoadStatus } from "@wydolni/core/training-load";
import type { TrendDay } from "@wydolni/core/trends";
import type { WellnessRow } from "@wydolni/core/wellness";

export type { ReadinessReasonView, ReadinessSignalRow, ReadinessView };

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

export function readinessView(days: readonly TrendDay[], today: string, recentLoad?: LoadStatus | null): ReadinessView {
  return coreReadinessView(toWellnessRows(days), today, recentLoad);
}

/** Every signal (resting HR, HRV, sleep, load) today vs the user's own baseline; empty without an entry for today. */
export function readinessSignals(days: readonly TrendDay[], today: string, recentLoad?: LoadStatus | null): ReadinessSignalRow[] {
  return coreReadinessBreakdown(toWellnessRows(days), today, recentLoad) ?? [];
}

export type { SignalVsBaseline };

/** Resting HR, HRV and sleep: today vs the median of the previous 28 days (rows with a value today only). Display only. */
export function usualSignals(days: readonly TrendDay[], today: string): SignalVsBaseline[] {
  return signalVsBaseline(toWellnessRows(days), today).filter((s) => s.state !== "noToday");
}

/** i18n key suffix of the single quiet line under the verdict, or null when sleep, resting HR and HRV are all fresh. */
export function readinessInputsHint(days: readonly TrendDay[], today: string): "sleep" | "rhr" | "hrv" | "none" | null {
  const check: ReadinessInputsCheck = readinessInputsCheck(toWellnessRows(days), today);
  return check.suggest === null ? null : check.allMissing ? "none" : check.suggest;
}

/** The easy / rest thresholds and how many signals were counted today; null without an entry for today. */
export function readinessRule(days: readonly TrendDay[], today: string, recentLoad?: LoadStatus | null): ReadinessRuleView | null {
  return coreReadinessRuleView(toWellnessRows(days), today, recentLoad);
}

export type { LongRunDayHint };

/** Today's still-planned run from the week's plan rows (race days and finished or skipped days are not a long run to judge). */
export function plannedSessionToday(rows: readonly PlanDayRow[], today: string): LongRunPlannedSession | null {
  const row = rows.find((r) => r.day === today && r.status === "planned" && r.catalog_unit_id !== null);
  return row ? { kind: "run", unit: catalogCodeFromId(row.catalog_unit_id) } : null;
}

/** Hint for a planned long run; null when today is not one or the readiness has too little data. Mapping only. */
export function longRunHint(days: readonly TrendDay[], today: string, recentLoad: LoadStatus | null | undefined, session: LongRunPlannedSession | null): LongRunDayHint | null {
  return longRunDayHint(session, coreReadiness(toWellnessRows(days), today, recentLoad));
}
