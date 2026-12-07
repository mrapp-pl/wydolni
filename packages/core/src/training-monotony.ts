// Training monotony: how flat the last week of daily load was (Foster: mean / SD; strain = weekly load x monotony).
// Descriptive only. Needs at least 5 days of load values and some load; SD = 0 means a perfectly flat week.

import { round1 } from "./round";

export const MONOTONY = {
  /** days of load needed */
  minDays: 5,
  /** values used: the last 7 */
  windowDays: 7,
  /** monotony at or above this reads as "evenly loaded" */
  evenFrom: 2,
} as const;

export type MonotonyLabel = "even" | "varied";

export interface WeekMonotony {
  days: number;
  meanLoad: number;
  sdLoad: number;
  /** mean / SD, null when SD = 0 (flat week) */
  monotony: number | null;
  /** sum of the window's load x monotony (flat week: null) */
  strain: number | null;
  label: MonotonyLabel;
}

/** `dailyLoads`: one load per day, oldest first, rest days as 0. Only the last 7 values are used. */
export function weekMonotony(dailyLoads: readonly number[]): WeekMonotony | null {
  const vals = dailyLoads.filter((v) => Number.isFinite(v) && v >= 0).slice(-MONOTONY.windowDays);
  if (vals.length < MONOTONY.minDays) return null;
  const sum = vals.reduce((a, b) => a + b, 0);
  if (sum <= 0) return null;
  const mean = sum / vals.length;
  const sd = Math.sqrt(vals.reduce((s, v) => s + (v - mean) ** 2, 0) / (vals.length - 1));
  const flat = sd < 1e-9;
  const monotony = flat ? null : mean / sd;
  return {
    days: vals.length,
    meanLoad: round1(mean),
    sdLoad: round1(sd),
    monotony: monotony === null ? null : round1(monotony),
    strain: monotony === null ? null : Math.round(sum * monotony),
    label: flat || (monotony as number) >= MONOTONY.evenFrom ? "even" : "varied",
  };
}
