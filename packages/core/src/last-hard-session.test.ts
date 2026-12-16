import { describe, expect, it } from "vitest";
import { LAST_HARD_SESSION, lastHardSession, type HardSessionInput } from "./last-hard-session";

const a = (startedAt: string, durationMin: number | null, over: Partial<HardSessionInput> = {}): HardSessionInput => ({
  startedAt,
  durationS: durationMin === null ? null : durationMin * 60,
  ...over,
});
const now = new Date("2026-12-16T08:00:00Z"); // 09:00 in Warsaw, Wednesday

describe("lastHardSession (#2187)", () => {
  it("long session 36 h ago → hours, Warsaw day and duration", () => {
    // ended 2026-12-14T20:00Z (Monday 21:00 Warsaw), 90 min
    expect(lastHardSession([a("2026-12-14T18:30:00Z", 90)], now)).toEqual({ hoursAgo: 36, day: "2026-12-14", durationMin: 90 });
  });

  it("none in the last 4 days → null; easy sessions never count", () => {
    expect(lastHardSession([a("2026-12-12T06:00:00Z", 90)], now)).toBeNull(); // ended 98.5 h ago
    expect(lastHardSession([a("2026-12-15T17:00:00Z", 40)], now)).toBeNull(); // short and easy
    expect(lastHardSession([], now)).toBeNull();
    expect(LAST_HARD_SESSION.maxHours).toBe(96);
  });

  it("two hard sessions → the latest one; hard by effort, by distance or by duration", () => {
    const out = lastHardSession(
      [a("2026-12-13T08:00:00Z", 100), a("2026-12-15T16:00:00Z", 45, { rpe: 8 }), a("2026-12-14T07:00:00Z", 60, { distanceKm: 18 })],
      now,
    );
    expect(out).toMatchObject({ hoursAgo: 15, day: "2026-12-15", durationMin: 45 });
  });

  it("activities without a duration, with bad dates or in the future are ignored", () => {
    expect(lastHardSession([a("2026-12-15T10:00:00Z", null, { distanceKm: 20 }), a("not a date", 90), a("2026-12-16T09:00:00Z", 90)], now)).toBeNull();
  });

  it("daylight-saving change: hours count real time, the day is the Warsaw day", () => {
    // Clocks went back 25 Oct 2026 03:00 → 02:00 in Warsaw. Ended 24 Oct 22:30 Warsaw (20:30Z), now 26 Oct 08:30 Warsaw (07:30Z).
    const out = lastHardSession([a("2026-10-24T19:00:00Z", 90)], new Date("2026-10-26T07:30:00Z"));
    expect(out).toEqual({ hoursAgo: 35, day: "2026-10-24", durationMin: 90 });
  });

  it("an evening session late in UTC is named by its Warsaw day", () => {
    // 23:30Z on the 14th is 00:30 on the 15th in Warsaw
    expect(lastHardSession([a("2026-12-14T22:00:00Z", 90)], now)?.day).toBe("2026-12-15");
  });
});
