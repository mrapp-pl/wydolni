// Podsumowanie „co skąd zaimportowano” dla ekranu Połączenia: z istniejącego pola `source` i `created_at` wierszy.
// Czysta logika, tylko własne dane użytkownika; źródło Strava jest pomijane (nie pokazujemy go jako importu).
import { warsawLocalDate } from "./activity-model";

// `polar` is derived, not stored: Polar Flow summaries are saved with the `health` source and `external_id` `polar:…`.
export type ImportSourceKey = "fit" | "gpx" | "garmin" | "health" | "polar";

export interface ImportSourceCounts {
  workouts: number;
  sleepNights: number;
  restingHr: number;
  hrv: number;
  weight: number;
}

export interface ImportSourceSummary extends ImportSourceCounts {
  source: ImportSourceKey;
  /** Najpóźniejszy `created_at` (ISO) wśród wierszy tego źródła. */
  lastImportAt: string;
}

export interface WellnessSourceRow {
  source: string;
  created_at: string;
  sleep_minutes?: number | null;
  resting_hr?: number | null;
  hrv_ms?: number | null;
  weight_kg?: number | null;
}

export interface ActivitySourceRow {
  source: string;
  created_at: string;
  external_id?: string | null;
}

const KEYS: readonly ImportSourceKey[] = ["garmin", "health", "polar", "fit", "gpx"];

/** Summary key of an activity row: Polar imports (`external_id` `polar:…`) get their own line. */
const activityKey = (a: ActivitySourceRow): string => (a.external_id?.startsWith("polar:") ? "polar" : a.source);
const isKey = (s: string): s is ImportSourceKey => (KEYS as readonly string[]).includes(s);
const has = (v: number | null | undefined) => v !== null && v !== undefined && Number.isFinite(v);

/** Jedna pozycja na źródło, które ma jakiekolwiek wiersze; kolejność: Garmin, Zdrowie, Polar, FIT, GPX. Brak danych → []. */
export function summarizeImportSources(wellness: readonly WellnessSourceRow[], activities: readonly ActivitySourceRow[]): ImportSourceSummary[] {
  const map = new Map<ImportSourceKey, ImportSourceSummary>();
  const entry = (source: ImportSourceKey, at: string) => {
    let e = map.get(source);
    if (!e) {
      e = { source, lastImportAt: at, workouts: 0, sleepNights: 0, restingHr: 0, hrv: 0, weight: 0 };
      map.set(source, e);
    }
    if (at > e.lastImportAt) e.lastImportAt = at;
    return e;
  };
  for (const a of activities) {
    const key = activityKey(a);
    if (!isKey(key)) continue;
    entry(key, a.created_at).workouts += 1;
  }
  for (const w of wellness) {
    if (!isKey(w.source)) continue;
    const e = entry(w.source, w.created_at);
    if (has(w.sleep_minutes)) e.sleepNights += 1;
    if (has(w.resting_hr)) e.restingHr += 1;
    if (has(w.hrv_ms)) e.hrv += 1;
    if (has(w.weight_kg)) e.weight += 1;
  }
  return KEYS.flatMap((k) => map.get(k) ?? []);
}

const COUNT_IDS = ["workouts", "sleepNights", "restingHr", "hrv", "weight"] as const satisfies readonly (keyof ImportSourceCounts)[];

/** What a source really brought, in display order; kinds with nothing are left out (a workout file has no sleep to count). */
export function importCounts(counts: ImportSourceCounts): { id: keyof ImportSourceCounts; count: number }[] {
  return COUNT_IDS.filter((id) => counts[id] > 0).map((id) => ({ id, count: counts[id] }));
}

export type ImportFreshness = "fresh" | "stale" | "never";

/** Days after which a manual import is considered "older than 14 days" (the hint appears from day 15 on). */
export const IMPORT_STALE_AFTER_DAYS = 14;

const dayNumber = (isoDate: string): number => {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Math.round(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1) / 86_400_000);
};

export interface ImportFreshnessResult {
  source: ImportSourceKey;
  status: ImportFreshness;
  /** Whole Europe/Warsaw calendar days since the last import; 0 for a future timestamp; null when never imported. */
  daysAgo: number | null;
}

/**
 * Calm per-source status from the last-import timestamps. `now` is an ISO instant; days are counted between
 * Europe/Warsaw calendar dates. Only sources that have a summary entry are reported (never-used sources stay hidden by the caller).
 * A timestamp in the future counts as fresh (0 days).
 */
export function importFreshness(summaries: readonly ImportSourceSummary[], now: string): ImportFreshnessResult[] {
  const today = dayNumber(warsawLocalDate(now));
  return summaries.map((s) => {
    if (!Number.isFinite(Date.parse(s.lastImportAt))) return { source: s.source, status: "never" as const, daysAgo: null };
    const daysAgo = Math.max(0, today - dayNumber(warsawLocalDate(s.lastImportAt)));
    return { source: s.source, status: daysAgo > IMPORT_STALE_AFTER_DAYS ? ("stale" as const) : ("fresh" as const), daysAgo };
  });
}
