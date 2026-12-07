// Neutral "yesterday is not logged" nudge for the Today card. Pure decision; days are Europe/Warsaw dates
// (YYYY-MM-DD) from ./calendar. Dismissal is kept by the caller (local storage), keyed by the nudged date.

import { addDays, dayRange } from "./calendar";

/** Days of food logging in the last 7 days (before today) required before the nudge may appear. */
export const NUDGE_MIN_LOGGED_DAYS = 3;
export const YESTERDAY_NUDGE_DISMISS_KEY = "wydolni.yesterdayNudge.dismissed";

export interface YesterdayNudgeInput {
  /** today's date (YYYY-MM-DD) */
  today: string;
  /** dates that have at least one food entry; extra dates and duplicates are fine */
  loggedDays: readonly string[];
  /** the date the user last dismissed the nudge for, if any */
  dismissedDate?: string | null;
}

export interface YesterdayNudge {
  show: boolean;
  /** yesterday's date — what the button should open */
  date: string;
}

export function yesterdayNudge({ today, loggedDays, dismissedDate = null }: YesterdayNudgeInput): YesterdayNudge {
  const date = addDays(today, -1);
  const logged = new Set(loggedDays);
  // Last 7 days before today; today's own (possibly partial) log never counts.
  const recent = dayRange(date, 7).filter((d) => logged.has(d)).length;
  const show = !logged.has(date) && recent >= NUDGE_MIN_LOGGED_DAYS && dismissedDate !== date;
  return { show, date };
}
