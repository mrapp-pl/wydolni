import { describe, expect, it } from "vitest";
import { formatPace } from "./time";
import { paceFade } from "./pace-fade";
import { timedRaceDistance, TIMED_RACE_RANGE } from "./timed-race";

describe("timedRaceDistance", () => {
  it("holds the pace without fade or stops: distance = time / pace", () => {
    const r = timedRaceDistance(6 * 3600, 360, 0, 0)!;
    expect(r.distanceKm).toBe(60);
    expect(r.averagePaceSPerKm).toBe(360);
    expect(r.lastKmPaceSPerKm).toBe(360);
    expect(r.distanceWithoutFadeKm).toBe(60);
    expect(formatPace(r.averagePaceSPerKm)).toBe("6:00");
  });

  it("covers a partial last kilometre", () => {
    expect(timedRaceDistance(3600, 400, 0, 0)!.distanceKm).toBe(9);
    expect(timedRaceDistance(1800, 400, 0, 0)!.distanceKm).toBe(4.5);
  });

  it("agrees with paceFade: running that distance with the same fade takes the duration", () => {
    const r = timedRaceDistance(3 * 3600, 330, 12, 0)!;
    const back = paceFade(330, r.distanceKm, 12)!;
    expect(Math.abs(back.totalSeconds - 3 * 3600)).toBeLessThanOrEqual(2);
  });

  it("fade shortens the distance against no fade", () => {
    const flat = timedRaceDistance(12 * 3600, 400, 0, 0)!;
    const fade = timedRaceDistance(12 * 3600, 400, 10, 0)!;
    expect(fade.distanceKm).toBeLessThan(flat.distanceKm);
    expect(fade.distanceWithoutFadeKm).toBe(flat.distanceKm);
    expect(fade.lastKmPaceSPerKm).toBeGreaterThan(400);
    expect(fade.averagePaceSPerKm).toBeGreaterThan(400);
  });

  it("stops reduce the moving time and the distance proportionally", () => {
    const r = timedRaceDistance(24 * 3600, 360, 0, 25)!;
    expect(r.movingSeconds).toBe(18 * 3600);
    expect(r.distanceKm).toBe(180);
  });

  it("checkpoints rise and the last one equals the distance", () => {
    const r = timedRaceDistance(12 * 3600, 390, 8, 10)!;
    const d = r.checkpoints.map((c) => c.distanceKm);
    expect(d).toEqual([...d].sort((a, b) => a - b));
    expect(d[3]).toBe(r.distanceKm);
    expect(r.checkpoints.map((c) => c.fraction)).toEqual([0.25, 0.5, 0.75, 1]);
    // fade: the first quarter covers more than a quarter of the distance
    expect(d[0]!).toBeGreaterThan(r.distanceKm / 4);
  });

  it("never shows a pace like x:60", () => {
    for (const p of [299.6, 359.5, 419.4]) {
      const r = timedRaceDistance(6 * 3600, p, 7, 5)!;
      expect(formatPace(r.averagePaceSPerKm)).not.toMatch(/:60$/);
      expect(formatPace(r.lastKmPaceSPerKm)).not.toMatch(/:60$/);
    }
  });

  it("accepts the bounds and rejects values outside them", () => {
    const b = TIMED_RACE_RANGE;
    expect(timedRaceDistance(b.durationS.min, b.paceSPerKm.min, b.fadeSPerKmPer5Km.min, b.stoppedPercent.min)).not.toBeNull();
    expect(timedRaceDistance(b.durationS.max, b.paceSPerKm.max, b.fadeSPerKmPer5Km.max, b.stoppedPercent.max)).not.toBeNull();
    expect(timedRaceDistance(b.durationS.min - 1, 360, 0, 0)).toBeNull();
    expect(timedRaceDistance(b.durationS.max + 1, 360, 0, 0)).toBeNull();
    expect(timedRaceDistance(3600, b.paceSPerKm.min - 1, 0, 0)).toBeNull();
    expect(timedRaceDistance(3600, 360, b.fadeSPerKmPer5Km.max + 1, 0)).toBeNull();
    expect(timedRaceDistance(3600, 360, 0, b.stoppedPercent.max + 1)).toBeNull();
    expect(timedRaceDistance(NaN, 360, 0, 0)).toBeNull();
    expect(timedRaceDistance(3600, Infinity, 0, 0)).toBeNull();
  });
});
