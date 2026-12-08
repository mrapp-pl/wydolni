/**
 * Pure state for "delete now, undo for a few seconds" (phone): a removed row is only hidden on screen; the real delete
 * runs when the undo window ends or the screen is left. Each id is committed at most once; undo commits nothing.
 * The timer and the server call live in the view, the rules live here.
 */
export const PENDING_DELETE_MS = 5000;

export interface PendingDeleteState {
  /** ids hidden from the list and waiting for the real delete, oldest first */
  readonly pending: readonly string[];
}

export const initialPendingDelete: PendingDeleteState = { pending: [] };

/** Hides the row; scheduling the same id twice changes nothing. */
export function scheduleDelete(state: PendingDeleteState, id: string): PendingDeleteState {
  return state.pending.includes(id) ? state : { pending: [...state.pending, id] };
}

/** Brings the row back; nothing was sent to the server, so nothing is committed. */
export function undoDelete(state: PendingDeleteState, id: string): PendingDeleteState {
  return state.pending.includes(id) ? { pending: state.pending.filter((p) => p !== id) } : state;
}

/** Ends the undo window of one row: `commit` is the id to delete on the server, or null when it was already undone or committed. */
export function commitDelete(state: PendingDeleteState, id: string): { state: PendingDeleteState; commit: string | null } {
  if (!state.pending.includes(id)) return { state, commit: null };
  return { state: { pending: state.pending.filter((p) => p !== id) }, commit: id };
}

/** Leaving the screen or backgrounding the app: every waiting row is deleted now, exactly once. */
export function flushDeletes(state: PendingDeleteState): { state: PendingDeleteState; commit: string[] } {
  return state.pending.length === 0 ? { state, commit: [] } : { state: initialPendingDelete, commit: [...state.pending] };
}

export function isPendingDelete(state: PendingDeleteState, id: string): boolean {
  return state.pending.includes(id);
}

/** The list without hidden rows; the order of the rest is untouched, so an undone row returns to its original place. */
export function withoutPending<T extends { id: string }>(items: readonly T[], state: PendingDeleteState): T[] {
  return state.pending.length === 0 ? [...items] : items.filter((i) => !state.pending.includes(i.id));
}
