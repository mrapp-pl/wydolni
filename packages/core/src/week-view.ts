// Week view rows: one row per day with planned vs done kilometres, today flag and the week total.
// Pure data shaping; labels (Polish text) are built by the caller.

import { weekDates } from "./calendar";
import { round1 } from "./round";

/** A planned session of a day, already named by the caller (the same names as on the plan screen). */
export interface WeekViewSession {
  name: string;
  /** catalogue code, e.g. "P1"; null for a race or an own workout */
  code: string | null;
  race: boolean;
}

/** A strength session with a date ("A", "B", …). */
export interface WeekViewStrength {
  label: string;
  done: boolean;
}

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
  sessions: WeekViewSession[];
  strength: WeekViewStrength[];
  /** nothing planned and nothing done */
  free: boolean;
}

export interface WeekView {
  days: WeekViewDay[];
  plannedKm: number;
  doneKm: number;
  /** true when no day has a plan, a strength session or a run */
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
  sessions?: readonly (WeekViewSession & { date: string })[];
  strength?: readonly (WeekViewStrength & { date: string })[];
}

function sumByDate(items: { date: string; km: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const { date, km } of items) {
    if (!Number.isFinite(km) || km <= 0) continue;
    map.set(date, (map.get(date) ?? 0) + km);
  }
  return map;
}

export function weekView({ date, today, planned, done, loggedDates = [], trainedDates = [], sessions = [], strength = [] }: WeekViewInput): WeekView {
  const plannedBy = sumByDate(planned);
  const doneBy = sumByDate(done);
  const logged = new Set(loggedDates);
  const trained = new Set(trainedDates);
  const days = weekDates(date).map((d) => {
    const plannedKm = round1(plannedBy.get(d) ?? 0);
    const doneKm = round1(doneBy.get(d) ?? 0);
    const daySessions = sessions.filter((s) => s.date === d).map(({ name, code, race }) => ({ name, code, race }));
    const dayStrength = strength.filter((s) => s.date === d).map(({ label, done }) => ({ label, done }));
    const free = plannedKm === 0 && doneKm === 0 && daySessions.length === 0 && dayStrength.length === 0 && !trained.has(d);
    return { date: d, plannedKm, doneKm, isToday: d === today, missed: plannedKm > 0 && doneKm === 0 && d < today, mealsLogged: logged.has(d), trained: trained.has(d), sessions: daySessions, strength: dayStrength, free };
  });
  return {
    days,
    plannedKm: round1(days.reduce((s, d) => s + d.plannedKm, 0)),
    doneKm: round1(days.reduce((s, d) => s + d.doneKm, 0)),
    empty: days.every((d) => d.plannedKm === 0 && d.doneKm === 0 && d.sessions.length === 0 && d.strength.length === 0),
  };
}
