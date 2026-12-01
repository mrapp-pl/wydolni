import { describe, expect, it } from "vitest";
import type { CourseProfile } from "@wydolni/core/course";
import { elevationChartLabel } from "./elevation-label";

const profile: CourseProfile = {
  distanceM: 21097,
  points: [
    [0, 100],
    [21097, 120],
  ],
  gainM: 84.4,
  lossM: 64.6,
  minEleM: 98.2,
  maxEleM: 131.7,
};

describe("elevationChartLabel", () => {
  it("podaje dystans, przewyższenie, spadek i zakres wysokości", () => {
    const label = elevationChartLabel(profile, { fuel: 0, aid: 0 });
    expect(label).toContain("21,1 km");
    expect(label).toContain("+84 m");
    expect(label).toContain("−65 m");
    expect(label).toContain("98");
    expect(label).toContain("132");
    expect(label).not.toContain("fuelingu:");
  });

  it("dopisuje liczbę punktów fuelingu i odżywczych", () => {
    const label = elevationChartLabel(profile, { fuel: 5, aid: 3 });
    expect(label).toContain("5");
    expect(label).toContain("3");
    expect(label.endsWith(".")).toBe(true);
  });

  it("nie zwraca NaN dla uszkodzonych wartości", () => {
    expect(elevationChartLabel({ ...profile, gainM: NaN, maxEleM: Infinity }, { fuel: 0, aid: 0 })).not.toMatch(/NaN|Infinity/);
  });
});
