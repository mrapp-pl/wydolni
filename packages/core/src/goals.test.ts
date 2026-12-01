import { describe, expect, it } from "vitest";
import {
  bmi,
  dailyGoalProgress,
  dailyGoalTarget,
  minWeightForBmi,
  raceGoalGap,
  validateSimpleGoal,
  validateWeightGoal,
  weeklyKmProgress,
  weightChangeWarnings,
  weightProgress,
} from "./goals";

const base = { currentKg: 80, heightCm: 183, ageYears: 30 } as const;
const codes = (r: { issues: { code: string }[] }) => r.issues.map((i) => i.code);

describe("bmi i minimalna waga", () => {
  it("BMI 80 kg / 183 cm ≈ 23,9", () => {
    expect(bmi(80, 183)).toBeCloseTo(23.89, 2);
  });
  it("BMI 18,5 przy 183 cm → 62,0 kg (w górę do 0,1)", () => {
    expect(minWeightForBmi(183)).toBe(62);
    expect(bmi(minWeightForBmi(165), 165)).toBeGreaterThanOrEqual(18.5);
  });
});

describe("validateWeightGoal", () => {
  it("redukcja domyślnie 0,5%/tydz.: 80 kg → −0,4 kg/tydz., −440 kcal/dzień", () => {
    const r = validateWeightGoal({ ...base, direction: "lose", targetKg: 75 });
    expect(r.ok).toBe(true);
    expect(r.issues).toEqual([]);
    expect(r.ratePctPerWeek).toBe(0.5);
    expect(r.weeklyChangeKg).toBeCloseTo(-0.4, 6);
    expect(r.dailyKcalChange).toBeCloseTo(-440, 6);
  });

  it("poniżej 18 lat: brak celu redukcji (blokada)", () => {
    const r = validateWeightGoal({ ...base, ageYears: 17, direction: "lose", targetKg: 75 });
    expect(r.ok).toBe(false);
    expect(codes(r)).toContain("UNDER_18_LOSS");
  });

  it("poniżej 18 lat: utrzymanie i przybieranie dozwolone", () => {
    expect(validateWeightGoal({ ...base, ageYears: 16, direction: "maintain", targetKg: 80 }).ok).toBe(true);
    expect(validateWeightGoal({ ...base, ageYears: 16, direction: "gain", targetKg: 83 }).ok).toBe(true);
  });

  it("waga docelowa z BMI < 18,5 → blokada z najniższą wagą w komunikacie", () => {
    const r = validateWeightGoal({ ...base, direction: "lose", targetKg: 60 });
    expect(r.ok).toBe(false);
    expect(codes(r)).toContain("TARGET_BMI_LOW");
    expect(r.issues.find((i) => i.code === "TARGET_BMI_LOW")?.message).toContain("62 kg");
  });

  it("aktualne BMI już < 18,5 → redukcja zablokowana", () => {
    const r = validateWeightGoal({ currentKg: 60, heightCm: 183, ageYears: 30, direction: "lose", targetKg: 58 });
    expect(codes(r)).toContain("CURRENT_BMI_LOW");
  });

  it("tempo > 1%/tydz. → blokada", () => {
    const r = validateWeightGoal({ ...base, direction: "lose", targetKg: 75, ratePctPerWeek: 1.5 });
    expect(r.ok).toBe(false);
    expect(codes(r)).toEqual(["RATE_TOO_HIGH"]);
  });

  it("1%/tydz. przy 80 kg wymaga −880 kcal → ostrzeżenie o limicie 600 kcal, ale można zapisać", () => {
    const r = validateWeightGoal({ ...base, direction: "lose", targetKg: 75, ratePctPerWeek: 1 });
    expect(r.ok).toBe(true);
    expect(codes(r)).toEqual(["DEFICIT_CAPPED"]);
  });

  it("kierunek niezgodny z wagą docelową → blokada", () => {
    expect(codes(validateWeightGoal({ ...base, direction: "lose", targetKg: 82 }))).toContain("DIRECTION_MISMATCH");
    expect(codes(validateWeightGoal({ ...base, direction: "gain", targetKg: 78 }))).toContain("DIRECTION_MISMATCH");
  });

  it("przybieranie: domyślnie 0,25%, powyżej 0,5% ostrzeżenie", () => {
    const r = validateWeightGoal({ ...base, direction: "gain", targetKg: 84 });
    expect(r.ratePctPerWeek).toBe(0.25);
    expect(r.dailyKcalChange).toBeCloseTo(220, 6);
    expect(codes(validateWeightGoal({ ...base, direction: "gain", targetKg: 84, ratePctPerWeek: 0.75 }))).toEqual(["GAIN_RATE_HIGH"]);
  });

  it("utrzymanie: tempo 0", () => {
    const r = validateWeightGoal({ ...base, direction: "maintain", targetKg: 80, ratePctPerWeek: 0.5 });
    expect(r.ratePctPerWeek).toBe(0);
    expect(r.dailyKcalChange).toBe(0);
  });

  it("brak danych → blokada INVALID_INPUT", () => {
    expect(codes(validateWeightGoal({ ...base, heightCm: 0, direction: "lose", targetKg: 75 }))).toEqual(["INVALID_INPUT"]);
  });
});

