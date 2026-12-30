import { describe, expect, it } from "vitest";
import { classifyImportedWorkouts } from "./import-classify";
import { classifyPolarSessions, isPolarSessionFile, parsePolarSessions, polarDurationSeconds, unknownSportCount } from "./polar-flow";

// Hand-written fixtures in the shape of Polar Flow's account export (never a real person's data).
const run = {
  exportVersion: "1.6",
  name: "Poranny bieg",
  sport: "RUNNING",
  startTime: "2026-12-01T07:00:00.000",
  stopTime: "2026-12-01T07:50:12.500",
  timeZoneOffset: 60,
  duration: "PT3012.5S",
  distance: 10012.4,
  averageHeartRate: 151,
  maximumHeartRate: 172,
  kiloCalories: 700,
  exercises: [{ sport: "RUNNING", heartRate: { min: 90, avg: 150, max: 171 }, samples: { heartRate: [{ dateTime: "2026-12-01T07:00:01.000", value: 95 }] } }],
};
const gym = {
  sport: "STRENGTH_TRAINING",
  startTime: "2026-12-02T18:00:00.000",
  timeZoneOffset: 60,
  exercises: [{ duration: "PT55M", heartRate: { avg: 118, max: 160 } }],
};

describe("polar flow helpers", () => {
  it("recognises session files and ISO durations", () => {
    expect(isPolarSessionFile("polar-user-data-export/training-session-2026-12-01-1234-abcd.json")).toBe(true);
    expect(isPolarSessionFile("account-data.json")).toBe(false);
    expect(polarDurationSeconds("PT1H2M3.5S")).toBe(3723.5);
    expect(polarDurationSeconds("PT55M")).toBe(3300);
    expect(polarDurationSeconds("P1DT1H")).toBe(90000);
    expect(polarDurationSeconds("PT")).toBeNull();
    expect(polarDurationSeconds("1h")).toBeNull();
    expect(polarDurationSeconds(1800)).toBe(1800);
  });
});

