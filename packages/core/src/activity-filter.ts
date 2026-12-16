// Journal filter: by sport, by period, by text and hilly only (#2221). Pure, in-memory; the UI keeps the choice in component state.

import { climbPerKm, type ActivitySport } from "./activity-model";
import { addDays, isIsoDate } from "./calendar";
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
  /** Only hilly activities (#2221): at least `HILLY_MIN_CLIMB_PER_KM` metres of climb per km. Without elevation data → left out. */
  hilly?: boolean;
}

/** Climb per km (m/km, `climbPerKm`) from which an activity counts as hilly in the journal filter (#2221). */
export const HILLY_MIN_CLIMB_PER_KM = 15;

/** True when the activity climbs at least `HILLY_MIN_CLIMB_PER_KM` per km; false without distance or elevation data. */
export function isHilly(row: { elevation_gain_m?: number | null; distance_m?: number | null }): boolean {
  const perKm = climbPerKm(row.elevation_gain_m, row.distance_m);
  return perKm !== null && perKm >= HILLY_MIN_CLIMB_PER_KM;
}

/** The hilly filter in a journal link (#2221, #2230): `?teren=pagorkowate` on web (`/app/dziennik`) and as a route param on the phone. */
export const HILLY_URL_PARAM = "teren";
export const HILLY_URL_VALUE = "pagorkowate";

/** True when a query string (with or without "?") or a route-param value turns the hilly filter on. */
export function hillyFromSearch(search: string | string[] | null | undefined): boolean {
  if (Array.isArray(search)) return search.includes(HILLY_URL_VALUE);
  if (!search) return false;
  if (search === HILLY_URL_VALUE) return true;
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search).get(HILLY_URL_PARAM) === HILLY_URL_VALUE;
}

/** The query string with the hilly filter set or removed, other params kept: "?a=1&teren=pagorkowate", or "" when empty. */
export function searchWithHilly(search: string, on: boolean): string {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  if (on) params.set(HILLY_URL_PARAM, HILLY_URL_VALUE);
  else params.delete(HILLY_URL_PARAM);
  const out = params.toString();
  return out ? `?${out}` : "";
}

/** Local-date range of a period ending on `today`: last 28 days, the calendar year of `today`, or everything. */
export function periodRange(period: JournalPeriod, today: string): { from: string | null; to: string | null } {
  if (!isIsoDate(today) || period === "all") return { from: null, to: null };
  if (period === "4weeks") return { from: addDays(today, -27), to: today };
  return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

/** Rows matching the sports, the inclusive date range and the text query; order is kept. */
export function filterActivities<
  T extends { sport?: ActivitySport; local_date: string; title?: string | null; notes?: string | null; elevation_gain_m?: number | null; distance_m?: number | null },
>(rows: readonly T[], filter: ActivityFilter): T[] {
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
