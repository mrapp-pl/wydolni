import { describe, expect, it } from "vitest";
import { resolutionPlan } from "@wydolni/core/resolution-plan";
import { resolutionBars } from "./resolutionImage";

describe("resolutionBars", () => {
  const r = resolutionPlan({ weeklyKm: 10, goal: "10k", today: "2026-12-30", deadline: "2027-04-30" });

  it("daje słupek na etap, najwyższy ma wysokość 1, reszta w (0, 1]", () => {
    if (!r.ok) throw new Error("plan");
    const bars = resolutionBars(r.stages, r.stages.map((s) => s.month.slice(5)));
    expect(bars).toHaveLength(r.stages.length);
    expect(Math.max(...bars.map((b) => b.ratio))).toBe(1);
    expect(bars.every((b) => b.ratio > 0 && b.ratio <= 1)).toBe(true);
  });

  it("ogranicza do 12 etapów i znosi brak etykiet", () => {
    const stages = Array.from({ length: 15 }, (_, i) => ({ month: `2027-${i}`, weeks: 4, fromKm: 5, toKm: 5 + i }));
    const bars = resolutionBars(stages, []);
    expect(bars).toHaveLength(12);
    expect(bars[0]!.label).toBe("");
  });
});
