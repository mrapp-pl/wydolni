import { describe, expect, it } from "vitest";
import { combineSegments, MAX_SEGMENTS } from "./calculators";

describe("combineSegments", () => {
  it("waży tempo dystansem, a nie liczy średniej z temp", () => {
    // 1 km w 4:00 + 9 km w 6:00 → 58 min / 10 km = 5:48, nie 5:00
    const r = combineSegments([
      { distanceKm: 1, timeSeconds: 240 },
      { distanceKm: 9, timeSeconds: 9 * 360 },
    ])!;
    expect(r.distanceKm).toBe(10);
    expect(r.timeSeconds).toBe(3480);
    expect(r.paceSecPerKm).toBeCloseTo(348, 9);
    expect(r.speedKmh).toBeCloseTo(3600 / 348, 9);
  });
  it("jeden odcinek daje jego własne tempo", () => {
    expect(combineSegments([{ distanceKm: 5, timeSeconds: 1500 }])!.paceSecPerKm).toBe(300);
  });
  it("odrzuca pustą listę i błędne odcinki", () => {
    expect(combineSegments([])).toBeNull();
    expect(combineSegments([{ distanceKm: 0, timeSeconds: 60 }])).toBeNull();
    expect(combineSegments([{ distanceKm: 1, timeSeconds: -5 }])).toBeNull();
    expect(combineSegments([{ distanceKm: Number.NaN, timeSeconds: 60 }])).toBeNull();
  });
  it("odrzuca zbyt wiele odcinków", () => {
    const many = Array.from({ length: MAX_SEGMENTS + 1 }, () => ({ distanceKm: 1, timeSeconds: 300 }));
    expect(combineSegments(many)).toBeNull();
    expect(combineSegments(many.slice(0, MAX_SEGMENTS))).not.toBeNull();
  });
});
