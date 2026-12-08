import { PENDING_DELETE_MS } from "@wydolni/core/pending-delete";
import type { ActivityRow, ActivityStreamRow } from "@wydolni/data/activities";

/**
 * The training deleted last on the detail page, kept in memory so the journal list (the next screen) can offer "Undo"
 * for `PENDING_DELETE_MS`. The delete itself is already done; undo calls `repo.restore` (same as on the phone).
 * Module-level on purpose: the detail page unmounts when it navigates away, the list mounts right after.
 */
export interface RemovedActivity {
  activity: ActivityRow;
  stream: ActivityStreamRow | null;
}

let current: RemovedActivity | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function rememberRemovedActivity(removed: RemovedActivity, windowMs: number = PENDING_DELETE_MS): void {
  if (timer) clearTimeout(timer);
  current = removed;
  timer = setTimeout(clearRemovedActivity, windowMs);
  emit();
}

export function clearRemovedActivity(): void {
  if (timer) clearTimeout(timer);
  timer = undefined;
  if (current === null) return;
  current = null;
  emit();
}

export function getRemovedActivity(): RemovedActivity | null {
  return current;
}

export function subscribeRemovedActivity(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
