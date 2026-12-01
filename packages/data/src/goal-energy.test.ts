import { describe, expect, it } from "vitest";
import { addDays, dayRange, weekDates } from "@wydolni/core/calendar";
import { weightGoalPlan } from "@wydolni/core/goal-plan";
import { KCAL_PER_KG } from "@wydolni/core/goals";
import { localCollection } from "./collection";
import { GOAL_HISTORY_DAYS, goalKcalChangeFor, loadGoalWeek, weekDeficitFor, weightGoalPlanForWeek } from "./goal-energy";
import { createGoalsRepo } from "./goals";
import { LOCAL_USER_ID } from "./index";
import { createNutritionRepo } from "./nutrition";
import { resolveNutritionDay } from "./nutrition-day";
import { type KeyValueStore, memoryStore } from "./store";
import { createTrendsReader } from "./trends";
import { createWellnessRepo } from "./wellness";

const today = "2026-11-09";

/** 4 tygodnie ważeń wokół 80 kg i „Dane do wyliczeń” (płeć, rok, wzrost). */
async function seeded() {
  const store = memoryStore();
  const wellness = createWellnessRepo(store);
  for (const [i, day] of dayRange(today, 28).entries()) await wellness.saveDay(day, { weight_kg: 80 + ((i % 3) - 1) * 0.2 });
  await createNutritionRepo(store).saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: null, deficit_per_day: 300 });
  return store;
}

describe("goalKcalChangeFor (aktywny cel wagowy → żywienie)", () => {
  it("bez aktywnego celu: null — obowiązuje ręczny deficyt", async () => {
    expect(await goalKcalChangeFor(await seeded(), today, today)).toBeNull();
  });

  it("cel „schudnąć 0,5%/tydz.”: deficyt z wagi z trendu; dzień sprzed startu celu zostaje ręczny", async () => {
    const store = await seeded();
    const start = addDays(today, -7);
    await createGoalsRepo(store).saveWeight({ direction: "lose", startKg: 80, targetKg: 76, ratePctPerWeek: 0.5, heightCm: 180, ageYears: 36, startDate: start });
    const change = await goalKcalChangeFor(store, today, today);
    expect(change).not.toBeNull();
    // 0,5% z ok. 80 kg tygodniowo ≈ 0,4 kg ≈ 440 kcal dziennie
    expect(change!).toBeCloseTo((-0.005 * 80 * KCAL_PER_KG) / 7, -1);
    expect(await goalKcalChangeFor(store, start, today)).toBe(change);
    expect(await goalKcalChangeFor(store, addDays(start, -1), today)).toBeNull();
  });

  it("cel „utrzymać”: 0; zakończony cel przestaje działać", async () => {
    const store = await seeded();
    const goals = createGoalsRepo(store);
    const row = await goals.saveWeight({ direction: "maintain", startKg: 80, targetKg: 80, ratePctPerWeek: null, heightCm: 180, ageYears: 36, startDate: today });
    expect(await goalKcalChangeFor(store, today, today)).toBe(0);
    await goals.setStatus(row.id, "archived");
    expect(await goalKcalChangeFor(store, today, today)).toBeNull();
  });

  it("cel bez pomiarów wagi: null (nie zgadujemy)", async () => {
    const store = memoryStore();
    await createNutritionRepo(store).saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: null, deficit_per_day: 0 });
    await createGoalsRepo(store).saveWeight({ direction: "lose", startKg: 80, targetKg: 76, ratePctPerWeek: 0.5, heightCm: 180, ageYears: 36, startDate: today });
    expect(await goalKcalChangeFor(store, today, today)).toBeNull();
  });
});

