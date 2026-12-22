// Strength sessions per week for the 8-week table on Trends: how many dated sessions were planned and how many
// finished. "Done" is `sessionProgress(...).complete` (a partly logged session is not done). Sessions without a
// date are not in any week. Descriptive only — no judgement.

import { addDays, startOfWeek } from "./calendar";
import { weekExecutionSummary } from "./strength-execution";
import { sessionProgress, type SessionItem } from "./strength-session";

export interface StrengthWeekCount {
  /** dated sessions in the week (Mon–Sun) */
  planned: number;
  /** of those, every counted exercise done, skipped or substituted */
  done: number;
}

export interface DatedSession {
  /** local day `YYYY-MM-DD`, or null when the session has no date */
  plannedOn: string | null;
  items: readonly SessionItem[];
}

/**
 * One cell per week starting on `firstMonday` (oldest first), `weeks` cells. A week without a dated session is
 * `null` (shown as "—"), never `0/0`.
 */
export function strengthWeeksTable(sessions: readonly DatedSession[], firstMonday: string, weeks: number): (StrengthWeekCount | null)[] {
  const cells: (StrengthWeekCount | null)[] = [];
  for (let i = 0; i < weeks; i++) {
    const from = addDays(firstMonday, 7 * i);
    const to = addDays(from, 6);
    let planned = 0;
    let done = 0;
    for (const s of sessions) {
      if (!s.plannedOn || s.plannedOn < from || s.plannedOn > to) continue;
      planned += 1;
      if (sessionProgress(s.items).complete) done += 1;
    }
    cells.push(planned > 0 ? { planned, done } : null);
  }
  return cells;
}

export interface StrengthWeekLine extends StrengthWeekCount {
  /** ticked sets (each side of a unilateral set counts once) */
  sets: number;
  /** exercises marked as skipped */
  skipped: number;
}

const inWeekOf = (sessions: readonly DatedSession[], weekStart: string) =>
  sessions.filter((s) => s.plannedOn !== null && s.plannedOn >= weekStart && s.plannedOn <= addDays(weekStart, 6));

/** Strength line of the weekly report (#2101) for the week starting on `weekStart`; null without a dated session. */
export function strengthWeekLine(sessions: readonly DatedSession[], weekStart: string): StrengthWeekLine | null {
  const week = inWeekOf(sessions, weekStart);
  if (week.length === 0) return null;
  const sum = weekExecutionSummary(week);
  return { planned: sum.sessions, done: sum.sessionsDone, sets: sum.done.sets, skipped: sum.skipped };
}

/** Nothing trained: every exercise is unlogged or skipped. A partly done session is not a missed one. */
const isMissed = (s: DatedSession) => s.items.length > 0 && s.items.every(({ log }) => log === null || log.status === "skipped" || (log.status === "partial" && !log.sets.some((x) => x.done)));

/** True when each of the two finished weeks before the week of `today` had a planned session that was missed. */
export function strengthMissedTwice(sessions: readonly DatedSession[], today: string): boolean {
  const monday = startOfWeek(today);
  return [-7, -14].every((offset) => inWeekOf(sessions, addDays(monday, offset)).some(isMissed));
}
