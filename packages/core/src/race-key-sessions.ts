// "Key sessions before the start" (#2421): how long ago the last long run and the last hard session were, next to where
// the plan puts its last ones. Only the user's own log and plan; no verdict, no forecast. "Long" and "hard" are the same
// rules as everywhere else (`isLongSession` / `isHardSession`, `dayKindFromPlan`).

import type { ActivitySport } from "./activity-model";
import { addDays, daysBetween, isIsoDate } from "./calendar";
import { dayKindFromPlan, type PlanDayEntry } from "./meals";
import { isHardSession, isLongSession } from "./recovery-meal";

/** How far back the log is read (days, today included). */
export const KEY_SESSION_WINDOW_DAYS = 56;
/** The card shows only this close to the start: earlier the answer changes nothing. */
export const KEY_SESSION_SHOW_DAYS = 84;

export interface KeySessionRun {
  /** local day YYYY-MM-DD */
  date: string;
  distanceKm: number;
  durationS: number;
  rpe?: number | null;
  sport?: ActivitySport;
  source?: string | null;
}

export type KeySessionPlanDay = PlanDayEntry & { day: string };

export interface KeySession {
  date: string;
  daysAgo: number;
  distanceKm: number;
}

export interface PlannedKeySession {
  date: string;
  daysBeforeRace: number;
}

export interface KeySessionLine {
  /** latest one in the log within the window; null = none logged */
  last: KeySession | null;
  /** the plan's last one before the start; null = the plan has none (or there is no plan) */
  planned: PlannedKeySession | null;
}

export interface RaceKeySessions {
  long: KeySessionLine;
  hard: KeySessionLine;
}

const RUN_SPORTS: readonly ActivitySport[] = ["run", "trail_run", "treadmill"];

/** Null when the start has passed, is further than `KEY_SESSION_SHOW_DAYS`, or neither log nor plan has anything to say. */
export function raceKeySessions(input: {
  raceDate: string;
  today: string;
  runs: readonly KeySessionRun[];
  planDays?: readonly KeySessionPlanDay[];
}): RaceKeySessions | null {
  const { raceDate, today } = input;
  if (!isIsoDate(raceDate) || !isIsoDate(today)) return null;
  const until = daysBetween(today, raceDate);
  if (until <= 0 || until > KEY_SESSION_SHOW_DAYS) return null;

  const planByDay = new Map<string, KeySessionPlanDay[]>();
  for (const d of input.planDays ?? []) planByDay.set(d.day, [...(planByDay.get(d.day) ?? []), d]);
  const planKind = new Map([...planByDay].map(([day, entries]) => [day, dayKindFromPlan(entries)]));

  const from = addDays(today, -(KEY_SESSION_WINDOW_DAYS - 1));
  // Latest day first; on one day the longest run is the one to show.
  const runs = input.runs
    .filter((r) => isIsoDate(r.date) && r.date >= from && r.date <= today)
    .filter((r) => r.source !== "strava" && (!r.sport || RUN_SPORTS.includes(r.sport)) && r.distanceKm > 0 && r.durationS > 0)
    .sort((a, b) => b.date.localeCompare(a.date) || b.distanceKm - a.distanceKm);
  const session = (r: KeySessionRun) => ({ durationMin: r.durationS / 60, distanceKm: r.distanceKm, rpe: r.rpe });
  const logged = (match: (r: KeySessionRun) => boolean): KeySession | null => {
    const r = runs.find(match);
    return r ? { date: r.date, daysAgo: daysBetween(r.date, today), distanceKm: r.distanceKm } : null;
  };
  const planned = (kind: "long" | "quality"): PlannedKeySession | null => {
    const date = [...planKind]
      .filter(([day, k]) => k === kind && day < raceDate)
      .map(([day]) => day)
      .sort()
      .at(-1);
    return date ? { date, daysBeforeRace: daysBetween(date, raceDate) } : null;
  };

  const result: RaceKeySessions = {
    long: { last: logged((r) => isLongSession(session(r))), planned: planned("long") },
    // Effort from the journal, or a run logged on a day the plan had as a quality day.
    hard: {
      last: logged((r) => !isLongSession(session(r)) && (isHardSession(session(r)) || planKind.get(r.date) === "quality")),
      planned: planned("quality"),
    },
  };
  // Without any run in the window and without a plan there is nothing but "no data" twice.
  const empty = runs.length === 0 && !result.long.planned && !result.hard.planned;
  return empty ? null : result;
}
