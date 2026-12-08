import { PENDING_DELETE_MS } from "@wydolni/core/pending-delete";
import type { ActivityRow, ActivityStreamRow } from "@wydolni/data/activities";

// The last deleted workout (with its stream) is kept in memory for the undo window so the journal list, which the
// user lands on after deleting, can offer "Undo" (`repo.restore`). Client navigation keeps module state; a full reload
// drops it (the delete is already committed, so nothing is lost or half-done).

interface Removed {
  activity: ActivityRow;
  stream: ActivityStreamRow | null;
  until: number;
}

let last: Removed | null = null;

export function rememberRemoved(activity: ActivityRow, stream: ActivityStreamRow | null, now: number = Date.now()): void {
  last = { activity, stream, until: now + PENDING_DELETE_MS };
}

/** The removed workout if still inside the undo window; clears the memory either way. */
export function takeRemoved(now: number = Date.now()): { activity: ActivityRow; stream: ActivityStreamRow | null; msLeft: number } | null {
  const r = last;
  last = null;
  if (!r || now >= r.until) return null;
  return { activity: r.activity, stream: r.stream, msLeft: r.until - now };
}
