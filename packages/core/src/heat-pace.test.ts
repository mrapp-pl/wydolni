import { describe, expect, it } from "vitest";
import { dewPointC, heatPaceAdjust, HEAT_RANGE } from "./heat-pace";
import { formatPace } from "./time";

describe("dewPointC", () => {
  it("przy 100% wilgotności punkt rosy = temperatura", () => {
    expect(dewPointC(20, 100)).toBeCloseTo(20, 1);
  });
  it("znana wartość: 25 °C i 50% ≈ 13,9 °C", () => {
    expect(dewPointC(25, 50)).toBeCloseTo(13.9, 0);
  });
  it("wilgotność poza 1–100 → null", () => {
    expect(dewPointC(20, 0)).toBeNull();
    expect(dewPointC(20, 101)).toBeNull();
  });
});

describe("heatPaceAdjust", () => {
  it("chłodno: bez korekty", () => {
    const r = heatPaceAdjust(300, 10, 60)!;
    expect(r.slowdownPct).toBe(0);
    expect(r.adjustedPaceSPerKm).toBe(300);
  });

  it("upał 30 °C / 60%: wyraźne spowolnienie (kilka procent)", () => {
    const r = heatPaceAdjust(300, 30, 60)!;
    expect(r.slowdownPct).toBeGreaterThan(5);
    expect(r.slowdownPct).toBeLessThan(12);
    expect(r.adjustedPaceSPerKm).toBeGreaterThan(300);
  });

  it("monotoniczność: cieplej lub wilgotniej nigdy nie przyspiesza", () => {
    for (let h = 10; h <= 100; h += 10) {
      let prev = 0;
      for (let t = HEAT_RANGE.tempC.min; t <= HEAT_RANGE.tempC.max; t += 0.5) {
        const s = heatPaceAdjust(300, t, h)!.slowdownPct;
        expect(s).toBeGreaterThanOrEqual(prev);
        prev = s;
      }
    }
    for (let t = 5; t <= 35; t += 5) {
      let prev = 0;
      for (let h = 1; h <= 100; h += 3) {
        const s = heatPaceAdjust(300, t, h)!.slowdownPct;
        expect(s).toBeGreaterThanOrEqual(prev);
        prev = s;
      }
    }
  });

  it("poza zakresem 5–35 °C, zła wilgotność lub tempo → null", () => {
    expect(heatPaceAdjust(300, 4.9, 50)).toBeNull();
    expect(heatPaceAdjust(300, 35.1, 50)).toBeNull();
    expect(heatPaceAdjust(300, 20, 0)).toBeNull();
    expect(heatPaceAdjust(300, 20, 101)).toBeNull();
    expect(heatPaceAdjust(0, 20, 50)).toBeNull();
    expect(heatPaceAdjust(Number.NaN, 20, 50)).toBeNull();
  });

  it("maksimum 35 °C / 100%: 12% i tempo nigdy „x:60”", () => {
    expect(heatPaceAdjust(300, 35, 100)!.slowdownPct).toBe(12);
    for (let p = 180; p <= 480; p += 1) {
      const r = heatPaceAdjust(p, 28, 70)!;
      expect(formatPace(r.adjustedPaceSPerKm)).not.toMatch(/:60$/);
    }
  });
});
