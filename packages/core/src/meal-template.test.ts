import { describe, expect, it } from "vitest";
import {
  MAX_TEMPLATE_SCALE,
  MIN_TEMPLATE_SCALE,
  TEMPLATE_SCALE_STEPS,
  clampTemplateScale,
  normalizeTemplateName,
  scaleTemplateItems,
  templateTotals,
  uniqueTemplateName,
} from "./meal-template";

const items = [
  {
    name: "Owsianka",
    kcal: 300,
    grams: 250,
    servings: null,
    protein_g: 10,
    carbs_g: 50,
    fat_g: 6,
    fiber_g: 7,
  },
  { name: "Banan", kcal: 105, grams: 118, protein_g: null, carbs_g: 27 },
];

describe("clampTemplateScale", () => {
  it("clamps to 0.5–2 and snaps to 0.05", () => {
    expect(clampTemplateScale(0.1)).toBe(0.5);
    expect(clampTemplateScale(5)).toBe(2);
    expect(clampTemplateScale(1.33)).toBe(1.35);
    expect(clampTemplateScale(Number.NaN)).toBe(1);
  });
});

describe("scaleTemplateItems", () => {
  it("returns copies at 1×", () => {
    const out = scaleTemplateItems(items, 1);
    expect(out).toEqual(items);
    expect(out[0]).not.toBe(items[0]);
  });
  it("scales amounts and rounds to 0.1, keeping nulls", () => {
    const [a, b] = scaleTemplateItems(items, 1.5);
    expect(a).toMatchObject({
      kcal: 450,
      grams: 375,
      protein_g: 15,
      carbs_g: 75,
      fat_g: 9,
      fiber_g: 10.5,
      servings: null,
    });
    expect(b).toMatchObject({
      kcal: 157.5,
      grams: 177,
      protein_g: null,
      carbs_g: 40.5,
    });
    expect(b?.fat_g).toBeUndefined();
  });
  it("rounds awkward factors and clamps out-of-range ones", () => {
    expect(
      scaleTemplateItems([{ name: "X", kcal: 33, grams: 33 }], 0.75)[0],
    ).toMatchObject({ kcal: 24.8, grams: 24.8 });
    expect(scaleTemplateItems([{ name: "X", kcal: 100 }], 10)[0]?.kcal).toBe(
      200,
    );
    expect(scaleTemplateItems([{ name: "X", kcal: 100 }], 0)[0]?.kcal).toBe(50);
  });
  it("handles an empty meal", () => {
    expect(scaleTemplateItems([], 2)).toEqual([]);
  });
});

describe("templateTotals", () => {
  it("sums with missing macros as zero", () => {
    expect(templateTotals(items)).toEqual({
      kcal: 405,
      proteinG: 10,
      carbsG: 77,
      fatG: 6,
    });
  });
  it("is zero for an empty meal", () => {
    expect(templateTotals([])).toEqual({
      kcal: 0,
      proteinG: 0,
      carbsG: 0,
      fatG: 0,
    });
  });
});

describe("template names", () => {
  it("normalises whitespace and length", () => {
    expect(normalizeTemplateName("  Śniadanie   biegacza ")).toBe(
      "Śniadanie biegacza",
    );
    expect(normalizeTemplateName("x".repeat(80))).toHaveLength(60);
  });
  it("dedupes case-insensitively with a numeric suffix", () => {
    expect(uniqueTemplateName("Owsianka", ["Banan"])).toBe("Owsianka");
    expect(uniqueTemplateName("owsianka", ["Owsianka"])).toBe("owsianka (2)");
    expect(uniqueTemplateName("Owsianka", ["Owsianka", "owsianka (2)"])).toBe(
      "Owsianka (3)",
    );
    expect(uniqueTemplateName("   ", [])).toBe("");
    expect(uniqueTemplateName("x".repeat(60), ["x".repeat(60)])).toHaveLength(
      60,
    );
  });

  it("offers scale steps that are sorted, in range and unchanged by clamping", () => {
    expect(TEMPLATE_SCALE_STEPS).toContain(1);
    expect(TEMPLATE_SCALE_STEPS[0]).toBe(MIN_TEMPLATE_SCALE);
    expect(TEMPLATE_SCALE_STEPS[TEMPLATE_SCALE_STEPS.length - 1]).toBe(MAX_TEMPLATE_SCALE);
    expect([...TEMPLATE_SCALE_STEPS]).toEqual([...TEMPLATE_SCALE_STEPS].sort((a, b) => a - b));
    for (const step of TEMPLATE_SCALE_STEPS) expect(clampTemplateScale(step)).toBe(step);
  });
});
