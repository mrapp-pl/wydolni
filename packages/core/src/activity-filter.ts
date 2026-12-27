// Journal filter: by sport, period, text and hilly terrain. Pure, in-memory; the UI keeps the choice in component state.

import type { ActivitySport } from "./activity-model";
import { addDays, isIsoDate } from "./calendar";
import { isHilly, type ClimbRow } from "./climb";
import { normalizeSearchText } from "./search-text";

/** Shorter text queries are ignored, so a single typed letter does not empty the list. */
export const MIN_JOURNAL_QUERY_LENGTH = 2;

/** Normalised query (case, diacritics, spaces) or null when it is too short to filter by. */
export function journalQuery(query: string | null | undefined): string | null {
  const q = normalizeSearchText(query ?? "");
  return q.length >= MIN_JOURNAL_QUERY_LENGTH ? q : null;
}

export type JournalPeriod = "4weeks" | "year" | "all";
export const JOURNAL_PERIODS: readonly JournalPeriod[] = ["4weeks", "year", "all"];

export interface ActivityFilter {
  /** Empty or omitted = every sport. */
  sports?: readonly ActivitySport[];
  /** Inclusive local dates (YYYY-MM-DD); omitted = open end. */
  from?: string | null;
  to?: string | null;
  /** Free text matched against title and note (case- and diacritics-insensitive); under 2 characters it is ignored. */
  query?: string | null;
  /** Only hilly activities (`isHilly`); those without height data are left out. */
  hilly?: boolean;
}

/** Local-date range of a period ending on `today`: last 28 days, the calendar year of `today`, or everything. */
export function periodRange(period: JournalPeriod, today: string): { from: string | null; to: string | null } {
  if (!isIsoDate(today) || period === "all") return { from: null, to: null };
  if (period === "4weeks") return { from: addDays(today, -27), to: today };
  return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

/** Rows matching the sports, the inclusive date range, the text query and the terrain; order is kept. */
export function filterActivities<T extends ClimbRow & { sport?: ActivitySport; local_date: string; title?: string | null; notes?: string | null }>(rows: readonly T[], filter: ActivityFilter): T[] {
  const sports = filter.sports && filter.sports.length > 0 ? new Set<ActivitySport>(filter.sports) : null;
  const { from, to } = filter;
  const query = journalQuery(filter.query);
  return rows.filter((r) => {
    if (sports && !sports.has(r.sport ?? "run")) return false;
    if (from && r.local_date < from) return false;
    if (to && r.local_date > to) return false;
    if (query && !normalizeSearchText(`${r.title ?? ""} ${r.notes ?? ""}`).includes(query)) return false;
    if (filter.hilly && !isHilly(r)) return false;
    return true;
  });
}

/** Sports present in `rows`, in the fixed display order, so chips are offered only for what exists. */
export function sportsInRows(rows: readonly { sport?: ActivitySport }[]): ActivitySport[] {
  const order: ActivitySport[] = ["run", "trail_run", "treadmill", "walk", "hike", "ride", "swim", "strength", "other"];
  const present = new Set(rows.map((r) => r.sport ?? "run"));
  return order.filter((s) => present.has(s));
}
