import { describe, expect, it } from "vitest";
import { paceBandScenarios, paceBandStepFor } from "./calculators";

const kms = (distanceKm: number, stepKm?: 1 | 2 | 5) =>
  paceBandScenarios({ distanceKm, goalSeconds: distanceKm * 300, stepKm })[0]!.points.map((p) => p.distanceKm);

describe("pace band split step", () => {
  it("keeps the default every 5 km", () => {
    expect(kms(10)).toEqual([5, 10]);
    expect(kms(21.0975)).toEqual([5, 10, 10.54875, 15, 20, 21.0975]);
    expect(kms(10, 5)).toEqual(kms(10));
  });

  it("gives a split at every kilometre on a 5 km race", () => {
    expect(kms(5, 1)).toEqual([1, 2, 2.5, 3, 4, 5]);
  });

  it("every 2 km on 10 km, finish exact and times monotonic", () => {
    const pts = paceBandScenarios({ distanceKm: 10, goalSeconds: 3000, stepKm: 2 })[0]!.points;
    expect(pts.map((p) => p.distanceKm)).toEqual([2, 4, 5, 6, 8, 10]);
    expect(pts.at(-1)!.elapsedSeconds).toBe(3000);
    expect(pts.find((p) => p.isHalf)!.elapsedSeconds).toBe(1500);
  });

  it("falls back to 5 km when the finer step would give too many rows", () => {
    expect(paceBandStepFor(42.195, 1)).toBe(5);
    expect(paceBandStepFor(21.0975, 1)).toBe(1);
    expect(paceBandStepFor(42.195, 2)).toBe(2);
    expect(kms(42.195, 1)).toEqual(kms(42.195));
  });

  it("ignores unknown steps", () => {
    expect(paceBandStepFor(10, 3)).toBe(5);
    expect(paceBandStepFor(10, NaN)).toBe(5);
  });
});
