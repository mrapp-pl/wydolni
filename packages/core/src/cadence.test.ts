import { describe, expect, it } from "vitest";
import { cadenceFromStep, cadenceTable, stepLengthM, stepsOnDistances, stepsPerKm } from "./calculators";

describe("stepLengthM", () => {
  it("5:00/km przy 170 kroków/min = ok. 1,18 m", () => {
    expect(stepLengthM(300, 170)).toBeCloseTo(1.1765, 3);
  });
  it("odrzuca błędne wejście", () => {
    for (const bad of [0, -1, Number.NaN, Infinity]) {
      expect(stepLengthM(bad, 170)).toBeNull();
      expect(stepLengthM(300, bad)).toBeNull();
    }
  });
});

describe("cadenceFromStep", () => {
  it("jest odwrotnością stepLengthM", () => {
    const step = stepLengthM(330, 176)!;
    expect(cadenceFromStep(330, step)).toBeCloseTo(176, 9);
  });
  it("odrzuca błędne wejście", () => {
    expect(cadenceFromStep(0, 1)).toBeNull();
    expect(cadenceFromStep(300, 0)).toBeNull();
    expect(cadenceFromStep(300, Number.NaN)).toBeNull();
  });
});

describe("stepsPerKm", () => {
  it("1,25 m daje 800 kroków na km", () => {
    expect(stepsPerKm(1.25)).toBe(800);
  });
  it("odrzuca ≤ 0", () => {
    expect(stepsPerKm(0)).toBeNull();
    expect(stepsPerKm(-1)).toBeNull();
  });
});

describe("cadenceTable", () => {
  it("domyślnie 150–190 co 10 (5 wierszy), krok maleje wraz z kadencją", () => {
    const rows = cadenceTable(300);
    expect(rows.map((r) => r.cadenceSpm)).toEqual([150, 160, 170, 180, 190]);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.stepM).toBeLessThan(rows[i - 1]!.stepM);
  });
  it("błędne tempo lub zakres → pusta lista", () => {
    expect(cadenceTable(0)).toEqual([]);
    expect(cadenceTable(300, 190, 150)).toEqual([]);
    expect(cadenceTable(300, 150, 190, 0)).toEqual([]);
  });
});

describe("stepsOnDistances", () => {
  it("krok 1,2 m: 5 km = 4167, maraton = 35163 kroków", () => {
    const rows = stepsOnDistances(1.2);
    expect(rows.map((r) => r.id)).toEqual(["5k", "10k", "hm", "marathon"]);
    expect(rows[0]?.steps).toBeCloseTo(4166.67, 1);
    expect(rows[3]?.steps).toBeCloseTo(35162.5, 1);
  });
  it("kroki rosną razem z dystansem i są spójne z krokami na km", () => {
    const rows = stepsOnDistances(1.1);
    expect(rows[1]?.steps).toBeCloseTo(10 * (stepsPerKm(1.1) ?? 0), 9);
    for (let i = 1; i < rows.length; i++) expect(rows[i]!.steps).toBeGreaterThan(rows[i - 1]!.steps);
  });
  it("błędne wejście → pusta lista", () => {
    for (const bad of [0, -1, Number.NaN, Infinity]) expect(stepsOnDistances(bad)).toEqual([]);
  });
});

describe("cadenceTable: bad ranges", () => {
  it("returns [] for zero, negative, NaN or infinite step/range and for more than 1000 rows", () => {
    for (const [from, to, step] of [[150, 190, 0], [150, 190, -5], [150, 190, Number.NaN], [150, Number.POSITIVE_INFINITY, 10], [Number.NEGATIVE_INFINITY, 190, 10], [1, 100000, 1]] as const) {
      expect(cadenceTable(300, from, to, step), `${from},${to},${step}`).toEqual([]);
    }
    expect(cadenceTable(300)).toHaveLength(5);
  });
});
