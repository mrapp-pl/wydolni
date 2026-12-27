import { describe, expect, it } from "vitest";
import {
  type BodyProfile,
  type PlanDay,
  bmrMifflin,
  caffeineRangeMg,
  carboLoading,
  dailyEnergy,
  gelPlan,
  GEL_PRESETS,
  gelPresetAnswer,
  isDeficitExempt,
  isWeightLossTooFast,
  deficitFloorKcal,
  macroReferenceWeightKg,
  macroTargets,
  neatFromSteps,
  postWorkout,
  preWorkoutCarbs,
  redistributedDeficit,
  runCost,
  sodiumStatus,
  weeklyTargets,
} from "./nutrition";

const runner: BodyProfile = { weightKg: 74, heightCm: 183, ageYears: 30, sex: "male" };

describe("zapotrzebowanie", () => {
  it("BMR Mifflin–St Jeor", () => {
    expect(bmrMifflin(runner)).toBeCloseTo(1738.75, 6);
    expect(bmrMifflin({ ...runner, sex: "female" })).toBeCloseTo(1738.75 - 166, 6);
  });

  it("NEAT bez kroków z biegu", () => {
    expect(neatFromSteps({ steps: 12000, runSteps: 4000, weightKg: 74 })).toBeCloseTo(296, 6);
    expect(neatFromSteps({ steps: 3000, runSteps: 5000, weightKg: 74 })).toBe(0);
  });

  it("koszt biegu: 0,9 × kg × km albo kcal z zegarka", () => {
    expect(runCost({ weightKg: 74, distanceKm: 10 })).toBeCloseTo(666, 6);
    expect(runCost({ weightKg: 74, distanceKm: 10, deviceKcal: 700 })).toBe(700);
  });

  it("TDEE = baza + NEAT + trening", () => {
    const e = dailyEnergy(runner, { steps: 12000, runSteps: 4000, runs: [{ distanceKm: 10 }], strengthMin: 30, otherMin: 10 });
    expect(e.base).toBeCloseTo(1738.75 * 1.2, 6);
    expect(e.strength).toBeCloseTo(111, 6); // 74 kg × 30 min × 0.05
    expect(e.other).toBe(60);
    expect(e.tdee).toBeCloseTo(2086.5 + 296 + 666 + 111 + 60, 6);
  });

  it("strength cost grows with body weight (60 min: 60 kg → 180 kcal, 66 kg → 198, 90 kg → 270)", () => {
    const kcal = (weightKg: number) => dailyEnergy({ ...runner, weightKg }, { strengthMin: 60 }).strength;
    expect(kcal(60)).toBeCloseTo(180, 6);
    expect(kcal(66)).toBeCloseTo(198, 6);
    expect(kcal(90)).toBeCloseTo(270, 6);
  });
});

describe("cele kaloryczne", () => {
  const types = ["rest", "quality", "easy", "quality", "easy", "dayBeforeLongWithInsert", "longWithInsert"] as const;
  const week: PlanDay[] = types.map((dayType, i) => ({ date: `2026-11-1${i}`, tdee: 2800, bmr: 1700, dayType }));

  it("wyjątki od deficytu", () => {
    expect(isDeficitExempt("easy")).toBe(false);
    expect(isDeficitExempt("quality")).toBe(true);
    expect(isDeficitExempt("long")).toBe(true);
    expect(isDeficitExempt("loading")).toBe(true);
    expect(isDeficitExempt("rest", true)).toBe(true);
  });

  it("deficyt przesunięty na dni wolne i easy, z podłogą TDEE − 600", () => {
    const t = weeklyTargets(week, { deficitPerDay: 400, ageYears: 30 });
    expect(t.days.filter((d) => !d.exempt).map((d) => d.kcal)).toEqual([2200, 2200, 2200]);
    expect(t.days.filter((d) => d.exempt).every((d) => d.kcal === 2800)).toBe(true);
    expect(t.averageDeficit).toBeCloseTo(1800 / 7, 6);
  });

  it("średnia równa założonej, gdy dni z deficytem wystarczy", () => {
    const easyWeek = week.map((d) => ({ ...d, dayType: "easy" as const }));
    const t = weeklyTargets(easyWeek, { deficitPerDay: 400, ageYears: 30 });
    expect(t.averageDeficit).toBeCloseTo(400, 6);
  });

  it("nigdy poniżej BMR i z przelewaniem nadwyżki", () => {
    const days: PlanDay[] = [
      { date: "2026-11-10", tdee: 1900, bmr: 1700, dayType: "rest" },
      { date: "2026-11-11", tdee: 2800, bmr: 1700, dayType: "easy" },
    ];
    const t = weeklyTargets(days, { deficitPerDay: 400, ageYears: 30 });
    expect(t.days[0]?.deficit).toBeCloseTo(200, 6);
    expect(t.days[1]?.deficit).toBeCloseTo(600, 6);
  });

  it("tydzień startu bez deficytu", () => {
    const t = weeklyTargets(week.map((d) => ({ ...d, raceWeek: true })), { deficitPerDay: 400, ageYears: 30 });
    expect(t.averageDeficit).toBe(0);
  });

  it("brak celów redukcyjnych poniżej 18 lat", () => {
    const t = weeklyTargets(week, { deficitPerDay: 400, ageYears: 16 });
    expect(t.reductionAllowed).toBe(false);
    expect(t.days.every((d) => d.kcal === 2800)).toBe(true);
  });
});

