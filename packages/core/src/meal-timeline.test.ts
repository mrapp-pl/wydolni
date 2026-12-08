import { describe, expect, it } from "vitest";
import { mealTimeline, type TimelineMealInput } from "./meal-timeline";

// December: Europe/Warsaw is UTC+1.
const meal = (id: string, utc: string | null, kcal: number | null = 100): TimelineMealInput & { id: string } => ({
  id,
  eaten_at: utc,
  kcal,
  protein_g: 10,
  carbs_g: 20,
  fat_g: 5,
});

describe("mealTimeline", () => {
  it("orders timed meals by clock time in Europe/Warsaw", () => {
    const t = mealTimeline([meal("lunch", "2026-12-08T11:30:00Z"), meal("breakfast", "2026-12-08T06:00:00Z")]);
    expect(t.blocks.map((b) => b.time)).toEqual(["07:00", "12:30"]);
    expect(t.blocks.map((b) => b.meals[0]!.id)).toEqual(["breakfast", "lunch"]);
  });

  it("merges meals within 30 minutes into one block and sums macros", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z", 300), meal("b", "2026-12-08T06:25:00Z", 50), meal("c", "2026-12-08T07:00:00Z", 200)]);
    expect(t.blocks).toHaveLength(2);
    expect(t.blocks[0]!.meals.map((m) => m.id)).toEqual(["a", "b"]);
    expect(t.blocks[0]!.totals).toEqual({ kcal: 350, proteinG: 20, carbsG: 40, fatG: 10 });
  });

  it("chains a block through consecutive close meals", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z"), meal("b", "2026-12-08T06:30:00Z"), meal("c", "2026-12-08T07:00:00Z")]);
    expect(t.blocks).toHaveLength(1);
  });

  it("reports the gap before each block and marks long gaps", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z"), meal("b", "2026-12-08T08:00:00Z"), meal("c", "2026-12-08T13:00:00Z")]);
    expect(t.blocks.map((b) => b.gapBeforeMinutes)).toEqual([null, 120, 300]);
    expect(t.blocks.map((b) => b.longGapBefore)).toEqual([false, false, true]);
  });

  it("treats exactly the threshold as a long gap", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z"), meal("b", "2026-12-08T10:00:00Z")]);
    expect(t.blocks[1]!.gapBeforeMinutes).toBe(240);
    expect(t.blocks[1]!.longGapBefore).toBe(true);
  });

  it("keeps meals without a time apart, in input order", () => {
    const t = mealTimeline([meal("x", null), meal("a", "2026-12-08T06:00:00Z"), meal("y", "not a date")]);
    expect(t.untimed.map((m) => m.id)).toEqual(["x", "y"]);
    expect(t.blocks).toHaveLength(1);
  });

  it("is stable for identical times and handles an empty day", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z"), meal("b", "2026-12-08T06:00:00Z")]);
    expect(t.blocks[0]!.meals.map((m) => m.id)).toEqual(["a", "b"]);
    expect(mealTimeline([])).toEqual({ blocks: [], untimed: [] });
  });

  it("counts missing macros as zero", () => {
    const t = mealTimeline([meal("a", "2026-12-08T06:00:00Z", null)]);
    expect(t.blocks[0]!.totals.kcal).toBe(0);
  });

  it("uses summer time (UTC+2) in July", () => {
    expect(mealTimeline([meal("a", "2026-07-08T06:00:00Z")]).blocks[0]!.time).toBe("08:00");
  });
});