describe("parsePolarSessions (#2150)", () => {
  it("maps a run and a strength session; local time + offset → UTC and the Warsaw day", () => {
    const r = parsePolarSessions([{ name: "training-session-b.json", json: gym }, { name: "training-session-a.json", json: run }]);
    expect(r.skipped).toEqual([]);
    expect(r.sessions).toEqual([
      { source: "polar_export", externalId: "polar:2026-12-01T06:00:00.000Z", sport: "run", day: "2026-12-01", startIso: "2026-12-01T06:00:00.000Z", durationS: 3013, distanceM: 10012, avgHr: 151, maxHr: 172, title: "Poranny bieg" },
      { source: "polar_export", externalId: "polar:2026-12-02T17:00:00.000Z", sport: "strength", day: "2026-12-02", startIso: "2026-12-02T17:00:00.000Z", durationS: 3300, distanceM: null, avgHr: 118, maxHr: 160, title: null },
    ]);
  });

  it("unknown sport → other; duration from stop time when missing; late-evening UTC start keeps the Warsaw day", () => {
    const r = parsePolarSessions([{ name: "training-session-x.json", json: { sport: "OTHER_INDOOR", startTime: "2026-12-03T23:30:00.000", stopTime: "2026-12-04T00:10:00.000", timeZoneOffset: 60 } }]);
    expect(r.sessions[0]).toMatchObject({ sport: "other", durationS: 2400, day: "2026-12-03" });
  });

  it("every kind of running counts as running", () => {
    const sportOf = (sport: string) => parsePolarSessions([{ name: "training-session-x.json", json: { ...run, sport } }]).sessions[0]?.sport;
    expect(["RUNNING", "ROAD_RUNNING", "JOGGING", "TRACK_AND_FIELD_RUNNING", "TRAIL_RUNNING", "TREADMILL_RUNNING"].map(sportOf)).toEqual(["run", "run", "run", "run", "trail_run", "treadmill"]);
  });

  it("counts the new sessions of an unknown sport, so the preview can say how they are saved", () => {
    const { sessions } = parsePolarSessions([
      { name: "training-session-a.json", json: run },
      { name: "training-session-b.json", json: { ...run, sport: "OTHER_INDOOR", startTime: "2026-12-03T07:00:00.000" } },
      { name: "training-session-c.json", json: { ...run, sport: undefined, exercises: [], startTime: "2026-12-04T07:00:00.000" } },
    ]);
    expect(unknownSportCount(sessions, classifyPolarSessions(sessions, []))).toBe(2);
    const saved = [{ id: "b1", started_at: "2026-12-03T06:00:00.000Z", distance_m: 10012, external_id: "polar:2026-12-03T06:00:00.000Z" }];
    expect(unknownSportCount(sessions, classifyPolarSessions(sessions, saved))).toBe(1);
  });

  it("skips what is not a session, bad times, too short, duplicates, unreadable and oversized files", () => {
    const r = parsePolarSessions([
      { name: "training-session-1.json", json: [1, 2] },
      { name: "training-session-2.json", json: { startTime: "yesterday", duration: "PT1H" } },
      { name: "training-session-3.json", json: { startTime: "2026-12-01T07:00:00.000", duration: "PT10S" } },
      { name: "training-session-4.json", json: run },
      { name: "training-session-5.json", json: run },
      { name: "training-session-6.json", json: null },
      { name: "training-session-7.json", json: run, bytes: 50 * 1024 * 1024 },
      { name: "training-session-8.json", json: { sport: "RUNNING", startTime: "2026-12-05T07:00:00.000" } },
    ]);
    expect(r.sessions).toHaveLength(1);
    expect(r.skipped.map((s) => `${s.name.slice(17, 18)}:${s.reason}`)).toEqual(["1:not_a_session", "2:bad_time", "3:out_of_range", "5:duplicate", "6:bad_json", "7:too_big", "8:bad_duration"]);
  });

  it("feeds the shared duplicate check against logged runs", () => {
    const { sessions } = parsePolarSessions([{ name: "training-session-a.json", json: run }]);
    const c = classifyImportedWorkouts(sessions, [{ id: "r1", startedAt: "2026-12-01T06:01:00.000Z", distanceM: 10000 }]);
    expect(c.rows).toEqual([{ externalId: "polar:2026-12-01T06:00:00.000Z", status: "duplicate", matchId: "r1" }]);
  });
});

describe("review fixes on #2150", () => {
  it("without a time-zone offset the local time is Warsaw time (winter and summer), not UTC", () => {
    const r = parsePolarSessions([
      { name: "training-session-w.json", json: { sport: "RUNNING", startTime: "2026-12-01T07:00:00.000", duration: "PT30M" } },
      { name: "training-session-s.json", json: { sport: "RUNNING", startTime: "2026-07-01T23:30:00.000", duration: "PT30M" } },
    ]);
    expect(r.sessions.map((s) => [s.startIso, s.day])).toEqual([
      ["2026-07-01T21:30:00.000Z", "2026-07-01"],
      ["2026-12-01T06:00:00.000Z", "2026-12-01"],
    ]);
  });
  it("numbers as durations: seconds up to 48 h, milliseconds above", () => {
    expect(polarDurationSeconds(150_000)).toBe(150_000);
    expect(polarDurationSeconds(3_600_000)).toBe(3600);
  });
});

describe("classifyPolarSessions", () => {
  it("a session already saved from Polar is a duplicate even without a distance; others go through the shared check", () => {
    const { sessions } = parsePolarSessions([{ name: "training-session-a.json", json: run }, { name: "training-session-b.json", json: gym }]);
    const c = classifyPolarSessions(sessions, [{ id: "g1", started_at: "2026-12-02T17:00:00.000Z", distance_m: null, external_id: "polar:2026-12-02T17:00:00.000Z" }]);
    expect(c.counts).toEqual({ new: 1, duplicate: 1, conflict: 0 });
    expect(c.rows.find((r) => r.externalId.includes("12-02"))).toMatchObject({ status: "duplicate", matchId: "g1" });
    expect(c.summary).toContain("1 nowy");
  });
});
