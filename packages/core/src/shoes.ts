// Buty: przebieg = przebieg początkowy + suma aktywności z przypisanym butem; stan zużycia względem limitu.
// Odległości w metrach (jak w bazie), progi w km. Buty zwykle wymienia się po 600–700 km.

import { climbPerKm } from "./activity-model";
import { addDays, isIsoDate } from "./calendar";
import { getUnit } from "./catalog";

export const SHOE_DEFAULTS = {
  /** domyślny limit przebiegu (km) — jak `shoes.limit_distance_m` w bazie */
  limitKm: 650,
  /** ostrzeżenie „wkrótce do wymiany” na tyle km przed limitem (650 → od 600 km) */
  warnBeforeLimitKm: 50,
  /** typowy zakres wymiany (do opisu w UI) */
  typicalRangeKm: { min: 600, max: 700 },
} as const;

export interface ShoeLike {
  id: string;
  initial_distance_m: number;
  limit_distance_m: number;
  status: "active" | "retired";
}

export interface ShoeActivity {
  shoe_id: string | null;
  distance_m: number | null;
  /** przewyższenie (m), gdy znane — do średniej m/km pary (#2220) */
  elevation_gain_m?: number | null;
}

/** Średnie m w górę na km pary liczymy od tylu treningów z przewyższeniem (#2220). */
export const SHOE_CLIMB_MIN_RUNS = 3;

export type ShoeWear = "ok" | "soon" | "replace" | "retired";

/** Suma dystansu aktywności (m) per but. */
export function activityDistanceByShoe(activities: ShoeActivity[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const a of activities) {
    if (!a.shoe_id || !(a.distance_m && a.distance_m > 0)) continue;
    totals.set(a.shoe_id, (totals.get(a.shoe_id) ?? 0) + a.distance_m);
  }
  return totals;
}

/** Stan buta wg przebiegu i limitu. */
export function shoeWear(distanceM: number, limitM: number, status: ShoeLike["status"] = "active"): ShoeWear {
  if (status === "retired") return "retired";
  const limit = limitM > 0 ? limitM : SHOE_DEFAULTS.limitKm * 1000;
  if (distanceM >= limit) return "replace";
  if (distanceM >= limit - SHOE_DEFAULTS.warnBeforeLimitKm * 1000) return "soon";
  return "ok";
}

export interface ShoeSummary {
  distanceM: number;
  /** część przebiegu z aktywności w dzienniku */
  activityDistanceM: number;
  remainingM: number;
  /** przebieg / limit (0…, może przekroczyć 1) */
  progress: number;
  wear: ShoeWear;
  /** średnio m w górę na km z treningów w tej parze, które mają przewyższenie (#2220); null przy zbyt małej liczbie */
  climbPerKm: number | null;
}

export function shoeSummary(shoe: ShoeLike, activityDistanceM = 0): ShoeSummary {
  const nonNegative = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const activity = nonNegative(activityDistanceM);
  const distanceM = nonNegative(shoe.initial_distance_m) + activity;
  const limit = shoe.limit_distance_m > 0 ? shoe.limit_distance_m : SHOE_DEFAULTS.limitKm * 1000;
  return {
    distanceM,
    activityDistanceM: activity,
    remainingM: Math.max(0, limit - distanceM),
    progress: distanceM / limit,
    wear: shoeWear(distanceM, limit, shoe.status),
    climbPerKm: null,
  };
}

/** Średnia m/km na parę: suma przewyższeń / suma km treningów z obiema wartościami (przez `climbPerKm` → `routeGrade`). */
export function climbPerKmByShoe(activities: readonly ShoeActivity[]): Map<string, number> {
  const sums = new Map<string, { gain: number; distM: number; runs: number }>();
  for (const a of activities) {
    if (!a.shoe_id || climbPerKm(a.elevation_gain_m, a.distance_m) === null) continue;
    const s = sums.get(a.shoe_id) ?? { gain: 0, distM: 0, runs: 0 };
    sums.set(a.shoe_id, { gain: s.gain + (a.elevation_gain_m as number), distM: s.distM + (a.distance_m as number), runs: s.runs + 1 });
  }
  const out = new Map<string, number>();
  for (const [id, s] of sums) {
    const perKm = s.runs >= SHOE_CLIMB_MIN_RUNS ? climbPerKm(s.gain, s.distM) : null;
    if (perKm !== null) out.set(id, perKm);
  }
  return out;
}

