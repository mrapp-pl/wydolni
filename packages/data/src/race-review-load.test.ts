import { describe, expect, it } from "vitest";
import type { Split } from "@wydolni/core/activity-analysis";
import { createGoalsRepo } from "./goals";
import { loadRaceOutcome, loadRaceReview } from "./race-review-load";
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

describe("loadRaceOutcome (web panel: own target only)", () => {
  const input = { activityId: "act-1", source: "garmin", splits: splits(ten) };

  async function race(goalTimeS: number | null) {
    const store = memoryStore();
    const races = createRacesRepo(store);
    const goals = createGoalsRepo(store);
    // An old forecast is still stored with the race.
    const row = await races.add({ name: "Test 10K", raceDate: "2027-05-01", distanceKm: 10, priority: "A", goalTimeS, predictedTimeS: 2700, pacing: { prediction: { fast: 2650, slow: 2750 } } });
    await races.setResult(row.id, { officialTimeS: 3000, activityId: "act-1" });
    return { races, goals, row };
  }

  it("compares with the plan for the typed target", async () => {
    const { races, goals } = await race(2940);
    const r = await loadRaceOutcome(races, goals, input);
    expect(r?.checkpoints.at(-1)).toMatchObject({ plannedS: 2940, deviationS: 60 });
    expect(r?.summary.join(" ")).toContain("Na mecie 1:00 wolniej niż w planie.");
  });

  it("uses the target typed in Goals when the race has none", async () => {
    const { races, goals, row } = await race(null);
    await goals.saveSimple({ kind: "raceTime", target: 3060, startDate: "2027-04-01", raceId: row.id });
    expect((await loadRaceOutcome(races, goals, input))?.checkpoints.at(-1)).toMatchObject({ plannedS: 3060, deviationS: -60 });
  });

  it("without a target keeps the facts and ignores the stored forecast", async () => {
    const { races, goals } = await race(null);
    const r = await loadRaceOutcome(races, goals, input);
    expect(r).toMatchObject({ raceName: "Test 10K", checkpoints: [] });
    expect(r?.summary).toEqual(["Połówki wyszły prawie równo (różnica 0:00)."]);
  });

  it("returns null for Strava rows, another activity and another distance", async () => {
    const { races, goals } = await race(null);
    expect(await loadRaceOutcome(races, goals, { ...input, source: "strava" })).toBeNull();
    expect(await loadRaceOutcome(races, goals, { ...input, activityId: "other" })).toBeNull();
    expect(await loadRaceOutcome(races, goals, { ...input, splits: splits(ten.slice(0, 6)) })).toBeNull();
  });
});