describe("przenoszenie deficytu z dni bez deficytu", () => {
  const week = (exempt: number) => Array.from({ length: 7 }, (_, i) => i < exempt);

  it("średnia tygodnia rozkłada się na dni wolne i spokojne", () => {
    // 2 dni bez deficytu (akcent + długi): 300 × 7 / 5 = 420 kcal w pozostałe dni
    expect(redistributedDeficit(300, week(2))).toBeCloseTo(420, 6);
    // suma tygodnia zostaje taka sama
    expect(redistributedDeficit(300, week(2)) * 5).toBeCloseTo(300 * 7, 6);
    expect(redistributedDeficit(200, week(1))).toBeCloseTo((200 * 7) / 6, 6);
  });

  it("nigdy więcej niż 600 kcal na dzień", () => {
    // 435 × 7 / 5 = 609 → limit
    expect(redistributedDeficit(435, week(2))).toBe(600);
    expect(redistributedDeficit(500, week(4))).toBe(600);
    expect(redistributedDeficit(900, week(0))).toBe(600);
  });

  it("tydzień bez dni akcentu, bez danych albo cały bez deficytu: zostaje średnia", () => {
    expect(redistributedDeficit(300, week(0))).toBe(300);
    expect(redistributedDeficit(300, [])).toBe(300);
    expect(redistributedDeficit(300, week(7))).toBe(300);
  });

  it("brak deficytu i błędne dane dają 0", () => {
    expect(redistributedDeficit(0, week(2))).toBe(0);
    expect(redistributedDeficit(-200, week(2))).toBe(0);
    expect(redistributedDeficit(Number.NaN, week(2))).toBe(0);
  });

  it("zgadza się z pełnym rozkładem weeklyTargets, gdy dni mają zapas", () => {
    const types = ["rest", "quality", "easy", "rest", "easy", "long", "rest"] as const;
    const days: PlanDay[] = types.map((dayType, i) => ({ date: `2026-11-1${i}`, tdee: 2800, bmr: 1700, dayType }));
    const full = weeklyTargets(days, { deficitPerDay: 300, ageYears: 30 });
    const perOpenDay = redistributedDeficit(300, types.map((type) => isDeficitExempt(type)));
    expect(full.days.filter((d) => !d.exempt).every((d) => Math.abs(d.deficit - perOpenDay) < 1e-6)).toBe(true);
    expect(full.averageDeficit).toBeCloseTo(300, 6);
  });
});

describe("dolny próg kcal przy redukcji", () => {
  it("deficitFloorKcal: BMR albo 1200 / 1500 kcal — co wyższe", () => {
    expect(deficitFloorKcal(1040, "female")).toBe(1200);
    expect(deficitFloorKcal(1350, "female")).toBe(1350);
    expect(deficitFloorKcal(1236, "male")).toBe(1500);
    expect(deficitFloorKcal(1711, "male")).toBe(1711);
  });

  it("weeklyTargets: podłoga dnia ogranicza deficyt; bez niej podłogą jest BMR", () => {
    const day = { date: "d", tdee: 1731, bmr: 1236, dayType: "rest" as const };
    expect(weeklyTargets([day], { deficitPerDay: 400, ageYears: 70 }).days[0]!.kcal).toBeCloseTo(1331);
    const floored = weeklyTargets([{ ...day, floorKcal: 1500 }], { deficitPerDay: 400, ageYears: 70 }).days[0]!;
    expect(floored.kcal).toBeCloseTo(1500);
    expect(floored.deficit).toBeCloseTo(231);
    // zapotrzebowanie poniżej podłogi: bez deficytu
    expect(weeklyTargets([{ ...day, tdee: 1400, floorKcal: 1500 }], { deficitPerDay: 400, ageYears: 70 }).days[0]!.deficit).toBe(0);
  });
});

