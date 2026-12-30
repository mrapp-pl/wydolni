import { describe, expect, it } from "vitest";
import { lastHardSession } from "./last-hard-session";

const NOW = new Date("2026-12-10T12:00:00Z");
const interval = (startedAt: string, durationS = 3600) => ({ startedAt, durationS, rpe: 8 });

describe("lastHardSession", () => {
  it("returns null when nothing hard happened in 4 days", () => {
    expect(lastHardSession([], NOW)).toBeNull();
    expect(lastHardSession([interval("2026-12-05T10:00:00Z")], NOW)).toBeNull();
    expect(lastHardSession([{ startedAt: "2026-12-09T10:00:00Z", durationS: 2400, rpe: 3 }], NOW)).toBeNull();
  });

  it("picks the latest of two hard sessions and rounds hours from the end", () => {
    const r = lastHardSession([interval("2026-12-07T10:00:00Z"), interval("2026-12-08T22:30:00Z")], NOW);
    // ends 23:30 UTC (00:30 on the 9th in Warsaw) -> 36.5 h before noon on the 10th
    expect(r?.hoursAgo).toBe(37);
    expect(r?.durationMin).toBe(60);
    expect(r?.endDay).toBe("2026-12-09");
    expect(r?.daysAgo).toBe(1);
    expect(r?.weekday).toBe(3); // 9 Dec 2026 is a Wednesday
  });

  it("ignores sessions without a duration, with a bad start or ending in the future", () => {
    expect(lastHardSession([{ startedAt: "2026-12-09T10:00:00Z", durationS: null, rpe: 9 }], NOW)).toBeNull();
    expect(lastHardSession([{ startedAt: "nope", durationS: 4000, rpe: 9 }], NOW)).toBeNull();
    expect(lastHardSession([interval("2026-12-10T11:30:00Z")], NOW)).toBeNull();
  });

  it("gives the day but no hours when the time was not typed", () => {
    const untimed = (day: string) => ({ startedAt: `${day}T11:00:00Z`, durationS: 3600, rpe: 8, timeKnown: false }); // 12:00 in Warsaw
    expect(lastHardSession([untimed("2026-12-09")], NOW)).toMatchObject({ hoursAgo: null, daysAgo: 1, weekday: 3 });
    // typed this morning, before the placeholder noon: still the latest one, not an older session
    const morning = new Date("2026-12-10T07:00:00Z");
    expect(lastHardSession([interval("2026-12-08T10:00:00Z"), untimed("2026-12-10")], morning)).toMatchObject({ hoursAgo: null, daysAgo: 0, endDay: "2026-12-10" });
    expect(lastHardSession([untimed("2026-12-11")], NOW)).toBeNull();
  });

  it("gives no hours for a session that has just ended", () => {
    expect(lastHardSession([interval("2026-12-10T10:50:00Z")], NOW)).toMatchObject({ hoursAgo: null, daysAgo: 0 });
  });

  it("counts a long easy run by duration", () => {
    expect(lastHardSession([{ startedAt: "2026-12-09T07:00:00Z", durationS: 80 * 60 }], NOW)?.hoursAgo).toBe(28);
  });

  it("leaves out walks and hikes, however long or tiring", () => {
    for (const sport of ["walk", "hike"]) {
      expect(lastHardSession([{ startedAt: "2026-12-09T10:00:00Z", durationS: 90 * 60, rpe: 2, sport }], NOW)).toBeNull();
      expect(lastHardSession([{ startedAt: "2026-12-09T10:00:00Z", durationS: 90 * 60, rpe: 8, sport }], NOW)).toBeNull();
    }
  });

  it("counts a long easy run too, which is why the line says long or hard", () => {
    expect(lastHardSession([{ startedAt: "2026-12-09T10:00:00Z", durationS: 80 * 60, rpe: 3, sport: "run" }], NOW)?.durationMin).toBe(80);
  });

  it("uses real instants across the October clock change", () => {
    const now = new Date("2026-10-26T12:00:00Z");
    const r = lastHardSession([interval("2026-10-24T20:00:00Z")], now);
    expect(r?.hoursAgo).toBe(39);
    expect(r?.endDay).toBe("2026-10-24");
    expect(r?.daysAgo).toBe(2);
  });
});
