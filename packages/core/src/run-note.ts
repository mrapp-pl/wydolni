/**
 * The runner's own words after a session, "Jak poszło?" on Today (#2442). Stored as the plan day's athlete note,
 * which a coach with access to the plan reads.
 */

/** Longest note the Today field accepts (the same limit as the coach's note). */
export const RUN_NOTE_MAX_LENGTH = 2000;

/** Ask once the session is over: marked done or changed, or still "planned" with a run already in the journal. */
export function asksRunNote(day: { status: "planned" | "done" | "changed" | "skipped"; ran: boolean }): boolean {
  return day.status === "done" || day.status === "changed" || (day.status === "planned" && day.ran);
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