describe("makroskładniki", () => {
  it("białko 1,9 g/kg, tłuszcz 0,9 g/kg, reszta węglowodany", () => {
    const m = macroTargets({ kcal: 2800, weightKg: 74, dayType: "easy" });
    expect(m.proteinG).toBeCloseTo(140.6, 6);
    expect(m.fatG).toBeCloseTo(66.6, 6);
    expect(m.carbsG).toBeCloseTo((2800 - 4 * 140.6 - 9 * 66.6) / 4, 6);
    expect(m.carbsRangeG).toEqual({ min: 296, max: 370 });
    expect(m.carbsShortfallG).toBe(0);
    expect(m.fiberMinG).toBe(30);
  });

  it("przy nadwadze białko, tłuszcz i zakres węglowodanów liczą się od masy przy BMI 25", () => {
    // 110 kg / 175 cm (BMI 35,9) → masa odniesienia 25 × 1,75² = 76,5625 kg
    expect(macroReferenceWeightKg(110, 175)).toBeCloseTo(76.5625, 6);
    const m = macroTargets({ kcal: 2200, weightKg: 110, heightCm: 175, dayType: "rest" });
    expect(m.referenceWeightKg).toBeCloseTo(76.5625, 6);
    expect(m.proteinG).toBeCloseTo(1.9 * 76.5625, 6);
    expect(m.fatG).toBeCloseTo(0.9 * 76.5625, 6);
    // 4–5 g/kg od 76,5625 kg, nie od 110 kg (było 440–550 g)
    expect(m.carbsRangeG.min).toBeCloseTo(4 * 76.5625, 6);
    expect(m.carbsRangeG.max).toBeCloseTo(5 * 76.5625, 6);
    expect(m.carbsG).toBeCloseTo((2200 - 4 * m.proteinG - 9 * m.fatG) / 4, 6);
    expect(m.minKcalForCarbs).toBeCloseTo(4 * m.proteinG + 9 * m.fatG + 4 * 4 * 76.5625, 6);
    // dzień akcentu: 6–7 g/kg też od masy odniesienia
    const q = macroTargets({ kcal: 3200, weightKg: 110, heightCm: 175, dayType: "quality" });
    expect(q.carbsRangeG.min).toBeCloseTo(6 * 76.5625, 6);
    expect(q.carbsRangeG.max).toBeCloseTo(7 * 76.5625, 6);
    // bez wzrostu nie znamy BMI — zostaje cała masa
    expect(macroTargets({ kcal: 2200, weightKg: 110, dayType: "rest" }).carbsRangeG).toEqual({ min: 440, max: 550 });
  });

  it("BMI do 25 albo brak wzrostu: masa odniesienia = masa ciała (bez zmian)", () => {
    expect(macroReferenceWeightKg(74, 180)).toBe(74);
    expect(macroReferenceWeightKg(110)).toBe(110);
    expect(macroReferenceWeightKg(110, null)).toBe(110);
    expect(macroReferenceWeightKg(110, 0)).toBe(110);
    const m = macroTargets({ kcal: 2800, weightKg: 74, heightCm: 180, dayType: "easy" });
    expect(m.referenceWeightKg).toBe(74);
    expect(m.proteinG).toBeCloseTo(140.6, 6);
    expect(m.carbsRangeG).toEqual({ min: 296, max: 370 });
    // dokładnie BMI 25 — bez ograniczenia
    expect(macroReferenceWeightKg(81, 180)).toBe(81);
    expect(macroReferenceWeightKg(81.5, 180)).toBeCloseTo(81, 6);
  });

  it("dzień akcentu: sygnalizuje brak węglowodanów i podaje kcal, które go pokrywają", () => {
    const m = macroTargets({ kcal: 2800, weightKg: 74, dayType: "quality" });
    expect(m.carbsShortfallG).toBeCloseTo(444 - m.carbsG, 6);
    expect(m.minKcalForCarbs).toBeCloseTo(4 * 140.6 + 9 * 66.6 + 4 * 444, 6);
  });

  it("ładowanie 8–10 g/kg", () => {
    expect(macroTargets({ kcal: 4000, weightKg: 74, dayType: "loading" }).carbsRangeG).toEqual({ min: 592, max: 740 });
  });

  it("sód", () => {
    expect(sodiumStatus(2000)).toBe("ok");
    expect(sodiumStatus(2301)).toBe("warning");
    expect(sodiumStatus(4001)).toBe("alert");
  });

  it("wokół treningu i kofeina", () => {
    expect(preWorkoutCarbs(70)).toEqual({ min: 70, max: 105 });
    expect(postWorkout(70)).toEqual({ carbsG: 70, proteinG: 30 });
    expect(caffeineRangeMg(70)).toEqual({ min: 210, max: 280 });
  });

  it("zbyt szybki spadek wagi", () => {
    expect(isWeightLossTooFast(74, 73.4)).toBe(true);
    expect(isWeightLossTooFast(74, 73.6)).toBe(false);
    expect(isWeightLossTooFast(74, 73.6, 3)).toBe(true);
  });
});

