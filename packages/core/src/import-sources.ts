// Podsumowanie „co skąd zaimportowano” dla ekranu Połączenia: z istniejącego pola `source` i `created_at` wierszy.
// Czysta logika, tylko własne dane użytkownika; źródło Strava jest pomijane (nie pokazujemy go jako importu).

export type ImportSourceKey = "fit" | "gpx" | "garmin" | "health";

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
}

const KEYS: readonly ImportSourceKey[] = ["garmin", "health", "fit", "gpx"];
const isKey = (s: string): s is ImportSourceKey => (KEYS as readonly string[]).includes(s);
const has = (v: number | null | undefined) => v !== null && v !== undefined && Number.isFinite(v);

/** Jedna pozycja na źródło, które ma jakiekolwiek wiersze; kolejność: Garmin, Zdrowie, FIT, GPX. Brak danych → []. */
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
    if (!isKey(a.source)) continue;
    entry(a.source, a.created_at).workouts += 1;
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
