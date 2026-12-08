import { describe, expect, it } from "vitest";
import type { ActivityRow } from "./activities";
import { efficiencyRunOf } from "./efficiency-run";

const row = (over: Partial<ActivityRow>): ActivityRow =>
  ({ source: "manual", sport: "run", local_date: "2026-11-02", distance_m: 10000, duration_s: 3000, avg_hr: 150, ...over }) as ActivityRow;

describe("efficiencyRunOf", () => {
  it("maps a run with distance, duration and heart rate", () => {
    expect(efficiencyRunOf(row({}))).toEqual({ date: "2026-11-02", distanceM: 10000, durationS: 3000, avgHeartRateBpm: 150 });
  });

  it("skips Strava rows, non-running sports and rows missing a field", () => {
    expect(efficiencyRunOf(row({ source: "strava" }))).toBeNull();
    expect(efficiencyRunOf(row({ sport: "ride" }))).toBeNull();
    expect(efficiencyRunOf(row({ avg_hr: null }))).toBeNull();
    expect(efficiencyRunOf(row({ distance_m: null }))).toBeNull();
    expect(efficiencyRunOf(row({ duration_s: null }))).toBeNull();
  });
});
