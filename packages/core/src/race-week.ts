// Tydzień startu: lista logistyczna na 8 dni (−7…0) przed startem. Tylko organizacja (plan tempa, numer,
// dojazd, torba), bez objętości treningowej, żywienia i porad zdrowotnych. Daty „RRRR-MM-DD” przez helpery
// kalendarza (strefa Europe/Warsaw w todayLocal), bez toISOString. Import: `@wydolni/core/race-week`.

import { addDays, daysBetween, isIsoDate, isoWeekday } from "./calendar";

export type RaceWeekTask = "pacePlan" | "organizer" | "morning" | "kit" | "bib" | "meeting" | "bag" | "race";

/** Zadanie na każdy dzień od −7 do 0 (jedno na dzień). */
const TASKS: readonly RaceWeekTask[] = ["pacePlan", "organizer", "morning", "kit", "bib", "meeting", "bag", "race"];

export const RACE_WEEK_DAYS = TASKS.length;

export type RaceWeekDay = {
  /** 7 … 0 dni przed startem. */
  readonly daysBefore: number;
  /** „RRRR-MM-DD”. */
  readonly date: string;
  /** Dzień tygodnia ISO: 1 = poniedziałek … 7 = niedziela. */
  readonly weekday: number;
  readonly task: RaceWeekTask;
};

export type RaceWeekPlan = {
  readonly raceDate: string;
  /** Dni od `today` do startu; ujemne, gdy start już był. */
  readonly daysUntil: number;
  readonly days: readonly RaceWeekDay[];
};

/** Data startu z pola: „RRRR-MM-DD” albo „DD.MM.RRRR” (też z „/” i „-”); niepoprawna lub nieistniejąca → null. */
export function parseRaceDate(text: string): string | null {
  const s = text.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const pl = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s);
  const parts = iso ? [iso[1]!, iso[2]!, iso[3]!] : pl ? [pl[3]!, pl[2]!, pl[1]!] : null;
  if (!parts) return null;
  const date = `${parts[0]}-${parts[1]!.padStart(2, "0")}-${parts[2]!.padStart(2, "0")}`;
  return isIsoDate(date) ? date : null;
}

/** Plan 8 dni dla startu w dniu `raceDate`; `today` („RRRR-MM-DD”) tylko do `daysUntil`. Zła data → null. */
export function raceWeekPlan(raceDate: string, today: string): RaceWeekPlan | null {
  if (!isIsoDate(raceDate) || !isIsoDate(today)) return null;
  const days = TASKS.map((task, i): RaceWeekDay => {
    const daysBefore = RACE_WEEK_DAYS - 1 - i;
    const date = addDays(raceDate, -daysBefore);
    return { daysBefore, date, weekday: isoWeekday(date), task };
  });
  return { raceDate, daysUntil: daysBetween(today, raceDate), days };
}
