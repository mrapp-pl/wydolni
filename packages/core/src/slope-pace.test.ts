import { describe, expect, it } from "vitest";
import { slopePace, slopePaceTable, treadmillEquivalent } from "./treadmill";

describe("slopePace", () => {
  it("0 % to to samo tempo", () => {
    const r = slopePace(360, 0)!;
    expect(r.paceSecPerKm).toBe(360);
    expect(r.deltaSecPerKm).toBe(0);
    expect(r.paceLabel).toBe("6:00");
  });
  it("podbieg spowalnia, łagodny zbieg przyspiesza", () => {
    expect(slopePace(360, 10)!.paceSecPerKm).toBeGreaterThan(360 * 1.5);
    expect(slopePace(360, -5)!.paceSecPerKm).toBeLessThan(360);
  });
  it("zgodne z treadmillEquivalent (odwrotność)", () => {
    const flat = treadmillEquivalent(10, 8)!.flatPaceSecPerKm;
    expect(Math.abs(slopePace(flat, 8)!.paceSecPerKm - 360)).toBeLessThanOrEqual(3);
  });
  it("odrzuca wartości spoza zakresu i NaN", () => {
    expect(slopePace(360, 31)).toBeNull();
    expect(slopePace(360, -31)).toBeNull();
    expect(slopePace(60, 0)).toBeNull();
    expect(slopePace(NaN, 0)).toBeNull();
    expect(slopePace(360, Number.NaN)).toBeNull();
  });
  it("tabela ma 7 wierszy rosnących z nachyleniem powyżej 0", () => {
    const t = slopePaceTable(330);
    expect(t).toHaveLength(7);
    const up = t.filter((r) => r.gradePercent >= 0).map((r) => r.paceSecPerKm);
    expect([...up].sort((a, b) => a - b)).toEqual(up);
  });
});