describe("realny deficyt tygodnia (Cele ← cele dnia z Żywienia)", () => {
  // today = poniedziałek 9.11.2026; tydzień 9–15.11.
  async function withSteps(store: KeyValueStore, steps: number) {
    const wellness = createWellnessRepo(store);
    for (const day of dayRange(addDays(today, -1), 14)) await wellness.saveDay(day, { steps });
  }
  async function withHardDays(store: KeyValueStore) {
    const plan = localCollection<{ id: string; created_at: string; user_id: string; day: string } & Record<string, unknown>>(store, "plan_days");
    const row = { user_id: LOCAL_USER_ID, race_id: null, catalog_unit_id: null, title: null, intensity: null, planned_distance_m: null, status: "planned" };
    await plan.insert({ ...row, day: "2026-11-10", intensity: "Q", planned_distance_m: 10000 });
    await plan.insert({ ...row, day: "2026-11-15", title: "D1 wybieganie", planned_distance_m: 20000 });
  }

  it("tydzień pon.–niedz.; dziś i dni przyszłe liczą kroki ze średniej, dni minione z wpisu", async () => {
    const store = await seeded();
    await withSteps(store, 8000);
    await createWellnessRepo(store).saveDay(today, { steps: 1500 }); // niepełny dzień
    const monday = await loadGoalWeek(store, today);
    expect(monday.days.map((d) => d.day)).toEqual(weekDates(today));
    expect(monday.days.map((d) => d.steps)).toEqual([8000, 8000, 8000, 8000, 8000, 8000, 8000]);

    // w środę poniedziałek i wtorek są już „minione”: wpis albo, gdy go nie ma, średnia
    const wellness = createWellnessRepo(store);
    await wellness.saveDay("2026-11-10", { steps: 12000 });
    const wednesday = await loadGoalWeek(store, "2026-11-11");
    expect(wednesday.days[0]!.steps).toBe(1500);
    expect(wednesday.days[1]!.steps).toBe(12000);
    expect(wednesday.days[2]!.steps).toBeGreaterThan(7000);
    expect(wednesday.days[6]!.steps).toBe(wednesday.days[2]!.steps);
  });

  it("bez mocnych dni i z zapasem kalorii realny deficyt = deficyt z celu", async () => {
    const store = await seeded();
    await withSteps(store, 8000);
    expect(weekDeficitFor(await loadGoalWeek(store, today), 300)).toBeCloseTo(300, 6);
  });

  it("akcent i długi bieg: przenoszenie do 600 kcal nie odrabia całości", async () => {
    const store = await seeded();
    await withSteps(store, 8000);
    await withHardDays(store);
    const week = await loadGoalWeek(store, today);
    // 440 × 7 / 5 = 616 → limit 600 w pięć dni: 600 × 5 / 7
    expect(weekDeficitFor(week, 440)).toBeCloseTo((600 * 5) / 7, 6);
    // to dokładnie średnia z celów dnia, które pokazuje Żywienie
    const shown = week.days.map((d) => resolveNutritionDay({ ...d, goalKcalChange: -440 }).target!.deficit);
    expect(weekDeficitFor(week, 440)).toBeCloseTo(shown.reduce((a, b) => a + b, 0) / 7, 6);
    expect(shown[1]).toBe(0);
    expect(shown[6]).toBe(0);
  });

  it("mało kroków: dolne progi dnia zmniejszają realny deficyt jeszcze bardziej", async () => {
    const store = await seeded();
    await withHardDays(store);
    const low = weekDeficitFor(await loadGoalWeek(store, today), 440)!;
    expect(low).toBeGreaterThan(0);
    expect(low).toBeLessThan(300);
  });

  it("brak „Danych do wyliczeń”: null", async () => {
    const store = memoryStore();
    await createWellnessRepo(store).saveDay(today, { weight_kg: 80 });
    expect(weekDeficitFor(await loadGoalWeek(store, today), 300)).toBeNull();
  });

  it("plan celu: termin z realnego deficytu jest późniejszy niż z samego tempa", async () => {
    const store = await seeded();
    await withHardDays(store);
    const data = await createTrendsReader(store).load(addDays(today, -GOAL_HISTORY_DAYS), today, today);
    const input = { goal: { direction: "lose" as const, startKg: 80, targetKg: 76, ratePctPerWeek: 0.5 }, days: data.days, body: data.body, today };
    const plain = weightGoalPlan(input);
    const real = weightGoalPlanForWeek(input, await loadGoalWeek(store, today));
    expect(real.realistic!.plannedDeficitPerDay).toBeCloseTo(-plain.check!.dailyKcalChange, 6);
    expect(real.realistic!.deficitPerDay).toBeLessThan(real.realistic!.plannedDeficitPerDay);
    expect(real.forecast!.planned.days!).toBeGreaterThan(plain.forecast!.planned.days!);
    expect(real.target).toEqual(plain.target);

    // bez danych tygodnia i dla celu „utrzymać” wynik jak dotąd
    expect(weightGoalPlanForWeek(input, null)).toEqual(plain);
    const maintain = { ...input, goal: { direction: "maintain" as const, startKg: 80, targetKg: 80, ratePctPerWeek: 0 } };
    expect(weightGoalPlanForWeek(maintain, await loadGoalWeek(store, today)).realistic).toBeNull();
  });
});
