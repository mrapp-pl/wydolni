import { describe, expect, it } from "vitest";
import { compareOptionLabel } from "./CompareCard";

const base = { local_date: "2026-12-01", started_at: "2026-12-01T08:00:00Z", title: "Easy run", sport: "run" };

describe("compareOptionLabel", () => {
  it.each([
    [950, "1 km"],
    [10000, "10 km"],
    [10500, "10,5 km"],
    [42195, "42,2 km"],
  ])("shows %i m as %s with a comma and a translated unit", (distance_m, text) => {
    const label = compareOptionLabel({ ...base, distance_m });
    expect(label.endsWith(` · ${text}`)).toBe(true);
    expect(label).not.toContain(".");
  });
  it("omits the distance when unknown", () => {
    const label = compareOptionLabel({ ...base, distance_m: null });
    expect(label).toContain("Easy run");
    expect(label).not.toContain("km");
  });
});
