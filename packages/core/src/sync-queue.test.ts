import { describe, expect, it } from "vitest";
import { afterSend, applyPending, classifyWriteError, enqueue, isPendingSync, isTempId, rewriteIds, tempId, type PendingOp } from "./sync-queue";

const at = "2026-12-16T08:00:00Z";
const ins = (id: string, row: Record<string, unknown>, collection = "meals"): PendingOp => ({ kind: "insert", collection, id, row, at });
const upd = (id: string, patch: Record<string, unknown>, collection = "meals"): PendingOp => ({ kind: "update", collection, id, patch, at });
const rem = (id: string, collection = "meals"): PendingOp => ({ kind: "remove", collection, id, at });

describe("temp ids", () => {
  it("marks rows created offline", () => {
    expect(tempId("abc")).toBe("pending:abc");
    expect(isTempId("pending:abc")).toBe(true);
    expect(isTempId("4f1c")).toBe(false);
    expect(isPendingSync({ id: "a", pendingSync: true })).toBe(true);
    expect(isPendingSync({ id: "a" })).toBe(false);
    expect(isPendingSync(null)).toBe(false);
  });
});

describe("enqueue", () => {
  const t = tempId("1");
  it("insert then update = one insert with the patch", () => {
    expect(enqueue([ins(t, { kcal: 500, name: "owsianka" })], upd(t, { kcal: 450 }))).toEqual([ins(t, { kcal: 450, name: "owsianka" })]);
  });
  it("insert then remove = nothing to send", () => {
    expect(enqueue([ins(t, { kcal: 500 }), upd("a", { x: 1 })], rem(t))).toEqual([upd("a", { x: 1 })]);
  });
  it("update + update merge; update + remove = remove; remove ignores later updates", () => {
    expect(enqueue([upd("a", { kcal: 1, name: "x" })], upd("a", { kcal: 2 }))).toEqual([upd("a", { kcal: 2, name: "x" })]);
    expect(enqueue([upd("a", { kcal: 1 })], rem("a"))).toEqual([rem("a")]);
    expect(enqueue([rem("a")], upd("a", { kcal: 3 }))).toEqual([rem("a")]);
  });
  it("same id in another collection is a different row; order of first appearance is kept", () => {
    const q = enqueue(enqueue(enqueue([], upd("a", { v: 1 })), upd("a", { v: 2 }, "water_days")), upd("a", { v: 3 }));
    expect(q).toEqual([upd("a", { v: 3 }), upd("a", { v: 2 }, "water_days")]);
  });
  it("does not mutate the input", () => {
    const q = [upd("a", { v: 1 })];
    enqueue(q, upd("a", { v: 2 }));
    expect(q).toEqual([upd("a", { v: 1 })]);
  });
});

describe("applyPending", () => {
  const rows = [
    { id: "a", kcal: 300, name: "jajka" },
    { id: "b", kcal: 200, name: "jogurt" },
    { id: "c", kcal: 100, name: "jabłko" },
  ];
  it("patches, hides removed rows, appends pending inserts and flags them", () => {
    const ops = [upd("a", { kcal: 350 }), rem("b"), ins(tempId("n"), { kcal: 600, name: "makaron" }), upd("x", { kcal: 1 }, "water_days")];
    const view = applyPending(rows, ops, "meals");
    expect(view.rows).toEqual([
      { id: "a", kcal: 350, name: "jajka", pendingSync: true },
      { id: "c", kcal: 100, name: "jabłko" },
      { id: "pending:n", kcal: 600, name: "makaron", pendingSync: true },
    ]);
    expect(view.pendingIds).toEqual(["a", "b", "pending:n"]);
  });
  it("an update on a row the server no longer has shows nothing", () => {
    expect(applyPending([], [upd("gone", { kcal: 1 })], "meals").rows).toEqual([]);
  });
  it("a patch never changes the row id", () => {
    expect(applyPending([{ id: "a" }], [upd("a", { id: "evil" })], "meals").rows[0]?.id).toBe("a");
  });
});

