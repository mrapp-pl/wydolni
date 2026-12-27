import { describe, expect, it } from "vitest";
import { createGoalsRepo, GoalValidationError, goalKindOf, raceGoalS, raceTargetS, userTypeFrom } from "./goals";
import { createHabitsRepo } from "./habits";
import { createNutritionRepo } from "./nutrition";
import { memoryStore } from "./store";
import { createTrendsReader } from "./trends";
import { createWellnessRepo } from "./wellness";

const weightGoal = { direction: "lose" as const, startKg: 80, targetKg: 75, ratePctPerWeek: 0.5, heightCm: 183, ageYears: 30, startDate: "2026-11-02" };

describe("createGoalsRepo", () => {
  it("zapis celu wagowego i jeden aktywny cel danego rodzaju", async () => {
    const repo = createGoalsRepo(memoryStore());
    const first = await repo.saveWeight(weightGoal);
    expect(first).toMatchObject({ kind: "weight", direction: "lose", start_value: 80, target_value: 75, rate_pct_per_week: 0.5, status: "active" });
    const second = await repo.saveWeight({ ...weightGoal, targetKg: 76 });
    expect((await repo.active()).map((g) => g.id)).toEqual([second.id]);
    expect((await repo.history()).find((g) => g.id === first.id)?.status).toBe("archived");
    expect(goalKindOf(second)).toBe("weight");
  });

  it("cel zablokowany przez core nie zapisuje się (poniżej 18 lat, BMI, tempo)", async () => {
    const repo = createGoalsRepo(memoryStore());
    await expect(repo.saveWeight({ ...weightGoal, ageYears: 17 })).rejects.toBeInstanceOf(GoalValidationError);
    await expect(repo.saveWeight({ ...weightGoal, targetKg: 55 })).rejects.toThrow(/18,5/);
    await expect(repo.saveWeight({ ...weightGoal, ratePctPerWeek: 2 })).rejects.toThrow(/1%/);
    expect(await repo.active()).toEqual([]);
  });

  it("cele proste: kroki, sen, km, czas na start", async () => {
    const repo = createGoalsRepo(memoryStore());
    await repo.saveSimple({ kind: "steps", target: 8000, startDate: "2026-11-02" });
    await repo.saveSimple({ kind: "sleep", target: 7.5, startDate: "2026-11-02" });
    const race = await repo.saveSimple({ kind: "raceTime", target: 2400, startDate: "2026-11-02", raceId: "r1" });
    expect(race).toMatchObject({ kind: "race_time", race_id: "r1" });
    expect((await repo.activeOf("sleep"))?.target_value).toBe(7.5);
    await expect(repo.saveSimple({ kind: "steps", target: 50, startDate: "2026-11-02" })).rejects.toBeInstanceOf(GoalValidationError);
    expect(await repo.active()).toHaveLength(3);
  });
});

describe("raceTargetS", () => {
  it("czas ze startu, potem z celu dla tego startu; bez nich null", async () => {
    const repo = createGoalsRepo(memoryStore());
    expect(raceTargetS({ id: "r1", goal_time_s: null }, [])).toBeNull();
    await repo.saveSimple({ kind: "raceTime", target: 2400.4, startDate: "2026-11-02", raceId: "r1" });
    const active = await repo.active();
    expect(raceTargetS({ id: "r1", goal_time_s: null }, active)).toBe(2400);
    expect(raceTargetS({ id: "r1", goal_time_s: 2370 }, active)).toBe(2370);
    expect(raceTargetS({ id: "r2", goal_time_s: null }, active)).toBeNull();
    expect(raceGoalS("r1", active)).toBe(2400);
    expect(raceGoalS("r2", active)).toBeNull();
  });
});

describe("userTypeFrom", () => {
  it("bez pola w profilu → „oba”", () => {
    expect(userTypeFrom(null)).toBe("both");
    expect(userTypeFrom({ display_name: "x" })).toBe("both");
    expect(userTypeFrom({ user_type: "lifestyle" })).toBe("lifestyle");
    expect(userTypeFrom({ user_type: "coś" })).toBe("both");
  });
});

