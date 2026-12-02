import { describe, expect, it } from "vitest";
import { paceAtPercent, percentPaceTable, PERCENT_PACE_STEPS } from "./percent-pace";

describe("paceAtPercent", () => {
  it("100% is the reference pace", () => {
    const r = paceAtPercent(300, 100)!;
    expect(r.paceSPerKm).toBe(300);
    expect(r.speedKmh).toBe(12);
  });

  it("85% of 5:00/km is slower: about 5:53/km", () => {
    expect(paceAtPercent(300, 85)!.paceSPerKm).toBe(353);
  });

  it("110% of 5:00/km is faster: about 4:33/km", () => {
    expect(paceAtPercent(300, 110)!.paceSPerKm).toBe(273);
  });

  it("rejects values outside the range and non-finite input", () => {
    expect(paceAtPercent(119, 90)).toBeNull();
    expect(paceAtPercent(1801, 90)).toBeNull();
    expect(paceAtPercent(300, 49)).toBeNull();
    expect(paceAtPercent(300, 131)).toBeNull();
    expect(paceAtPercent(NaN, 90)).toBeNull();
    expect(paceAtPercent(300, Infinity)).toBeNull();
  });
});

describe("percentPaceTable", () => {
  it("has one row per step, getting faster as the percent grows", () => {
    const rows = percentPaceTable(330)!;
    expect(rows.map((r) => r.percent)).toEqual([...PERCENT_PACE_STEPS]);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.paceSPerKm).toBeLessThan(rows[i - 1]!.paceSPerKm);
  });

  it("is null for an invalid reference pace", () => {
    expect(percentPaceTable(0)).toBeNull();
  });
});
