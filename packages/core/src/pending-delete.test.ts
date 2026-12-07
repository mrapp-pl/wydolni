import { describe, expect, it } from "vitest";
import { commitDelete, flushDeletes, initialPendingDelete, isPendingDelete, scheduleDelete, undoDelete, withoutPending } from "./pending-delete";

const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("pending delete", () => {
  it("hides a row without changing the order of the others", () => {
    const s = scheduleDelete(initialPendingDelete, "b");
    expect(withoutPending(rows, s).map((r) => r.id)).toEqual(["a", "c"]);
    expect(isPendingDelete(s, "b")).toBe(true);
  });

  it("undo restores the row at its original position and commits nothing", () => {
    const s = undoDelete(scheduleDelete(initialPendingDelete, "b"), "b");
    expect(withoutPending(rows, s).map((r) => r.id)).toEqual(["a", "b", "c"]);
    expect(commitDelete(s, "b").commit).toBeNull();
  });

  it("commits exactly once, however many times the window ends or the screen is left", () => {
    const s = scheduleDelete(initialPendingDelete, "a");
    const first = commitDelete(s, "a");
    expect(first.commit).toBe("a");
    expect(commitDelete(first.state, "a").commit).toBeNull();
    expect(flushDeletes(first.state).commit).toEqual([]);
  });

  it("scheduling the same id twice does not queue two deletes", () => {
    const s = scheduleDelete(scheduleDelete(initialPendingDelete, "a"), "a");
    expect(flushDeletes(s).commit).toEqual(["a"]);
  });

  it("flush commits every waiting row once, oldest first, and empties the state", () => {
    const s = scheduleDelete(scheduleDelete(initialPendingDelete, "c"), "a");
    const flushed = flushDeletes(s);
    expect(flushed.commit).toEqual(["c", "a"]);
    expect(flushed.state.pending).toEqual([]);
    expect(flushDeletes(flushed.state).commit).toEqual([]);
  });

  it("a second delete while the first waits keeps both hidden; undoing one keeps the other", () => {
    let s = scheduleDelete(scheduleDelete(initialPendingDelete, "a"), "b");
    s = undoDelete(s, "a");
    expect(withoutPending(rows, s).map((r) => r.id)).toEqual(["a", "c"]);
  });

  it("ignores unknown ids", () => {
    expect(undoDelete(initialPendingDelete, "x")).toBe(initialPendingDelete);
    expect(commitDelete(initialPendingDelete, "x").commit).toBeNull();
  });
});
