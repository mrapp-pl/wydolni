// Backfill prompt: which recent days still have no food log. Pure; "not logged" is never "ate nothing".

import { addDays } from "./calendar";

/** How many days back (before today) are looked at. */
export const BACKFILL_WINDOW_DAYS = 7;
/** At most this many days are suggested at once. */
export const BACKFILL_MAX_DAYS = 3;

export interface BackfillInput {
  /** local `YYYY-MM-DD` days with at least one logged meal (any range; only the window matters) */
  loggedDays: readonly string[];
  /** local days with a run or other training */
  trainedDays: readonly string[];
  /** local `YYYY-MM-DD` today (Europe/Warsaw, from the caller) */
  today: string;
}

/**
 * Up to `BACKFILL_MAX_DAYS` unlogged days from the last `BACKFILL_WINDOW_DAYS` days. Excludes today and every day
 * before the first logged day (a new user is not told about days before they started). Training days come first,
 * then the most recent. Empty when coverage is complete or nothing was logged yet.
 */
export function backfillDays(input: BackfillInput): string[] {
  const logged = new Set(input.loggedDays);
  if (logged.size === 0) return [];
  const first = [...logged].sort()[0] as string;
  const trained = new Set(input.trainedDays);
  const candidates: string[] = [];
  for (let i = 1; i <= BACKFILL_WINDOW_DAYS; i++) {
    const day = addDays(input.today, -i);
    if (day >= first && !logged.has(day)) candidates.push(day); // newest first
  }
  const ordered = [...candidates.filter((d) => trained.has(d)), ...candidates.filter((d) => !trained.has(d))];
  return ordered.slice(0, BACKFILL_MAX_DAYS);
}
