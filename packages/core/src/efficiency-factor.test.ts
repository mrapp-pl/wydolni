import { describe, expect, it } from "vitest";
import { compareEfficiency, efficiencyFactor, efficiencyVsRecent, type EfficiencyRun } from "./efficiency-factor";

describe("efficiencyFactor", () => {
  it("6:00/km at 150 bpm is about 1.11 m/min per bpm", () => {
    // 60000 / 360 = 166.67 m/min; / 150 = 1.111
    expect(efficiencyFactor(360, 150)).toBe(1.11);
  });

  it("faster at the same heart rate gives a higher EF", () => {
    expect(efficiencyFactor(330, 150)!).toBeGreaterThan(efficiencyFactor(360, 150)!);
  });

  it("rejects values outside the range and non-finite input", () => {
    expect(efficiencyFactor(119, 150)).toBeNull();
    expect(efficiencyFactor(1201, 150)).toBeNull();
    expect(efficiencyFactor(360, 59)).toBeNull();
    expect(efficiencyFactor(360, 231)).toBeNull();
    expect(efficiencyFactor(NaN, 150)).toBeNull();
    expect(efficiencyFactor(360, Infinity)).toBeNull();
  });
});

describe("compareEfficiency", () => {
  it("same pace at a lower heart rate is a gain", () => {
    const c = compareEfficiency({ paceSPerKm: 360, heartRateBpm: 150 }, { paceSPerKm: 360, heartRateBpm: 144 })!;
    expect(c.changePercent).toBe(4.2); // 150/144 - 1
    expect(c.efficiencyB).toBeGreaterThan(c.efficiencyA);
  });

  it("identical runs change by 0%", () => {
    expect(compareEfficiency({ paceSPerKm: 330, heartRateBpm: 155 }, { paceSPerKm: 330, heartRateBpm: 155 })!.changePercent).toBe(0);
  });

  it("a slower pace at the same heart rate is a loss", () => {
    expect(compareEfficiency({ paceSPerKm: 330, heartRateBpm: 155 }, { paceSPerKm: 345, heartRateBpm: 155 })!.changePercent).toBeLessThan(0);
  });

  it("is null when either run is out of range", () => {
    expect(compareEfficiency({ paceSPerKm: 330, heartRateBpm: 155 }, { paceSPerKm: 330, heartRateBpm: 10 })).toBeNull();
  });
});

describe("efficiencyVsRecent (#1616)", () => {
  // 10 km in 60:00 = 360 s/km at 150 bpm
  const run = (date: string, over: Partial<EfficiencyRun> = {}): EfficiencyRun => ({
    date,
    distanceM: 10000,
    durationS: 3600,
    avgHeartRateBpm: 150,
    ...over,
  });
  const peers = [run("2026-11-01"), run("2026-11-08"), run("2026-11-15")];

  it("is null without enough comparable runs", () => {
    expect(efficiencyVsRecent(run("2026-12-01"), peers.slice(0, 2))).toBeNull();
    // different distance, too old, same-day/later runs and out-of-range heart rate are not comparable
    const bad = [run("2026-11-01", { distanceM: 21000 }), run("2026-01-01"), run("2026-12-01"), run("2026-11-02", { avgHeartRateBpm: 0 })];
    expect(efficiencyVsRecent(run("2026-12-01"), [...bad, ...peers.slice(0, 2)])).toBeNull();
  });
  it("is null when the current run has no usable heart rate", () => {
    expect(efficiencyVsRecent(run("2026-12-01", { avgHeartRateBpm: 0 }), peers)).toBeNull();
    expect(efficiencyVsRecent(run("2026-12-01", { durationS: 0 }), peers)).toBeNull();
  });
  it("reads similar, higher and lower against the median comparable run", () => {
    expect(efficiencyVsRecent(run("2026-12-01"), peers)).toEqual({ n: 3, changePercent: 0, kind: "similar" });
    expect(efficiencyVsRecent(run("2026-12-01", { avgHeartRateBpm: 140 }), peers)).toMatchObject({ kind: "higher", changePercent: 7.1 });
    expect(efficiencyVsRecent(run("2026-12-01", { avgHeartRateBpm: 160 }), peers)).toMatchObject({ kind: "lower", changePercent: -6.2 });
  });
});
