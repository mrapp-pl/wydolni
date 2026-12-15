import { describe, expect, it } from "vitest";
import type { BaseRow, Collection } from "./collection";
import type { CollectionBackend } from "./remote";
import { memoryStore } from "./store";
import { queuedBackend, queuedRemote, SYNC_QUEUE_PREFIX } from "./sync-queue";

type Row = BaseRow & Record<string, unknown>;

/** In-memory account: server ids, an offline switch, refusals by collection, a log of calls that reached it. */
function fakeAccount(userId = "u1") {
  const tables = new Map<string, Row[]>();
  const calls: string[] = [];
  let offline = false;
  let seq = 0;
  const refuse = new Set<string>();
  const table = (name: string) => tables.get(name) ?? (tables.set(name, []), tables.get(name)!);
  const net = (what: string) => {
    if (offline) throw new TypeError("Failed to fetch");
    calls.push(what);
  };
  const collection = <T extends BaseRow>(name: string): Collection<T> => ({
    async list(where) {
      net(`list ${name}`);
      const rows = table(name).slice() as unknown as T[];
      return where ? rows.filter(where) : rows;
    },
    async get(id) {
      net(`get ${name}`);
      return (table(name).find((r) => r.id === id) as unknown as T) ?? null;
    },
    async insert(row) {
      net(`insert ${name}`);
      if (refuse.has(name)) throw Object.assign(new Error(`${name}: new row violates row-level security policy`), { code: "42501" });
      const saved = { ...(row as object), id: `srv-${++seq}`, created_at: `2026-12-16T08:00:${String(seq).padStart(2, "0")}Z` } as Row;
      table(name).push(saved);
      return saved as unknown as T;
    },
    async update(id, patch) {
      net(`update ${name} ${id}`);
      const row = table(name).find((r) => r.id === id);
      if (!row) throw new Error(`Nie ma rekordu ${id} w kolekcji ${name}`);
      Object.assign(row, patch);
      return { ...row } as unknown as T;
    },
    async remove(id) {
      net(`remove ${name} ${id}`);
      tables.set(name, table(name).filter((r) => r.id !== id));
    },
    async exportAll() {
      net(`export ${name}`);
      return table(name).slice() as unknown as T[];
    },
    async clear() {
      net(`clear ${name}`);
      tables.set(name, []);
    },
  });
  const backend: CollectionBackend = {
    userId,
    handles: (name) => name !== "device_only",
    collection: <T extends BaseRow>(name: string) => (name === "device_only" ? null : collection<T>(name)),
  };
  return {
    backend,
    tables,
    calls,
    setOffline: (v: boolean) => {
      offline = v;
    },
    refuse: (name: string) => refuse.add(name),
  };
}

function setup() {
  const account = fakeAccount();
  const device = memoryStore();
  let n = 0;
  const dropped: unknown[] = [];
  const counts: number[] = [];
  const q = queuedBackend(account.backend, device, {
    newId: () => `t${++n}`,
    now: () => new Date("2026-12-16T07:00:00Z"),
    onDropped: (ops) => dropped.push(...ops),
    onPendingChange: (c) => counts.push(c),
  });
  const meals = q.collection<Row>("meals")!;
  return { account, device, q, meals, dropped, counts };
}

