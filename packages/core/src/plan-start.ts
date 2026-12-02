// Latest start of an example plan for a race date. Kept free of the plan generator so client code can import it cheaply.

import { addDays, isIsoDate, isoWeekday, startOfWeek } from "./calendar";

/** Monday of the last training week: for a Monday/Tuesday start it is the week before, otherwise the start's own week. */
export function raceWeekMonday(raceDate: string): string {
  return isoWeekday(raceDate) <= 2 ? addDays(startOfWeek(raceDate), -7) : startOfWeek(raceDate);
}

export interface PlanLength {
  slug: string;
  weeks: number;
}

export interface PlanStartInfo extends PlanLength {
  /** Monday of the plan's first week, so that the generator plans exactly `weeks` weeks before the race */
  firstMonday: string;
  /** whether `today` is early enough: the generator starts on the next Monday (today if it is a Monday) */
  fits: boolean;
}

/**
 * Latest start of each plan length for a race date (`YYYY-MM-DD`): the generator starts its block on the
 * next Monday and ends in the race week, so a plan of N weeks needs `firstMonday = raceWeekMonday - (N - 1) weeks`.
 * `null` for an invalid race date or a race that is not after `today`.
 */
export function planStartsForRace(raceDate: string, today: string, plans: readonly PlanLength[]): PlanStartInfo[] | null {
  if (!isIsoDate(raceDate) || !isIsoDate(today) || raceDate <= today) return null;
  const raceMonday = raceWeekMonday(raceDate);
  return plans.map((p) => {
    const firstMonday = addDays(raceMonday, -(p.weeks - 1) * 7);
    return { slug: p.slug, weeks: p.weeks, firstMonday, fits: today <= firstMonday };
  });
}
