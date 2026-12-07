import { describe, expect, it } from "vitest";
import { weekEffortShare, type TimeInZones } from "./activity-analysis";

const tz = (easy: number, steady: number, threshold: number, hard: number): TimeInZones => {
  const totalS = easy + steady + threshold + hard;
  const z = (code: string, seconds: number) => ({ code, seconds, share: totalS ? seconds / totalS : 0 });
  return { zones: [z("easy", easy), z("steady", steady), z("threshold", threshold), z("hard", hard)], totalS, outsideS: 0 };
};

describe("weekEffortShare (#1619)", () => {
  it("is null with fewer than 2 activities with zone data", () => {
    expect(weekEffortShare([])).toBeNull();
    expect(weekEffortShare([tz(600, 0, 0, 0)])).toBeNull();
    expect(weekEffortShare([tz(600, 0, 0, 0), null, undefined, tz(0, 0, 0, 0)])).toBeNull();
  });
  it("skips activities without zone data but counts the rest", () => {
    const w = weekEffortShare([tz(800, 100, 50, 50), null, tz(900, 100, 0, 0)]);
    expect(w?.activities).toBe(2);
    expect(w?.totalS).toBe(2000);
    expect(w?.easyShare).toBeCloseTo(0.85);
    expect(w?.hardShare).toBeCloseTo(0.05);
    expect(w?.kind).toBe("mostlyEasy");
  });
  it("labels a hard-heavy and a mixed week", () => {
    expect(weekEffortShare([tz(300, 100, 300, 300), tz(300, 100, 300, 300)])?.kind).toBe("mostlyHard");
    expect(weekEffortShare([tz(500, 300, 100, 100), tz(500, 300, 100, 100)])?.kind).toBe("mixed");
  });
  it("treats exactly 70% easy as mostly easy", () => {
    expect(weekEffortShare([tz(70, 30, 0, 0), tz(70, 30, 0, 0)])?.kind).toBe("mostlyEasy");
  });
});
