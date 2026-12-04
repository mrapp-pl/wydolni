import { describe, expect, it } from "vitest";
import { turnaround } from "./turnaround";

describe("turnaround", () => {
  it("equal pace turns at exactly half the time", () => {
    const r = turnaround({ totalSeconds: 2700, outPaceSecPerKm: 360 })!;
    expect(r.outSeconds).toBe(1350);
    expect(r.backSeconds).toBe(1350);
    expect(r.outKm).toBe(3.75);
    expect(r.totalKm).toBe(7.5);
    expect(r.backPaceSecPerKm).toBe(360);
  });

  it("slower return moves the turn earlier; out + back always equals the total", () => {
    const r = turnaround({ totalSeconds: 2700, outPaceSecPerKm: 360, returnDeltaPct: 10 })!;
    expect(r.outSeconds).toBe(1286); // 2700 / 2.1
    expect(r.outSeconds + r.backSeconds).toBe(2700);
    expect(r.backPaceSecPerKm).toBe(396);
    expect(r.outKm).toBe(3.57);
  });

  it("faster return moves the turn later", () => {
    const r = turnaround({ totalSeconds: 3600, outPaceSecPerKm: 300, returnDeltaPct: -10 })!;
    expect(r.outSeconds).toBeGreaterThan(1800);
    expect(r.outSeconds + r.backSeconds).toBe(3600);
  });

  it("keeps whole seconds for odd totals", () => {
    for (const total of [1, 59, 61, 2701, 3599]) {
      for (const delta of [0, 3, 7.5, 25]) {
        const r = turnaround({ totalSeconds: total, outPaceSecPerKm: 333, returnDeltaPct: delta })!;
        expect(Number.isInteger(r.outSeconds)).toBe(true);
        expect(r.outSeconds + r.backSeconds).toBe(total);
        expect(r.backSeconds).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("rejects invalid input", () => {
    expect(turnaround({ totalSeconds: 0, outPaceSecPerKm: 360 })).toBeNull();
    expect(turnaround({ totalSeconds: NaN, outPaceSecPerKm: 360 })).toBeNull();
    expect(turnaround({ totalSeconds: 2700, outPaceSecPerKm: 0 })).toBeNull();
    expect(turnaround({ totalSeconds: 2700, outPaceSecPerKm: Infinity })).toBeNull();
    expect(turnaround({ totalSeconds: 2700, outPaceSecPerKm: 360, returnDeltaPct: 80 })).toBeNull();
    expect(turnaround({ totalSeconds: 2700, outPaceSecPerKm: 360, returnDeltaPct: -30 })).toBeNull();
    expect(turnaround({ totalSeconds: 2700, outPaceSecPerKm: 360, returnDeltaPct: NaN })).toBeNull();
  });
});
