import { describe, expect, it } from "vitest";
import { compareEfficiency, efficiencyFactor } from "./efficiency-factor";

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
