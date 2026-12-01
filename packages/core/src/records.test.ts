import { describe, expect, it } from "vitest";
import { isDistanceRecord, personalRecords, type RecordActivity } from "./records";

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