/** Podsumowanie wszystkich butów naraz (jedno przejście po aktywnościach). */
export function summarizeShoes<T extends ShoeLike>(shoes: T[], activities: ShoeActivity[] = []): (T & { summary: ShoeSummary })[] {
  const byShoe = activityDistanceByShoe(activities);
  const climb = climbPerKmByShoe(activities);
  return shoes.map((s) => ({ ...s, summary: { ...shoeSummary(s, byShoe.get(s.id) ?? 0), climbPerKm: climb.get(s.id) ?? null } }));
}

/** Aktywność z dziennika potrzebna do podpowiedzi butów. */
export interface ShoeHistoryActivity {
  id?: string;
  shoe_id: string | null;
  sport: string;
  started_at: string;
  /** kod jednostki katalogu (np. „D1”), jeśli trening go ma */
  catalog_unit_code?: string | null;
}

/** Typ treningu do podpowiedzi butów: kategoria jednostki katalogu (np. „D”), a bez niej sport. */
function categoryOf(code: string | null | undefined): string | null {
  return code ? (getUnit(code.toUpperCase())?.category ?? null) : null;
}

/**
 * Domyślna para butów dla nowego treningu: ostatnio użyta (po `started_at`) aktywna para przy tym samym typie
 * treningu — najpierw ta sama kategoria jednostki katalogu (gdy trening ją ma), potem ten sam sport. Brak
 * dopasowania → null (biegacz wybiera sam). Wycofane pary nie są podpowiadane.
 * `excludeActivityId` — pomija sam trening (np. świeżo zaimportowany), żeby nie podpowiadał sam sobie.
 */
export function defaultShoeId(
  history: ShoeHistoryActivity[],
  training: { sport: string; catalog_unit_code?: string | null },
  activeShoeIds: Iterable<string>,
  excludeActivityId?: string,
): string | null {
  const active = new Set(activeShoeIds);
  if (!active.size) return null;
  const used = history
    .filter((a) => a.shoe_id && active.has(a.shoe_id) && (excludeActivityId === undefined || a.id !== excludeActivityId))
    .sort((a, b) => (a.started_at < b.started_at ? 1 : a.started_at > b.started_at ? -1 : 0));
  const category = categoryOf(training.catalog_unit_code);
  if (category) {
    const hit = used.find((a) => categoryOf(a.catalog_unit_code) === category);
    if (hit) return hit.shoe_id;
  }
  return used.find((a) => a.sport === training.sport)?.shoe_id ?? null;
}

export interface ShoeForecast {
  /** km do orientacyjnego limitu (0, gdy już osiągnięty) */
  remainingKm: number;
  /** po ilu tygodniach przy stałym kilometrażu (ułamek) */
  weeks: number;
  /** data osiągnięcia limitu `YYYY-MM-DD` (lokalnie, od `today`) */
  date: string;
  /** limit już osiągnięty */
  reached: boolean;
}

/** Prognoza dalej niż 10 lat jest bez sensu (i wypychała datę poza zakres) — zwracamy null. */
const FORECAST_MAX_WEEKS = 520;

/**
 * Orientacyjna prognoza „kiedy buty osiągną limit przebiegu”: bieżący przebieg i tygodniowy kilometraż → kiedy.
 * `today` to lokalna data `YYYY-MM-DD` (z `todayLocal`), nigdy `toISOString().slice(0, 10)`.
 * Limit jest tylko orientacyjny (zależy od buta, wagi, nawierzchni). Błędne wejście → null.
 */
export function shoeReplacementForecast(input: {
  currentKm: number;
  weeklyKm: number;
  today: string;
  limitKm?: number;
}): ShoeForecast | null {
  const { currentKm, weeklyKm, today } = input;
  const limitKm = input.limitKm ?? SHOE_DEFAULTS.limitKm;
  if (![currentKm, weeklyKm, limitKm].every(Number.isFinite)) return null;
  if (currentKm < 0 || !(weeklyKm > 0) || !(limitKm > 0) || !isIsoDate(today)) return null;
  const remainingKm = Math.max(0, limitKm - currentKm);
  const weeks = remainingKm / weeklyKm;
  if (weeks > FORECAST_MAX_WEEKS) return null;
  return { remainingKm, weeks, date: addDays(today, Math.ceil(weeks * 7 - 1e-9)), reached: remainingKm === 0 };
}