describe("start", () => {
  it("carbo-loading przed biegiem ≥ 90 min", () => {
    expect(carboLoading({ weightKg: 70, expectedMinutes: 95 })).toEqual({
      gPerKg: { min: 8, max: 10 },
      dailyG: { min: 560, max: 700 },
      days: { min: 1, max: 3 },
    });
  });

  it("krótszy bieg: dzień przed jak dzień akcentu", () => {
    expect(carboLoading({ weightKg: 70, expectedMinutes: 40 }).gPerKg).toEqual({ min: 6, max: 7 });
  });

  it("plan żeli na półmaraton 1:30", () => {
    const p = gelPlan({ expectedSeconds: 5400, distanceKm: 21.0975 });
    expect(p.gels).toHaveLength(4);
    expect(p.totalCarbsG).toBe(100);
    expect(p.gels[0]?.minute).toBe(20);
    expect(p.gels[3]?.minute).toBeCloseTo(75, 6);
    expect(p.gels[3]?.km).toBeCloseTo(17.58, 2);
  });

  it("cel g/h ograniczony do 90", () => {
    const p = gelPlan({ expectedSeconds: 3600, distanceKm: 15, carbsPerHourG: 150, gelCarbsG: 30 });
    expect(p.totalCarbsG).toBe(90);
  });

  it("bieg < 60 min bez żeli", () => {
    expect(gelPlan({ expectedSeconds: 2400, distanceKm: 10 }).gels).toEqual([]);
  });

  it("czas dłuższy niż 24 h (literówka) nie tworzy tysięcy żeli", () => {
    expect(gelPlan({ expectedSeconds: 99_999_999, distanceKm: 21 }).gels).toEqual([]);
  });

  it("bardzo mały żel jest podnoszony do 5 g — plan ma rozsądną długość", () => {
    const p = gelPlan({ expectedSeconds: 3 * 3600, distanceKm: 30, gelCarbsG: 0.01 });
    expect(p.gels.length).toBeLessThanOrEqual(40);
    expect(p.gels.length).toBeGreaterThan(0);
  });
});

describe("GEL_PRESETS / gelPresetAnswer", () => {
  it("liczby zgadzają się z gelPlan przy domyślnych parametrach", () => {
    for (const p of GEL_PRESETS) {
      const plan = gelPlan({ distanceKm: p.distanceKm, expectedSeconds: p.seconds });
      expect(gelPresetAnswer(p)).toEqual({ gels: plan.gels.length, totalCarbsG: plan.totalCarbsG });
      expect(plan.gels.length).toBeGreaterThan(0);
    }
  });

  it("półmaraton w 2:00 przy 60 g/h i żelach po 25 g to 5 żeli (125 g)", () => {
    expect(gelPresetAnswer(GEL_PRESETS[0])).toEqual({ gels: 5, totalCarbsG: 125 });
  });

  it("dłuższy bieg daje więcej żeli", () => {
    expect(gelPresetAnswer(GEL_PRESETS[2]).gels).toBeGreaterThan(gelPresetAnswer(GEL_PRESETS[0]).gels);
  });
});
