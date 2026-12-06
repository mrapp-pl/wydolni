import { describe, expect, it } from "vitest";
import { planWeekWorkouts, type WeekPlanDay } from "./week-workouts-plan";

const base = { t10k: 240, level: "C" as const, target: "pace" as const, hrZones: null };
const WEEK: WeekPlanDay[] = [
  { ...base, date: "2026-12-07", unitCode: "E1", title: "10 km easy", distanceKm: 10 },
  { ...base, date: "2026-12-08", unitCode: null, title: null, distanceKm: 0 },
  { ...base, date: "2026-12-09", unitCode: "P4", title: "5×2 km", distanceKm: 15 },
  { ...base, date: "2026-12-10", unitCode: "E1", title: "10 km easy", distanceKm: 10 },
  { ...base, date: "2026-12-13", unitCode: null, title: "Półmaraton", distanceKm: 21.1, isRace: true },
  { ...base, date: "2026-02-31", unitCode: "E1", title: "x", distanceKm: 5 },
];

describe("planWeekWorkouts", () => {
  const result = planWeekWorkouts(WEEK);

  it("maps structured days and lists the others with a reason", () => {
    expect(result.items.map((i) => i.date)).toEqual(["2026-12-07", "2026-12-09", "2026-12-10"]);
    expect(result.skipped).toEqual([
      { date: "2026-12-08", reason: "rest" },
      { date: "2026-12-13", reason: "race" },
      { date: "2026-02-31", reason: "invalid-date" },
    ]);
  });

  it("prefixes the day to the workout name and keeps file names unique and ASCII", () => {
    expect(result.items[0]!.workout.name.startsWith("12-07 ")).toBe(true);
    const names = result.items.map((i) => i.filename);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^2026-12-\d{2}-[a-z0-9-]+(?:-\d+)?\.fit$/);
  });

  it("returns nothing to download for a week without structured runs", () => {
    expect(planWeekWorkouts([WEEK[1]!, WEEK[4]!]).items).toEqual([]);
  });
});
