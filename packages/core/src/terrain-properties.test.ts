import { describe, expect, it } from "vitest";
import { outfitFor, windChillC } from "./outfit";
import { runningCostMinetti, slopePace, slopePaceTable, treadmillEquivalent, treadmillEquivalentFromPace } from "./treadmill";

// Wartości referencyjne i własności (monotoniczność, symetria) dla bieżni, nachyleń i ubioru.

describe("Minetti 2002: koszt energetyczny biegu [J/kg/m]", () => {
  it("płasko 3,6 J/kg/m; +10% ≈ 10,81; −10% ≈ 1,73 (wielomian z pracy Minettiego)", () => {
    expect(runningCostMinetti(0)).toBeCloseTo(3.6, 10);
    expect(runningCostMinetti(0.1)).toBeCloseTo(0.001554 + -0.00304 + -0.0433 + 0.463 + 1.95 + 3.6, 4);
    expect(runningCostMinetti(-0.1)).toBeCloseTo(-0.001554 - 0.00304 + 0.0433 + 0.463 - 1.95 + 3.6, 4);
  });
  it("minimum kosztu leży na zbiegu ok. −20…−15%, powyżej koszt rośnie ze spadkiem", () => {
    expect(runningCostMinetti(-0.18)).toBeLessThan(runningCostMinetti(-0.1));
    expect(runningCostMinetti(-0.1)).toBeLessThan(runningCostMinetti(0));
    expect(runningCostMinetti(0.1)).toBeGreaterThan(runningCostMinetti(0));
  });
});

describe("treadmillEquivalent: własności", () => {
  it("nachylenie 0% nie zmienia tempa", () => {
    for (const v of [6, 10, 12, 16.5, 25]) {
      const r = treadmillEquivalent(v, 0)!;
      expect(r.gainSecPerKm).toBe(0);
      expect(r.flatPaceSecPerKm).toBe(r.treadmillPaceSecPerKm);
    }
  });
  it("większe nachylenie ⇒ równoważne tempo na płaskim szybsze (niemalejący zysk)", () => {
    for (const v of [8, 12, 15]) {
      let prevGain = -1;
      for (let g = 0; g <= 15; g += 0.5) {
        const r = treadmillEquivalent(v, g)!;
        expect(r.gainSecPerKm).toBeGreaterThanOrEqual(prevGain);
        prevGain = r.gainSecPerKm;
      }
    }
  });
  it("szybsza bieżnia ⇒ szybsze tempo równoważne przy tym samym nachyleniu", () => {
    for (const g of [0, 1, 5, 15]) {
      let prev = Infinity;
      for (let v = 6; v <= 25; v += 0.5) {
        const r = treadmillEquivalent(v, g)!;
        expect(r.flatPaceSecPerKm).toBeLessThanOrEqual(prev);
        prev = r.flatPaceSecPerKm;
      }
    }
  });
  it("granice zakresu włącznie: 6 i 25 km/h, 0 i 15%; tuż poza → null", () => {
    expect(treadmillEquivalent(6, 0)).not.toBeNull();
    expect(treadmillEquivalent(25, 15)).not.toBeNull();
    expect(treadmillEquivalent(5.99, 0)).toBeNull();
    expect(treadmillEquivalent(25.01, 0)).toBeNull();
    expect(treadmillEquivalent(10, -0.01)).toBeNull();
    expect(treadmillEquivalent(10, 15.01)).toBeNull();
  });
  it("NaN, ±Infinity, zero i tempo ujemne → null (bez wyjątku)", () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(treadmillEquivalent(bad, 1)).toBeNull();
      expect(treadmillEquivalent(10, bad)).toBeNull();
      expect(treadmillEquivalentFromPace(bad, 1)).toBeNull();
    }
    expect(treadmillEquivalentFromPace(0, 1)).toBeNull();
    expect(treadmillEquivalentFromPace(-300, 1)).toBeNull();
  });
  it("tempo 6:00/km (10 km/h) i 1% ≈ ok. 5:50 na płaskim, etykieta „m:ss” bez „:60”", () => {
    const r = treadmillEquivalentFromPace(360, 1)!;
    expect(r.flatPaceLabel).toMatch(/^\d+:[0-5]\d$/);
    expect(r.flatPaceSecPerKm).toBeLessThan(360);
    expect(r.flatPaceSecPerKm).toBeGreaterThan(330);
  });
});