describe("createHabitsRepo", () => {
  it("odhaczanie, seria i automatyczne zaliczenie kroków", async () => {
    const store = memoryStore();
    const habits = createHabitsRepo(store);
    const wellness = createWellnessRepo(store);
    const water = await habits.add({ name: "Woda 2 l", kind: "water" });
    const steps = await habits.add({ name: "8000 kroków", kind: "steps" });
    expect(steps.target).toBe(8000);
    await habits.setChecked(water.id, "2026-11-01", true);
    await habits.setChecked(water.id, "2026-11-02", true);
    await habits.setChecked(water.id, "2026-11-02", true); // drugi raz nie dubluje
    await wellness.saveDay("2026-11-01", { steps: 9000 });
    await wellness.saveDay("2026-11-02", { steps: 3000 });

    const status = await habits.statusFor("2026-11-02", "2026-10-01");
    const w = status.find((s) => s.habit.id === water.id)!;
    const s = status.find((x) => x.habit.id === steps.id)!;
    expect(w).toMatchObject({ done: true, checked: true, streak: { current: 2 } });
    expect(s).toMatchObject({ done: false, streak: { current: 1, doneToday: false } });
    expect(await habits.logs.list()).toHaveLength(2);

    await habits.setChecked(water.id, "2026-11-02", false);
    expect((await habits.statusFor("2026-11-02", "2026-10-01")).find((x) => x.habit.id === water.id)?.done).toBe(false);
  });

  it("usunięcie nawyku usuwa odhaczenia; archiwum ukrywa nawyk", async () => {
    const habits = createHabitsRepo(memoryStore());
    const a = await habits.add({ name: "Rozciąganie", kind: "stretching" });
    const b = await habits.add({ name: "Spacer", kind: "custom" });
    await habits.setChecked(a.id, "2026-11-02", true);
    await habits.remove(a.id);
    expect(await habits.logs.list()).toEqual([]);
    await habits.archive(b.id);
    expect(await habits.list()).toEqual([]);
    await expect(habits.add({ name: "  ", kind: "custom" })).rejects.toThrow();
  });
});

describe("habit undo", () => {
  it("removeWithSnapshot + restore przywraca nawyk, jego wartości i odhaczenia", async () => {
    const habits = createHabitsRepo(memoryStore());
    const a = await habits.add({ name: "Woda", kind: "water", target: 2000 });
    await habits.setChecked(a.id, "2026-11-01", true);
    await habits.setChecked(a.id, "2026-11-02", true);
    const snap = await habits.removeWithSnapshot(a.id);
    expect(snap).not.toBeNull();
    expect(await habits.list()).toEqual([]);
    expect(await habits.logs.list()).toEqual([]);
    const back = await habits.restore(snap!);
    expect(back).toMatchObject({ name: "Woda", kind: "water", target: 2000, active: true });
    const status = (await habits.statusFor("2026-11-02", "2026-10-01"))[0]!;
    expect(status).toMatchObject({ checked: true, streak: { current: 2 } });
    expect(await habits.removeWithSnapshot("nie-ma")).toBeNull();
  });
});

describe("createTrendsReader", () => {
  it("łączy wellness_days i sumy posiłków; ciało z „Dane do wyliczeń”", async () => {
    const store = memoryStore();
    const wellness = createWellnessRepo(store);
    const nutrition = createNutritionRepo(store);
    await wellness.saveDay("2026-11-01", { weight_kg: 80, sleep_minutes: 420, mood: 4, energy: 3, steps: 9000 });
    await nutrition.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Owsianka", kcal: 450 });
    await nutrition.addMeal({ day: "2026-11-02", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await nutrition.addMeal({ day: "2026-11-02", meal_type: "dinner", name: "Kolacja", kcal: 600 });
    await nutrition.saveSettings({ sex: "female", birth_year: 1990, height_cm: 168, weight_kg: null, deficit_per_day: 0 });

    const data = await createTrendsReader(store).load("2026-10-01", "2026-11-02", "2026-11-02");
    expect(data.days).toEqual([
      { day: "2026-11-01", weightKg: 80, steps: 9000, sleepHours: 7, rhr: null, hrv: null, mood: 4, energy: 3, intakeKcal: 450 },
      { day: "2026-11-02", intakeKcal: 1300 },
    ]);
    expect(data.body).toEqual({ sex: "female", heightCm: 168, ageYears: 35 });
    expect(data.has).toEqual({ wellness: true, meals: true });
  });

  it("pusty magazyn: brak dni i brak ciała", async () => {
    expect(await createTrendsReader(memoryStore()).load("2026-10-01", "2026-11-02", "2026-11-02")).toEqual({
      days: [],
      body: null,
      has: { wellness: false, meals: false },
    });
  });
});
