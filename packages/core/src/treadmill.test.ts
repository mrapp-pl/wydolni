import { describe, expect, it } from "vitest";
import { flatEquivalentPace, runningCostMinetti, slopePace, treadmillEquivalent, treadmillEquivalentFromPace } from "./treadmill";

describe("treadmillEquivalent", () => {
  it("0 % nachylenia nie zmienia tempa", () => {
    const r = treadmillEquivalent(12, 0);
    expect(r?.flatPaceSecPerKm).toBe(300);
    expect(r?.treadmillPaceSecPerKm).toBe(300);
    expect(r?.gainSecPerKm).toBe(0);
    expect(r?.flatPaceLabel).toBe("5:00");
  });

  it("koszt Minettiego dla płaskiego = 3,6 J/kg/m", () => {
    expect(runningCostMinetti(0)).toBeCloseTo(3.6, 10);
  });

  it("większe nachylenie = szybsze równoważne tempo na płaskim", () => {
    const a = treadmillEquivalent(12, 2)!;
    const b = treadmillEquivalent(12, 5)!;
    const c = treadmillEquivalent(12, 10)!;
    expect(a.flatPaceSecPerKm).toBeLessThan(300);
    expect(b.flatPaceSecPerKm).toBeLessThan(a.flatPaceSecPerKm);
    expect(c.flatPaceSecPerKm).toBeLessThan(b.flatPaceSecPerKm);
  });

  it("5 % przy 12 km/h ≈ 15,6 km/h na płaskim (≈ 3:50/km)", () => {
    const r = treadmillEquivalent(12, 5)!;
    expect(r.flatSpeedKmh).toBeGreaterThan(15.4);
    expect(r.flatSpeedKmh).toBeLessThan(15.8);
    expect(r.flatPaceLabel).toMatch(/^3:5\d$/);
  });

  it("wartości graniczne zakresu są dozwolone, poza nim null", () => {
    expect(treadmillEquivalent(6, 0)).not.toBeNull();
    expect(treadmillEquivalent(25, 15)).not.toBeNull();
    expect(treadmillEquivalent(5.99, 1)).toBeNull();
    expect(treadmillEquivalent(25.01, 1)).toBeNull();
    expect(treadmillEquivalent(12, -0.1)).toBeNull();
    expect(treadmillEquivalent(12, 15.1)).toBeNull();
  });

  it("niepoprawne liczby → null", () => {
    expect(treadmillEquivalent(Number.NaN, 1)).toBeNull();
    expect(treadmillEquivalent(12, Number.POSITIVE_INFINITY)).toBeNull();
    expect(treadmillEquivalentFromPace(0, 1)).toBeNull();
    expect(treadmillEquivalentFromPace(-5, 1)).toBeNull();
  });

  it("tempo nigdy nie daje „:60” — sekundy są całkowite", () => {
    for (let g = 0; g <= 15; g += 0.5) {
      const r = treadmillEquivalent(10, g)!;
      expect(Number.isInteger(r.flatPaceSecPerKm)).toBe(true);
      expect(r.flatPaceLabel).not.toMatch(/:60$/);
    }
  });

  it("z tempa 5:00/km = 12 km/h", () => {
    const r = treadmillEquivalentFromPace(300, 3)!;
    expect(r.flatSpeedKmh).toBe(treadmillEquivalent(12, 3)!.flatSpeedKmh);
  });
});

describe("flatEquivalentPace", () => {
  it("0% zwraca to samo tempo", () => {
    expect(flatEquivalentPace(360, 0)?.flatPaceSecPerKm).toBe(360);
  });
  it("jest odwrotnością slopePace (±1 s) dla −10, 0, 10 i 30%", () => {
    for (const g of [-10, 0, 10, 30]) {
      const s = slopePace(300, g)!;
      const f = flatEquivalentPace(s.paceSecPerKm, g)!;
      expect(Math.abs(f.flatPaceSecPerKm - 300)).toBeLessThanOrEqual(2);
    }
  });
  it("podbieg: tempo na płaskim jest szybsze, zbieg: wolniejsze (łagodny)", () => {
    expect(flatEquivalentPace(480, 10)!.flatPaceSecPerKm).toBeLessThan(480);
    expect(flatEquivalentPace(300, -5)!.flatPaceSecPerKm).toBeGreaterThan(300);
  });
  it("etykieta nigdy nie ma „:60”", () => {
    for (let s = 120; s <= 900; s += 7) {
      const f = flatEquivalentPace(s, 8);
      if (f) expect(f.flatLabel).not.toMatch(/:60/);
    }
  });
  it("null poza zakresem i dla NaN/Infinity", () => {
    expect(flatEquivalentPace(Number.NaN, 5)).toBeNull();
    expect(flatEquivalentPace(300, Number.POSITIVE_INFINITY)).toBeNull();
    expect(flatEquivalentPace(100, 5)).toBeNull();
    expect(flatEquivalentPace(3000, 5)).toBeNull();
    expect(flatEquivalentPace(300, 31)).toBeNull();
    expect(flatEquivalentPace(300, -31)).toBeNull();
    expect(flatEquivalentPace(120, 30)).toBeNull(); // wynik na płaskim poniżej 2:00
    expect(flatEquivalentPace(2400, 0)).toBeNull(); // wynik na płaskim powyżej 15:00
  });
});

describe("slopePace — liczby cytowane w FAQ (#1095)", () => {
  it("na +10 % tempo 6:00 wychodzi ok. 10:00 (×1,66 wg Minettiego 2002), czyli wolniejsze o ok. dwie trzecie", () => {
    const r = slopePace(360, 10);
    expect(r).not.toBeNull();
    expect(r!.paceSecPerKm / 360).toBeGreaterThan(1.6);
    expect(r!.paceSecPerKm / 360).toBeLessThan(1.72);
    expect(r!.paceLabel).toMatch(/^(9:5\d|10:0\d)$/);
  });
});
