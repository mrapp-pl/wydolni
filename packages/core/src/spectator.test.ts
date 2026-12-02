import { describe, expect, it } from "vitest";
import { DISTANCE_KM } from "./paces";
import { defaultWatchPoints, parseWatchPoints, spectatorTimes } from "./spectator";

describe("spectatorTimes", () => {
  it("10 km in 50:00 starting 09:00", () => {
    const rows = spectatorTimes({ distanceKm: 10, finishSeconds: 3000, pointsKm: [5, 8], startSeconds: 9 * 3600 })!;
    expect(rows.map((r) => r.elapsedSeconds)).toEqual([1500, 2400, 3000]);
    expect(rows.map((r) => r.clock)).toEqual(["09:25:00", "09:40:00", "09:50:00"]);
    expect(rows.at(-1)!.isFinish).toBe(true);
  });

  it("half marathon at 1:45:00", () => {
    const rows = spectatorTimes({ distanceKm: DISTANCE_KM.hm, finishSeconds: 6300, pointsKm: [10], startSeconds: 10 * 3600 })!;
    expect(rows[0]!.elapsedSeconds).toBe(2986);
    expect(rows[0]!.clock).toBe("10:49:46");
    expect(rows[1]!.clock).toBe("11:45:00");
  });

  it("marathon at 3:30:00 crosses the points in order and keeps seconds whole", () => {
    const rows = spectatorTimes({ distanceKm: DISTANCE_KM.marathon, finishSeconds: 12600, pointsKm: [35, 10, 21.1, 30], startSeconds: 8 * 3600 })!;
    expect(rows.map((r) => r.km)).toEqual([10, 21.1, 30, 35, DISTANCE_KM.marathon]);
    for (const r of rows) expect(Number.isInteger(r.elapsedSeconds)).toBe(true);
    expect(rows.at(-1)!.clock).toBe("11:30:00");
  });

  it("returns no clock without a start time and wraps past midnight", () => {
    expect(spectatorTimes({ distanceKm: 10, finishSeconds: 3000, pointsKm: [] })![0]!.clock).toBeNull();
    expect(spectatorTimes({ distanceKm: 10, finishSeconds: 3600, pointsKm: [], startSeconds: 23 * 3600 + 30 * 60 })![0]!.clock).toBe("00:30:00");
  });

  it("rejects invalid input", () => {
    expect(spectatorTimes({ distanceKm: 10, finishSeconds: NaN, pointsKm: [] })).toBeNull();
    expect(spectatorTimes({ distanceKm: 0, finishSeconds: 3000, pointsKm: [] })).toBeNull();
    expect(spectatorTimes({ distanceKm: 10, finishSeconds: 3000, pointsKm: [10] })).toBeNull();
    expect(spectatorTimes({ distanceKm: 10, finishSeconds: 3000, pointsKm: [-1] })).toBeNull();
  });
});

describe("parseWatchPoints", () => {
  it("parses, sorts and dedupes", () => {
    expect(parseWatchPoints("21,1 10; 10", 42.195)).toEqual([10, 21.1]);
    expect(parseWatchPoints("", 10)).toEqual([]);
  });
  it("rejects junk, finish and beyond, and too many points", () => {
    expect(parseWatchPoints("abc", 10)).toBeNull();
    expect(parseWatchPoints("10", 10)).toBeNull();
    expect(parseWatchPoints("0", 10)).toBeNull();
    expect(parseWatchPoints(Array.from({ length: 13 }, (_, i) => i + 1).join(" "), 42.195)).toBeNull();
  });
});

describe("defaultWatchPoints", () => {
  it("suggests points per distance", () => {
    expect(defaultWatchPoints(DISTANCE_KM.marathon)).toEqual([10, 21.1, 30, 35]);
    expect(defaultWatchPoints(DISTANCE_KM.hm)).toEqual([5, 10, 15]);
    expect(defaultWatchPoints(10)).toEqual([5]);
    expect(defaultWatchPoints(5)).toEqual([]);
    expect(defaultWatchPoints(NaN)).toEqual([]);
  });
});
