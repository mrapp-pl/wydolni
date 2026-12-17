// Strength sessions per week for the 8-week table on Trends: how many dated sessions were planned and how many
// finished. "Done" is `sessionProgress(...).complete` (a partly logged session is not done). Sessions without a
// date are not in any week. Descriptive only — no judgement.

import { addDays } from "./calendar";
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
