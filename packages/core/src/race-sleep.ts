// Race week: short sleep in the last nights against the user's own usual (issue #2165). A night belongs to its wake-up
// day (`sleepDay` in health-import.ts). Pure function; one line on the race hub. Training guidance, not health advice.
// Not re-exported from the package index: import from "@wydolni/core/race-sleep".
import { addDays, daysBetween, isIsoDate } from "./calendar";

export const RACE_SLEEP = {
  /** shown from this many days before the race… */
  maxDaysBefore: 7,
  /** …down to the day before (never on race day) */
  minDaysBefore: 1,
  /** recent window ending today (wake-up days) and the nights needed in it */
  recentDays: 5,
  minRecentNights: 4,
  /** usual = mean of the nights in the 28 days before the recent window (needs this many) */
  baselineDays: 28,
  minBaselineNights: 10,
  /** the recent average must be at least this many minutes below the usual */
  shortByMin: 30,
} as const;

export interface RaceWeekSleep {
  /** average of the recent nights, hours (one decimal) */
  avgHours: number;
  usualHours: number;
  /** how much shorter than usual, whole minutes */
  diffMin: number;
  nights: number;
}

const valid = (h: unknown): h is number => typeof h === "number" && Number.isFinite(h) && h >= 2 && h <= 16;
const round1 = (v: number) => Math.round(v * 10) / 10;
const mean = (v: readonly number[]) => v.reduce((a, b) => a + b, 0) / v.length;

/**
 * Null unless the race is 1–7 days away, the last `recentDays` days hold at least `minRecentNights` nights, the 28 days
 * before them hold at least `minBaselineNights`, and the recent average is `shortByMin` minutes or more below the usual.
 */
export function raceWeekSleep(nights: readonly { day: string; sleepHours?: number | null }[], raceDate: string, today: string): RaceWeekSleep | null {
  const R = RACE_SLEEP;
  if (!isIsoDate(raceDate) || !isIsoDate(today)) return null;
  const until = daysBetween(today, raceDate);
  if (until < R.minDaysBefore || until > R.maxDaysBefore) return null;
  const recentFrom = addDays(today, -(R.recentDays - 1));
  const baseTo = addDays(recentFrom, -1);
  const baseFrom = addDays(baseTo, -(R.baselineDays - 1));
  const byDay = new Map<string, number>();
  for (const n of nights) if (valid(n.sleepHours)) byDay.set(n.day, n.sleepHours);
  const pick = (from: string, to: string) => [...byDay.entries()].filter(([d]) => d >= from && d <= to).map(([, h]) => h);
  const recent = pick(recentFrom, today);
  const base = pick(baseFrom, baseTo);
  if (recent.length < R.minRecentNights || base.length < R.minBaselineNights) return null;
  const avg = mean(recent);
  const usual = mean(base);
  const diffMin = Math.round((usual - avg) * 60);
  if (diffMin < R.shortByMin) return null;
  return { avgHours: round1(avg), usualHours: round1(usual), diffMin, nights: recent.length };
}
