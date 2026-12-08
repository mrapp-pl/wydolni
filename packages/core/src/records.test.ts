import { describe, expect, it } from "vitest";
import { isDistanceRecord, personalRecords, prTimeline, type RecordActivity } from "./records";

const run = (id: string, date: string, km: number, min: number, extra: Partial<RecordActivity> = {}): RecordActivity => ({
  id,
  local_date: date,
  started_at: `${date}T08:00:00Z`,
  sport: "run",
  distance_m: km * 1000,
  duration_s: min * 60,
  ...extra,
});

describe("personalRecords", () => {
  const all = [
    run("a", "2026-11-02", 10.05, 52),
    run("b", "2026-11-09", 10.0, 50),
    run("c", "2026-11-10", 5.0, 24),
    run("d", "2026-11-11", 16, 90),
  ];

  it("najszybszy bieg na dystansie, z tolerancją GPS", () => {
    const r = personalRecords(all);
    expect(r.distances.find((x) => x.id === "10k")).toMatchObject({ activityId: "b", durationS: 3000 });
    expect(r.distances.find((x) => x.id === "5k")?.activityId).toBe("c");
    expect(r.distances.find((x) => x.id === "hm")).toBeUndefined();
  });

  it("najdłuższy bieg i najlepszy tydzień", () => {
    const r = personalRecords(all);
    expect(r.longest).toEqual({ activityId: "d", date: "2026-11-11", distanceM: 16000 });
    expect(r.bestWeek).toEqual({ weekStart: "2026-11-09", distanceM: 31000 });
  });

  it("pomija Stravę, marsz, rower i wpisy bez dystansu lub czasu", () => {
    const r = personalRecords([
      run("s", "2026-11-01", 10, 30, { source: "strava" }),
      run("w", "2026-11-01", 10, 40, { sport: "walk" }),
      run("r", "2026-11-01", 10, 20, { sport: "ride" }),
      run("n", "2026-11-01", 10, 0),
      { ...run("x", "2026-11-01", 10, 30), distance_m: null },
    ]);
    expect(r).toEqual({ distances: [], longest: null, bestWeek: null });
  });

  it("pusta lista", () => {
    expect(personalRecords([])).toEqual({ distances: [], longest: null, bestWeek: null });
  });

  it("isDistanceRecord rozpoznaje rekord", () => {
    expect(isDistanceRecord(all[1]!, all)).toBe("10k");
    expect(isDistanceRecord(all[0]!, all)).toBeNull();
  });
});

describe("prTimeline", () => {
  const run = (id: string, date: string, distance_m: number, duration_s: number, extra: Partial<RecordActivity> = {}): RecordActivity => ({
    id, local_date: date, started_at: `${date}T07:00:00Z`, sport: "run", distance_m, duration_s, ...extra,
  });

  it("adds a point only for strictly better efforts, oldest first", () => {
    const acts = [
      run("c", "2026-03-01", 5000, 1500),
      run("a", "2025-01-01", 5000, 1600),
      run("b", "2025-06-01", 5000, 1650),
      run("d", "2026-05-01", 5000, 1500),
      run("e", "2026-08-01", 5020, 1450),
    ];
    expect(prTimeline(acts, "5k").map((p) => [p.activityId, p.durationS])).toEqual([["a", 1600], ["c", 1500], ["e", 1450]]);
  });

  it("collapses a duplicate import before building the line", () => {
    const acts = [
      run("a", "2026-01-01", 5000, 1600),
      run("a2", "2026-01-01", 5010, 1590, { started_at: "2026-01-01T07:01:00Z" }),
    ];
    expect(prTimeline(acts, "5k").map((p) => p.activityId)).toEqual(["a"]);
  });

  it("ignores Strava, walks, other distances and missing data", () => {
    const acts = [
      run("s", "2026-01-01", 5000, 1000, { source: "strava" }),
      run("w", "2026-01-02", 5000, 1000, { sport: "walk" }),
      run("x", "2026-01-03", 6000, 1000),
      run("n", "2026-01-04", 5000, 0),
    ];
    expect(prTimeline(acts, "5k")).toEqual([]);
    expect(prTimeline([], "10k")).toEqual([]);
  });
});
