import { describe, expect, it, vi } from "vitest";
import type { AppModule } from "@wydolni/core/app-modules";
import { createModulesState, type ModulesSource } from "./modules-state";

/** A source whose calls stay pending until the test releases them, in any order. */
function controlled(stored: AppModule[] | null = null) {
  let account = stored;
  const pending: { kind: string; release: () => void; fail: (e: Error) => void }[] = [];
  const gate = <T>(kind: string, run: () => T) =>
    new Promise<T>((resolve, reject) => {
      pending.push({ kind, release: () => resolve(run()), fail: reject });
    });
  const source: ModulesSource = {
    adoptDeviceChoice: vi.fn(() => gate("adopt", () => false)),
    get: vi.fn(() => gate("get", () => account)),
    save: vi.fn((m: readonly AppModule[]) => gate("save", () => ((account = [...m]), [...m]))),
  };
  const next = async (kind: string, fail?: Error) => {
    for (let i = 0; i < 50 && !pending.some((p) => p.kind === kind); i++) await Promise.resolve();
    const idx = pending.findIndex((p) => p.kind === kind);
    if (idx < 0) throw new Error(`no pending ${kind}`);
    const [call] = pending.splice(idx, 1);
    if (fail) call!.fail(fail);
    else call!.release();
    await flush();
  };
  return { source, next, account: () => account, pending };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("createModulesState", () => {
  it("shows a primed hint until the first read, then the stored choice", async () => {
    const c = controlled(["running", "strength"]);
    const state = createModulesState(c.source);
    state.prime(["running"]);
    expect(state.current()).toEqual(["running"]);
    void state.refresh();
    await c.next("adopt");
    await c.next("get");
    expect(state.current()).toEqual(["running", "strength"]);
    state.prime(["nutrition"]); // ignored once loaded
    expect(state.current()).toEqual(["running", "strength"]);
  });

  it("toggle is optimistic and a quick second toggle builds on the first (both end up stored)", async () => {
    const c = controlled(["running"]);
    const state = createModulesState(c.source);
    void state.refresh();
    await c.next("adopt");
    await c.next("get");
    const listener = vi.fn();
    state.subscribe(listener);

    const first = state.toggle("strength", true, []);
    expect(state.current()).toEqual(["running", "strength"]); // at once, before the network
    const second = state.toggle("coach", true, []);
    expect(state.current()).toEqual(["running", "strength", "coach"]);
    expect(listener).toHaveBeenCalledTimes(2);

    await c.next("save"); // writes go out one after another
    expect(c.account()).toEqual(["running", "strength"]);
    await c.next("save");
    await Promise.all([first, second]);
    expect(c.account()).toEqual(["running", "strength", "coach"]);
    expect(state.current()).toEqual(["running", "strength", "coach"]);
  });

  it("a save during the first load waits for the device→account move, so the move cannot overwrite it", async () => {
    const c = controlled(null);
    const state = createModulesState(c.source);
    void state.refresh(); // adopt pending
    const saving = state.toggle("strength", true, ["running", "nutrition"]);
    expect(state.current()).toEqual(["running", "nutrition", "strength"]);
    expect(c.source.save).not.toHaveBeenCalled(); // not before the move finished
    await c.next("adopt");
    await c.next("get"); // old value arrives late — dropped
    expect(state.current()).toEqual(["running", "nutrition", "strength"]);
    await c.next("save");
    await saving;
    expect(c.account()).toEqual(["running", "nutrition", "strength"]);
  });

  it("a read started while a write is queued waits for it and shows the saved value", async () => {
    const c = controlled(["running"]);
    const state = createModulesState(c.source);
    void state.refresh();
    await c.next("adopt");
    await c.next("get");
    const saving = state.save(["running", "strength"]);
    void state.refresh();
    expect(c.source.adoptDeviceChoice).toHaveBeenCalledTimes(1); // second read not started yet
    await c.next("save");
    await saving;
    await c.next("adopt");
    await c.next("get");
    expect(state.current()).toEqual(["running", "strength"]);
  });

  it("a failed save rejects and the screen goes back to what is stored", async () => {
    const c = controlled(["running"]);
    const state = createModulesState(c.source);
    void state.refresh();
    await c.next("adopt");
    await c.next("get");
    const saving = state.toggle("strength", true, []);
    const rejected = expect(saving).rejects.toThrow("offline");
    await c.next("save", new Error("offline"));
    await c.next("adopt");
    await c.next("get");
    await rejected;
    expect(state.current()).toEqual(["running"]);
  });

  it("toggle without a stored choice starts from the fallback (the menu the user sees)", async () => {
    const c = controlled(null);
    const state = createModulesState(c.source);
    const saving = state.toggle("strength", true, ["running", "nutrition"]);
    await c.next("save");
    await saving;
    expect(c.account()).toEqual(["running", "nutrition", "strength"]);
  });
});
