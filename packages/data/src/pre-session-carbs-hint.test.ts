import { describe, expect, it } from "vitest";
import type { Tables } from "@wydolni/db";
import { preSessionCarbsForDay } from "./pre-session-carbs-hint";

const DAY = "2026-12-16";
const run = { local_date: DAY, started_at: "2026-12-16T15:30:00Z", duration_s: 3600, distance_m: 12000, rpe: 8 } as unknown as Tables<"activities">;

describe("preSessionCarbsForDay", () => {
  it("today: Warsaw start time, meal time = eaten_at or the moment it was logged", () => {
    // run at 16:30 Warsaw; meals at 13:00 (eaten_at) and 14:30 (logged) count
    const meals = [
      { eaten_at: "2026-12-16T12:00:00Z", created_at: "2026-12-16T18:00:00Z", carbs_g: 70 },
      { eaten_at: null, created_at: "2026-12-16T13:30:00Z", carbs_g: 20 },
      { eaten_at: null, created_at: "2026-12-16T15:10:00Z", carbs_g: 40 }, // 16:10, too close
      { eaten_at: null, created_at: "2026-12-15T12:00:00Z", carbs_g: 99 }, // logged on another day: no time
    ];
    expect(preSessionCarbsForDay({ day: DAY, activities: [run] }, meals, DAY)).toEqual({ sessionStartMin: 16 * 60 + 30, carbsG: 90, mealsInWindow: 2, untimedMeals: 1 });
  });

  it("other days and days without a session show nothing", () => {
    expect(preSessionCarbsForDay({ day: DAY, activities: [run] }, [], "2026-12-17")).toBeNull();
    expect(preSessionCarbsForDay({ day: DAY, activities: [{ ...run, local_date: "2026-12-15" }] }, [], DAY)).toBeNull();
    expect(preSessionCarbsForDay({ day: DAY, activities: null }, [], DAY)).toBeNull();
  });
});
