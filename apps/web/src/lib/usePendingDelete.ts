"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { PENDING_DELETE_MS, commitDelete, flushDeletes, initialPendingDelete, scheduleDelete, undoDelete, type PendingDeleteState } from "@wydolni/core/pending-delete";

/**
 * "Delete, then undo for a few seconds" on the web (same core rules as the phone hook): rows are hidden at once, and
 * `commit` (the real delete) runs when the window ends, the tab is hidden or closed, `flush()` is called (e.g. the day
 * changes) or the component unmounts — exactly once per row. Undo sends nothing to the server.
 */
export function usePendingDelete(commit: (id: string) => Promise<unknown>, onCommitted: () => void, windowMs: number = PENDING_DELETE_MS) {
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

  const run = useCallback((ids: readonly string[]) => {
    for (const id of ids) {
      const timer = timers.current.get(id);
      if (timer) clearTimeout(timer);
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
        }, windowMs),
      );
    },
    [apply, run, windowMs],
  );

  const undo = useCallback(
    (id: string) => {
      const timer = timers.current.get(id);
      if (timer) clearTimeout(timer);
      timers.current.delete(id);
      apply(undoDelete(ref.current, id));
    },
    [apply],
  );

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [flush]);

  return { state, schedule, undo, flush };
}