describe("rewriteIds", () => {
  it("rewrites the op id and payload fields that hold the temp id", () => {
    const t = tempId("habit");
    const ops = [upd(t, { name: "rozciąganie" }, "habits"), ins(tempId("log"), { habit_id: t, day: "2026-12-16" }, "habit_logs"), rem(t, "habits")];
    expect(rewriteIds(ops, t, "srv-1")).toEqual([
      upd("srv-1", { name: "rozciąganie" }, "habits"),
      ins(tempId("log"), { habit_id: "srv-1", day: "2026-12-16" }, "habit_logs"),
      rem("srv-1", "habits"),
    ]);
  });
});

describe("classifyWriteError", () => {
  it("network, timeout and server overload are transient", () => {
    expect(classifyWriteError(new TypeError("Failed to fetch"))).toBe("transient");
    expect(classifyWriteError({ message: "TypeError: Network request failed", code: "" })).toBe("transient");
    expect(classifyWriteError({ name: "AccountDataError", message: "meals: FetchError: request timed out" })).toBe("transient");
    expect(classifyWriteError({ message: "meals: Load failed" })).toBe("transient");
    expect(classifyWriteError({ message: "bad gateway", status: 502 })).toBe("transient");
    expect(classifyWriteError({ message: "too many", status: 429 })).toBe("transient");
    expect(classifyWriteError({ code: "PGRST301", message: "meals: JWT expired" })).toBe("transient");
    expect(classifyWriteError({ message: "unauthorized", status: 401 })).toBe("transient");
  });
  it("refusals are permanent; a unique violation means the insert already landed", () => {
    expect(classifyWriteError({ code: "42501", message: "meals: new row violates row-level security policy" })).toBe("permanent");
    expect(classifyWriteError({ code: "23514", message: "meals: check constraint" })).toBe("permanent");
    expect(classifyWriteError(new Error("Nie ma rekordu x w kolekcji meals"))).toBe("permanent");
    expect(classifyWriteError({ code: "23505", message: "duplicate key" })).toBe("already_saved");
    expect(classifyWriteError(null)).toBe("permanent");
  });
});

describe("afterSend", () => {
  const t = tempId("1");
  const queue = [ins(t, { kcal: 500 }), upd(t, { note: "x" }), upd("b", { kcal: 1 })];
  it("sent insert → removed and the temp id is rewritten in later ops", () => {
    expect(afterSend(queue, { kind: "sent", serverId: "srv" })).toEqual({ ops: [upd("srv", { note: "x" }), upd("b", { kcal: 1 })], stop: false, dropped: null });
  });
  it("transient failure keeps everything and stops", () => {
    expect(afterSend(queue, { kind: "failed", error: new TypeError("Failed to fetch") })).toEqual({ ops: queue, stop: true, dropped: null });
  });
  it("permanent failure drops the head and reports it; already saved drops silently", () => {
    expect(afterSend(queue, { kind: "failed", error: { code: "42501", message: "rls" } })).toEqual({ ops: queue.slice(1), stop: false, dropped: queue[0] });
    expect(afterSend(queue, { kind: "failed", error: { code: "23505", message: "dup" } })).toEqual({ ops: queue.slice(1), stop: false, dropped: null });
  });
  it("missing row: a pending update is reported, a pending remove is simply done", () => {
    expect(afterSend([upd("gone", { a: 1 })], { kind: "missing" })).toEqual({ ops: [], stop: false, dropped: upd("gone", { a: 1 }) });
    expect(afterSend([rem("gone")], { kind: "missing" })).toEqual({ ops: [], stop: false, dropped: null });
  });
  it("empty queue stops", () => {
    expect(afterSend([], { kind: "sent" })).toEqual({ ops: [], stop: true, dropped: null });
  });
});
