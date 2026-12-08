import { describe, expect, it } from "vitest";
import type { Split } from "@wydolni/core/activity-analysis";
import { loadRaceReview } from "./race-review-load";
import { createRacesRepo } from "./races";
import { memoryStore } from "./store";

const splits = (paces: number[]): Split[] =>
  paces.map((p, i) => ({ index: i + 1, distanceM: 1000, durationS: p, paceSPerKm: p, avgHr: null, elevationDeltaM: null, partial: false }));
const ten = Array.from({ length: 10 }, () => 300);

async function setup() {
  const races = createRacesRepo(memoryStore());
  const race = await races.add({ name: "Test 10K", raceDate: "2027-05-01", distanceKm: 10, priority: "A", goalTimeS: 3000 });
  await races.setResult(race.id, { officialTimeS: 3000, activityId: "act-1" });
  return races;
}

describe("loadRaceReview", () => {
  it("returns the review for an activity marked as a race result", async () => {
    const races = await setup();
    const r = await loadRaceReview(races, { activityId: "act-1", source: "garmin", splits: splits(ten) });
    expect(r?.raceName).toBe("Test 10K");
    expect(r?.review.halves.kind).toBe("even");
  });

  it("returns null for an activity that is not a race result", async () => {
    const races = await setup();
    expect(await loadRaceReview(races, { activityId: "other", source: "garmin", splits: splits(ten) })).toBeNull();
  });

  it("returns null for Strava rows and without splits", async () => {
    const races = await setup();
    expect(await loadRaceReview(races, { activityId: "act-1", source: "strava", splits: splits(ten) })).toBeNull();
    expect(await loadRaceReview(races, { activityId: "act-1", source: "garmin", splits: [] })).toBeNull();
  });

  it("returns null when the distance does not match the race", async () => {
    const races = await setup();
    expect(await loadRaceReview(races, { activityId: "act-1", source: "garmin", splits: splits(ten.slice(0, 6)) })).toBeNull();
  });
});
