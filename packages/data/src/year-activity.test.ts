import { describe, expect, it } from "vitest";
import { reviewYears, yearReview } from "@wydolni/core/year-review";
import type { ActivityRow } from "./activities";
import { toYearActivity } from "./year-activity";

const row = (over: Partial<ActivityRow>): ActivityRow =>
  ({ id: "a", sport: "run", local_date: "2026-03-01", distance_m: 10000, duration_s: 3000, elevation_gain_m: 50, source: "manual", ...over }) as ActivityRow;

describe("toYearActivity", () => {
  it("maps units and flags runs (run, trail_run, treadmill) only", () => {
    expect(toYearActivity(row({}))).toEqual({ date: "2026-03-01", run: true, distanceKm: 10, durationS: 3000, elevationGainM: 50, source: "manual", id: "a" });
    expect(toYearActivity(row({ sport: "ride" })).run).toBe(false);
    expect(toYearActivity(row({ distance_m: null, duration_s: null, elevation_gain_m: null }))).toMatchObject({ distanceKm: 0, durationS: 0, elevationGainM: null });
  });

  it("keeps Strava rows out of the year review and the year list", () => {
    const rows = [row({}), row({ id: "b", source: "strava", local_date: "2025-05-01" })].map(toYearActivity);
    expect(yearReview(rows, 2026).runKm).toBe(10);
    expect(reviewYears(rows)).toEqual([2026]);
  });
});
