import { describe, expect, it } from "vitest";
import { negativeSplits, paceBand } from "./calculators";
import { formatPace } from "./time";

describe("negative split: plan 10 km w 50:00", () => {
  it("2 %: pierwsze 5 km po 5:06, drugie 5 km po 4:54, suma = cel", () => {
    const s = negativeSplits(10, 3000, 5, 2);
    expect(s[0]!.elapsedSeconds).toBeCloseTo(1530, 6);
    expect(s[1]!.elapsedSeconds).toBeCloseTo(3000, 6);
    const band = paceBand({ distanceKm: 10, timeSeconds: 3000, stepKm: 1, negativePercent: 2 });
    expect(formatPace(band[0]!.paceSecPerKm)).toBe("5:06");
    expect(formatPace(band[9]!.paceSecPerKm)).toBe("4:54");
    expect(band[9]!.elapsedSeconds).toBeCloseTo(3000, 6);
  });
  it("0 % = równe tempo; brak „:60” w tempach", () => {
    const band = paceBand({ distanceKm: 21.0975, timeSeconds: 6300, stepKm: 1, negativePercent: 0 });
    expect(band.every((r) => !formatPace(r.paceSecPerKm).endsWith(":60"))).toBe(true);
    expect(band[band.length - 1]!.elapsedSeconds).toBeCloseTo(6300, 6);
  });
});
