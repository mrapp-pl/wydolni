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
