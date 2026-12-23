import { describe, expect, it } from "vitest";
import { localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { createNutritionRepo, lastMealsByType, MEAL_TYPES, settingsWithProfile } from "./nutrition";
import { createProfileRepo } from "./profile";
import { memoryStore } from "./store";

function setup() {
  let tick = 0;
  let seq = 0;
  const store = memoryStore();
  const options = {
    now: () => new Date(Date.UTC(2026, 10, 2, 12, 0, tick++)),
    newId: () => `id-${String(seq++).padStart(3, "0")}`,
  };
  return { store, options, repo: createNutritionRepo(store, options) };
}

describe("createNutritionRepo", () => {
  it("posiłki dnia z user_id trybu lokalnego i nullami w pustych polach", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-11-02", meal_type: "breakfast", name: " Owsianka ", grams: 300, kcal: 359.3, carbs_g: 52 });
    await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 700 });
    const day = await repo.mealsForDay("2026-11-02");
    expect(day).toHaveLength(1);
    expect(day[0]).toMatchObject({ user_id: LOCAL_USER_ID, name: "Owsianka", grams: 300, protein_g: null, food_id: null });
    await repo.removeMeal(day[0]!.id);
    expect(await repo.mealsForDay("2026-11-02")).toEqual([]);
  });

  it("kolejność grup = enum bazy", () => {
    expect(MEAL_TYPES[0]).toBe("breakfast");
    expect(MEAL_TYPES[MEAL_TYPES.length - 1]).toBe("post_workout");
  });

  it("własne produkty: źródło user, alfabetycznie, bez duplikatów z OFF", async () => {
    const { repo } = setup();
    const off = await repo.addFood({ name: "Płatki owsiane", off_code: "590", kcal_per_100g: 372 });
    const again = await repo.addFood({ name: "Płatki owsiane", off_code: "590", kcal_per_100g: 372 });
    await repo.addFood({ name: "Banan", kcal_per_100g: 89 });
    expect(again.id).toBe(off.id);
    expect(off).toMatchObject({ source: "user", owner_id: LOCAL_USER_ID, protein_g_per_100g: null });
    expect((await repo.ownFoods()).map((f) => f.name)).toEqual(["Banan", "Płatki owsiane"]);
  });

  it("przepisy ze składnikami jako JSON", async () => {
    const { repo } = setup();
    const r = await repo.addRecipe({ name: "Owsianka", servings: 2, ingredients: [{ food_id: "f1", grams: 65 }] });
    expect(r.ingredients).toEqual([{ food_id: "f1", grams: 65 }]);
    expect(await repo.ownRecipes()).toHaveLength(1);
  });

  it("ustawienia i dzień: upsert jednego rekordu", async () => {
    const { repo } = setup();
    expect(await repo.getSettings()).toBeNull();
    await repo.saveSettings({ sex: "female", birth_year: 1990, height_cm: 168, weight_kg: 60, deficit_per_day: 0 });
    await repo.saveSettings({ sex: "female", birth_year: 1990, height_cm: 168, weight_kg: 59, deficit_per_day: 300 });
    expect(await repo.settings.list()).toHaveLength(1);
    expect((await repo.getSettings())?.deficit_per_day).toBe(300);

    await repo.saveDay("2026-11-02", { kind: "quality" });
    await repo.saveDay("2026-11-02", { run_km: 12 });
    expect(await repo.getDay("2026-11-02")).toMatchObject({ kind: "quality", run_km: 12 });
    expect(await repo.getDay("2026-11-03")).toBeNull();
  });

  it("plan i dziennik: null, gdy kolekcji nie ma; wpisy dnia, gdy jest", async () => {
    const { store, repo } = setup();
    expect(await repo.planDaysFor("2026-11-02")).toBeNull();
    expect(await repo.activitiesFor("2026-11-02")).toBeNull();

    const plan = localCollection<{ id: string; created_at: string; user_id: string; day: string }>(store, "plan_days");
    await plan.insert({ user_id: LOCAL_USER_ID, day: "2026-11-02" });
    await plan.insert({ user_id: LOCAL_USER_ID, day: "2026-11-03" });
    expect(await repo.planDaysFor("2026-11-02")).toHaveLength(1);
  });

  it("eksport i czyszczenie wszystkich kolekcji modułu", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-11-02", meal_type: "snack", name: "Baton", kcal: 200 });
    await repo.addFood({ name: "Banan", kcal_per_100g: 89 });
    expect((await repo.exportAll()).meals).toHaveLength(1);
    await repo.clear();
    const after = await repo.exportAll();
    expect(Object.values(after).every((rows) => rows.length === 0)).toBe(true);
  });
});

