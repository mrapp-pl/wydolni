import { describe, expect, it } from "vitest";
import { paceGainTable } from "./pace-gain";

describe("paceGainTable", () => {
  it("computes before, after and saved time per distance", () => {
    const rows = paceGainTable(300, 10)!;
    expect(rows.map((r) => r.id)).toEqual(["5k", "10k", "hm", "marathon"]);
    expect(rows[0]).toEqual({ id: "5k", beforeSeconds: 1500, afterSeconds: 1450, savedSeconds: 50 });
    expect(rows[1]!.savedSeconds).toBe(100);
    expect(rows[3]!.savedSeconds).toBeCloseTo(421.95, 6);
    expect(rows[3]!.beforeSeconds - rows[3]!.afterSeconds).toBeCloseTo(rows[3]!.savedSeconds, 6);
  });
  it("rejects out-of-range pace or change", () => {
    expect(paceGainTable(100, 5)).toBeNull();
    expect(paceGainTable(1300, 5)).toBeNull();
    expect(paceGainTable(300, 0)).toBeNull();
    expect(paceGainTable(300, 121)).toBeNull();
    expect(paceGainTable(NaN, 5)).toBeNull();
    expect(paceGainTable(300, Infinity)).toBeNull();
  });
  it("rejects a change that would make the pace faster than 1:00/km", () => {
    expect(paceGainTable(150, 100)).toBeNull();
    expect(paceGainTable(180, 120)).not.toBeNull();
  });
});
