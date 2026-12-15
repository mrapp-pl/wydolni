import { describe, expect, it } from "vitest";
import { canSaveWithoutChanges, reviewTotals, type ReviewRow } from "./meal-review";

const n = (kcal: number) => ({ kcal, proteinG: 1, carbsG: 2, fatG: 3 });

describe("reviewTotals", () => {
  const rows: ReviewRow[] = [
    { include: true, nutrients: n(200), confidence: "high" },
    { include: true, nutrients: n(100), confidence: "low" },
    { include: false, nutrients: n(500), confidence: "high" },
    { include: true, nutrients: null, confidence: "medium" },
  ];
  it("sums only included, matched rows", () => {
    const totals = reviewTotals(rows);
    expect(totals.count).toBe(2);
    expect(totals.total.kcal).toBe(300);
    expect(totals.total.proteinG).toBe(2);
  });
  it("gives a range with the least sure confidence", () => {
    const { kcal } = reviewTotals(rows);
    expect(kcal?.confidence).toBe("low");
    expect(kcal!.low).toBeCloseTo(200 * 0.95 + 100 * 0.7);
    expect(kcal!.high).toBeCloseTo(200 * 1.05 + 100 * 1.3);
  });
  it("is empty and not savable with nothing ready", () => {
    const totals = reviewTotals([{ include: false, nutrients: n(10), confidence: "high" }]);
    expect(totals.count).toBe(0);
    expect(totals.kcal).toBeNull();
    expect(canSaveWithoutChanges(totals)).toBe(false);
  });
  it("is savable without changes when a row is ready", () => {
    expect(canSaveWithoutChanges(reviewTotals(rows))).toBe(true);
  });
});