describe("rok urodzenia i wzrost: profil przed wpisem lokalnym", () => {
  it("profil z rokiem i wzrostem wygrywa; brak profilu albo pustego pola → zapas lokalny", async () => {
    const { store, options, repo } = setup();
    const local = await repo.saveSettings({ sex: "male", birth_year: 1990, height_cm: 175, weight_kg: 70, deficit_per_day: 0 });
    expect(await repo.profileBody()).toBeNull();
    expect(settingsWithProfile(local, await repo.profileBody())).toMatchObject({
      birth_year: 1990,
      height_cm: 175,
      sources: { birth_year: "local", height_cm: "local" },
    });

    const profile = createProfileRepo(store, options);
    await profile.save({ birthYear: 2000 });
    expect(settingsWithProfile(local, await repo.profileBody())).toMatchObject({
      birth_year: 2000,
      height_cm: 175,
      sources: { birth_year: "profile", height_cm: "local" },
    });
    await profile.save({ heightCm: 182 });
    expect(settingsWithProfile(local, await repo.profileBody())).toMatchObject({ birth_year: 2000, height_cm: 182 });
    // The copy in the nutrition settings follows the profile: a coach with access to the diet reads only that copy.
    expect(await repo.getSettings()).toMatchObject({ birth_year: 2000, height_cm: 182, sex: "male", weight_kg: 70 });
    expect(settingsWithProfile(null, await repo.profileBody())).toBeNull();
  });

  it("saving the nutrition settings takes the birth year and height from the profile when it has them", async () => {
    const { store, options, repo } = setup();
    const profile = createProfileRepo(store, options);
    await profile.save({ birthYear: 1988, heightCm: 178 });
    expect(await repo.getSettings()).toBeNull();
    await repo.saveSettings({ sex: "male", birth_year: 1990, height_cm: 158, weight_kg: 70, deficit_per_day: 0 });
    expect(await repo.getSettings()).toMatchObject({ birth_year: 1988, height_cm: 178 });
    // Clearing a profile field keeps the last known value for the calculation.
    await profile.save({ heightCm: null });
    expect(await repo.getSettings()).toMatchObject({ birth_year: 1988, height_cm: 178 });
  });

  it("wzrost z formularza profilu: zapis 120–230 cm, poza zakresem odrzucony, wyczyszczony → zapas lokalny", async () => {
    const { store, options, repo } = setup();
    const local = await repo.saveSettings({ sex: "female", birth_year: 1992, height_cm: 165, weight_kg: 58, deficit_per_day: 0 });
    const profile = createProfileRepo(store, options);

    // formularz profilu zapisuje rok, poziom i wzrost jednym wywołaniem
    await profile.save({ birthYear: 1992, level: "B", heightCm: 171, ageConfirmed: true });
    expect(settingsWithProfile(local, await repo.profileBody())).toMatchObject({
      height_cm: 171,
      sources: { birth_year: "profile", height_cm: "profile" },
    });

    await expect(profile.save({ heightCm: 119 })).rejects.toThrow(RangeError);
    await expect(profile.save({ heightCm: 231 })).rejects.toThrow(RangeError);
    await expect(profile.save({ heightCm: 170.5 })).rejects.toThrow(RangeError);
    expect((await profile.get())?.height_cm).toBe(171);

    await profile.save({ heightCm: 230 });
    expect((await repo.profileBody())?.height_cm).toBe(230);

    await profile.save({ heightCm: null });
    expect(settingsWithProfile(local, await repo.profileBody())).toMatchObject({
      birth_year: 1992,
      height_cm: 165,
      sources: { birth_year: "profile", height_cm: "local" },
    });
  });
});

describe("lastMealsByType", () => {
  const row = (day: string, meal_type: (typeof MEAL_TYPES)[number], name: string, kcal: number | null) => ({ day, meal_type, name, kcal });
  it("ostatni dzień przed wybranym dla każdej pory, w kolejności pór, bez przyszłości i starszych niż okno", () => {
    const rows = [
      row("2026-11-14", "breakfast", "Owsianka", 359.3),
      row("2026-11-14", "breakfast", "Banan", 105),
      row("2026-11-12", "breakfast", "Jajecznica", 300),
      row("2026-11-15", "dinner", "Kanapki", 520),
      row("2026-11-16", "lunch", "Dzisiejszy obiad", 700),
      row("2026-10-20", "snack", "Za stary", 200),
      row("2026-11-10", "post_workout", "Szejk", null),
    ];
    expect(lastMealsByType(rows, "2026-11-16")).toEqual([
      { type: "breakfast", fromDay: "2026-11-14", names: ["Owsianka", "Banan"], kcal: 464, count: 2 },
      { type: "dinner", fromDay: "2026-11-15", names: ["Kanapki"], kcal: 520, count: 1 },
      { type: "post_workout", fromDay: "2026-11-10", names: ["Szejk"], kcal: 0, count: 1 },
    ]);
  });

  it("repo: kopiuje wskazaną porę z dnia podpowiedzi", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Owsianka", kcal: 360 });
    await repo.addMeal({ day: "2026-11-01", meal_type: "lunch", name: "Obiad", kcal: 700 });
    const [last] = await repo.lastMeals("2026-11-02");
    expect(last).toMatchObject({ type: "breakfast", fromDay: "2026-11-01" });
    expect(await repo.copyMeals(last!.fromDay, "2026-11-02", { fromType: last!.type })).toBe(1);
    expect((await repo.mealsForDay("2026-11-02")).map((m) => m.name)).toEqual(["Owsianka"]);
  });
});
