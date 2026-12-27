import { describe, expect, it } from "vitest";
import { localCollection, type BaseRow } from "./collection";
import { memoryStore } from "./store";

interface Shoe extends BaseRow {
  user_id: string;
  name: string;
  km: number;
}

function setup() {
  let tick = 0;
  let seq = 0;
  const store = memoryStore();
  const shoes = localCollection<Shoe>(store, "shoes", {
    now: () => new Date(Date.UTC(2026, 10, 2, 12, 0, tick++)),
    newId: () => `id-${String(seq++).padStart(3, "0")}`,
  });
  return { store, shoes };
}

describe("localCollection", () => {
  it("listBetween keeps both ends of the range and the extra condition", async () => {
    const days = localCollection<BaseRow & { day: string; kind: string }>(memoryStore(), "days");
    const between = async (...args: Parameters<typeof days.listBetween>) => (await days.listBetween(...args)).map((d) => d.day).sort();
    for (const [day, kind] of [["2026-12-01", "a"], ["2026-12-02", "b"], ["2026-12-03", "a"], ["2026-12-04", "a"]] as const) await days.insert({ day, kind });
    expect(await between("day", "2026-12-02", "2026-12-03")).toEqual(["2026-12-02", "2026-12-03"]);
    expect(await between("day", "2026-12-01", "2026-12-03", (d) => d.kind === "a")).toEqual(["2026-12-01", "2026-12-03"]);
  });

  it("nadaje id i created_at, sortuje po [created_at, id]", async () => {
    const { shoes } = setup();
    const a = await shoes.insert({ user_id: "u1", name: "Pegasus", km: 280 });
    const b = await shoes.insert({ user_id: "u1", name: "Vomero", km: 520 });
    expect(a.id).toBe("id-000");
    expect(a.created_at < b.created_at).toBe(true);
    expect((await shoes.list()).map((s) => s.name)).toEqual(["Pegasus", "Vomero"]);
  });

  it("równoległe zapisy nie gubią rekordów", async () => {
    const { shoes } = setup();
    await Promise.all(Array.from({ length: 20 }, (_, i) => shoes.insert({ user_id: "u1", name: `But ${i}`, km: i })));
    expect(await shoes.list()).toHaveLength(20);
  });

  it("update zmienia pola i ustawia updated_at, nie rusza id", async () => {
    const { shoes } = setup();
    const a = await shoes.insert({ user_id: "u1", name: "Pegasus", km: 280 });
    const u = await shoes.update(a.id, { km: 300 });
    expect(u).toMatchObject({ id: a.id, km: 300, name: "Pegasus" });
    expect(u.updated_at).not.toBeNull();
    await expect(shoes.update("brak", { km: 1 })).rejects.toThrow();
  });

  it("filtruje, usuwa i czyści", async () => {
    const { shoes } = setup();
    const a = await shoes.insert({ user_id: "u1", name: "A", km: 1 });
    await shoes.insert({ user_id: "u2", name: "B", km: 2 });
    expect(await shoes.list((s) => s.user_id === "u2")).toHaveLength(1);
    await shoes.remove(a.id);
    expect(await shoes.get(a.id)).toBeNull();
    await shoes.clear();
    expect(await shoes.exportAll()).toEqual([]);
  });

  it("listIn, insertMany and removeIn work on many rows at once", async () => {
    const { shoes } = setup();
    await shoes.insertMany(["A", "B", "C"].map((name, km) => ({ user_id: "u1", name, km })));
    await shoes.insertMany([]);
    expect((await shoes.listIn("name", ["C", "A", "none"])).map((s) => s.name)).toEqual(["A", "C"]);
    expect(await shoes.listIn("name", [])).toEqual([]);
    await shoes.removeIn("name", ["A", "B"]);
    await shoes.removeIn("name", []);
    expect((await shoes.list()).map((s) => s.name)).toEqual(["C"]);
  });

  it("removeSeen removes only the rows that did not change since they were read, and names the others", async () => {
    const { shoes } = setup();
    await shoes.insertMany(["A", "B", "C", "D"].map((name, km) => ({ user_id: "u1", name, km })));
    const [a, b, c] = await shoes.list();
    await shoes.update(b!.id, { km: 9 });
    await shoes.remove(c!.id);
    expect(await shoes.removeSeen([a!, b!, c!])).toEqual([b!.id, c!.id]);
    expect((await shoes.list()).map((s) => s.name)).toEqual(["B", "D"]);
    expect(await shoes.removeSeen([])).toEqual([]);
  });

  it("uszkodzony JSON w magazynie = pusta kolekcja", async () => {
    const store = memoryStore({ "wydolni:v1:shoes": "{nie-json" });
    expect(await localCollection<Shoe>(store, "shoes").list()).toEqual([]);
  });
});
