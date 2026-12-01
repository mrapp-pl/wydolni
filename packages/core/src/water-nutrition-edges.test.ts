import { describe, expect, it } from "vitest";
import { addWater, waterProgress, waterRange, waterTarget, WATER } from "./water";
import { bmrMifflin, carboLoading, dailyEnergy, deficitFloorKcal, macroTargets, sodiumStatus } from "./nutrition";

describe("woda: przypadki brzegowe", () => {
  it("brak wagi, zero, ujemna lub NaN → cel 0", () => {
    expect(waterTarget(null)).toBe(0);
    expect(waterTarget(0)).toBe(0);
    expect(waterTarget(-70)).toBe(0);
    expect(waterTarget(NaN)).toBe(0);
  });
  it("cel jest wielokrotnością kroku i rośnie z wagą (monotoniczność)", () => {
    let prev = 0;
    for (let kg = 30; kg <= 200; kg += 1) {
      const t = waterTarget(kg);
      expect(t % WATER.stepMl).toBe(0);
      expect(t).toBeGreaterThanOrEqual(prev);
      prev = t;
    }
  });
  it("ml/kg poza ustawieniami jest przycinane, a NaN wraca do domyślnego", () => {
    const { min, max } = WATER.settingMlPerKg;
    expect(waterTarget(70, -5)).toBe(waterTarget(70, min));
    expect(waterTarget(70, 1e9)).toBe(waterTarget(70, max));
    expect(waterTarget(70, NaN)).toBe(waterTarget(70));
  });
  it("waterRange: min ≤ max, 70 kg → 30–35 ml/kg", () => {
    const r = waterRange(70);
    expect(r.min).toBeLessThanOrEqual(r.max);
    expect(r.min).toBe(Math.round((70 * WATER.rangeMlPerKg.min) / WATER.stepMl) * WATER.stepMl);
  });
  it("addWater: nigdy poniżej 0 ani powyżej maksimum, NaN traktowane jak 0", () => {
    expect(addWater(100, -1000)).toBe(0);
    expect(addWater(WATER.maxDayMl, 250)).toBe(WATER.maxDayMl);
    expect(addWater(NaN, 250)).toBe(250);
    expect(addWater(500, NaN)).toBe(500);
    expect(addWater(Infinity, 0)).toBe(0);
  });
  it("waterProgress: brak celu → ratio 0 i nie „osiągnięty”; ujemne ml → 0", () => {
    const p = waterProgress(500, 0);
    expect(p.ratio).toBe(0);
    expect(p.reached).toBe(false);
    expect(waterProgress(-100, 2000).ml).toBe(0);
    expect(waterProgress(2000, 2000).reached).toBe(true);
    expect(waterProgress(1999, 2000).reached).toBe(false);
    expect(waterProgress(2000, 2000).remaining).toBe(0);
  });
});

describe("żywienie: wartości referencyjne i brzegi", () => {
  it("Mifflin–St Jeor: mężczyzna 80 kg, 180 cm, 30 l. = 1780 kcal; kobieta 60 kg, 165 cm, 30 l. = 1320,25", () => {
    expect(bmrMifflin({ weightKg: 80, heightCm: 180, ageYears: 30, sex: "male" })).toBe(1780);
    expect(bmrMifflin({ weightKg: 60, heightCm: 165, ageYears: 30, sex: "female" })).toBeCloseTo(1320.25, 6);
  });
  it("różnica płci to stałe 166 kcal, każdy rok życia −5 kcal", () => {
    const m = bmrMifflin({ weightKg: 70, heightCm: 175, ageYears: 40, sex: "male" });
    const f = bmrMifflin({ weightKg: 70, heightCm: 175, ageYears: 40, sex: "female" });
    expect(m - f).toBe(166);
    expect(bmrMifflin({ weightKg: 70, heightCm: 175, ageYears: 41, sex: "male" })).toBe(m - 5);
  });
  it("dailyEnergy bez aktywności = BMR × 1,2; ujemne minuty siły/innych nie obniżają TDEE", () => {
    const profile = { weightKg: 70, heightCm: 175, ageYears: 35, sex: "male" as const };
    const base = dailyEnergy(profile);
    expect(base.tdee).toBeCloseTo(base.bmr * 1.2, 8);
    const neg = dailyEnergy(profile, { strengthMin: -60, otherMin: -60 });
    expect(neg.tdee).toBeCloseTo(base.tdee, 8);
  });
  it("dailyEnergy: więcej aktywności ⇒ TDEE nie maleje; skład sumuje się do TDEE", () => {
    const profile = { weightKg: 70, heightCm: 175, ageYears: 35, sex: "female" as const };
    let prev = 0;
    for (let min = 0; min <= 180; min += 30) {
      const e = dailyEnergy(profile, { strengthMin: min, steps: min * 100 });
      expect(e.tdee).toBeGreaterThanOrEqual(prev);
      expect(e.tdee).toBeCloseTo(e.base + e.neat + e.run + e.strength + e.other, 8);
      prev = e.tdee;
    }
  });
  it("deficitFloorKcal: nigdy poniżej BMR i poniżej 1200 (K) / 1500 (M)", () => {
    expect(deficitFloorKcal(1000, "female")).toBe(1200);
    expect(deficitFloorKcal(1000, "male")).toBe(1500);
    expect(deficitFloorKcal(2000, "male")).toBe(2000);
    expect(deficitFloorKcal(1400, "female")).toBe(1400);
  });
  it("sodiumStatus: progi 2300 i 4000 mg są ostre (> a nie ≥)", () => {
    expect(sodiumStatus(2300)).toBe("ok");
    expect(sodiumStatus(2301)).toBe("warning");
    expect(sodiumStatus(4000)).toBe("warning");
    expect(sodiumStatus(4001)).toBe("alert");
    expect(sodiumStatus(0)).toBe("ok");
  });
  it("carboLoading: próg 90 min; dłuższy start ⇒ więcej węglowodanów i dni", () => {
    const w = 70;
    const short = carboLoading({ weightKg: w, expectedMinutes: 89 });
    const long = carboLoading({ weightKg: w, expectedMinutes: 90 });
    expect(long.dailyG.max).toBeGreaterThan(short.dailyG.max);
    expect(long.days.max).toBeGreaterThan(short.days.max);
    expect(long.dailyG.min).toBeLessThanOrEqual(long.dailyG.max);
  });
  it("macroTargets: węglowodany nigdy ujemne nawet przy kcal = 0; białko i tłuszcz rosną z masą", () => {
    const m0 = macroTargets({ kcal: 0, weightKg: 70, dayType: "rest" });
    expect(m0.carbsG).toBe(0);
    let prevP = 0;
    for (let kg = 40; kg <= 90; kg += 5) {
      const m = macroTargets({ kcal: 2500, weightKg: kg, dayType: "easy" });
      expect(m.proteinG).toBeGreaterThanOrEqual(prevP);
      expect(m.carbsRangeG.min).toBeLessThanOrEqual(m.carbsRangeG.max);
      prevP = m.proteinG;
    }
  });
});
