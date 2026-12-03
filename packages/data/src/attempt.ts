// Runs an async action and reports success instead of throwing. Used by mobile screens so a failed
// storage write or a failed `Linking.openURL` becomes a visible message, never an unhandled rejection.

export type Attempt<T> = { ok: true; value: T } | { ok: false };

/** Awaits `run()`; a rejection (or a synchronous throw) becomes `{ ok: false }`. */
export async function attempt<T>(run: () => Promise<T> | T): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch {
    return { ok: false };
  }
}