describe("queuedBackend", () => {
  it("online: writes go straight to the account, nothing is queued", async () => {
    const { account, q, meals, device } = setup();
    const row = await meals.insert({ name: "owsianka", kcal: 400 } as never);
    expect(row.id).toBe("srv-1");
    expect(await q.pendingCount()).toBe(0);
    expect(await device.getItem(`${SYNC_QUEUE_PREFIX}u1`)).toBeNull();
    expect(account.calls).toEqual(["insert meals"]);
  });

  it("offline: an entry is kept on the device, shown with a marker, and sent when back online", async () => {
    const { account, q, meals, counts } = setup();
    await meals.insert({ name: "jajka", kcal: 300 } as never); // srv-1, online
    account.setOffline(true);
    const pending = await meals.insert({ name: "makaron", kcal: 600 } as never);
    expect(pending).toMatchObject({ id: "pending:t1", name: "makaron", pendingSync: true });
    await meals.update(pending.id, { kcal: 650 } as never);
    expect(await q.pendingCount()).toBe(1); // coalesced into one insert
    expect(counts.at(-1)).toBe(1);
    await expect(meals.list()).rejects.toThrow(); // reads still need the account
    account.setOffline(false);
    const view = await meals.list();
    expect(view.map((r) => [r.id, r.kcal, r.pendingSync ?? false])).toEqual([["srv-1", 300, false], ["pending:t1", 650, true]]);
    const result = await q.flush();
    expect(result).toEqual({ sent: 1, dropped: [], remaining: 0 });
    expect(account.tables.get("meals")!.map((r) => [r.id, r.name, r.kcal])).toEqual([["srv-1", "jajka", 300], ["srv-2", "makaron", 650]]);
    expect(await q.pendingCount()).toBe(0);
    expect(counts.at(-1)).toBe(0);
  });

  it("keeps the order: while something waits, new writes queue behind it, and the next online write sends all", async () => {
    const { account, meals, q } = setup();
    const a = await meals.insert({ name: "a", kcal: 1 } as never);
    account.setOffline(true);
    await meals.update(a.id, { kcal: 2 } as never);
    await meals.remove(a.id);
    expect(await q.pendingCount()).toBe(1); // update + remove = remove
    account.setOffline(false);
    account.calls.length = 0;
    await meals.insert({ name: "b", kcal: 3 } as never);
    expect(account.calls).toEqual(["remove meals srv-1", "insert meals"]);
    expect(account.tables.get("meals")!.map((r) => r.name)).toEqual(["b"]);
  });

  it("rewrites a temp id in later ops of other collections (e.g. a habit log of a habit created offline)", async () => {
    const { account, q } = setup();
    const habits = q.collection<Row>("habits")!;
    const logs = q.collection<Row>("habit_logs")!;
    account.setOffline(true);
    const habit = await habits.insert({ name: "rozciąganie" } as never);
    await logs.insert({ habit_id: habit.id, day: "2026-12-16" } as never);
    account.setOffline(false);
    await q.flush();
    const saved = account.tables.get("habits")![0]!;
    expect(account.tables.get("habit_logs")![0]).toMatchObject({ habit_id: saved.id, day: "2026-12-16" });
  });

  it("a refused write is dropped and reported, the rest still goes", async () => {
    const { account, q, dropped } = setup();
    const water = q.collection<Row>("water_days")!;
    const meals = q.collection<Row>("meals")!;
    account.setOffline(true);
    await water.insert({ day: "2026-12-16", ml: 500 } as never);
    await meals.insert({ name: "x", kcal: 1 } as never);
    account.setOffline(false);
    account.refuse("water_days");
    const result = await q.flush();
    expect(result.sent).toBe(1);
    expect(result.remaining).toBe(0);
    expect(dropped).toEqual([expect.objectContaining({ kind: "insert", collection: "water_days" })]);
    expect(account.tables.get("meals")).toHaveLength(1);
  });

  it("an update of a row deleted on the server meanwhile is dropped and reported", async () => {
    const { account, q, meals, dropped } = setup();
    const a = await meals.insert({ name: "a", kcal: 1 } as never);
    await meals.list(); // remembers the row
    account.setOffline(true);
    const shown = await meals.update(a.id, { kcal: 9 } as never);
    expect(shown).toMatchObject({ id: a.id, name: "a", kcal: 9, pendingSync: true });
    account.setOffline(false);
    account.tables.set("meals", []);
    await q.flush();
    expect(dropped).toEqual([expect.objectContaining({ kind: "update", id: a.id })]);
  });

  it("flush stops while still offline and keeps everything", async () => {
    const { account, q, meals } = setup();
    account.setOffline(true);
    await meals.insert({ name: "a" } as never);
    await meals.insert({ name: "b" } as never);
    expect(await q.flush()).toEqual({ sent: 0, dropped: [], remaining: 2 });
  });

  it("the view flag never reaches the server", async () => {
    const { account, meals } = setup();
    const a = await meals.insert({ name: "a", kcal: 1, pendingSync: true } as never);
    await meals.update(a.id, { kcal: 2, pendingSync: true } as never);
    expect(account.tables.get("meals")![0]).not.toHaveProperty("pendingSync");
  });

  it("a non-network error online is thrown, not queued", async () => {
    const { account, q, meals } = setup();
    account.refuse("meals");
    await expect(meals.insert({ name: "a" } as never)).rejects.toThrow(/row-level security/);
    expect(await q.pendingCount()).toBe(0);
  });

  it("clear() drops that collection's queued ops; the queue is per account and survives a restart", async () => {
    const { account, device, q, meals } = setup();
    const water = q.collection<Row>("water_days")!;
    account.setOffline(true);
    await meals.insert({ name: "a" } as never);
    await water.insert({ ml: 1 } as never);
    // a new wrapper on the same device storage (app restart) sees the same queue
    const again = queuedBackend(account.backend, device);
    expect(await again.pendingCount()).toBe(2);
    account.setOffline(false);
    await meals.clear();
    expect(await q.pendingCount()).toBe(1);
    const other = queuedBackend(fakeAccount("u2").backend, device);
    expect(await other.pendingCount()).toBe(0);
  });

  it("collections without a table stay null; ignores a corrupt stored queue", async () => {
    const { q, device } = setup();
    expect(q.collection("device_only")).toBeNull();
    await device.setItem(`${SYNC_QUEUE_PREFIX}u1`, "{not json");
    expect(await q.pendingCount()).toBe(0);
  });
});

