import { describe, expect, it } from "vitest";
import { addDays, dayRange } from "./calendar";
import { energyPicture, goalKcalChangeForNutrition, recentAverageSteps, weightGoalPlan, type PlanDay } from "./goal-plan";
import { GOAL_LIMITS, KCAL_PER_KG } from "./goals";

const today = "2026-11-02";
const body = { sex: "male" as const, heightCm: 183, ageYears: 30 };

/** 6 tygodni: spadek 0,45 kg/tydz., spożycie 2000 kcal, waga z szumem ±0,4 kg (deterministycznie). */
const sixWeeks: PlanDay[] = dayRange(today, 42).map((day, i) => ({
  day,
  weightKg: Math.round((84 - (i * 0.45) / 7 + (((i * 7) % 9) - 4) * 0.1) * 10) / 10,
  intakeKcal: 2000,
  steps: 9000,
}));

describe("energyPicture", () => {
  it("waga z trendu, TDEE z danych, BMR, średnie spożycie", () => {
    const p = energyPicture(sixWeeks, body, today);
    expect(p.currentKg!).toBeGreaterThan(80.5);
    expect(p.currentKg!).toBeLessThan(82);
    expect(p.lastWeighIn?.day).toBe(today);
    expect(p.tdee.source).not.toBe("formula");
    expect(p.tdee.tdee!).toBeGreaterThan(2350);
    expect(p.tdee.tdee!).toBeLessThan(2650);
    expect(p.bmr!).toBeGreaterThan(1700);
    expect(p.intakeAvg7).toBe(2000);
  });

  it("bez profilu: TDEE tylko z danych (bez wzoru), BMR brak", () => {
    const p = energyPicture(sixWeeks, null, today);
    expect(p.bmr).toBeNull();
    expect(p.tdee.formula).toBeNull();
    expect(p.tdee.tdee).not.toBeNull();
  });

  it("dni z przyszłości nie wpływają na wynik", () => {
    const future = [...sixWeeks, { day: addDays(today, 3), weightKg: 120, intakeKcal: 9000 }];
    expect(energyPicture(future, body, today).currentKg).toBe(energyPicture(sixWeeks, body, today).currentKg);
  });
});

