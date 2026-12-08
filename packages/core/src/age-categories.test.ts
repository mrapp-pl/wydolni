import { describe, expect, it } from "vitest";
import { ageBandRange, TYPICAL_AGE_BANDS, typicalAgeBand } from "./age-categories";

describe("age categories", () => {
  it("maps ages to ten-year bands, including the edges", () => {
    const code = (age: number) => typicalAgeBand(age)?.code;
    expect(code(16)).toBe("16");
    expect(code(29)).toBe("20");
    expect(code(30)).toBe("30");
    expect(code(49)).toBe("40");
    expect(code(69)).toBe("60");
    expect(code(70)).toBe("70");
    expect(code(95)).toBe("70");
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
