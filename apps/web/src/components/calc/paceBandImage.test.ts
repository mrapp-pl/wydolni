import { describe, expect, it } from "vitest";
import { paceBandScenarios } from "@wydolni/core/calculators";
import { PACE_BAND_IMAGE, paceBandImageColumns, paceBandImageRows } from "./paceBandImage";

const labels = { km: "km", finish: "meta", half: "półmetek" };

describe("paceBandImage", () => {
  it("lists the plan scenario with half and finish rows", () => {
    const plan = paceBandScenarios({ distanceKm: 10, goalSeconds: 3000, stepKm: 5 })[0]!;
    const rows = paceBandImageRows(plan, labels);
    expect(rows.at(-1)).toEqual({ left: "meta", right: plan.points.at(-1)!.label });
    expect(rows).toHaveLength(plan.points.length);
  });

  it("marks the half-way row of a half marathon", () => {
    const plan = paceBandScenarios({ distanceKm: 21.0975, goalSeconds: 6300, stepKm: 5 })[0]!;
    expect(paceBandImageRows(plan, labels).some((r) => r.left.includes("półmetek"))).toBe(true);
  });

  it("uses two columns only for long tables and keeps a phone portrait size", () => {
    expect(paceBandImageColumns(9)).toBe(1);
    expect(paceBandImageColumns(16)).toBe(1);
    expect(paceBandImageColumns(44)).toBe(2);
    expect(PACE_BAND_IMAGE.height).toBeGreaterThan(PACE_BAND_IMAGE.width);
  });
});
