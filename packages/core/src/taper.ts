// Taper: objętość tygodni przed startem liczona wstecz od startu (80 / 60 / 40% szczytu), intensywność zostaje.
// Czysta logika: bez dat, UI i danych zdrowotnych. Kształt tygodni sprawdza validateBlock z rules.ts.

import { addDays, daysBetween } from "./calendar";
import type { Level } from "./catalog";
import { type PlannedSession, type Violation, type WeekPlan, validateBlock } from "./rules";
import { round1 } from "./round";

/** Udział szczytowej objętości w kolejnych tygodniach taperu, od najwcześniejszego do tygodnia startu. */
export const TAPER_SHARES = [0.8, 0.6, 0.4] as const;

/** Dni biegowe w tygodniu taperu wg poziomu. */
const RUN_DAYS: Record<Level, number> = { A: 3, B: 4, C: 5 };
/** Udział długiego biegu w tygodniu taperu (reguła: maks. 30%). */
const LONG_SHARE = 0.25;

export interface TaperWeek {
  /** ile tygodni przed tygodniem startu (0 = tydzień startu) */
  weeksBeforeRace: number;
  /** udział szczytu (0,8 / 0,6 / 0,4) */
  share: number;
  km: number;
}

export interface TaperPlan {
  weeks: TaperWeek[];
  violations: Violation[];
}


/**
 * Taper od szczytu `peakKm` (km/tydz.) do startu za `weeksToRace` tygodni (liczone od tygodnia z pierwszym
 * taperowanym treningiem do tygodnia startu włącznie). Maks. 3 tygodnie: start za 2 tygodnie → 60%, 40%;
 * za 1 tydzień → 40%; za 0 lub mniej → pusta lista. Wejście nieskończone lub ujemne → pusty plan.
 */
export function taperPlan(peakKm: number, weeksToRace: number, level: Level): TaperPlan {
  if (!Number.isFinite(peakKm) || peakKm <= 0 || !Number.isFinite(weeksToRace)) return { weeks: [], violations: [] };
  const count = Math.min(TAPER_SHARES.length, Math.max(0, Math.floor(weeksToRace)));
  const shares = TAPER_SHARES.slice(TAPER_SHARES.length - count);
  const weeks: TaperWeek[] = shares.map((share, i) => ({
    weeksBeforeRace: count - 1 - i,
    share,
    km: round1(peakKm * share),
  }));

  const plans: WeekPlan[] = weeks.map((w) => ({ kind: "taper", sessions: taperSessions(w.km, level) }));
  return { weeks, violations: validateBlock(plans, { level }) };
}

/** Rozkład objętości tygodnia na dni: jeden długi bieg i reszta spokojnych (bez akcentów — intensywność nie rośnie). */
function taperSessions(km: number, level: Level): PlannedSession[] {
  const days = RUN_DAYS[level];
  const long = round1(km * LONG_SHARE);
  const easy = round1((km - long) / (days - 1));
  return Array.from({ length: days }, (_, i) => ({
    date: `d${i + 1}`,
    distanceKm: i === days - 1 ? round1(km - easy * (days - 1)) : easy,
    long: i === days - 1,
    quality: false,
  }));
}

/** Dzień planu potrzebny do podglądu taperu (podzbiór `BlockDay`). */
export interface TaperPlanDay {
  day: string;
  planned_distance_m: number | null;
  race_id: string | null;
}

export interface TaperPreviewWeek extends TaperWeek {
  /** km zaplanowane w tym tygodniu w bieżącym planie (bez dnia startu) */
  planKm: number;
}

export interface TaperPreview {
  /** szczytowy tydzień planu przed taperem (km) */
  peakKm: number;
  weeks: TaperPreviewWeek[];
  violations: Violation[];
}

/** Ile tygodni przed taperem szukamy szczytu objętości. */
const PEAK_LOOKBACK_WEEKS = 6;

/**
 * Podgląd „plan vs taper” dla startu: tygodnie liczone wstecz od dnia startu (tydzień 0 = 7 dni kończących się
 * w dniu startu). Szczyt = największa suma km tygodnia planu przed taperem. Null, gdy start jest bliżej niż 3 tygodnie,
 * minął albo w planie nie ma szczytu. Czysta propozycja — nic nie zapisuje.
 */
export function taperPreview(input: {
  raceDate: string;
  today: string;
  days: readonly TaperPlanDay[];
  level: Level;
}): TaperPreview | null {
  const toRace = daysBetween(input.today, input.raceDate);
  if (toRace < TAPER_SHARES.length * 7) return null;

  const weekKm = (k: number): number => {
    const to = addDays(input.raceDate, -7 * k);
    const from = addDays(to, -6);
    const m = input.days
      .filter((d) => d.day >= from && d.day <= to && d.race_id === null)
      .reduce((s, d) => s + (d.planned_distance_m ?? 0), 0);
    return round1(m / 1000);
  };

  let peakKm = 0;
  for (let k = TAPER_SHARES.length; k < TAPER_SHARES.length + PEAK_LOOKBACK_WEEKS; k++) peakKm = Math.max(peakKm, weekKm(k));
  if (peakKm <= 0) return null;

  const plan = taperPlan(peakKm, TAPER_SHARES.length, input.level);
  return {
    peakKm,
    violations: plan.violations,
    weeks: plan.weeks.map((w) => ({ ...w, planKm: weekKm(w.weeksBeforeRace) })),
  };
}

/**
 * Taper card gate shared by web and phone: only for the A-priority race that has not finished yet, and only while
 * the race is far enough away for a taper preview (see `taperPreview`). Anything else returns null (card hidden).
 */
export function raceTaperCard(input: {
  priority: string | null | undefined;
  finished: boolean;
  raceDate: string;
  today: string;
  days: readonly TaperPlanDay[];
  level: Level;
}): TaperPreview | null {
  if (input.priority !== "A" || input.finished) return null;
  return taperPreview({ raceDate: input.raceDate, today: input.today, days: input.days, level: input.level });
}

/** Typowa długość taperu wg dystansu (orientacyjnie, dla strony informacyjnej; zakresy w dniach, nie plan treningowy). */
export const TAPER_LENGTH_GUIDE = [
  { id: "10k", minDays: 3, maxDays: 7 },
  { id: "half", minDays: 7, maxDays: 14 },
  { id: "marathon", minDays: 14, maxDays: 21 },
] as const;
