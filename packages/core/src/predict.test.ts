import { describe, expect, it } from "vitest";
import {
  applyCalibration,
  calibratePredictions,
  courseCorrection,
  predictFromFormula,
  predictRace,
  riegel,
} from "./predict";

describe("riegel", () => {
  it("10K 40:00 → HM 1:28:15", () => {
    expect(riegel(2400, 10, 21.0975)).toBeCloseTo(2400 * Math.pow(2.10975, 1.06), 6);
    expect(Math.round(riegel(2400, 10, 21.0975)!)).toBe(5295);
  });

  it("własny wykładnik", () => {
    expect(riegel(1000, 5, 10, 1)).toBe(2000);
  });

  it("niepoprawne dane → null", () => {
    expect(riegel(0, 10, 21)).toBeNull();
  });
});

describe("predictFromFormula", () => {
  it("5K 19:57 → 10K ok. 41:21 (indeks 50)", () => {
    expect(Math.abs(predictFromFormula(1197, 5, 10)! - 2481)).toBeLessThan(10);
  });
});

describe("predictRace", () => {
  it("przedział obejmuje obie metody", () => {
    const p = predictRace(2400, 10, 21.0975)!;
    expect(p.range.fast).toBe(Math.min(p.riegel, p.formula));
    expect(p.range.slow).toBe(Math.max(p.riegel, p.formula));
  });
});

describe("courseCorrection", () => {
  it("pętla 87 m przy 3:48/km kosztuje 20–35 s", () => {
    const s = courseCorrection({ elevationGainM: 87, paceSecPerKm: 228 });
    expect(s).toBeGreaterThan(20);
    expect(s).toBeLessThan(35);
  });

  it("trasa z przewagą zbiegu daje ujemną korektę", () => {
    expect(courseCorrection({ elevationGainM: 10, elevationLossM: 60, paceSecPerKm: 240 })).toBeLessThan(0);
  });

  it("płaska trasa → 0", () => {
    expect(courseCorrection({ elevationGainM: 0, paceSecPerKm: 240 })).toBe(0);
  });
});

describe("calibratePredictions", () => {
  it("wyniki systematycznie wolniejsze → factor > 1", () => {
    const c = calibratePredictions([
      { predicted: { fast: 2240, slow: 2260 }, actualSeconds: 2322 },
      { predicted: { fast: 1060, slow: 1080 }, actualSeconds: 1094 },
      { predicted: { fast: 1860, slow: 1905 }, actualSeconds: 1904 },
    ])!;
    expect(c.count).toBe(3);
    expect(c.slower).toBe(2);
    expect(c.within).toBe(1);
    expect(c.factor).toBeGreaterThan(1);
  });

  it("pusta lista → null", () => {
    expect(calibratePredictions([])).toBeNull();
  });

  it("applyCalibration przesuwa przedział", () => {
    expect(applyCalibration({ fast: 1000, slow: 1100 }, 1.02)).toEqual({ fast: 1020, slow: 1122 });
  });
});