describe("slopePace: własności", () => {
  it("0% = tempo po płaskim, delta 0", () => {
    for (const p of [120, 240, 300, 360, 900]) {
      const r = slopePace(p, 0)!;
      expect(r.paceSecPerKm).toBe(p);
      expect(r.deltaSecPerKm).toBe(0);
    }
  });
  it("podbieg wolniej, a wolniejsze tempo bazowe ⇒ wolniejsze tempo na tym samym nachyleniu", () => {
    for (const g of [1, 5, 10, 20, 30]) {
      expect(slopePace(300, g)!.paceSecPerKm).toBeGreaterThan(300);
      let prev = 0;
      for (let p = 120; p <= 900; p += 30) {
        const r = slopePace(p, g)!;
        expect(r.paceSecPerKm).toBeGreaterThanOrEqual(prev);
        prev = r.paceSecPerKm;
      }
    }
  });
  it("na podbiegu tempo rośnie z nachyleniem", () => {
    let prev = 0;
    for (let g = 0; g <= 30; g++) {
      const r = slopePace(300, g)!;
      expect(r.paceSecPerKm).toBeGreaterThanOrEqual(prev);
      prev = r.paceSecPerKm;
    }
  });
  it("lekki zbieg (−5%) jest szybszy niż płasko", () => {
    expect(slopePace(300, -5)!.paceSecPerKm).toBeLessThan(300);
  });
  it("zgodność z bieżnią: ten sam czynnik w obie strony (tempo na 10% ≈ tempo płaskie × czynnik)", () => {
    const flat = 330;
    const up = slopePace(flat, 10)!.paceSecPerKm;
    const back = treadmillEquivalentFromPace(up, 10)!.flatPaceSecPerKm;
    // zaokrąglenia do pełnych sekund z dwóch stron
    expect(Math.abs(back - flat)).toBeLessThanOrEqual(2);
  });
  it("granice: tempo 120 i 900 włącznie, nachylenie ±30 włącznie; poza → null", () => {
    expect(slopePace(120, 30)).not.toBeNull();
    expect(slopePace(900, -30)).not.toBeNull();
    expect(slopePace(119, 0)).toBeNull();
    expect(slopePace(901, 0)).toBeNull();
    expect(slopePace(300, 30.1)).toBeNull();
    expect(slopePace(300, -30.1)).toBeNull();
    expect(slopePace(NaN, 0)).toBeNull();
    expect(slopePace(300, NaN)).toBeNull();
    expect(slopePace(Infinity, 0)).toBeNull();
  });
  it("tabela pomija nachylenia spoza zakresu i zachowuje kolejność", () => {
    const t = slopePaceTable(300, [-40, -10, 0, 10, 50]);
    expect(t.map((r) => r.gradePercent)).toEqual([-10, 0, 10]);
    expect(slopePaceTable(300, [])).toEqual([]);
  });
  it("etykiety tempa nigdy nie zawierają „:60”", () => {
    for (let p = 120; p <= 900; p += 7) {
      for (let g = -30; g <= 30; g += 5) expect(slopePace(p, g)!.paceLabel).not.toMatch(/:60$/);
    }
  });
});

describe("windChillC (indeks wiatrochłonny, NWS 2001)", () => {
  it("0 °C przy 20 km/h → ok. −5,2 °C; −10 °C przy 30 km/h → ok. −19,5 °C", () => {
    expect(windChillC(0, 20)).toBeCloseTo(-5.24, 1);
    expect(windChillC(-10, 30)).toBeCloseTo(-19.5, 1);
  });
  it("bez wiatru (<5 km/h) albo powyżej 10 °C = temperatura", () => {
    expect(windChillC(-5, 4.9)).toBe(-5);
    expect(windChillC(10.1, 50)).toBe(10.1);
  });
  it("silniejszy wiatr nigdy nie ogrzewa; chłodniejsza temperatura ⇒ chłodniejsze odczucie", () => {
    for (let t = -30; t <= 10; t += 5) {
      let prev = Infinity;
      for (let w = 5; w <= 120; w += 5) {
        const c = windChillC(t, w);
        expect(c).toBeLessThanOrEqual(t + 1e-9);
        expect(c).toBeLessThanOrEqual(prev + 1e-9);
        prev = c;
      }
    }
    for (let w = 5; w <= 100; w += 15) {
      let prev = -Infinity;
      for (let t = -30; t <= 10; t += 1) {
        const c = windChillC(t, w);
        expect(c).toBeGreaterThan(prev);
        prev = c;
      }
    }
  });
});

describe("outfitFor: granice i spójność", () => {
  it("zakresy włącznie; poza zakresem lub NaN → null", () => {
    expect(outfitFor({ tempC: -40, windKmh: 0, rain: "none" })).not.toBeNull();
    expect(outfitFor({ tempC: 45, windKmh: 120, rain: "none" })).not.toBeNull();
    expect(outfitFor({ tempC: -40.1, windKmh: 0, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: 45.1, windKmh: 0, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: 10, windKmh: -1, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: 10, windKmh: 120.1, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: NaN, windKmh: 0, rain: "none" })).toBeNull();
    expect(outfitFor({ tempC: 10, windKmh: Infinity, rain: "none" })).toBeNull();
  });
  it("w całym zakresie każda warstwa ma zawartość, a odczuwalna temperatura ≤ temperatura", () => {
    for (let t = -40; t <= 45; t += 1) {
      for (const w of [0, 10, 40, 120]) {
        for (const rain of ["none", "light", "heavy"] as const) {
          const o = outfitFor({ tempC: t, windKmh: w, rain })!;
          expect(o).not.toBeNull();
          expect(o.top.length).toBeGreaterThan(0);
          expect(o.bottom.length).toBeGreaterThan(0);
          expect(o.feelsLikeC).toBeLessThanOrEqual(t + 0.1);
        }
      }
    }
  });
});
