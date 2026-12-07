import { describe, expect, it } from "vitest";
import { ownFoodFromForm } from "./own-food";

describe("ownFoodFromForm", () => {
  it("maps a complete form, accepting Polish decimals", () => {
    const r = ownFoodFromForm({ name: " Skyr ", brand: " Piątnica ", kcal: "63", protein: "11,5", carbs: "4", fat: "0.2", serving: "150", piece: "", gi: "35.4" });
    expect(r).toEqual({
      ok: true,
      values: { name: "Skyr", brand: "Piątnica", kcal_per_100g: 63, protein_g_per_100g: 11.5, carbs_g_per_100g: 4, fat_g_per_100g: 0.2, serving_g: 150, piece_g: null, glycemic_index: 35 },
    });
  });

  it("needs only a name and calories; empty optional fields become null", () => {
    expect(ownFoodFromForm({ name: "Chleb", kcal: "250" })).toEqual({
      ok: true,
      values: { name: "Chleb", brand: null, kcal_per_100g: 250, protein_g_per_100g: null, carbs_g_per_100g: null, fat_g_per_100g: null, serving_g: null, piece_g: null, glycemic_index: null },
    });
  });

  it("reports required, number and range errors per field", () => {
    const r = ownFoodFromForm({ name: "  ", kcal: "", protein: "abc", carbs: "101", fat: "-1", serving: "0", gi: "111" });
    expect(r).toEqual({ ok: false, errors: { name: "required", kcal: "required", protein: "number", carbs: "range", fat: "number", serving: "range", gi: "range" } });
  });

  it("accepts the range edges and rejects just outside", () => {
    expect(ownFoodFromForm({ name: "x", kcal: "900", protein: "100", serving: "2000", gi: "110" }).ok).toBe(true);
    expect(ownFoodFromForm({ name: "x", kcal: "900.1" })).toEqual({ ok: false, errors: { kcal: "range" } });
    expect(ownFoodFromForm({ name: "x", kcal: "0" }).ok).toBe(true);
  });

  it("rejects non-finite looking input", () => {
    expect(ownFoodFromForm({ name: "x", kcal: "1e5" })).toEqual({ ok: false, errors: { kcal: "number" } });
    expect(ownFoodFromForm({ name: "x", kcal: "Infinity" })).toEqual({ ok: false, errors: { kcal: "number" } });
  });
});