describe("dailyGoalTarget", () => {
  it("deficyt w granicach: TDEE − 440", () => {
    expect(dailyGoalTarget({ direction: "lose", dailyKcalChange: -440, tdee: 2500, bmr: 1700, ageYears: 30 })).toEqual({
      kcal: 2060,
      dailyKcalChange: -440,
      weeklyChangeKg: (-440 * 7) / 7700,
      limited: false,
      floor: null,
    });
  });

  it("nigdy poniżej TDEE − 600", () => {
    const r = dailyGoalTarget({ direction: "lose", dailyKcalChange: -880, tdee: 2500, bmr: 1700, ageYears: 30 });
    expect(r.kcal).toBe(1900);
    expect(r).toMatchObject({ limited: true, floor: "maxDeficit", dailyKcalChange: -600 });
  });

  it("nigdy poniżej BMR, gdy BMR > TDEE − 600", () => {
    const r = dailyGoalTarget({ direction: "lose", dailyKcalChange: -600, tdee: 2000, bmr: 1600, ageYears: 30 });
    expect(r.kcal).toBe(1600);
    expect(r.floor).toBe("bmr");
  });

  it("nigdy poniżej progu bezwzględnego (1200 / 1500 kcal), gdy jest wyższy niż BMR", () => {
    // drobna kobieta: BMR 1040, zapotrzebowanie 1500 — bez progu cel spadłby do 1100 kcal
    const r = dailyGoalTarget({ direction: "lose", dailyKcalChange: -400, tdee: 1500, bmr: 1040, ageYears: 60, minKcal: 1200 });
    expect(r.kcal).toBe(1200);
    expect(r).toMatchObject({ limited: true, floor: "minKcal", dailyKcalChange: -300 });
    // BMR wyższy niż próg — działa jak dotąd
    expect(dailyGoalTarget({ direction: "lose", dailyKcalChange: -600, tdee: 2000, bmr: 1600, ageYears: 30, minKcal: 1500 }).floor).toBe("bmr");
    // limit 600 kcal wyżej niż oba progi
    expect(dailyGoalTarget({ direction: "lose", dailyKcalChange: -880, tdee: 2500, bmr: 1700, ageYears: 30, minKcal: 1500 }).floor).toBe("maxDeficit");
    // zapotrzebowanie poniżej progu: bez deficytu, celu nie podnosimy ponad zapotrzebowanie
    const low = dailyGoalTarget({ direction: "lose", dailyKcalChange: -200, tdee: 1150, bmr: 950, ageYears: 70, minKcal: 1200 });
    expect(low.kcal).toBe(1150);
    expect(low.dailyKcalChange).toBe(0);
  });

  it("poniżej 18 lat bez deficytu (cel = TDEE)", () => {
    expect(dailyGoalTarget({ direction: "lose", dailyKcalChange: -300, tdee: 2400, bmr: 1600, ageYears: 17 })).toMatchObject({
      kcal: 2400,
      floor: "under18",
    });
  });

  it("nadwyżka najwyżej 500 kcal", () => {
    expect(dailyGoalTarget({ direction: "gain", dailyKcalChange: 700, tdee: 2500, bmr: 1700, ageYears: 30 })).toMatchObject({
      kcal: 3000,
      limited: true,
      floor: "maxSurplus",
    });
  });
});

