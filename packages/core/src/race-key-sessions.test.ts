import { describe, expect, it } from "vitest";
import { raceKeySessions, type KeySessionRun } from "./race-key-sessions";

const today = "2026-05-10";
const raceDate = "2026-05-24";
const run = (date: string, distanceKm: number, extra: Partial<KeySessionRun> = {}): KeySessionRun => ({ date, distanceKm, durationS: distanceKm * 330, sport: "run", ...extra });

describe("raceKeySessions", () => {
  it("finds the latest long run and the latest hard session with their age", () => {
    const r = raceKeySessions({ raceDate, today, runs: [run("2026-04-20", 20), run("2026-05-01", 18), run("2026-05-07", 8, { rpe: 8 }), run("2026-05-09", 6, { rpe: 3 })] });
    expect(r?.long.last).toEqual({ date: "2026-05-01", daysAgo: 9, distanceKm: 18 });
    expect(r?.hard.last).toEqual({ date: "2026-05-07", daysAgo: 3, distanceKm: 8 });
  });

  it("counts a run on a planned quality day as hard and reads the plan's last long and quality days", () => {
    const planDays = [
      { day: "2026-05-05", unit_code: "P1" },
      { day: "2026-05-10", unit_code: "D1" },
      { day: "2026-05-19", unit_code: "P1" },
      { day: "2026-05-24", unit_code: "D1", race_id: "r1" },
    ];
    const r = raceKeySessions({ raceDate, today, runs: [run("2026-05-05", 10)], planDays });
    expect(r?.hard.last?.date).toBe("2026-05-05");
    expect(r?.long.planned).toEqual({ date: "2026-05-10", daysBeforeRace: 14 });
    expect(r?.hard.planned).toEqual({ date: "2026-05-19", daysBeforeRace: 5 });
  });

  it("ignores skipped plan days, other sports, Strava rows, future and old runs", () => {
    const r = raceKeySessions({
      raceDate,
      today,
      runs: [run("2026-05-08", 30, { sport: "ride" }), run("2026-05-07", 22, { source: "strava" }), run("2026-05-12", 22), run("2026-02-01", 22), run("2026-05-02", 7)],
      planDays: [{ day: "2026-05-17", unit_code: "D1", status: "skipped" }],
    });
    expect(r).toEqual({ long: { last: null, planned: null }, hard: { last: null, planned: null } });
  });

  it("stays quiet after the start, far from it, and with neither log nor plan", () => {
    const runs = [run("2026-05-01", 18)];
    expect(raceKeySessions({ raceDate: today, today, runs })).toBeNull();
    expect(raceKeySessions({ raceDate: "2026-09-30", today, runs })).toBeNull();
    expect(raceKeySessions({ raceDate, today, runs: [] })).toBeNull();
  });
});
