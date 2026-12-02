import { describe, expect, it } from "vitest";
import { localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { hasCollection } from "./optional";
import { summarizeShoes } from "@wydolni/core/shoes";
import { createActivitiesRepo } from "./activities";
import { createShoesRepo, DEFAULT_SHOE_LIMIT_M, loadShoeOverview, loadShoesForJournal, shoeChoices, suggestShoeId } from "./shoes";
import { memoryStore } from "./store";

describe("createShoesRepo", () => {
  it("domyślne: limit 650 km, rola daily, aktywny, prywatny", async () => {
    const repo = createShoesRepo(memoryStore());
    const s = await repo.add({ brand: " Nike ", model: "Pegasus 41", nickname: "  " });
    expect(s).toMatchObject({
      user_id: LOCAL_USER_ID,
      brand: "Nike",
      nickname: null,
      role: "daily",
      status: "active",
      initial_distance_m: 0,
      limit_distance_m: DEFAULT_SHOE_LIMIT_M,
      is_public: false,
    });
  });

  it("wycofane na końcu listy; przywrócenie", async () => {
    const repo = createShoesRepo(memoryStore());
    const a = await repo.add({ brand: "A", model: "1" });
    await repo.add({ brand: "B", model: "2", role: "race", limit_distance_m: 400_000 });
    await repo.retire(a.id, "2026-11-02");
    expect((await repo.list()).map((s) => s.brand)).toEqual(["B", "A"]);
    expect((await repo.list())[1]).toMatchObject({ status: "retired", retired_on: "2026-11-02" });
    await repo.reactivate(a.id);
    expect((await repo.list()).map((s) => s.status)).toEqual(["active", "active"]);
  });

  it("aktywności: null bez dziennika, lista z dziennikiem", async () => {
    const store = memoryStore();
    const repo = createShoesRepo(store);
    expect(await hasCollection(store, "activities")).toBe(false);
    expect(await repo.activities()).toBeNull();
    const journal = localCollection<{ id: string; created_at: string; user_id: string; shoe_id: string | null; distance_m: number }>(
      store,
      "activities",
    );
    await journal.insert({ user_id: LOCAL_USER_ID, shoe_id: "s1", distance_m: 10_000 });
    await journal.insert({ user_id: "inny", shoe_id: "s1", distance_m: 10_000 });
    expect(await repo.activities()).toHaveLength(1);
  });

  it("edycja przebiegu ręcznego, usuwanie i czyszczenie", async () => {
    const repo = createShoesRepo(memoryStore());
    const s = await repo.add({ brand: "A", model: "1", initial_distance_m: -5 });
    expect(s.initial_distance_m).toBe(0);
    expect((await repo.update(s.id, { initial_distance_m: 120_000 })).initial_distance_m).toBe(120_000);
    await repo.remove(s.id);
    expect(await repo.list()).toEqual([]);
    await repo.add({ brand: "B", model: "2" });
    await repo.clear();
    expect(await repo.exportAll()).toEqual([]);
  });
});

describe("buty w dzienniku", () => {
  it("bez modułu butów pole ukryte (null); para z dziennika podnosi przebieg", async () => {
    const store = memoryStore();
    expect(await loadShoesForJournal(store)).toBeNull();
    const shoes = createShoesRepo(store);
    const pair = await shoes.add({ brand: "Nike", model: "Pegasus 41", initial_distance_m: 120_000 });
    const old = await shoes.add({ brand: "Asics", model: "Novablast" });
    await shoes.retire(old.id, "2026-11-01");
    const list = (await loadShoesForJournal(store))!;
    expect(shoeChoices(list).map((s) => s.id)).toEqual([pair.id]);
    expect(shoeChoices(list, old.id).map((s) => s.id)).toEqual([pair.id, old.id]);

    const journal = createActivitiesRepo(store);
    const first = await journal.addManual({
      started_at: "2026-11-01T08:00:00Z",
      local_date: "2026-11-01",
      distance_m: 10_500,
      catalog_unit_code: "E1",
    });
    // brak historii → brak podpowiedzi; po przypisaniu pary podpowiedź dla kolejnego biegu
    expect(suggestShoeId(list, await journal.list(), { sport: "run" })).toBeNull();
    await journal.update(first.id, { shoe_id: pair.id });
    expect(suggestShoeId(list, await journal.list(), { sport: "run", catalog_unit_code: "E2" })).toBe(pair.id);
    expect(suggestShoeId(list, await journal.list(), { sport: "run" }, first.id)).toBeNull();

    const [summary] = summarizeShoes(await shoes.list(), (await shoes.activities())!);
    expect(summary!.summary.distanceM).toBe(130_500);
    // wpis ręczny od razu z parą
    await journal.addManual({ started_at: "2026-11-02T08:00:00Z", local_date: "2026-11-02", distance_m: 5_000, shoe_id: pair.id });
    expect(summarizeShoes(await shoes.list(), (await shoes.activities())!)[0]!.summary.distanceM).toBe(135_500);
  });
});

describe("loadShoeOverview", () => {
  it("zwraca buty z podsumowaniem", async () => {
    const repo = createShoesRepo(memoryStore());
    await repo.add({ brand: "A", model: "1", initial_distance_m: 10_000 });
    const overview = await loadShoeOverview(repo);
    expect(overview?.list).toHaveLength(1);
    expect(overview?.list[0]?.summary.distanceM).toBe(10_000);
  });

  it("zwraca null, gdy odczyt zawodzi", async () => {
    const repo = createShoesRepo(memoryStore());
    const broken = { list: () => Promise.reject(new Error("boom")), activities: repo.activities };
    expect(await loadShoeOverview(broken)).toBeNull();
  });
});
