// Shared, race-safe state of the module choice for web and phone (on top of `createModulesRepo`).
// - The screen updates at once (optimistic); the next toggle is built from that state, not from a stale render.
// - Saves go out one after another, so a quick second toggle cannot be overwritten by the first one landing late.
// - A save waits for a load that is in flight (including the one-time move of a device choice to the account),
//   so that move can never overwrite a fresh save; a load result from before the latest save is dropped.
// - A failed save reloads what is really stored and passes the error to the caller.

import { normalizeModules, toggleModule, type AppModule } from "@wydolni/core/app-modules";
import type { ModulesRepo } from "./modules";

export type ModulesSource = Pick<ModulesRepo, "get" | "save" | "adoptDeviceChoice">;

export interface ModulesState {
  /** Current choice; `undefined` until the first read finished, `null` = nothing chosen yet. */
  current(): AppModule[] | null | undefined;
  /** Sets the value shown before the first read (e.g. a hint kept in the browser). Ignored once loaded or saved. */
  prime(value: AppModule[] | null): void;
  /** Reads the choice (moving a device choice to the account once). Concurrent calls share one read. */
  refresh(): Promise<void>;
  /** Saves a whole choice: shown at once, written in order. */
  save(modules: readonly AppModule[]): Promise<void>;
  /** Switches one module, starting from the current choice or `fallback` when nothing was chosen. */
  toggle(module: AppModule, on: boolean, fallback: readonly AppModule[]): Promise<void>;
  subscribe(listener: () => void): () => void;
}

export function createModulesState(source: ModulesSource): ModulesState {
  let value: AppModule[] | null | undefined;
  let settled = false; // a read finished or a save happened
  let gen = 0;
  let inflight: Promise<void> | null = null;
  let writes: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();

  const set = (next: AppModule[] | null) => {
    value = next;
    settled = true;
    for (const listener of listeners) listener();
  };

  function refresh(): Promise<void> {
    if (inflight) return inflight;
    const started = gen;
    // Reads wait for queued writes, so they never show a value from before a save that is still on its way.
    const run = writes
      .then(() => source.adoptDeviceChoice())
      .catch(() => false)
      .then(() => source.get())
      .then(
        (modules) => {
          if (started === gen) set(modules);
        },
        () => undefined,
      )
      .finally(() => {
        inflight = null;
      });
    inflight = run;
    return run;
  }

  async function save(modules: readonly AppModule[]): Promise<void> {
    const clean = normalizeModules([...modules]) ?? [];
    gen += 1;
    const mine = gen;
    set(clean);
    const pendingRead = inflight;
    const write = writes.then(async () => {
      if (pendingRead) await pendingRead;
      await source.save(clean);
    });
    writes = write.catch(() => undefined);
    try {
      await write;
    } catch (error) {
      if (mine === gen) {
        if (inflight) await inflight;
        gen += 1; // let the reload publish
        await refresh();
      }
      throw error;
    }
  }

  return {
    current: () => value,
    prime(next) {
      if (!settled) value = next;
    },
    refresh,
    save,
    toggle: (module, on, fallback) => save(toggleModule(value ?? [...fallback], module, on)),
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
