import { describe, expect, it } from "vitest";
import { adjustPlateItem, splitPlateWeight } from "./plate-weight";

const sum = (a: readonly number[]) => a.reduce((x, y) => x + y, 0);

describe("splitPlateWeight", () => {
  it("splits by proportions and sums exactly to the total", () => {
    const out = splitPlateWeight(400, [200, 100, 100]);
    expect(out).toEqual([200, 100, 100]);
    const odd = splitPlateWeight(100, [1, 1, 1]);
    expect(sum(odd)).toBe(100);
    expect(odd.slice().sort()).toEqual([33, 33, 34]);
  });
  it("rounds to whole grams and keeps the sum for awkward totals", () => {
    const out = splitPlateWeight(333.6, [3, 2, 7]);
    expect(out.every(Number.isInteger)).toBe(true);
    expect(sum(out)).toBe(334);
  });
  it("handles zero, one and no items", () => {
    expect(splitPlateWeight(250, [])).toEqual([]);
    expect(splitPlateWeight(250, [42])).toEqual([250]);
    expect(splitPlateWeight(0, [1, 2])).toEqual([0, 0]);
    expect(splitPlateWeight(Number.NaN, [1, 2])).toEqual([0, 0]);
    expect(splitPlateWeight(-5, [1, 2])).toEqual([0, 0]);
  });
  it("splits evenly when all proportions are zero or invalid", () => {
    expect(splitPlateWeight(300, [0, 0, Number.NaN])).toEqual([100, 100, 100]);
  });
  it("ignores negative proportions", () => {
    expect(splitPlateWeight(100, [-5, 50])).toEqual([0, 100]);
  });
});

describe("adjustPlateItem", () => {
  it("rebalance mode changes only the edited item", () => {
    expect(adjustPlateItem([200, 100, 100], 0, 250, "rebalance")).toEqual([250, 100, 100]);
  });
  it("fixedTotal mode re-splits the rest in current proportions", () => {
    expect(adjustPlateItem([200, 100, 100], 0, 100, "fixedTotal")).toEqual([100, 150, 150]);
    const out = adjustPlateItem([200, 100, 100], 1, 51, "fixedTotal");
    expect(sum(out)).toBe(400);
    expect(out[1]).toBe(51);
  });
  it("fixedTotal caps at the total and never goes negative", () => {
    expect(adjustPlateItem([200, 100, 100], 2, 900, "fixedTotal")).toEqual([0, 0, 400]);
    expect(adjustPlateItem([100, 100], 0, -20, "fixedTotal")).toEqual([0, 200]);
  });
  it("fixedTotal with zero-weight others splits evenly and a single item keeps the total", () => {
    expect(adjustPlateItem([300, 0, 0], 0, 100, "fixedTotal")).toEqual([100, 100, 100]);
    expect(adjustPlateItem([300], 0, 50, "fixedTotal")).toEqual([300]);
  });
  it("ignores an out-of-range index", () => {
    expect(adjustPlateItem([10, 20], 5, 99, "fixedTotal")).toEqual([10, 20]);
  });
});
