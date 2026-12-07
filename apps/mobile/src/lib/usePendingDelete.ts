import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { PENDING_DELETE_MS, commitDelete, flushDeletes, initialPendingDelete, scheduleDelete, undoDelete, type PendingDeleteState } from "@wydolni/core/pending-delete";

/**
 * "Delete, then undo for 5 s": rows are hidden at once, but `commit` (the real delete) runs only when the window ends,
 * the app goes to the background or the screen unmounts — exactly once per row. Undo sends nothing to the server.
 */
export function usePendingDelete(commit: (id: string) => Promise<unknown>, onCommitted: () => void) {
  const [state, setState] = useState<PendingDeleteState>(initialPendingDelete);
  const ref = useRef(state);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const commitRef = useRef(commit);
  const doneRef = useRef(onCommitted);
  useEffect(() => {
    commitRef.current = commit;
    doneRef.current = onCommitted;
  });

  const apply = useCallback((next: PendingDeleteState) => {
    ref.current = next;
    setState(next);
  }, []);

  const run = useCallback((ids: string[]) => {
    for (const id of ids) {
      const t = timers.current.get(id);
      if (t) clearTimeout(t);
      timers.current.delete(id);
    }
    if (ids.length === 0) return;
    void Promise.allSettled(ids.map((id) => commitRef.current(id))).then(() => doneRef.current());
  }, []);

  const flush = useCallback(() => {
    const { state: next, commit: ids } = flushDeletes(ref.current);
    apply(next);
    run(ids);
  }, [apply, run]);

  const schedule = useCallback(
    (id: string) => {
      apply(scheduleDelete(ref.current, id));
      timers.current.set(
        id,
        setTimeout(() => {
          const r = commitDelete(ref.current, id);
          apply(r.state);
          if (r.commit) run([r.commit]);
        }, PENDING_DELETE_MS),
      );
    },
    [apply, run],
  );

  const undo = useCallback(
    (id: string) => {
      const t = timers.current.get(id);
      if (t) clearTimeout(t);
      timers.current.delete(id);
      apply(undoDelete(ref.current, id));
    },
    [apply],
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (status) => {
      if (status !== "active") flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  return { state, schedule, undo, flush };
}
