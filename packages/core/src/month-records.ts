// "Records of the month": a neutral, local-only comparison of this calendar month with the previous one
// (training days, distance, longest run). Pure rules over the user's own logged runs; nothing is shared, no AI.
// Runs that came from Strava (`source = "strava"`) are never used. Dates are local YYYY-MM-DD (Europe/Warsaw).

import { addMonths, startOfMonth } from "./calendar";

export const MONTH_RECORDS = {
  /** below this many runs in the month there is nothing honest to compare */
  minRuns: 2,
} as const;

export interface MonthRun {
  /** local date YYYY-MM-DD */
  date: string;
  distanceKm: number;
  durationS?: number;
  source?: string | null;
}

export interface MonthStats {
  /** first day of the month, YYYY-MM-01 */
  month: string;
  runs: number;
  trainingDays: number;
  distanceKm: number;
  longestKm: number;
  /** date of the longest run, null without runs */
  longestDate: string | null;
}

export interface MonthRecords {
  current: MonthStats;
  previous: MonthStats;
  /** Distance difference to the previous month in km (current − previous), null when the previous month has no runs. */
  distanceDeltaKm: number | null;
  /** The longest run of this month is the longest in the whole history given (and there was an earlier run to beat). */
  longestIsPersonalBest: boolean;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

function statsFor(runs: readonly MonthRun[], month: string): MonthStats {
  const inMonth = runs.filter((r) => r.date.slice(0, 7) === month.slice(0, 7));
  const days = new Set(inMonth.map((r) => r.date));
  let longestKm = 0;
  let longestDate: string | null = null;
  let total = 0;
  for (const r of inMonth) {
    total += r.distanceKm;
    if (r.distanceKm > longestKm) {
      longestKm = r.distanceKm;
      longestDate = r.date;
    }
  }
  return { month, runs: inMonth.length, trainingDays: days.size, distanceKm: round1(total), longestKm: round1(longestKm), longestDate };
}

/**
 * Compares the month of `today` with the previous month. Returns null (honest empty state) when this month has fewer than
 * `MONTH_RECORDS.minRuns` usable runs. Runs after `today` and Strava-sourced runs are ignored.
 */
export function monthRecords(runs: readonly MonthRun[], today: string): MonthRecords | null {
  const usable = runs.filter((r) => r.source !== "strava" && r.date <= today && Number.isFinite(r.distanceKm) && r.distanceKm > 0);
  const month = startOfMonth(today);
  const current = statsFor(usable, month);
  if (current.runs < MONTH_RECORDS.minRuns) return null;
  const previous = statsFor(usable, addMonths(month, -1));
  const earlierBest = usable.filter((r) => r.date < month).reduce((m, r) => Math.max(m, r.distanceKm), 0);
  return {
    current,
    previous,
    distanceDeltaKm: previous.runs > 0 ? round1(current.distanceKm - previous.distanceKm) : null,
    longestIsPersonalBest: earlierBest > 0 && round1(current.longestKm) > round1(earlierBest),
  };
}