describe("review fixes", () => {
  it("a row created offline has created_at in lists (screens sort by it); it is not sent", async () => {
    const { account, meals } = setup();
    account.setOffline(true);
    await meals.insert({ name: "a" } as never);
    account.setOffline(false);
    account.setOffline(true);
    // reads need the account, so look at the queued view through a fresh list once online but before flushing
    account.setOffline(false);
    const rows = (await meals.list()) as Row[];
    const row = rows[0];
    expect(row?.created_at).toBe("2026-12-16T07:00:00.000Z");
    expect(() => [...(await_sorted([row!]))]).not.toThrow();
  });

  it("edit and delete of a row still shown with its temp id after the queue was sent go to the server row", async () => {
    const { account, q, meals } = setup();
    account.setOffline(true);
    const shown = await meals.insert({ name: "a", kcal: 1 } as never);
    account.setOffline(false);
    await q.flush();
    await meals.update(shown.id, { kcal: 5 } as never);
    expect(account.tables.get("meals")![0]).toMatchObject({ id: "srv-1", kcal: 5 });
    expect((await meals.get(shown.id))?.id).toBe("srv-1");
    await meals.remove(shown.id);
    expect(account.tables.get("meals")).toEqual([]);
    expect(await q.pendingCount()).toBe(0);
  });

  it("an online insert referencing an entry still queued waits behind it instead of sending a temp id", async () => {
    const { account, q } = setup();
    const habits = q.collection<Row>("habits")!;
    const logs = q.collection<Row>("habit_logs")!;
    account.setOffline(true);
    const habit = await habits.insert({ name: "x" } as never);
    account.setOffline(false);
    // queue is flushed first by write(); afterwards the reference is translated
    await logs.insert({ habit_id: habit.id } as never);
    expect(account.tables.get("habit_logs")![0]).toMatchObject({ habit_id: account.tables.get("habits")![0]!.id });
  });

  it("replay stops (and keeps the ops) when another account is signed in", async () => {
    const account = fakeAccount();
    const device = memoryStore();
    let current = true;
    const q = queuedBackend(account.backend, device, { isCurrent: async () => current });
    const meals = q.collection<Row>("meals")!;
    account.setOffline(true);
    await meals.insert({ name: "a" } as never);
    account.setOffline(false);
    current = false;
    expect(await q.flush()).toEqual({ sent: 0, dropped: [], remaining: 1 });
    current = true;
    expect((await q.flush()).sent).toBe(1);
  });

  it("exposes the unwrapped backend for the migration", () => {
    const { q, account } = setup();
    expect(q.inner).toBe(account.backend);
  });
});

function await_sorted(rows: Row[]) {
  return rows.slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
}

describe("queuedRemote", () => {
  it("wraps the signed-in backend once per account and is null when signed out", async () => {
    const account = fakeAccount();
    let current: CollectionBackend | null = account.backend;
    const remote = queuedRemote({ current: async () => current }, memoryStore());
    const a = await remote.active();
    expect(a).not.toBeNull();
    expect(await remote.active()).toBe(a);
    current = null;
    expect(await remote.current()).toBeNull();
  });
});
