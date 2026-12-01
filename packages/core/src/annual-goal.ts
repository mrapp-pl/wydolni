// „Cel roczny”: rozkład kilometrów na tygodnie i bieg, kamienie milowe, odchylenie od planu na dziś.
// Daty dnia to YYYY-MM-DD liczone lokalnie (./local-day), nigdy z toISOString().

import { addDays, daysBetween, isDay } from "./local-day";
import { round1, round2 } from "./round";

export interface AnnualGoalInput {
  goalKm: number;
  year: number;
  /** dzień rozpoczęcia (YYYY-MM-DD) w tym roku; domyślnie 1 stycznia */
  startDay?: string;
  /** „dziś” (YYYY-MM-DD, strefa aplikacji) */
  today: string;
  /** km przebiegnięte od startu celu */
  doneKm?: number;
  /** biegów w tygodniu (domyślnie 3) */
  runsPerWeek?: number;
}

export interface Milestone {
  /** 0.25, 0.5, 0.75, 1 */
  fraction: number;
  km: number;
  /** dzień, w którym plan równego tempa osiąga ten próg */
  day: string;
}

export type GoalStatus = "notStarted" | "ahead" | "onTrack" | "behind" | "done" | "over";

export interface AnnualGoalResult {
  totalDays: number;
  kmPerWeek: number;
  kmPerRun: number;
  kmPerDay: number;
  /** cel wymaga średnio >30 km dziennie — pokaż ostrzeżenie, nie ocenę */
  extreme: boolean;
  milestones: Milestone[];
  /** ile km powinno być na dziś w planie równego tempa */
  plannedKmToday: number;
  /** dodatnie = przed planem, ujemne = za planem */
  deltaKm: number;
  status: GoalStatus;
  remainingKm: number;
  remainingDays: number;
  /** tempo tygodniowe potrzebne do końca roku; null gdy rok się skończył */
  requiredKmPerWeek: number | null;
}


/** Plan rocznego celu kilometrów; null dla niepoprawnych danych. */
export function annualGoal(input: AnnualGoalInput): AnnualGoalResult | null {
  const { goalKm, year, today, doneKm = 0, runsPerWeek = 3 } = input;
  if (!Number.isFinite(goalKm) || goalKm <= 0) return null;
  if (!Number.isInteger(year) || year < 1900 || year > 2200) return null;
  if (!Number.isFinite(doneKm) || doneKm < 0) return null;
  if (!Number.isFinite(runsPerWeek) || runsPerWeek <= 0 || runsPerWeek > 14) return null;
  const startDay = input.startDay ?? `${year}-01-01`;
  const endDay = `${year}-12-31`;
  if (!isDay(startDay) || !isDay(today)) return null;
  if (daysBetween(startDay, endDay) < 0 || daysBetween(`${year}-01-01`, startDay) < 0) return null;

  const totalDays = daysBetween(startDay, endDay) + 1;
  const kmPerDay = goalKm / totalDays;
  const kmPerWeek = kmPerDay * 7;

  const milestones = [0.25, 0.5, 0.75, 1].map<Milestone>((fraction) => ({
    fraction,
    km: round1(goalKm * fraction),
    day: addDays(startDay, Math.max(0, Math.ceil(totalDays * fraction) - 1)),
  }));

  const elapsed = Math.min(totalDays, Math.max(0, daysBetween(startDay, today) + 1));
  const remainingDays = totalDays - elapsed;
  const planned = (goalKm * elapsed) / totalDays;
  const delta = doneKm - planned;
  const tolerance = Math.max(1, goalKm * 0.01);

  let status: GoalStatus;
  if (doneKm > goalKm) status = "over";
  else if (doneKm === goalKm) status = "done";
  else if (elapsed === 0) status = "notStarted";
  else if (delta > tolerance) status = "ahead";
  else if (delta < -tolerance) status = "behind";
  else status = "onTrack";

  const remainingKm = Math.max(0, goalKm - doneKm);
  return {
    totalDays,
    kmPerWeek: round1(kmPerWeek),
    kmPerRun: round1(kmPerWeek / runsPerWeek),
    kmPerDay: round2(kmPerDay),
    extreme: kmPerDay > 30,
    milestones,
    plannedKmToday: round1(planned),
    deltaKm: round1(delta),
    status,
    remainingKm: round1(remainingKm),
    remainingDays,
    requiredKmPerWeek: remainingDays > 0 ? round1(remainingKm / (remainingDays / 7)) : null,
  };
}

export interface GoalYearOptions {
  /** bieżący rok, następny i kolejny — rok z linku spoza listy też działa, to tylko podpowiedź */
  years: number[];
  /** od 1 grudnia planujemy już następny rok */
  defaultYear: number;
}

/** Lata do wyboru w kalkulatorze celu rocznego liczone z dzisiejszej daty (YYYY-MM-DD); null dla błędnej daty. */
export function goalYearOptions(today: string): GoalYearOptions | null {
  if (!isDay(today)) return null;
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  return { years: [year, year + 1, year + 2], defaultYear: month === 12 ? year + 1 : year };
}

export interface TeamShare {
  /** km na osobę w całym roku */
  perPersonKm: number;
  /** km na osobę na tydzień (przy równym podziale i `kmPerWeek` całej ekipy) */
  perPersonPerWeekKm: number;
}

/** Równy podział wspólnego celu na `members` osób (1–1000); null dla niepoprawnych danych lub gdy `members` < 2. */
export function teamShare(goalKm: number, kmPerWeek: number, members: number): TeamShare | null {
  if (!Number.isFinite(goalKm) || goalKm <= 0 || !Number.isFinite(kmPerWeek) || kmPerWeek < 0) return null;
  if (!Number.isInteger(members) || members < 2 || members > 1000) return null;
  return { perPersonKm: round1(goalKm / members), perPersonPerWeekKm: round1(kmPerWeek / members) };
}
