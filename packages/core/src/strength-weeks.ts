// Strength sessions per week for the 8-week table on Trends: how many dated sessions were planned and how many
// finished. "Done" is `sessionProgress(...).complete` (a partly logged session is not done) or a strength activity in
// the journal on the planned day (a session recorded with a watch, nothing ticked). Sessions without a date are not in
// any week. Descriptive only — no judgement.

import { addDays } from "./calendar";
import { weekExecutionSummary } from "./strength-execution";
import { sessionProgress, type SessionItem } from "./strength-session";
import type { LoadActivity } from "./training-load";

export interface StrengthWeekCount {
  /** dated sessions in the week (Mon–Sun) */
  planned: number;
  /** of those, finished in the module or recorded in the journal on the planned day (`doneSessions`) */
  done: number;
}

export interface DatedSession {
  /** local day `YYYY-MM-DD`, or null when the session has no date */
  plannedOn: string | null;
  items: readonly SessionItem[];
}

/** Journal rows needed to recognise a strength session recorded outside the module. */
export type JournalSession = Pick<LoadActivity, "date" | "sport">;

const inWeekOf = (sessions: readonly DatedSession[], weekStart: string) =>
  sessions.filter((s) => s.plannedOn !== null && s.plannedOn >= weekStart && s.plannedOn <= addDays(weekStart, 6));

/**
 * How many of the dated sessions were done. Per day the larger of: sessions finished in the module, and journal
 * activities with sport `strength` (at most the planned number). A session both ticked and recorded with a watch is
 * therefore one session, and one recording never covers two planned sessions.
 */
function doneSessions(sessions: readonly DatedSession[], journal: readonly JournalSession[]): number {
  let total = 0;
  for (const day of new Set(sessions.map((s) => s.plannedOn))) {
    const planned = sessions.filter((s) => s.plannedOn === day);
    const ticked = planned.filter((s) => sessionProgress(s.items).complete).length;
    const recorded = journal.filter((a) => a.date === day && a.sport === "strength").length;
    total += Math.max(ticked, Math.min(planned.length, recorded));
  }
  return total;
}

/**
 * One cell per week starting on `firstMonday` (oldest first), `weeks` cells. A week without a dated session is
 * `null` (shown as "—"), never `0/0`.
 */
export function strengthWeeksTable(sessions: readonly DatedSession[], journal: readonly JournalSession[], firstMonday: string, weeks: number): (StrengthWeekCount | null)[] {
  const cells: (StrengthWeekCount | null)[] = [];
  for (let i = 0; i < weeks; i++) {
    const week = inWeekOf(sessions, addDays(firstMonday, 7 * i));
    cells.push(week.length > 0 ? { planned: week.length, done: doneSessions(week, journal) } : null);
  }
  return cells;
}

export interface StrengthWeekLine extends StrengthWeekCount {
  /** ticked sets (each side of a unilateral set counts once); 0 when the sessions were only recorded with a watch */
  sets: number;
  /** exercises marked as skipped */
  skipped: number;
}

/** Strength line of the weekly report (#2101) for the week starting on `weekStart`; null without a dated session. */
export function strengthWeekLine(sessions: readonly DatedSession[], journal: readonly JournalSession[], weekStart: string): StrengthWeekLine | null {
  const week = inWeekOf(sessions, weekStart);
  if (week.length === 0) return null;
  const sum = weekExecutionSummary(week);
  return { planned: sum.sessions, done: doneSessions(week, journal), sets: sum.done.sets, skipped: sum.skipped };
}