describe("weightChangeWarnings", () => {
  it("spadek > 1% masy na tydzień → ostrzeżenie", () => {
    const w = weightChangeWarnings({ trendKgPerWeek: -1, weightKg: 80 });
    expect(w.map((i) => i.code)).toEqual(["RAPID_LOSS"]);
    expect(w[0]!.message).toContain("1 kg/tydz.");
  });
  it("spadek 0,6 kg/tydz. przy 80 kg — bez ostrzeżenia", () => {
    expect(weightChangeWarnings({ trendKgPerWeek: -0.6, weightKg: 80 })).toEqual([]);
  });
  it("szybkie przybieranie tylko przy celu „przytyć”", () => {
    expect(weightChangeWarnings({ trendKgPerWeek: 0.6, weightKg: 80, direction: "gain" }).map((i) => i.code)).toEqual(["RAPID_GAIN"]);
    expect(weightChangeWarnings({ trendKgPerWeek: 0.6, weightKg: 80, direction: "lose" })).toEqual([]);
  });
  it("brak trendu → brak ostrzeżeń", () => {
    expect(weightChangeWarnings({ trendKgPerWeek: null, weightKg: 80 })).toEqual([]);
  });
});

describe("postęp", () => {
  it("waga: 80 → 75, teraz 78 = 40%", () => {
    expect(weightProgress({ direction: "lose", startKg: 80, targetKg: 75, currentKg: 78 })).toEqual({
      fraction: 0.4,
      doneKg: 2,
      remainingKg: 3,
      reached: false,
    });
  });
  it("waga: przybieranie osiągnięte", () => {
    expect(weightProgress({ direction: "gain", startKg: 60, targetKg: 63, currentKg: 63.2 })).toMatchObject({ fraction: 1, reached: true });
  });
  it("utrzymanie: w normie ± 1 kg", () => {
    expect(weightProgress({ direction: "maintain", startKg: 70, targetKg: 70, currentKg: 70.8 }).reached).toBe(true);
    expect(weightProgress({ direction: "maintain", startKg: 70, targetKg: 70, currentKg: 71.6 })).toMatchObject({ reached: false, remainingKg: 0.6 });
  });
  it("kroki: średnia z dni z pomiarem", () => {
    expect(dailyGoalProgress([8000, null, 10000, 6000], 8000)).toEqual({ average: 8000, daysHit: 2, daysLogged: 3, fraction: 1 });
    expect(dailyGoalProgress([null], 8000).average).toBeNull();
  });
  it("km tygodniowo i cel czasu na start", () => {
    expect(weeklyKmProgress(30, 40)).toEqual({ doneKm: 30, remainingKm: 10, fraction: 0.75 });
    expect(raceGoalGap(2400, 2430)).toEqual({ gapS: 30, onTrack: false });
    expect(raceGoalGap(2400, 2390)).toEqual({ gapS: -10, onTrack: true });
    expect(raceGoalGap(2400, null)).toEqual({ gapS: null, onTrack: null });
  });
});

describe("validateSimpleGoal", () => {
  it("zakresy", () => {
    expect(validateSimpleGoal("steps", 8000)).toBeNull();
    expect(validateSimpleGoal("steps", 500)?.code).toBe("INVALID_INPUT");
    expect(validateSimpleGoal("sleep", 4)).not.toBeNull();
    expect(validateSimpleGoal("sleep", 7.5)).toBeNull();
    expect(validateSimpleGoal("weeklyKm", 300)).not.toBeNull();
    expect(validateSimpleGoal("raceTime", 2400)).toBeNull();
    expect(validateSimpleGoal("raceTime", 0)).not.toBeNull();
  });
});
