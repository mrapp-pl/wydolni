import { describe, expect, it } from "vitest";
import { DEFAULT_FUEL_PRODUCTS } from "@wydolni/core/fueling";
import { createFuelRepo, FUEL_LIMITS, isValidFuelInput, toFuelProduct, type FuelProductInput, type FuelProductRow } from "./fuel";
import { memoryStore } from "./store";

const valid: FuelProductInput = { name: "Żel", kind: "gel", carbsG: 25 };

describe("isValidFuelInput", () => {
  it("przyjmuje minimalny poprawny wpis i wartości graniczne", () => {
    expect(isValidFuelInput(valid)).toBe(true);
    expect(
      isValidFuelInput({
        name: "x".repeat(FUEL_LIMITS.nameLength),
        kind: "drink",
        carbsG: FUEL_LIMITS.carbsG,
        sodiumMg: FUEL_LIMITS.sodiumMg,
        caffeineMg: FUEL_LIMITS.caffeineMg,
        volumeMl: FUEL_LIMITS.volumeMl,
      }),
    ).toBe(true);
  });

  it("odrzuca pustą lub zbyt długą nazwę (po przycięciu spacji)", () => {
    expect(isValidFuelInput({ ...valid, name: "   " })).toBe(false);
    expect(isValidFuelInput({ ...valid, name: "x".repeat(FUEL_LIMITS.nameLength + 1) })).toBe(false);
  });

  it("odrzuca węglowodany spoza zakresu i nieskończone", () => {
    for (const carbsG of [0, -5, FUEL_LIMITS.carbsG + 1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(isValidFuelInput({ ...valid, carbsG })).toBe(false);
    }
  });

  it("odrzuca sód, kofeinę i objętość spoza zakresu; objętość musi być ≥ 1", () => {
    expect(isValidFuelInput({ ...valid, sodiumMg: FUEL_LIMITS.sodiumMg + 1 })).toBe(false);
    expect(isValidFuelInput({ ...valid, sodiumMg: -1 })).toBe(false);
    expect(isValidFuelInput({ ...valid, caffeineMg: FUEL_LIMITS.caffeineMg + 1 })).toBe(false);
    expect(isValidFuelInput({ ...valid, volumeMl: 0 })).toBe(false);
    expect(isValidFuelInput({ ...valid, volumeMl: FUEL_LIMITS.volumeMl + 1 })).toBe(false);
    expect(isValidFuelInput({ ...valid, volumeMl: null })).toBe(true);
  });

  it("odrzuca nieznany rodzaj produktu", () => {
    expect(isValidFuelInput({ ...valid, kind: "pill" as never })).toBe(false);
  });
});

describe("toFuelProduct", () => {
  const row: FuelProductRow = {
    id: "1",
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    user_id: "u",
    name: "Izo",
    kind: "drink",
    carbs_g: 30,
    sodium_mg: 400,
    caffeine_mg: 0,
    volume_ml: 500,
  } as FuelProductRow;

  it("mapuje pola i dodaje objętość tylko, gdy jest", () => {
    expect(toFuelProduct(row)).toEqual({ id: "1", name: "Izo", kind: "drink", carbsG: 30, sodiumMg: 400, caffeineMg: 0, volumeMl: 500 });
    expect(toFuelProduct({ ...row, volume_ml: null })).not.toHaveProperty("volumeMl");
  });
});

describe("createFuelRepo", () => {
  it("add przycina nazwę, domyślnie zeruje sód i kofeinę, a list zwraca tylko własne", async () => {
    const repo = createFuelRepo(memoryStore());
    const row = await repo.add({ name: "  Mój żel  ", kind: "gel", carbsG: 30 });
    expect(row).toMatchObject({ name: "Mój żel", sodium_mg: 0, caffeine_mg: 0, volume_ml: null });
    expect(await repo.list()).toHaveLength(1);
  });

  it("all zwraca produkty domyślne, a potem własne", async () => {
    const repo = createFuelRepo(memoryStore());
    await repo.add(valid);
    const all = await repo.all();
    expect(all.slice(0, DEFAULT_FUEL_PRODUCTS.length)).toEqual(DEFAULT_FUEL_PRODUCTS);
    expect(all).toHaveLength(DEFAULT_FUEL_PRODUCTS.length + 1);
    expect(all.at(-1)?.name).toBe("Żel");
  });

  it("add i update odrzucają niepoprawne wartości i niczego nie zapisują", async () => {
    const repo = createFuelRepo(memoryStore());
    const row = await repo.add(valid);
    await expect(repo.add({ ...valid, carbsG: 0 })).rejects.toThrow("Niepoprawne wartości produktu");
    await expect(repo.update(row.id, { ...valid, name: "" })).rejects.toThrow("Niepoprawne wartości produktu");
    expect(await repo.list()).toHaveLength(1);
    expect((await repo.list())[0]?.name).toBe("Żel");
  });

  it("update zmienia pola, remove usuwa, clear czyści", async () => {
    const repo = createFuelRepo(memoryStore());
    const a = await repo.add(valid);
    const b = await repo.add({ ...valid, name: "Guma", kind: "chew" });
    const updated = await repo.update(a.id, { ...valid, name: "Żel 2", carbsG: 40 });
    expect(updated).toMatchObject({ name: "Żel 2", carbs_g: 40 });
    await repo.remove(b.id);
    expect((await repo.list()).map((r) => r.name)).toEqual(["Żel 2"]);
    expect(await repo.exportAll()).toHaveLength(1);
    await repo.clear();
    expect(await repo.list()).toHaveLength(0);
  });

  it("dwa repozytoria na jednym magazynie widzą te same dane", async () => {
    const store = memoryStore();
    await createFuelRepo(store).add(valid);
    expect(await createFuelRepo(store).list()).toHaveLength(1);
  });
});
