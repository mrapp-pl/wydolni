/**
 * The runner's own words after a session, "Jak poszło?" on Today (#2442). Stored as the plan day's athlete note,
 * which a coach with access to the plan reads.
 */

import { hasOpenRunLog, type LoggedRuns, type SessionRow } from "./today-focus";

/** Longest note the Today field accepts (the same limit as the coach's note). */
export const RUN_NOTE_MAX_LENGTH = 2000;

/** Ask once the session is over: marked done or changed, or still "planned" with a run already in the journal. */
export function asksRunNote(day: { status: "planned" | "done" | "changed" | "skipped"; ran: boolean }): boolean {
  return day.status === "done" || day.status === "changed" || (day.status === "planned" && day.ran);
}

/**
 * Which of today's rows the logged run belongs to; null = none of them. Rows of one day come in no fixed order, so "the
 * first one" may be the session still ahead. An open row only when `hasOpenRunLog` says a run stands behind it.
 */
export function loggedRunRowId(rows: readonly (SessionRow & { id: string })[], runs: LoggedRuns | undefined): string | null {
  if (!runs) return null;
  const open = rows.filter((r) => r.status === "planned");
  if (open.length > 0 && hasOpenRunLog(rows, runs)) return (open.find((r) => runs.planDayIds.includes(r.id)) ?? open[0]!).id;
  const over = rows.filter((r) => r.status === "done" || r.status === "changed");
  return (over.find((r) => runs.planDayIds.includes(r.id)) ?? over[0] ?? rows.find((r) => r.status === "skipped"))?.id ?? null;
}

/**
 * What saving `draft` would write over `stored`: `undefined` when nothing would change (so skipping the field writes
 * nothing), `null` when the runner emptied a saved note.
 */
export function runNoteChange(draft: string, stored: string | null): string | null | undefined {
  const next = draft.trim();
  if (next === (stored ?? "").trim()) return undefined;
  return next === "" ? null : next;
}
