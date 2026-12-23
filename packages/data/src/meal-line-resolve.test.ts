import { describe, expect, it } from "vitest";
import { parseMealLine } from "@wydolni/core/meal-line";
import { mealLineFoods, resolveLineItem } from "./nutrition-day";
import type { Food } from "./nutrition";

function item(line: string, foods: Food[], i = 0) {
  const it = parseMealLine(line, mealLineFoods(foods)).items[i];
  if (!it) throw new Error("missing item");
  return it;
}

const own = { id: "own-1", name: "Mój serek", kcal_per_100g: 200, piece_g: 50, serving_g: null } as Food;

describe("one-line meal resolve", () => {
  it("puts the user's own foods first", () => {
    const foods = mealLineFoods([own]);
    expect(foods[0]).toMatchObject({ id: "own-1", own: true, pieceG: 50 });
    expect(foods.length).toBeGreaterThan(50);
  });

  it("resolves a typed weight to exact kcal with no range", () => {
    const r = resolveLineItem(item("200 g Mój serek", [own]), [own]);
    expect(r?.own?.id).toBe("own-1");
    expect(r?.grams).toBe(200);
    expect(r?.kcal).toBe(400);
    expect(r?.kcalRange).toBeNull();
  });

  it("gives a range for a piece-based estimate and exact kcal after the user edits the grams", () => {
    const it = item("2 Mój serek", [own]);
    const r = resolveLineItem(it, [own]);
    expect(r?.grams).toBe(100);
    expect(r?.kcalRange).toEqual({ low: 160, high: 240 });
    const edited = resolveLineItem(it, [own], 80);
    expect(edited?.kcal).toBe(160);
    expect(edited?.kcalRange).toBeNull();
  });

  it("resolves a generic food by code and returns null for unknown or zero amounts", () => {
    const line = "150 g banan, nieznanyprodukt xyz";
    const banan = item(line, []);
    const r = resolveLineItem(banan, []);
    expect(r?.generic).not.toBeNull();
    expect(r?.own).toBeNull();
    expect(r && r.kcal > 0).toBe(true);
    expect(resolveLineItem(item(line, [], 1), [])).toBeNull();
    expect(resolveLineItem(banan, [], 0)).toBeNull();
  });
});

describe("logResolvedLineItems", () => {
  const two = () => [resolveLineItem(item("200 g Mój serek", [own]), [own]), resolveLineItem(item("100 g Mój serek", [own]), [own])].flatMap((r) => (r ? [r] : []));

  it("saves every resolved item and returns the new row ids", async () => {
    const { logResolvedLineItems } = await import("./nutrition-day");
    const rows: unknown[] = [];
    const repo = {
      findOrAddFood: async () => own,
      addMeal: async (input: unknown) => {
        rows.push(input);
        return { id: `row-${rows.length}` };
      },
    };
    const ids = await logResolvedLineItems(repo as never, "2026-12-08", "lunch", two(), "2026-12-08T11:15:00.000Z");
    expect(ids).toEqual(["row-1", "row-2"]);
    expect(rows[0]).toMatchObject({ day: "2026-12-08", meal_type: "lunch", name: "Mój serek", eaten_at: "2026-12-08T11:15:00.000Z" });
  });

  it("reports the rows saved before a failure so the caller can undo them", async () => {
    const { logResolvedLineItems } = await import("./nutrition-day");
    let n = 0;
    const repo = {
      findOrAddFood: async () => own,
      addMeal: async () => {
        n += 1;
        if (n === 2) throw new Error("offline");
        return { id: "row-1" };
      },
    };
    await expect(logResolvedLineItems(repo as never, "2026-12-08", "lunch", two())).rejects.toMatchObject({ savedIds: ["row-1"] });
  });
});
