import { describe, expect, it } from "vitest";
import { monthRecords } from "./month-records";

const run = (date: string, distanceKm: number, source?: string) => ({ date, distanceKm, source });

describe("monthRecords", () => {
  it("returns null under two runs this month", () => {
    expect(monthRecords([], "2026-12-07")).toBeNull();
    expect(monthRecords([run("2026-12-02", 8), run("2026-11-02", 8)], "2026-12-07")).toBeNull();
  });

  it("compares with the previous month", () => {
    const r = monthRecords([run("2026-11-03", 10), run("2026-11-20", 5), run("2026-12-01", 6), run("2026-12-01", 4), run("2026-12-05", 12)], "2026-12-07")!;
    expect(r.current).toMatchObject({ runs: 3, trainingDays: 2, distanceKm: 22, longestKm: 12, longestDate: "2026-12-05" });
    expect(r.previous).toMatchObject({ runs: 2, distanceKm: 15, longestKm: 10 });
    expect(r.distanceDeltaKm).toBe(7);
    expect(r.longestIsPersonalBest).toBe(true);
  });

  it("handles the month edge: Nov 30 belongs to November, Dec 1 to December, January wraps the year", () => {
    const r = monthRecords([run("2026-11-30", 9), run("2026-12-01", 5), run("2026-12-02", 5)], "2026-12-02")!;
    expect(r.previous.runs).toBe(1);
    expect(r.current.runs).toBe(2);
    const j = monthRecords([run("2026-12-31", 9), run("2027-01-01", 5), run("2027-01-02", 5)], "2027-01-02")!;
    expect(j.previous).toMatchObject({ month: "2026-12-01", runs: 1 });
  });

  it("never uses Strava runs and ignores future runs", () => {
    const r = monthRecords([run("2026-12-01", 5), run("2026-12-02", 5), run("2026-12-03", 30, "strava"), run("2026-12-20", 40)], "2026-12-07")!;
    expect(r.current.runs).toBe(2);
    expect(r.current.longestKm).toBe(5);
  });

  it("has no delta without previous runs and no personal best without earlier runs", () => {
    const r = monthRecords([run("2026-12-01", 5), run("2026-12-02", 6)], "2026-12-07")!;
    expect(r.distanceDeltaKm).toBeNull();
    expect(r.longestIsPersonalBest).toBe(false);
  });

  it("does not flag a personal best when an older run was longer", () => {
    const r = monthRecords([run("2026-05-01", 21), run("2026-12-01", 5), run("2026-12-02", 6)], "2026-12-07")!;
    expect(r.longestIsPersonalBest).toBe(false);
  });
});
