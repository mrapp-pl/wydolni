// Weekly calorie check-in: compares the weight trend the user actually has with the pace the plan assumed and,
// when the gap is clear, suggests ONE small, capped change to the daily target. Pure rule, no storage and no AI.
// The UI shows the suggestion with "Accept" / "Keep"; accepting maps onto the existing deficit setting.
// Wording is training/nutrition guidance, never diagnosis.

import { type AdaptiveTdee, tdeeConfidence } from "./adaptive-tdee";
import { daysBetween } from "./calendar";
import { KCAL_PER_KG } from "./goals";

export const CHECK_IN = {
  /** a check-in is offered at most once per this many days (an ignored card is not shown again sooner) */
  intervalDays: 7,
  /** gaps smaller than this (kcal/day) are noise, not worth a change */
  minChangeKcal: 75,
  /** one check-in never moves the target by more than this (kcal/day) */
  maxChangeKcal: 150,
  /** suggestions are rounded to this step */
  stepKcal: 25,
} as const;

export type CheckInReason = "slower-than-planned" | "faster-than-planned";

export interface CalorieCheckInInput {
  tdee: AdaptiveTdee;
  /** current average daily target (kcal) */
  currentTargetKcal: number;
  /** pace the plan assumes, kg/week (negative = loss, 0 = maintenance) */
  plannedWeeklyChangeKg: number;
  /** lowest target the app allows (BMR / minimum); a suggestion never goes below it */
  floorKcal?: number | null;
}

export interface CalorieCheckIn {
  /** suggested change in kcal/day (negative = eat less) */
  changeKcal: number;
  newTargetKcal: number;
  reason: CheckInReason;
  /** observed and planned pace, kg/week, for the one-sentence explanation */
  observedWeeklyChangeKg: number;
  plannedWeeklyChangeKg: number;
}

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * One capped suggestion or `null` (thin or noisy data, gap within noise, floor reached). `null` means "show nothing".
 * Only data-based estimates count: a formula-only result never produces a suggestion.
 */
export function calorieCheckIn(input: CalorieCheckInInput): CalorieCheckIn | null {
  const { tdee, currentTargetKcal, plannedWeeklyChangeKg } = input;
  if (!finite(currentTargetKcal) || currentTargetKcal <= 0 || !finite(plannedWeeklyChangeKg)) return null;
  if (tdee.source !== "adaptive" && tdee.source !== "blended") return null;
  if (tdee.missing.weighIns > 0 || tdee.missing.intakeDays > 0 || tdee.missing.spanDays > 0) return null;
  if (tdeeConfidence(tdee).level === "low") return null;
  const observed = tdee.trendKgPerWeek;
  if (!finite(observed)) return null;

  // Observed pace slower than planned (gap > 0 while losing) → eat a little less; faster → a little more.
  const gapKgPerWeek = observed - plannedWeeklyChangeKg;
  const rawKcal = -(gapKgPerWeek * KCAL_PER_KG) / 7;
  if (Math.abs(rawKcal) < CHECK_IN.minChangeKcal) return null;

  const capped = Math.max(-CHECK_IN.maxChangeKcal, Math.min(CHECK_IN.maxChangeKcal, rawKcal));
  let change = Math.round(capped / CHECK_IN.stepKcal) * CHECK_IN.stepKcal;
  const floor = input.floorKcal;
  if (change < 0 && finite(floor) && currentTargetKcal + change < floor) {
    const room = Math.floor((currentTargetKcal - floor) / CHECK_IN.stepKcal) * CHECK_IN.stepKcal;
    change = room > 0 ? -room : 0;
  }
  if (change === 0) return null;
  // Never suggest a cut for someone already losing faster than planned, or an increase when gaining slower.
  if (change < 0 && gapKgPerWeek < 0) return null;
  if (change > 0 && gapKgPerWeek > 0) return null;

  return {
    changeKcal: change,
    newTargetKcal: Math.round(currentTargetKcal + change),
    reason: gapKgPerWeek > 0 ? "slower-than-planned" : "faster-than-planned",
    observedWeeklyChangeKg: Math.round(observed * 100) / 100,
    plannedWeeklyChangeKg,
  };
}

/** True when the card may be shown again: never shown, or the last decision (accept, keep or ignore) is ≥ 7 days old. */
export function calorieCheckInDue(lastShownDay: string | null | undefined, today: string): boolean {
  if (!lastShownDay) return true;
  return daysBetween(lastShownDay, today) >= CHECK_IN.intervalDays;
}