describe("weightGoalPlan", () => {
  it("cel schudnięcia: cel kcal, prognoza z planu i z trendu, postęp", () => {
    const plan = weightGoalPlan({ goal: { direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, days: sixWeeks, body, today });
    expect(plan.check?.ok).toBe(true);
    expect(plan.target!.kcal).toBeCloseTo(plan.tdee.tdee! + plan.check!.dailyKcalChange, 6);
    expect(plan.target!.kcal).toBeGreaterThanOrEqual(Math.max(plan.bmr!, plan.tdee.tdee! - 600));
    expect(plan.forecast!.planned.date! > today).toBe(true);
    expect(plan.forecast!.onTrack).toBe(true);
    expect(plan.progress!.fraction).toBeGreaterThan(0.2);
    expect(plan.warnings).toEqual([]);
  });

  it("szybki spadek z danych → ostrzeżenie", () => {
    const fast = sixWeeks.map((d, i) => ({ ...d, weightKg: 90 - i * 0.2 }));
    const plan = weightGoalPlan({ goal: { direction: "lose", startKg: 90, targetKg: 76, ratePctPerWeek: 0.5 }, days: fast, body, today });
    expect(plan.warnings.map((w) => w.code)).toContain("RAPID_LOSS");
  });

  it("poniżej 18 lat: zapisany cel redukcji pokazuje ostrzeżenie, cel kcal = TDEE", () => {
    const plan = weightGoalPlan({ goal: { direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, days: sixWeeks, body: { ...body, ageYears: 17 }, today });
    expect(plan.warnings.map((w) => w.code)).toContain("UNDER_18_LOSS");
    expect(plan.target!.kcal).toBe(plan.tdee.tdee);
  });

  it("bez profilu → tylko obraz energii", () => {
    const plan = weightGoalPlan({ goal: { direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, days: sixWeeks, body: null, today });
    expect(plan.check).toBeNull();
    expect(plan.target).toBeNull();
    expect(plan.currentKg).not.toBeNull();
  });
});

describe("prognoza z realnego deficytu tygodnia", () => {
  const goal = { direction: "lose" as const, startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 };
  const base = weightGoalPlan({ goal, days: sixWeeks, body, today });
  const planned = -base.check!.dailyKcalChange;

  it("bez danych tygodnia prognoza liczy się z planu jak dotąd", () => {
    expect(base.realistic).toBeNull();
    expect(weightGoalPlan({ goal, days: sixWeeks, body, today, weekDeficit: null }).forecast).toEqual(base.forecast);
  });

  it("mniejszy realny deficyt = późniejszy termin; trend bez zmian", () => {
    const real = weightGoalPlan({ goal, days: sixWeeks, body, today, weekDeficit: planned * 0.7 });
    expect(real.realistic!.deficitPerDay).toBeCloseTo(planned * 0.7, 6);
    expect(real.realistic!.plannedDeficitPerDay).toBeCloseTo(planned, 6);
    expect(real.realistic!.weeklyChangeKg).toBeCloseTo((-planned * 0.7 * 7) / KCAL_PER_KG, 6);
    expect(real.forecast!.planned.days!).toBeGreaterThan(base.forecast!.planned.days!);
    // ten sam dystans do celu przy 70% tempa → ok. 1/0,7 czasu (zaokrąglenie do pełnych dni)
    expect(real.forecast!.planned.days! / base.forecast!.planned.days!).toBeCloseTo(1 / 0.7, 1);
    expect(real.forecast!.trend).toEqual(base.forecast!.trend);
    expect(real.target).toEqual(base.target);
  });

  it("realny deficyt równy planowi nie zmienia terminu, większy jest przycinany do planu", () => {
    expect(weightGoalPlan({ goal, days: sixWeeks, body, today, weekDeficit: planned }).forecast!.planned).toEqual(base.forecast!.planned);
    const over = weightGoalPlan({ goal, days: sixWeeks, body, today, weekDeficit: planned + 300 });
    expect(over.realistic!.deficitPerDay).toBeCloseTo(planned, 6);
    expect(over.forecast!.planned).toEqual(base.forecast!.planned);
  });

  it("cele dnia bez deficytu → brak terminu z celu kalorii", () => {
    const none = weightGoalPlan({ goal, days: sixWeeks, body, today, weekDeficit: 0 });
    expect(none.realistic).toEqual({ deficitPerDay: 0, plannedDeficitPerDay: planned, weeklyChangeKg: 0 });
    expect(none.forecast!.planned.date).toBeNull();
  });

  it("nie dotyczy utrzymania, przybierania ani celu zablokowanego", () => {
    expect(weightGoalPlan({ goal: { direction: "maintain", startKg: 81, targetKg: 81, ratePctPerWeek: 0 }, days: sixWeeks, body, today, weekDeficit: 200 }).realistic).toBeNull();
    expect(weightGoalPlan({ goal: { direction: "gain", startKg: 81, targetKg: 84, ratePctPerWeek: 0.25 }, days: sixWeeks, body, today, weekDeficit: 200 }).realistic).toBeNull();
    expect(weightGoalPlan({ goal, days: sixWeeks, body: { ...body, ageYears: 17 }, today, weekDeficit: 200 }).realistic).toBeNull();
    expect(weightGoalPlan({ goal, days: sixWeeks, body: null, today, weekDeficit: 200 }).realistic).toBeNull();
  });

  it("średnia kroków z ostatnich 14 dni z wpisem", () => {
    expect(recentAverageSteps(sixWeeks, today)).toBe(9000);
    const days = [
      { day: "2026-10-10", steps: 20000 }, // poza oknem
      { day: "2026-10-20", steps: 6000 },
      { day: "2026-10-30", steps: null },
      { day: "2026-11-02", steps: 10000 },
      { day: "2026-11-03", steps: 30000 }, // przyszłość
    ];
    expect(recentAverageSteps(days, today)).toBe(8000);
    expect(recentAverageSteps([], today)).toBeNull();
  });
});

describe("goalKcalChangeForNutrition (cel wagowy → cel dnia w żywieniu)", () => {
  const plan = (goal: Parameters<typeof weightGoalPlan>[0]["goal"], who: typeof body | null = body, days = sixWeeks) =>
    weightGoalPlan({ goal, days, body: who, today });

  it("schudnąć 0,5%/tydz.: deficyt z tempa i wagi z trendu — ta sama liczba co na ekranie Cele", () => {
    const p = plan({ direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 });
    const change = goalKcalChangeForNutrition(p)!;
    expect(change).toBeCloseTo((-0.005 * p.currentKg! * KCAL_PER_KG) / 7);
    expect(change).toBe(p.check!.dailyKcalChange);
    expect(change).toBeLessThan(0);
  });

  it("utrzymać: 0 — cel zdejmuje ręczny deficyt", () => {
    expect(goalKcalChangeForNutrition(plan({ direction: "maintain", startKg: 81, targetKg: 81, ratePctPerWeek: null }))).toBe(0);
  });

  it("przytyć: nadwyżka ograniczona do limitu", () => {
    const slow = goalKcalChangeForNutrition(plan({ direction: "gain", startKg: 81, targetKg: 86, ratePctPerWeek: 0.25 }))!;
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThanOrEqual(GOAL_LIMITS.maxDailySurplus);
    const fast = goalKcalChangeForNutrition(plan({ direction: "gain", startKg: 81, targetKg: 86, ratePctPerWeek: 1 }))!;
    expect(fast).toBe(GOAL_LIMITS.maxDailySurplus);
  });

  it("cel osiągnięty albo zablokowany (waga już poniżej celu, < 18 lat): 0, czyli jedz do zapotrzebowania", () => {
    expect(goalKcalChangeForNutrition(plan({ direction: "lose", startKg: 90, targetKg: 83, ratePctPerWeek: 0.5 }))).toBe(0);
    expect(goalKcalChangeForNutrition(plan({ direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, { ...body, ageYears: 17 }))).toBe(0);
  });

  it("brak profilu albo pomiaru wagi: null — żywienie zostaje przy ręcznym ustawieniu", () => {
    expect(goalKcalChangeForNutrition(plan({ direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, null))).toBeNull();
    expect(goalKcalChangeForNutrition(plan({ direction: "lose", startKg: 84, targetKg: 76, ratePctPerWeek: 0.5 }, body, []))).toBeNull();
  });
});

describe("open day", () => {
  it("a breakfast logged this morning changes neither the average intake nor the energy need", () => {
    const closed = sixWeeks.map((d) => (d.day === today ? { ...d, intakeKcal: null, steps: null } : d));
    const morning = sixWeeks.map((d) => (d.day === today ? { ...d, intakeKcal: 300, steps: 800 } : d));
    expect(energyPicture(morning, body, today)).toEqual(energyPicture(closed, body, today));
    expect(energyPicture(morning, body, today).intakeAvg7).toBe(2000);
  });
});
