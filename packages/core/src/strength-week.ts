// Strength module in the weekly report (issue #2101): one line per week (sessions done vs planned, sets, skipped
// exercises) and the "planned sessions missed two weeks in a row" check. Pure functions; counting comes from
// `weekExecutionSummary` (strength-execution.ts). Not re-exported from the package index: import
// from "@wydolni/core/strength-week".
import { addDays, startOfWeek } from "./calendar";
import { weekExecutionSummary } from "./strength-execution";
import type { SessionItem } from "./strength-session";

export interface StrengthWeekSession {
  session: { plannedOn: string | null };
  items: readonly SessionItem[];
}

export interface StrengthWeekLine {
  /** sessions dated (`plannedOn`) in the week */
  planned: number;
  /** of those, sessions with every counted exercise finished (`sessionProgress`) */
  done: number;
  /** done set entries (each side of a unilateral set counts once) */
  sets: number;
  /** exercises marked as skipped */
  skipped: number;
}

/**
 * The week starting on `weekStart` (Monday, `YYYY-MM-DD`): sessions dated in that week. Sessions without a date are
 * left out (they belong to no week). Null when the week has no dated session.
 */
export function strengthWeekLine(sessions: readonly StrengthWeekSession[], weekStart: string): StrengthWeekLine | null {
  const end = addDays(weekStart, 6);
  const inWeek = sessions.filter((s) => s.session.plannedOn !== null && s.session.plannedOn >= weekStart && s.session.plannedOn <= end);
  if (inWeek.length === 0) return null;
  const sum = weekExecutionSummary(inWeek);
  return { planned: sum.sessions, done: sum.sessionsDone, sets: sum.done.sets, skipped: sum.skipped };
}

/**
 * True when in each of the two finished weeks before the week of `today` at least one session was planned and fewer
 * sessions were finished than planned. One missed week, or a week without a plan in between, gives false.
 */
export function strengthMissedTwice(sessions: readonly StrengthWeekSession[], today: string): boolean {
  const thisWeek = startOfWeek(today);
  return [-7, -14].every((offset) => {
    const line = strengthWeekLine(sessions, addDays(thisWeek, offset));
    return line !== null && line.done < line.planned;
  });
}
