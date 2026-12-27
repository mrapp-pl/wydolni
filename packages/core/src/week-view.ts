// Week view rows: one row per day with planned vs done kilometres, today flag and the week total.
// Pure data shaping; labels (Polish text) are built by the caller.

import { weekDates } from "./calendar";
import { round1 } from "./round";

export interface WeekViewDay {
  date: string;
  plannedKm: number;
  doneKm: number;
  isToday: boolean;
  /** planned and not yet done, date already past */
  missed: boolean;
  /** the day has at least one logged meal (false when `loggedDates` was not given) */
  mealsLogged: boolean;
  /** a finished training of any kind, also without running (false when `trainedDates` was not given) */
  trained: boolean;
}

export interface WeekView {
  days: WeekViewDay[];
  plannedKm: number;
  doneKm: number;
  /** true when no day has a plan or a run */
  empty: boolean;
}

export interface WeekViewInput {
  /** any date inside the week; the week runs Monday to Sunday */
  date: string;
  today: string;
  planned: { date: string; km: number }[];
  done: { date: string; km: number }[];
  /** dates (YYYY-MM-DD) that have at least one logged meal; leave out when nutrition is not in use */
  loggedDates?: readonly string[];
  /** dates with any finished training, e.g. a strength session: such a day is not a free day even without kilometres */
  trainedDates?: readonly string[];
}

function sumByDate(items: { date: string; km: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const { date, km } of items) {
    if (!Number.isFinite(km) || km <= 0) continue;
    map.set(date, (map.get(date) ?? 0) + km);
  }
  return map;
}

export function weekView({ date, today, planned, done, loggedDates = [], trainedDates = [] }: WeekViewInput): WeekView {
  const plannedBy = sumByDate(planned);
  const doneBy = sumByDate(done);
  const logged = new Set(loggedDates);
  const trained = new Set(trainedDates);
  const days = weekDates(date).map((d) => {
    const plannedKm = round1(plannedBy.get(d) ?? 0);
    const doneKm = round1(doneBy.get(d) ?? 0);
    return { date: d, plannedKm, doneKm, isToday: d === today, missed: plannedKm > 0 && doneKm === 0 && d < today, mealsLogged: logged.has(d), trained: trained.has(d) };
  });
  return {
    days,
    plannedKm: round1(days.reduce((s, d) => s + d.plannedKm, 0)),
    doneKm: round1(days.reduce((s, d) => s + d.doneKm, 0)),
    empty: days.every((d) => d.plannedKm === 0 && d.doneKm === 0),
  };
}
