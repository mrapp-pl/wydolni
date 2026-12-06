// Sleep consistency: how steady the last 7 days of logged sleep duration were, in plain numbers.
// Duration only (the app does not store bedtimes). States facts about the user's own log, never advice,
// and never a "rest" suggestion from sleep alone. Fewer than 4 logged nights in the window -> null.

import { addDays } from "./calendar";
import { mean } from "./stats";
import { round1 } from "./round";

export const SLEEP_CONSISTENCY = {
  /** window length in days, ending today */
  windowDays: 7,
  /** logged nights needed in the window to say anything */
  minNights: 4,
  /** days before the window used for the user's own usual duration */
  baselineDays: 28,
  /** logged nights in the baseline needed to compare against it */
  minBaselineNights: 5,
  /** a night counts as "shorter than usual" when below the usual by more than this (hours) */
  shorterByHours: 0.5,
  /** plausible logged duration (hours); anything else is treated as a data error and ignored */
  minHours: 1,
  maxHours: 16,
} as const;

export interface SleepDay {
  /** local date YYYY-MM-DD */
  day: string;
  sleepHours?: number | null;
}

export interface SleepConsistency {
  nights: number;
  averageHours: number;
  /** longest minus shortest logged night in the window, whole minutes */
  spreadMinutes: number;
  /** user's usual duration from the 28 days before the window; null when history is thin */
  usualHours: number | null;
  /** nights in the window shorter than the usual by more than 30 min; null when `usualHours` is null */
  shorterNights: number | null;
}

const valid = (d: SleepDay): d is SleepDay & { sleepHours: number } =>
  typeof d.sleepHours === "number" &&
  Number.isFinite(d.sleepHours) &&
  d.sleepHours >= SLEEP_CONSISTENCY.minHours &&
  d.sleepHours <= SLEEP_CONSISTENCY.maxHours;

/** Last 7 days ending `today` (one value per day; a later duplicate day overrides an earlier one). */
export function sleepConsistency(days: readonly SleepDay[], today: string): SleepConsistency | null {
  const C = SLEEP_CONSISTENCY;
  const byDay = new Map<string, number>();
  for (const d of days) if (valid(d)) byDay.set(d.day, d.sleepHours);
  const from = addDays(today, -(C.windowDays - 1));
  const baseFrom = addDays(from, -C.baselineDays);
  const win: number[] = [];
  const base: number[] = [];
  for (const [day, h] of byDay) {
    if (day > today) continue;
    if (day >= from) win.push(h);
    else if (day >= baseFrom) base.push(h);
  }
  if (win.length < C.minNights) return null;
  const usual = base.length >= C.minBaselineNights ? mean(base) : null;
  return {
    nights: win.length,
    averageHours: round1(mean(win)),
    spreadMinutes: Math.round((Math.max(...win) - Math.min(...win)) * 60),
    usualHours: usual === null ? null : round1(usual),
    shorterNights: usual === null ? null : win.filter((h) => h < usual - C.shorterByHours).length,
  };
}
