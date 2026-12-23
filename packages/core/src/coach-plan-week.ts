// The coach's view of an athlete's running plan, week by week: what is planned and done, which days are free, and what
// "copy this week to the next one" would add. Pure functions, no I/O; nothing here ever replaces an existing session.

import { addDays, startOfWeek, weekDates } from "./calendar";
import type { CoachPlanDay } from "./workout-form";

export interface CoachWeekDay extends Pick<CoachPlanDay, "race" | "athleteNote"> {
  id: string;
  day: string;
  km: number;
}

export interface CoachPlanWeek<D> {
  /** Monday and Sunday, YYYY-MM-DD. */
  start: string;
  end: string;
  days: D[];
  /** Planned distance of the week; race days included, sessions with time only add nothing. */
  plannedKm: number;
  /** Days of this week, from today on, without any session. */
  freeDays: string[];
}

const byDay = <D extends { day: string }>(a: D, b: D) => a.day.localeCompare(b.day);

/** Weeks from the one with `from` to the one with `to`, each with its days (order of one day's sessions kept), also the empty ones. */
export function coachPlanWeeks<D extends CoachWeekDay>(days: readonly D[], range: { from: string; to: string; today: string }): CoachPlanWeek<D>[] {
  const weeks: CoachPlanWeek<D>[] = [];
  for (let start = startOfWeek(range.from); start <= range.to; start = addDays(start, 7)) {
    const end = addDays(start, 6);
    const own = days.filter((d) => d.day >= start && d.day <= end).sort(byDay);
    const taken = new Set(own.map((d) => d.day));
    weeks.push({
      start,
      end,
      days: own,
      plannedKm: own.reduce((sum, d) => sum + d.km, 0),
      freeDays: weekDates(start).filter((date) => date >= range.today && !taken.has(date)),
    });
  }
  return weeks;
}

/** First day after `after` (and not before `today`) without a session; looks four weeks ahead, then gives the next day. */
export function nextFreeDay(days: readonly { day: string }[], after: string, today: string): string {
  const taken = new Set(days.map((d) => d.day));
  const first = after < today ? today : addDays(after, 1);
  for (let i = 0; i < 28; i++) {
    const date = addDays(first, i);
    if (!taken.has(date)) return date;
  }
  return first;
}

/** Where a copy of one session is offered: the same weekday a week later, moved on when that day is in the past or taken. */
export function sessionCopyDay(days: readonly { day: string }[], day: string, today: string): string {
  const target = addDays(day, 7);
  return target >= today && !days.some((d) => d.day === target) ? target : nextFreeDay(days, addDays(target, -1), today);
}

export interface WeekCopy<D> {
  /** Sessions to add, each with its new date. */
  copies: { source: D; day: string }[];
  /** Sessions left out because their day in the next week is taken or already past. */
  skipped: number;
}

/**
 * The week with `date` copied to the next one: every session on the same weekday, races never (they belong to the
 * athlete's race list). A day that already has a session or has passed is left alone, so a second copy adds nothing.
 */
export function copyWeekForward<D extends CoachWeekDay>(days: readonly D[], date: string, today: string): WeekCopy<D> {
  const start = startOfWeek(date);
  const end = addDays(start, 6);
  const taken = new Set(days.map((d) => d.day));
  const sources = days.filter((d) => d.day >= start && d.day <= end && !d.race).sort(byDay);
  const copies = sources.map((source) => ({ source, day: addDays(source.day, 7) })).filter((c) => c.day >= today && !taken.has(c.day));
  return { copies, skipped: sources.length - copies.length };
}

export interface SessionRun {
  id: string;
  day: string;
  km: number;
  /** The planned session the athlete linked this run to. */
  sessionId: string | null;
}

/**
 * What was run for each planned session: the runs linked to it, also from another day; without such a link, the runs of
 * its day that belong to no other session. `runId` = the longest one, where the coach reads how it went.
 */
export function runsOfSessions(sessions: readonly { id: string; day: string }[], runs: readonly SessionRun[]): Map<string, { km: number; runId: string }> {
  const known = new Set(sessions.map((s) => s.id));
  const out = new Map<string, { km: number; runId: string }>();
  for (const { id, day } of sessions) {
    const linked = runs.filter((r) => r.sessionId === id);
    const own = linked.length > 0 ? linked : runs.filter((r) => r.day === day && (r.sessionId === null || !known.has(r.sessionId)));
    const longest = own.reduce<SessionRun | null>((best, r) => (best && best.km >= r.km ? best : r), null);
    if (longest) out.set(id, { km: own.reduce((sum, r) => sum + r.km, 0), runId: longest.id });
  }
  return out;
}
