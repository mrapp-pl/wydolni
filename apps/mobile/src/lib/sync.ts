import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";

// Offline write queue state for the screens (#2154): how many entries wait on this phone, and how many the server
// refused for good since the app started. Fed by the queue in ./data; nothing here touches storage itself.

type State = { pending: number; dropped: number };
let state: State = { pending: 0, dropped: 0 };
const listeners = new Set<() => void>();

function set(next: Partial<State>) {
  if (Object.entries(next).every(([k, v]) => state[k as keyof State] === v)) return;
  state = { ...state, ...next };
  for (const l of listeners) l();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

type Source = () => Promise<{ flush(): Promise<unknown>; pendingCount(): Promise<number> } | null>;
let source: Source = async () => null;

/** ./data registers the queued account here (keeps this module free of an import cycle). */
export const registerSyncSource = (next: Source) => {
  source = next;
};

export const notifyPending = (count: number) => set({ pending: count });
export const notifyDropped = (count: number) => set({ dropped: state.dropped + count });
export const acknowledgeDropped = () => set({ dropped: 0 });

/** Sends what is queued (no-op when signed out or nothing waits). Never throws. */
export async function flushSync(): Promise<void> {
  try {
    const backend = await source();
    if (!backend) return;
    notifyPending(await backend.pendingCount());
    await backend.flush();
  } catch {
    // still offline or signed out — the queue stays for the next try
  }
}

/** Queue counters for a badge; re-renders when they change. */
export function useSyncState(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** Root layout: try to send the queue at start and whenever the app comes back to the foreground. */
export function useFlushOnForeground(): void {
  useEffect(() => {
    void flushSync();
    const sub = AppState.addEventListener("change", (status) => {
      if (status === "active") void flushSync();
    });
    return () => sub.remove();
  }, []);
}
