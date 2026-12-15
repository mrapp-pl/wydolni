import { describe, expect, it } from "vitest";
import { PLATE_SHARES, PLATE_SHARE_WEIGHT, splitPlate } from "./plate-split";

const sumGrams = (r: ReturnType<typeof splitPlate>) => r.items.reduce((a, b) => a + b.grams, 0);

describe("splitPlate", () => {
  it("returns the whole total for a single item", () => {
    expect(splitPlate(350, [{ foodId: "rice", proportion: 1 }]).items).toEqual([{ foodId: "rice", grams: 350 }]);
  });

  it("splits by proportion on any scale", () => {
    const r = splitPlate(400, [
      { foodId: "a", proportion: 50 },
      { foodId: "b", proportion: 30 },
      { foodId: "c", proportion: 20 },
    ]);
    expect(r.items.map((i) => i.grams)).toEqual([200, 120, 80]);
    expect(r.warning).toBeUndefined();
  });

  it("subtracts the tare before splitting", () => {
    const r = splitPlate(650, [{ foodId: "a", proportion: 1 }, { foodId: "b", proportion: 1 }], { tareGrams: 250 });
    expect(r.netGrams).toBe(400);
    expect(r.items.map((i) => i.grams)).toEqual([200, 200]);
  });

  it("warns when the total does not exceed the tare", () => {
    const r = splitPlate(250, [{ foodId: "a", proportion: 1 }], { tareGrams: 300 });
    expect(r.warning).toBe("total_not_above_tare");
    expect(sumGrams(r)).toBe(0);
  });

  it("warns on all-zero or invalid proportions", () => {
    const r = splitPlate(300, [{ foodId: "a", proportion: 0 }, { foodId: "b", proportion: Number.NaN }]);
    expect(r.warning).toBe("no_proportions");
    expect(r.netGrams).toBe(300);
    expect(sumGrams(r)).toBe(0);
  });

  it("warns on a non-finite or negative total", () => {
    expect(splitPlate(Number.NaN, [{ foodId: "a", proportion: 1 }]).warning).toBe("invalid_total");
    expect(splitPlate(-5, [{ foodId: "a", proportion: 1 }]).warning).toBe("invalid_total");
  });

  it("gives zero-proportion items 0 g", () => {
    const r = splitPlate(100, [{ foodId: "a", proportion: 1 }, { foodId: "b", proportion: 0 }]);
    expect(r.items.map((i) => i.grams)).toEqual([100, 0]);
  });

  it("uses largest remainder so thirds sum exactly", () => {
    const r = splitPlate(100, [1, 1, 1].map((p, i) => ({ foodId: `f${i}`, proportion: p })));
    expect(r.items.map((i) => i.grams)).toEqual([34, 33, 33]);
  });

  it("enforces the minimum portion, taking from the largest item", () => {
    const r = splitPlate(100, [{ foodId: "a", proportion: 100 }, { foodId: "b", proportion: 1 }], { minGramsPerItem: 5 });
    expect(r.items.map((i) => i.grams)).toEqual([95, 5]);
  });

  it("flags when the minimum cannot be met", () => {
    const r = splitPlate(8, [{ foodId: "a", proportion: 1 }, { foodId: "b", proportion: 1 }], { minGramsPerItem: 5 });
    expect(r.warning).toBe("min_not_met");
    expect(sumGrams(r)).toBe(8);
  });

  it("always sums exactly to the net total (seeded random cases)", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let n = 0; n < 500; n++) {
      const count = 1 + Math.floor(rnd() * 6);
      const items = Array.from({ length: count }, (_, i) => ({ foodId: `f${i}`, proportion: rnd() < 0.15 ? 0 : rnd() * 10 }));
      const total = Math.round(rnd() * 1500);
      const tare = Math.round(rnd() * 300);
      const min = 1 + Math.floor(rnd() * 5);
      const r = splitPlate(total, items, { tareGrams: tare, minGramsPerItem: min });
      if (r.warning === "no_proportions" || r.warning === "total_not_above_tare") continue;
      expect(sumGrams(r)).toBe(r.netGrams);
      for (const g of r.items) expect(Number.isInteger(g.grams) && g.grams >= 0).toBe(true);
    }
  });
});

describe("PLATE_SHARE_WEIGHT", () => {
  it("orders less < normal < more and splits a weighed plate exactly", () => {
    const [less, normal, more] = PLATE_SHARES.map((k) => PLATE_SHARE_WEIGHT[k]);
    expect(less).toBeLessThan(normal ?? 0);
    expect(normal).toBeLessThan(more ?? 0);
    const r = splitPlate(
      603,
      PLATE_SHARES.map((k) => ({ foodId: k, proportion: PLATE_SHARE_WEIGHT[k] })),
      { tareGrams: 250 },
    );
    expect(r.netGrams).toBe(353);
    expect(sumGrams(r)).toBe(353);
    expect(r.items.map((i) => i.grams)).toEqual([50, 101, 202]);
  });
});
