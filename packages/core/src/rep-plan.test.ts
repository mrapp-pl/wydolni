import { describe, expect, it } from "vitest";
import type { IntervalRep, IntervalRest } from "./activity-analysis";
import { parsePlanPaces } from "./plan-paces";
import { compareReps, plannedReps, type PlannedReps } from "./rep-plan";

const rep = (index: number, distanceM: number, paceSPerKm: number, durationS = (distanceM / 1000) * paceSPerKm): IntervalRep => ({
  index, startT: 0, endT: 0, durationS, distanceM, paceSPerKm, avgHr: null, maxHr: null, hrEnd: null,
});
const rest = (afterRep: number, durationS: number, distanceM = 0): IntervalRest => ({
  afterRep, startT: 0, endT: 0, durationS, distanceM, stationary: false, pausedS: 0, hrStart: null, hrEnd: null, hrDrop: null, hrDrop60: null,
});
const input = { distanceKm: 12, t10k: 250, level: "B" as const };
const plan: PlannedReps = { count: 6, distanceM: 1000, durationS: null, pace: { fastS: 235, slowS: 240 }, restS: 120, restM: null };

describe("plannedReps", () => {
  it("reads count, length, rest and the pace range shown in the plan", () => {
    expect(plannedReps({ ...input, unitCode: "V1", title: "5×1000 m" })).toEqual({ count: 5, distanceM: 1000, durationS: null, pace: { fastS: 235, slowS: 240 }, restS: null, restM: 400 });
  });

  it("a race pace is one number, so the range is the ±3 s target of the watch", () => {
    expect(plannedReps({ ...input, unitCode: "S1", title: "8×1 km" })).toMatchObject({ count: 8, pace: { fastS: 247, slowS: 253 } });
  });

  it("a day of a level-based plan: the paces, length and rest saved with the day, not those of the profile", () => {
    const day = { ...input, distanceKm: 11, unitCode: "V1", title: "5×1 km", description: "Rozgrzewka ok. 2 km, przerwa 1:30, Schłodzenie ok. 2 km" };
    const threshold = parsePlanPaces("Q 5 km @4:30–4:35 · E @5:40–6:20");
    expect(plannedReps({ ...day, paces: threshold })).toEqual({ count: 5, distanceM: 1000, durationS: null, pace: { fastS: 270, slowS: 275 }, restS: 90, restM: null });
    expect(plannedReps({ ...day, paces: threshold, t10k: null })?.pace).toEqual({ fastS: 270, slowS: 275 });
    // one number (race pace): the ±3 s target of the watch
    expect(plannedReps({ ...day, paces: parsePlanPaces("T10K 5 km @4:20 · E @5:40–6:20") })?.pace).toEqual({ fastS: 257, slowS: 263 });
  });

  it("says nothing about a day described in the coach's own words", () => {
    expect(plannedReps({ ...input, unitCode: "V1", title: "5×1000 m", ownText: true })).toBeNull();
  });

  it("timed repetitions, no pace without a 10 km time, nothing for an easy or a continuous run", () => {
    expect(plannedReps({ ...input, t10k: null, unitCode: "V3", title: "6×3 min" })).toMatchObject({ count: 6, distanceM: null, durationS: 180, pace: null });
    expect(plannedReps({ ...input, unitCode: "E1", title: null })).toBeNull();
    expect(plannedReps({ ...input, unitCode: "P1", title: "25 min ciągiem" })).toBeNull();
    expect(plannedReps({ ...input, unitCode: null, title: "coś własnego" })).toBeNull();
  });
});

describe("compareReps", () => {
  it("all in range, the last one fastest, rests next to the plan", () => {
    const reps = [239, 238, 238, 237, 237, 235].map((p, i) => rep(i + 1, 1000, p));
    const rests = [118, 121, 125, 119, 122].map((s, i) => rest(i + 1, s));
    expect(compareReps(plan, { reps, rests })).toEqual({
      planned: 6, done: 6, pace: { fastS: 235, slowS: 240, inRange: 6, faster: 0, slower: 0 }, fastest: 6, rest: { unit: "s", done: 121, planned: 120 },
    });
  });

  it("rounds the pace like the screen does, counts the ones outside, a tie has no single fastest", () => {
    const reps = [rep(1, 1000, 240.4), rep(2, 1000, 230), rep(3, 1000, 245), rep(4, 1000, 230.2)];
    expect(compareReps(plan, { reps, rests: [] })).toMatchObject({ done: 4, pace: { inRange: 1, faster: 2, slower: 1 }, fastest: null, rest: null });
  });

  it("leaves out laps of another length and the rest after the last repetition", () => {
    const reps = [rep(1, 200, 210), rep(2, 1010, 238), rep(3, 990, 239), rep(4, 1000, 236)];
    const rests = [rest(1, 30), rest(2, 120), rest(3, 130), rest(4, 600)];
    expect(compareReps(plan, { reps, rests })).toMatchObject({ done: 3, fastest: 3, rest: { done: 125 } });
  });

  it("treadmill without distance: timed repetitions are counted, no pace", () => {
    const timed: PlannedReps = { ...plan, distanceM: null, durationS: 180, restS: null, restM: 400 };
    expect(compareReps(timed, { reps: [rep(1, 0, 0, 180), rep(2, 0, 0, 178)], rests: [rest(1, 100)] })).toEqual({ planned: 6, done: 2, pace: null, fastest: null, rest: null });
  });

  it("another workout than planned = no comparison", () => {
    expect(compareReps(plan, { reps: [rep(1, 400, 220), rep(2, 400, 221)], rests: [] })).toBeNull();
  });
});
