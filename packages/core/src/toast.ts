/**
 * Pure state for the app's one transient toast (UX §6): at most one toast is visible, a new one replaces the old one,
 * an "undo" toast stays a little longer. Web and phone render it; the timer lives in the view, the rules live here.
 */
export const TOAST_MS = 4000;
export const TOAST_UNDO_MS = 6000;

export interface ToastInput {
  /** Text announced and shown. */
  message: string;
  /** Label of the undo action; when set the toast carries an undo button and stays `TOAST_UNDO_MS`. */
  undoLabel?: string;
  /** Overrides the default duration (ms). */
  durationMs?: number;
}

export interface Toast {
  id: number;
  message: string;
  undoLabel: string | null;
  durationMs: number;
}

export interface ToastState {
  current: Toast | null;
  nextId: number;
}

export type ToastAction = { type: "show"; toast: ToastInput } | { type: "dismiss"; id?: number };

export const initialToastState: ToastState = { current: null, nextId: 1 };

export function toastReducer(state: ToastState, action: ToastAction): ToastState {
  if (action.type === "dismiss") {
    // A stale timer of a replaced toast must not close the newer one.
    if (action.id !== undefined && state.current?.id !== action.id) return state;
    return state.current === null ? state : { ...state, current: null };
  }
  const { message, undoLabel, durationMs } = action.toast;
  const trimmed = message.trim();
  if (trimmed === "") return state;
  const hasUndo = undoLabel !== undefined && undoLabel.trim() !== "";
  const fallback = hasUndo ? TOAST_UNDO_MS : TOAST_MS;
  const ms = durationMs !== undefined && Number.isFinite(durationMs) && durationMs > 0 ? durationMs : fallback;
  return {
    nextId: state.nextId + 1,
    current: { id: state.nextId, message: trimmed, undoLabel: hasUndo ? undoLabel.trim() : null, durationMs: ms },
  };
}
