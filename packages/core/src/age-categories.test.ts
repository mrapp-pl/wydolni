import { describe, expect, it } from "vitest";
import { ageBandRange, TYPICAL_AGE_BANDS, typicalAgeBand, typicalAgeCategory } from "./age-categories";

describe("age categories", () => {
  it("maps ages to ten-year bands, including the edges", () => {
    expect(typicalAgeCategory("M", 16)).toBe("M16");
    expect(typicalAgeCategory("K", 29)).toBe("K20");
    expect(typicalAgeCategory("M", 30)).toBe("M30");
    expect(typicalAgeCategory("K", 49)).toBe("K40");
    expect(typicalAgeCategory("M", 69)).toBe("M60");
    expect(typicalAgeCategory("K", 70)).toBe("K70");
    expect(typicalAgeCategory("M", 95)).toBe("M70");
  });

  it("returns null outside the typical bands or for non-integer ages", () => {
    for (const age of [15, 0, -3, 121, 30.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(typicalAgeBand(age), String(age)).toBeNull();
  });

  it("bands are contiguous with no gaps or overlaps", () => {
    for (let i = 1; i < TYPICAL_AGE_BANDS.length; i += 1) expect(TYPICAL_AGE_BANDS[i]!.fromAge).toBe(TYPICAL_AGE_BANDS[i - 1]!.toAge! + 1);
    expect(TYPICAL_AGE_BANDS[TYPICAL_AGE_BANDS.length - 1]!.toAge).toBeNull();
  });

  it("formats band ranges", () => {
    expect(ageBandRange(TYPICAL_AGE_BANDS[2]!)).toBe("30–39");
    expect(ageBandRange(TYPICAL_AGE_BANDS[6]!)).toBe("70+");
  });
});
