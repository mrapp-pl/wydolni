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

// ---- Catch-up strip: up to 3 recent days that miss something the user normally logs ----

export type GapKind = "nutrition" | "weight" | "sleep";
export const GAP_KINDS: readonly GapKind[] = ["nutrition", "weight", "sleep"];
/** At most this many days are listed in the strip. */
export const GAPS_MAX_DAYS = 3;
/** The strip looks at this many days before today. */
export const GAPS_WINDOW_DAYS = 7;
export const CATCH_UP_DISMISS_KEY = "wydolni.catchUp.dismissed";

export interface GapsToFillInput {
  /** today's date (YYYY-MM-DD) */
  today: string;
  /** dates with at least one logged entry, per kind; extra dates and duplicates are fine */
  logged: Readonly<Record<GapKind, readonly string[]>>;
  /** the date the strip was last dismissed on (it comes back the next day) */
  dismissedOn?: string | null;
  /** earliest date that may be listed (e.g. the day the account was created) */
  since?: string | null;
}

export interface DayGap {
  date: string;
  /** kinds missing on that date, in the fixed order nutrition, weight, sleep */
  missing: GapKind[];
}

/**
 * Days of the last 7 (before today, newest first, at most 3) where something the user usually logs is missing.
 * A kind counts as "usually logged" only when it appears on at least NUDGE_MIN_LOGGED_DAYS of those 7 days, so a
 * person who never weighs in is never asked for weight. Today is never listed (it is still in progress).
 */
export function gapsToFill({ today, logged, dismissedOn = null, since = null }: GapsToFillInput): DayGap[] {
  if (dismissedOn === today) return [];
  const window = dayRange(addDays(today, -1), GAPS_WINDOW_DAYS);
  const sets = Object.fromEntries(GAP_KINDS.map((k) => [k, new Set(logged[k])])) as Record<GapKind, Set<string>>;
  const habitual = GAP_KINDS.filter((k) => window.filter((d) => sets[k].has(d)).length >= NUDGE_MIN_LOGGED_DAYS);
  if (habitual.length === 0) return [];
  const gaps: DayGap[] = [];
  for (const date of [...window].sort().reverse()) {
    if (since && date < since) continue;
    const missing = habitual.filter((k) => !sets[k].has(date));
    if (missing.length > 0) gaps.push({ date, missing });
    if (gaps.length === GAPS_MAX_DAYS) break;
  }
  return gaps;
}

/** The stored rows the catch-up strip reads (a structural subset, so core stays free of data-layer types). */
export interface CatchUpRows {
  meals: readonly { day: string }[];
  /** day-level wellness rows; pass an empty list without the health-data consent */
  wellness: readonly { day: string; weight_kg: number | null; sleep_minutes: number | null }[];
}

/** `gapsToFill` fed straight from stored meal and wellness rows (shared by web and phone callers). */
export function gapsFromRows({ today, rows, dismissedOn = null }: { today: string; rows: CatchUpRows; dismissedOn?: string | null }): DayGap[] {
  return gapsToFill({
    today,
    dismissedOn,
    logged: {
      nutrition: rows.meals.map((m) => m.day),
      weight: rows.wellness.filter((w) => w.weight_kg != null).map((w) => w.day),
      sleep: rows.wellness.filter((w) => w.sleep_minutes != null).map((w) => w.day),
    },
  });
}
