import { describe, expect, it } from "vitest";
import { addWater, WATER, waterProgress, waterRange, waterStrip, waterTarget } from "./water";

describe("waterTarget", () => {
  it("33 ml/kg domyślnie, zaokrąglone do 50 ml", () => {
    expect(waterTarget(74)).toBe(2450); // 2442
    expect(waterTarget(74, 35)).toBe(2600); // 2590
    expect(waterTarget(60, 30)).toBe(1800);
  });

  it("bez wagi brak celu; ustawienie poza zakresem przycięte do 20–50 ml/kg", () => {
    expect(waterTarget(null)).toBe(0);
    expect(waterTarget(0)).toBe(0);
    expect(waterTarget(70, 100)).toBe(3500);
    expect(waterTarget(70, 5)).toBe(1400);
    expect(waterTarget(70, Number.NaN)).toBe(waterTarget(70));
  });

  it("zalecany zakres 30–35 ml/kg", () => {
    expect(waterRange(74)).toEqual({ min: 2200, max: 2600 });
  });
});

describe("addWater", () => {
  it("dodaje i odejmuje, nigdy poniżej 0 ani powyżej limitu dnia", () => {
    expect(addWater(0, 250)).toBe(250);
    expect(addWater(250, -500)).toBe(0);
    expect(addWater(WATER.maxDayMl - 100, 500)).toBe(WATER.maxDayMl);
    expect(addWater(Number.NaN, 250)).toBe(250);
  });
});

describe("waterProgress", () => {
  it("szklanki po 250 ml, pozostało, osiągnięty cel", () => {
    expect(waterProgress(1600, 2400)).toEqual({ ml: 1600, target: 2400, ratio: 1600 / 2400, remaining: 800, glasses: 6, reached: false });
    expect(waterProgress(2500, 2400).reached).toBe(true);
    expect(waterProgress(500, 0)).toMatchObject({ ratio: 0, reached: false });
  });
});

describe("waterStrip", () => {
  const base = { endDate: "2026-12-05", targetMl: 2000, trainingDates: ["2026-12-03"] };

  it("returns 7 days oldest first with today last", () => {
    const strip = waterStrip({ ...base, water: [] });
    expect(strip).toHaveLength(7);
    expect(strip[0]?.date).toBe("2026-11-29");
    expect(strip[6]?.date).toBe("2026-12-05");
    expect(strip.filter((d) => d.isToday).map((d) => d.date)).toEqual(["2026-12-05"]);
  });

  it("shows missing days as gaps, not zero", () => {
    const strip = waterStrip({ ...base, water: [{ day: "2026-12-04", ml: 0 }] });
    expect(strip[5]).toMatchObject({ ml: 0, ratio: 0 });
    expect(strip[4]).toMatchObject({ ml: null, ratio: null, reached: false });
  });

  it("computes ratio, target reached and training markers", () => {
    const strip = waterStrip({ ...base, water: [{ day: "2026-12-03", ml: 2500 }, { day: "2026-12-05", ml: 1000 }] });
    expect(strip[4]).toMatchObject({ ratio: 1.25, reached: true, training: true });
    expect(strip[6]).toMatchObject({ ratio: 0.5, reached: false, training: false });
  });

  it("has no ratio without a target and ignores invalid values", () => {
    const strip = waterStrip({ ...base, targetMl: 0, water: [{ day: "2026-12-05", ml: 800 }, { day: "2026-12-04", ml: Number.NaN }] });
    expect(strip[6]).toMatchObject({ ml: 800, ratio: null });
    expect(strip[5]?.ml).toBeNull();
  });
});
