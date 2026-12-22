// „Twój rok”: podsumowanie roku z dziennika. Tylko dane treningowe (bez tętna, wagi i innych Danych o zdrowiu),
// bo wynik może trafić na obraz do udostępnienia. Dane ze Stravy są pomijane — nie wolno ich pokazywać innym.

import { addDays, startOfWeek } from "./calendar";
import { personalRecords, type PersonalRecords, type RecordActivity } from "./records";
import { round1 } from "./round";

export interface YearActivity {
  date: string;
  /** czy to bieg (bieg, bieżnia, trail) — km liczymy tylko z biegów */
  run: boolean;
  distanceKm: number;
  durationS: number;
  elevationGainM: number | null;
  source: string;
  /** journal row id, only for linking inside the app (never drawn on the share image) */
  id?: string;
}

export interface YearReview {
  year: number;
  /** treningi (wszystkie sporty) */
  sessions: number;
  runs: number;
  runKm: number;
  /** godziny ruchu (wszystkie sporty) */
  hours: number;
  elevationM: number;
  activeDays: number;
  /** `id` (#2226) only for opening the run inside the app; null when the source row has no id */
  longestRun: { km: number; date: string; id: string | null } | null;
  /** the run with the most climbing that year (#2223); ties → the earlier one; null without elevation data */
  biggestClimb: { gainM: number; date: string; id: string | null } | null;
  /** miesiąc 1–12 z największą liczbą km biegu */
  bestMonth: { month: number; km: number } | null;
  monthlyKm: number[];
  /** najdłuższa seria kolejnych tygodni z co najmniej jednym biegiem */
  longestWeekStreak: number;
  /** przewyższenie rok wcześniej (wszystkie sporty, jak `elevationM`); null = tamten rok nie ma danych o przewyższeniu (#2246) */
  previousElevationM: number | null;
  /** km biegu rok wcześniej (porównanie); null = brak danych z poprzedniego roku */
  previousRunKm: number | null;
  /** km biegu miesiąc po miesiącu rok wcześniej; null = brak biegów w poprzednim roku */
  previousMonthlyKm: number[] | null;
}

/** Dane ze Stravy nigdy nie trafiają do podsumowań, które można pokazać innym. */
export const shareable = (a: Pick<YearActivity, "source">) => a.source !== "strava";

/** Metry w górę aktywności; brak danych albo śmieci = 0. */
const climbOf = (a: YearActivity) => (a.elevationGainM !== null && Number.isFinite(a.elevationGainM) ? Math.max(0, a.elevationGainM) : 0);
const totalClimb = (list: readonly YearActivity[]) => Math.round(list.reduce((s, a) => s + climbOf(a), 0));

export function yearReview(activities: readonly YearActivity[], year: number): YearReview {
  const prefix = String(year);
  const all = activities.filter(shareable);
  const inYear = all.filter((a) => a.date.startsWith(prefix));
  const runs = inYear.filter((a) => a.run && a.distanceKm > 0);
  const monthlyKm = Array.from({ length: 12 }, () => 0);
  for (const r of runs) monthlyKm[Number(r.date.slice(5, 7)) - 1]! += r.distanceKm;
  const longest = runs.reduce<YearActivity | null>((best, r) => (best === null || r.distanceKm > best.distanceKm ? r : best), null);
  const climb = runs.reduce<YearActivity | null>((best, r) => {
    const gain = climbOf(r);
    if (gain === 0) return best;
    if (best === null || gain > climbOf(best) || (gain === climbOf(best) && r.date < best.date)) return r;
    return best;
  }, null);
  const bestIdx = monthlyKm.reduce((best, km, i) => (km > monthlyKm[best]! ? i : best), 0);

  // Seria tygodni: kolejne poniedziałki z biegiem (tydzień przechodzący przez Nowy Rok liczy się, jeśli bieg był w tym roku).
  const weeks = [...new Set(runs.map((r) => startOfWeek(r.date)))].sort();
  let longestStreak = 0;
  let current = 0;
  let prev: string | null = null;
  for (const w of weeks) {
    current = prev !== null && addDays(prev, 7) === w ? current + 1 : 1;
    longestStreak = Math.max(longestStreak, current);
    prev = w;
  }

  const previous = all.filter((a) => a.date.startsWith(String(year - 1)) && a.run);
  const previousMonthly = Array.from({ length: 12 }, () => 0);
  for (const r of previous) previousMonthly[Number(r.date.slice(5, 7)) - 1]! += Math.max(0, r.distanceKm);
  return {
    year,
    sessions: inYear.length,
    runs: runs.length,
    runKm: round1(runs.reduce((s, r) => s + r.distanceKm, 0)),
    hours: round1(inYear.reduce((s, a) => s + Math.max(0, a.durationS), 0) / 3600),
    elevationM: totalClimb(inYear),
    activeDays: new Set(inYear.map((a) => a.date)).size,
    longestRun: longest ? { km: round1(longest.distanceKm), date: longest.date, id: longest.id ?? null } : null,
    biggestClimb: climb ? { gainM: Math.round(climbOf(climb)), date: climb.date, id: climb.id ?? null } : null,
    bestMonth: runs.length > 0 ? { month: bestIdx + 1, km: round1(monthlyKm[bestIdx]!) } : null,
    monthlyKm: monthlyKm.map(round1),
    longestWeekStreak: longestStreak,
    previousElevationM: totalClimb(all.filter((a) => a.date.startsWith(String(year - 1)))) || null,
    previousRunKm: previous.length > 0 ? round1(previous.reduce((s, r) => s + r.distanceKm, 0)) : null,
    previousMonthlyKm: previous.length > 0 ? previousMonthly.map(round1) : null,
  };
}

/** Lata z jakimkolwiek treningiem (od najnowszego) — do wyboru roku. */
export function reviewYears(activities: readonly Pick<YearActivity, "date" | "source">[]): number[] {
  return [...new Set(activities.filter(shareable).map((a) => Number(a.date.slice(0, 4))))].sort((a, b) => b - a);
}

/** Domyślny rok: w styczniu poprzedni (świeże podsumowanie), w pozostałych miesiącach bieżący. */
export function defaultReviewYear(today: string): number {
  const year = Number(today.slice(0, 4));
  return today.slice(5, 7) === "01" ? year - 1 : year;
}

/**
 * Rekordy życiowe ustanowione w danym roku (najszybszy bieg na 1/5/10/HM/maraton, najdłuższy, najlepszy tydzień)
 * liczone tylko z aktywności tego roku — przez `personalRecords` (bez Stravy, tolerancje dystansów bez zmian).
 */
export function yearRecords(activities: readonly RecordActivity[], year: number): PersonalRecords {
  const prefix = `${year}-`;
  return personalRecords(activities.filter((a) => a.local_date.startsWith(prefix)));
}

/**
 * Review year to promote on Today: only in December and January, and only when that year has at least one
 * shareable run. Returns the year, or null when the "Your year" link should stay hidden.
 */
export function yearPromoYear(today: string, activities: readonly YearActivity[]): number | null {
  const month = today.slice(5, 7);
  if (month !== "12" && month !== "01") return null;
  const year = defaultReviewYear(today);
  return yearReview(activities, year).runs > 0 ? year : null;
}
