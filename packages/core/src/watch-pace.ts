// Tempo „na zegarku”: zegarek GPS zwykle pokazuje trochę więcej niż oficjalny dystans (zakręty, zygzaki, tor
// ruchu), więc tempo na zegarku jest szybsze niż oficjalne. Znając nadwyżkę (z poprzedniego startu albo wpisaną
// w %), liczymy, jakie tempo ma pokazywać zegarek, żeby trafić w czas celu. Czysta arytmetyka.

export const WATCH_RANGE = {
  distanceKm: { min: 0.1, max: 1000 },
  /** dopuszczalna nadwyżka zegarka względem oficjalnego dystansu [%] */
  overshootPct: { min: 0, max: 5 },
} as const;

export interface WatchPaceResult {
  /** oficjalne tempo celu [s/km] (cel ÷ dystans oficjalny) */
  officialPaceSPerKm: number;
  /** tempo, jakie ma pokazywać zegarek [s/km] (cel ÷ dystans na zegarku) */
  watchPaceSPerKm: number;
  /** dystans, jaki zegarek pokaże na mecie [km], zaokrąglony do 0,01 */
  watchDistanceKm: number;
  /** nadwyżka zegarka [%], zaokrąglona do 0,1 */
  overshootPct: number;
}

/** Nadwyżka zegarka [%] z oficjalnego dystansu i dystansu zmierzonego zegarkiem (np. z poprzedniego startu).
 *  null dla dystansów poza zakresem albo gdy zegarek pokazał mniej niż oficjalnie / ponad 5% więcej. */
export function watchOvershootPct(officialKm: number, watchKm: number): number | null {
  const r = WATCH_RANGE.distanceKm;
  if (!Number.isFinite(officialKm) || officialKm < r.min || officialKm > r.max) return null;
  if (!Number.isFinite(watchKm) || watchKm < officialKm) return null;
  const pct = (watchKm / officialKm - 1) * 100;
  return pct <= WATCH_RANGE.overshootPct.max ? pct : null;
}

/** Tempo na zegarku dla czasu celu. `overshootPct` 0–5 (wartość z `watchOvershootPct` lub wpisana). null poza zakresem. */
export function watchPace(officialKm: number, goalSeconds: number, overshootPct: number): WatchPaceResult | null {
  const r = WATCH_RANGE.distanceKm;
  if (!Number.isFinite(officialKm) || officialKm < r.min || officialKm > r.max) return null;
  if (!Number.isFinite(goalSeconds) || goalSeconds <= 0) return null;
  const o = WATCH_RANGE.overshootPct;
  if (!Number.isFinite(overshootPct) || overshootPct < o.min || overshootPct > o.max) return null;
  const watchKm = officialKm * (1 + overshootPct / 100);
  return {
    officialPaceSPerKm: goalSeconds / officialKm,
    watchPaceSPerKm: goalSeconds / watchKm,
    watchDistanceKm: Math.round(watchKm * 100) / 100,
    overshootPct: Math.round(overshootPct * 10) / 10,
  };
}

// --- Table for the watch-distance guide (/poradniki/dlaczego-zegarek-pokazuje-wiecej-km) ---

/** Official distances (km) in the guide table: 5 km, 10 km, half marathon, marathon. */
export const WATCH_TABLE_DISTANCES_KM = [5, 10, 21.0975, 42.195] as const;
/** Watch overshoot (%) columns of the guide table. */
export const WATCH_TABLE_OVERSHOOT_PCT = [0.5, 1, 2] as const;

export interface WatchDistanceRow {
  officialKm: number;
  /** distance the watch shows at the finish [km, 0.01], same order as WATCH_TABLE_OVERSHOOT_PCT */
  watchKm: number[];
}

/** What a watch shows at the finish for each official distance and overshoot, from `watchPace`. */
export function watchDistanceTable(): WatchDistanceRow[] {
  return WATCH_TABLE_DISTANCES_KM.map((officialKm) => ({
    officialKm,
    watchKm: WATCH_TABLE_OVERSHOOT_PCT.map((pct) => watchPace(officialKm, 1, pct)?.watchDistanceKm ?? NaN),
  }));
}
