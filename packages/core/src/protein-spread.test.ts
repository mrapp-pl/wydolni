import { describe, expect, it } from "vitest";
import { PROTEIN_SPREAD, proteinSpread } from "./protein-spread";

const e = (slot: string, proteinG: number | null) => ({ slot, proteinG });

describe("proteinSpread", () => {
  it("flags one dominant slot on a finished day", () => {
    const r = proteinSpread([e("breakfast", 10), e("dinner", 60)], true);
    expect(r.concentrated).toBe(true);
    expect(r.top?.slot).toBe("dinner");
    expect(r.totalG).toBe(70);
  });

  it("sums entries of the same slot", () => {
    const r = proteinSpread([e("lunch", 20), e("lunch", 20), e("dinner", 20)], true);
    expect(r.slots.find((s) => s.slot === "lunch")?.proteinG).toBe(40);
    expect(r.concentrated).toBe(true); // 40 of 60 g
  });

  it("does not flag exactly at the threshold", () => {
    const r = proteinSpread([e("a", 60), e("b", 40)], true); // exactly 0.6
    expect(PROTEIN_SPREAD.dominantShare).toBe(0.6);
    expect(r.concentrated).toBe(false);
    expect(proteinSpread([e("a", 61), e("b", 39)], true).concentrated).toBe(true);
  });

  it("gives no flag with fewer than 2 slots", () => {
    expect(proteinSpread([e("dinner", 80)], true).concentrated).toBe(false);
    expect(proteinSpread([e("dinner", 40), e("dinner", 40)], true).concentrated).toBe(false);
  });

  it("gives no flag under the minimum total", () => {
    expect(proteinSpread([e("a", 35), e("b", 4)], true).concentrated).toBe(false); // 39 g
    expect(proteinSpread([e("a", 36), e("b", 4)], true).concentrated).toBe(true); // 40 g
  });

  it("never judges a day in progress", () => {
    const r = proteinSpread([e("breakfast", 5), e("lunch", 70)], false);
    expect(r.concentrated).toBe(false);
    expect(r.top?.slot).toBe("lunch");
  });

  it("ignores null, zero, negative and non-finite protein", () => {
    const r = proteinSpread([e("a", null), e("b", 0), e("c", -5), e("d", Number.NaN), e("e", 50)], true);
    expect(r.slots).toHaveLength(1);
    expect(r.concentrated).toBe(false);
  });

  it("handles empty input", () => {
    const r = proteinSpread([], true);
    expect(r).toEqual({ totalG: 0, slots: [], top: null, concentrated: false });
  });
});
