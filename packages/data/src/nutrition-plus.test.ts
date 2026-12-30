import { eatenNowIso, usualMealTime } from "@wydolni/core/meal-time";
import { describe, expect, it } from "vitest";
import { LOCAL_USER_ID } from "./index";
import { localCollection } from "./collection";
import { GENERIC_FOODS, genericFood } from "@wydolni/core/generic-foods";
import { createNutritionRepo, filterFoods, parseTemplateItems, rankFoods, searchKey } from "./nutrition";
import { foodEntry, genericToFoodInput, mealGroups, offToFoodInput, resolveNutritionDay } from "./nutrition-day";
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

describe("wyszukiwanie własnych produktów", () => {
  const foods = [
    { name: "Jabłko", brand: null, barcode: null },
    { name: "Płatki owsiane górskie", brand: "Melvit", barcode: "5906827001234" },
    { name: "Serek wiejski", brand: "Piątnica", barcode: null },
  ];
  it("bez wielkości liter i polskich znaków, każde słowo w nazwie lub marce, kod dokładnie", () => {
    expect(searchKey(" ŁÓDŹ ")).toBe("lodz");
    expect(filterFoods(foods, "jablko").map((f) => f.name)).toEqual(["Jabłko"]);
    expect(filterFoods(foods, "owsiane melvit").map((f) => f.name)).toEqual(["Płatki owsiane górskie"]);
    expect(filterFoods(foods, "5906827001234")).toHaveLength(1);
    expect(filterFoods(foods, "  ")).toHaveLength(3);
    expect(filterFoods(foods, "kefir")).toEqual([]);
  });

  it("dopasowanie nazw z AI: luźniej niż wyszukiwarka, rodzaj produktu najważniejszy", () => {
    const pantry = [
      { name: "Płatki owsiane górskie", brand: "Melvit" },
      { name: "Mleko 2%", brand: "Łaciate" },
      { name: "Jajko kurze", brand: null },
      { name: "Masło orzechowe kremowe z dodatkiem soli morskiej", brand: null },
      { name: "Masło orzechowe", brand: "Sante" },
      { name: "Banan suszony", brand: null },
      { name: "Chleb żytni", brand: null },
    ];
    const names = (query: string) => rankFoods(pantry, query).map((f) => f.name);
    expect(names("płatki owsiane")).toEqual(["Płatki owsiane górskie"]);
    expect(names("mleko 2%")).toEqual(["Mleko 2%"]);
    expect(names("jajka kurze")).toEqual(["Jajko kurze"]);
    expect(names("masło orzechowe")).toEqual(["Masło orzechowe", "Masło orzechowe kremowe z dodatkiem soli morskiej"]);
    // samo słowo opisujące stan nie wystarcza
    expect(names("ryż gotowany")).toEqual([]);
    expect(names("kefir")).toEqual([]);
    expect(names("  ")).toEqual([]);
    expect(rankFoods(pantry, "masło orzechowe", 1)).toHaveLength(1);
  });

  it("produkty podstawowe (USDA): dopasowanie po nazwie i aliasie", () => {
    const names = (query: string) => rankFoods(GENERIC_FOODS, query, 2).map((f) => f.code);
    expect(names("banan")[0]).toBe("banan");
    expect(names("jajko na twardo")[0]).toBe("jajko-na-twardo");
    expect(names("jajo")).toContain("jajko");
    expect(names("quinoa")).toEqual(["komosa"]);
    expect(names("ryż biały gotowany")[0]).toBe("ryz-bialy");
    expect(names("pierś z kurczaka pieczona")[0]).toBe("piers-kurczaka-pieczona");
    expect(names("mleko 2%")[0]).toBe("mleko-2");
    expect(names("baton proteinowy")).toEqual([]);
  });
});

describe("Żywienie+ w repozytorium", () => {
  it("edycja wpisu zastępuje migawkę i zachowuje id", async () => {
    const { repo } = setup();
    const meal = await repo.addMeal({ day: "2026-11-02", meal_type: "breakfast", name: "Jajko", grams: 60, servings: 1, amount_unit: "piece", kcal: 84, sodium_mg: 85 });
    const edited = await repo.updateMeal(meal.id, {
      day: "2026-11-02",
      meal_type: "second_breakfast",
      name: "Jajko",
      grams: 120,
      servings: 2,
      amount_unit: "piece",
      kcal: 168,
      sodium_mg: 170,
    });
    expect(edited).toMatchObject({ id: meal.id, user_id: LOCAL_USER_ID, meal_type: "second_breakfast", grams: 120, servings: 2, kcal: 168, sodium_mg: 170 });
    expect(await repo.mealsForDay("2026-11-02")).toHaveLength(1);
  });

  it("kopiowanie całego dnia albo jednej pory z wczoraj (także do innej pory)", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Owsianka", kcal: 400, fiber_g: 8 });
    await repo.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Kawa", kcal: 30 });
    await repo.addMeal({ day: "2026-11-01", meal_type: "dinner", name: "Kanapki", kcal: 500 });
    expect(await repo.copyMeals("2026-11-01", "2026-11-02", { fromType: "breakfast", toType: "snack" })).toBe(2);
    let today = await repo.mealsForDay("2026-11-02");
    expect(today.map((m) => [m.name, m.meal_type, m.fiber_g])).toEqual([
      ["Owsianka", "snack", 8],
      ["Kawa", "snack", null],
    ]);
    expect(await repo.copyMeals("2026-11-01", "2026-11-02")).toBe(3);
    today = await repo.mealsForDay("2026-11-02");
    expect(today).toHaveLength(5);
    expect(await repo.mealsForDay("2026-11-01")).toHaveLength(3);
  });

  it("kopia na inny dzień dopisuje wpisy i da się cofnąć tylko ją", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-03-28", meal_type: "lunch", name: "Obiad", kcal: 700 });
    await repo.addMeal({ day: "2026-03-29", meal_type: "lunch", name: "Zupa", kcal: 300 });
    const ids = await repo.copyMealsTracked("2026-03-28", "2026-03-29");
    expect(ids).toHaveLength(1);
    expect((await repo.mealsForDay("2026-03-29")).map((m) => m.name)).toEqual(["Zupa", "Obiad"]);
    expect(await repo.copyMealsTracked("2026-03-27", "2026-03-29")).toEqual([]);
    await repo.removeMeals(ids);
    expect((await repo.mealsForDay("2026-03-29")).map((m) => m.name)).toEqual(["Zupa"]);
    expect(await repo.mealsForDay("2026-03-28")).toHaveLength(1);
  });

  it("a copy keeps the Warsaw clock time across the DST change; undo removes only the copies (#2208, #2192)", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-03-28", meal_type: "breakfast", name: "Owsianka", kcal: 400, eaten_at: "2026-03-28T06:30:00.000Z" }); // 07:30 CET
    await repo.addMeal({ day: "2026-03-28", meal_type: "snack", name: "Jabłko", kcal: 80 });
    const ids = await repo.copyMealsTracked("2026-03-28", "2026-03-29");
    expect((await repo.mealsForDay("2026-03-29")).map((m) => [m.name, m.eaten_at])).toEqual([
      ["Owsianka", "2026-03-29T05:30:00.000Z"], // 07:30 CEST
      ["Jabłko", null],
    ]);
    await repo.addMeal({ day: "2026-03-29", meal_type: "lunch", name: "Zupa", kcal: 300 }); // added before the undo
    await repo.removeMeals(ids);
    expect((await repo.mealsForDay("2026-03-29")).map((m) => m.name)).toEqual(["Zupa"]);
  });

  it("one-tap adds take the given eating time: template and 'Jak ostatnio' (#2239)", async () => {
    const { repo } = setup();
    const { mealToItem } = await import("./nutrition");
    await repo.addMeal({ day: "2026-12-15", meal_type: "breakfast", name: "Owsianka", kcal: 400, eaten_at: "2026-12-15T06:30:00.000Z" });
    const tpl = await repo.saveTemplate("Śniadanie", "breakfast", (await repo.mealsForDay("2026-12-15")).map(mealToItem));
    const now = new Date("2026-12-16T08:20:00Z");
    const add = (day: string) => repo.applyTemplateTracked(tpl.id, day, null, 1, eatenNowIso(day, now));
    const today = await add("2026-12-16");
    await add("2026-12-14");
    expect((await repo.mealsForDay("2026-12-16")).map((m) => m.eaten_at)).toEqual(["2026-12-16T08:20:00.000Z"]);
    expect((await repo.mealsForDay("2026-12-14")).map((m) => m.eaten_at)).toEqual([null]);
    await repo.removeMeals(today);
    await repo.copyMealsTracked("2026-12-15", "2026-12-16", { fromType: "breakfast", eatenAt: eatenNowIso("2026-12-16", now) });
    expect((await repo.mealsForDay("2026-12-16")).map((m) => m.eaten_at)).toEqual(["2026-12-16T08:20:00.000Z"]);
  });

  it("mealTimeSamples: minutes only from a real eating time, never from the save time (#2206)", async () => {
    let seq = 0;
    const repo = createNutritionRepo(memoryStore(), { now: () => new Date("2026-12-10T20:00:00Z"), newId: () => `id-${seq++}` }); // all saved 10.12, 21:00
    await repo.addMeal({ day: "2026-12-08", meal_type: "breakfast", name: "A", kcal: 1, eaten_at: "2026-12-08T06:30:00.000Z" });
    await repo.addMeal({ day: "2026-12-09", meal_type: "breakfast", name: "B", kcal: 1 });
    await repo.addMeal({ day: "2026-12-10", meal_type: "dinner", name: "C", kcal: 1 });
    expect((await repo.mealTimeSamples("2026-12-10")).map((x) => x.minutes)).toEqual([450, null, null]);
  });

  it("three breakfasts logged at 21:00 on their own day without a time suggest nothing; real times do (#2206)", async () => {
    let now = "";
    const repo = createNutritionRepo(memoryStore(), { now: () => new Date(now) });
    for (const day of ["2026-12-07", "2026-12-08", "2026-12-09"]) {
      now = `${day}T20:00:00Z`; // 21:00 in Warsaw
      await repo.addMeal({ day, meal_type: "breakfast", name: "Owsianka", kcal: 400 });
    }
    expect(usualMealTime(await repo.mealTimeSamples("2026-12-10"), "breakfast")).toBe("");
    for (const day of ["2026-12-07", "2026-12-08", "2026-12-09"]) {
      await repo.addMeal({ day, meal_type: "breakfast", name: "Kawa", kcal: 50, eaten_at: `${day}T06:30:00.000Z` });
    }
    expect(usualMealTime(await repo.mealTimeSamples("2026-12-10"), "breakfast")).toBe("07:30");
  });

  it("ostatnie produkty: najnowsze najpierw, bez powtórzeń i usuniętych", async () => {
    const { repo } = setup();
    const a = await repo.addFood({ name: "A", kcal_per_100g: 100 });
    const b = await repo.addFood({ name: "B", kcal_per_100g: 100 });
    const c = await repo.addFood({ name: "C", kcal_per_100g: 100 });
    for (const f of [a, b, a, c]) await repo.addMeal({ day: "2026-11-02", meal_type: "lunch", name: f.name, food_id: f.id, grams: 100, kcal: 100 });
    await repo.addMeal({ day: "2026-11-02", meal_type: "lunch", name: "ręcznie", kcal: 100 });
    expect((await repo.recentFoods()).map((f) => f.name)).toEqual(["C", "A", "B"]);
    await repo.removeFood(c.id);
    expect((await repo.recentFoods(1)).map((f) => f.name)).toEqual(["A"]);
  });

  it("eat again: top foods for the meal type, hidden below 3 foods, ignores old and manual entries", async () => {
    const { repo } = setup();
    const a = await repo.addFood({ name: "A", kcal_per_100g: 100 });
    const b = await repo.addFood({ name: "B", kcal_per_100g: 100 });
    const c = await repo.addFood({ name: "C", kcal_per_100g: 100 });
    const add = (day: string, type: "breakfast" | "dinner", f: { id: string; name: string }) =>
      repo.addMeal({ day, meal_type: type, name: f.name, food_id: f.id, grams: 100, kcal: 100 });
    await add("2026-11-10", "breakfast", a);
    await add("2026-11-11", "breakfast", a);
    await add("2026-11-11", "breakfast", b);
    expect(await repo.eatAgain("2026-11-12", "breakfast")).toEqual([]); // only 2 foods
    await add("2026-11-09", "breakfast", c);
    await repo.addMeal({ day: "2026-11-09", meal_type: "breakfast", name: "ręcznie", kcal: 100 });
    await add("2026-09-01", "breakfast", c); // outside the 30-day window
    await add("2026-11-11", "dinner", c);
    expect((await repo.eatAgain("2026-11-12", "breakfast")).map((f) => f.name)).toEqual(["A", "C", "B"]); // C also eaten at dinner: other meal types count, matching type is boosted
    expect(await repo.eatAgain("2026-11-12", "dinner")).toHaveLength(3); // same foods, dinner-boosted C first
    expect((await repo.eatAgain("2026-11-12", "breakfast", 2)).map((f) => f.name)).toEqual(["A", "C"]);
  });

  it("ulubione: przełącznik i sprzątanie po usunięciu produktu", async () => {
    const { repo } = setup();
    const a = await repo.addFood({ name: "A", kcal_per_100g: 100, piece_g: 60, glycemic_index: 40, nova_group: 1 });
    expect(a).toMatchObject({ piece_g: 60, serving_g: null, glycemic_index: 40, nova_group: 1 });
    expect(await repo.toggleFavorite(a.id)).toBe(true);
    expect([...(await repo.favoriteFoodIds())]).toEqual([a.id]);
    expect(await repo.toggleFavorite(a.id)).toBe(false);
    await repo.toggleFavorite(a.id);
    await repo.removeFood(a.id);
    expect(await repo.favorites.exportAll()).toEqual([]);
  });

  it("szablon posiłku: zapis zestawu i dodanie do innego dnia", async () => {
    const { repo } = setup();
    await repo.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Owsianka", grams: 300, kcal: 400, protein_g: 15 });
    await repo.addMeal({ day: "2026-11-01", meal_type: "breakfast", name: "Banan", grams: 120, kcal: 107 });
    const { mealToItem } = await import("./nutrition");
    const source = await repo.mealsForDay("2026-11-01");
    const tpl = await repo.saveTemplate(" Śniadanie biegacza ", "breakfast", source.map(mealToItem));
    expect(tpl.name).toBe("Śniadanie biegacza");
    expect(await repo.applyTemplate(tpl.id, "2026-11-05")).toBe(2);
    expect(await repo.applyTemplate(tpl.id, "2026-11-06", "post_workout")).toBe(2);
    expect((await repo.mealsForDay("2026-11-05")).map((m) => [m.name, m.meal_type, m.grams, m.protein_g])).toEqual([
      ["Owsianka", "breakfast", 300, 15],
      ["Banan", "breakfast", 120, null],
    ]);
    expect((await repo.mealsForDay("2026-11-06"))[0]?.meal_type).toBe("post_workout");
    expect(await repo.applyTemplate("brak", "2026-11-06")).toBe(0);
    // tracked apply returns exactly the new ids, so undo removes only them
    const tracked = await repo.applyTemplateTracked(tpl.id, "2026-11-05");
    expect(tracked).toHaveLength(2);
    expect(await repo.mealsForDay("2026-11-05")).toHaveLength(4);
    await repo.removeMeals(tracked);
    expect(await repo.mealsForDay("2026-11-05")).toHaveLength(2);
    expect(await repo.applyTemplateTracked("brak", "2026-11-05")).toEqual([]);
    // scaled add (1.5×) and unique/renamed names
    expect(await repo.applyTemplate(tpl.id, "2026-11-07", null, 1.5)).toBe(2);
    expect((await repo.mealsForDay("2026-11-07"))[0]).toMatchObject({ name: "Owsianka", grams: 450 });
    const dup = await repo.saveTemplate("śniadanie biegacza", "breakfast", source.map(mealToItem));
    expect(dup.name).toBe("śniadanie biegacza (2)");
    expect(await repo.renameTemplate(dup.id, "Śniadanie biegacza")).toBe("Śniadanie biegacza (2)");
    expect(await repo.renameTemplate(dup.id, "  Po biegu ")).toBe("Po biegu");
    expect(await repo.renameTemplate(dup.id, "   ")).toBe("");
    expect(await repo.renameTemplate("brak", "X")).toBe("");
    await repo.removeTemplate(dup.id);
    await repo.removeTemplate(tpl.id);
    expect(await repo.ownTemplates()).toEqual([]);
  });

  it("pozycje szablonu z jsonb: śmieci pominięte, nieznana jednostka = null", () => {
    expect(
      parseTemplateItems([
        { name: "Jajko", kcal: 84, grams: 60, amount_unit: "piece" },
        { name: "", kcal: 10 },
        { name: "X", kcal: -1 },
        { name: "Y", kcal: 5, amount_unit: "cup" },
        "śmieć",
      ]),
    ).toEqual([
      expect.objectContaining({ name: "Jajko", kcal: 84, grams: 60, amount_unit: "piece", food_id: null }),
      expect.objectContaining({ name: "Y", amount_unit: null }),
    ]);
    expect(parseTemplateItems({})).toEqual([]);
  });

  it("woda: +250/+500, odejmowanie do zera, jeden wpis na dzień", async () => {
    const { repo } = setup();
    expect(await repo.waterFor("2026-11-02")).toBe(0);
    expect(await repo.addWater("2026-11-02", 250)).toBe(250);
    expect(await repo.addWater("2026-11-02", 500)).toBe(750);
    expect(await repo.addWater("2026-11-02", -1000)).toBe(0);
    expect(await repo.water.exportAll()).toHaveLength(1);
  });

  it("eksport i czyszczenie obejmują nowe kolekcje", async () => {
    const { repo } = setup();
    await repo.addWater("2026-11-02", 250);
    const exp = await repo.exportAll();
    expect(Object.keys(exp)).toEqual(expect.arrayContaining(["food_favorites", "meal_templates", "water_days"]));
    await repo.clear();
    expect(await repo.water.exportAll()).toEqual([]);
  });
});

describe("resolveNutritionDay", () => {
  it("cel wody z wagi (domyślnie 33 ml/kg albo z ustawień) i cel kcal jak na ekranie", async () => {
    const { store, options } = setup();
    const settings = await localCollection<never>(store, "x", options).list();
    expect(settings).toEqual([]);
    const base = {
      day: "2026-11-02",
      profile: null,
      nutritionDay: null,
      planDays: null,
      activities: null,
      wellness: [],
    };
    const s = {
      id: "s",
      created_at: "",
      user_id: LOCAL_USER_ID,
      sex: "male" as const,
      birth_year: 1990,
      height_cm: 180,
      weight_kg: 74,
      deficit_per_day: 0,
    };
    const r = resolveNutritionDay({ ...base, settings: s });
    expect(r).toMatchObject({ kind: "rest", weightKg: 74, waterTargetMl: 2450, waterMlPerKg: 33 });
    expect(r.target?.kcal).toBeGreaterThan(1500);
    expect(resolveNutritionDay({ ...base, settings: { ...s, water_ml_per_kg: 35 } }).waterTargetMl).toBe(2600);
    expect(r.waterBonusMl).toBe(0);
    expect(resolveNutritionDay({ ...base, settings: null })).toMatchObject({ target: null, waterTargetMl: 0, waterBonusMl: 0 });
  });

  // Dzień z ruchem (kroki): w dzień bez żadnej aktywności zapotrzebowanie = BMR i deficytu nie ma z czego zdjąć.
  const activeDay = [{ id: "w", user_id: "u", created_at: "", updated_at: null, day: "2026-11-02", steps: 12000, weight_kg: null } as never];

  it("aktywny cel wagowy ustawia deficyt albo nadwyżkę zamiast ręcznego ustawienia", () => {
    const base = { day: "2026-11-02", profile: null, nutritionDay: null, planDays: null, activities: null, wellness: activeDay };
    const s = {
      id: "s",
      user_id: "u",
      created_at: "",
      updated_at: null,
      sex: "male" as const,
      birth_year: 1990,
      height_cm: 180,
      weight_kg: 80,
      deficit_per_day: 300,
    };
    // Cel dnia zależy też od dolnych progów (BMR, ochrona węglowodanów), więc sprawdzamy samo połączenie:
    // zmiana energii z celu daje dokładnie ten sam cel co ten sam deficyt wpisany ręcznie.
    const withManual = (deficit: number) => resolveNutritionDay({ ...base, settings: { ...s, deficit_per_day: deficit } });

    const manual = resolveNutritionDay({ ...base, settings: s });
    expect(manual.energySource).toBe("manual");
    expect(manual.target!.deficit).toBeGreaterThan(0);

    // null = cel nie rozstrzyga (brak celu, dzień sprzed startu, brak zgody zdrowotnej) → dalej ręczny deficyt
    const undecided = resolveNutritionDay({ ...base, settings: s, goalKcalChange: null });
    expect(undecided.energySource).toBe("manual");
    expect(undecided.target!.kcal).toBe(manual.target!.kcal);

    // cel „schudnąć”: ręczne 300 kcal przestaje obowiązywać, liczy się deficyt z celu
    const lose = resolveNutritionDay({ ...base, settings: s, goalKcalChange: -150 });
    expect(lose.energySource).toBe("goal");
    expect(lose.target!.kcal).toBe(withManual(150).target!.kcal);
    expect(lose.target!.deficit).toBe(withManual(150).target!.deficit);
    expect(resolveNutritionDay({ ...base, settings: s, goalKcalChange: -20 }).target!.deficit).toBeCloseTo(20);
    expect(resolveNutritionDay({ ...base, settings: s, goalKcalChange: -440 }).target!.kcal).toBe(withManual(440).target!.kcal);

    // cel „utrzymać”: zdejmuje ręczny deficyt
    const maintain = resolveNutritionDay({ ...base, settings: s, goalKcalChange: 0 });
    expect(maintain.energySource).toBe("goal");
    expect(maintain.target!.deficit).toBe(0);
    expect(maintain.target!.kcal).toBeCloseTo(maintain.target!.energy.tdee);

    // cel „przytyć”: nadwyżka ponad zapotrzebowanie
    const gain = resolveNutritionDay({ ...base, settings: s, goalKcalChange: 275 });
    expect(gain.energySource).toBe("goal");
    expect(gain.target!.surplus).toBeCloseTo(275);
    expect(gain.target!.deficit).toBe(0);
    expect(gain.target!.kcal).toBeCloseTo(gain.target!.energy.tdee + 275);
  });

  it("deficyt z celu też nie obowiązuje w dzień akcentu i nie przekracza 600 kcal", () => {
    const s = { id: "s", user_id: "u", created_at: "", updated_at: null, sex: "male" as const, birth_year: 1990, height_cm: 180, weight_kg: 80, deficit_per_day: 0 };
    const base = { day: "2026-11-02", profile: null, planDays: null, activities: null, wellness: activeDay, settings: s };
    const dayOf = (kind: string, km: number) => ({ id: "d", user_id: "u", created_at: "", updated_at: null, day: "2026-11-02", kind, run_km: km }) as never;
    const quality = resolveNutritionDay({ ...base, nutritionDay: dayOf("quality", 12), goalKcalChange: -440 });
    expect(quality.target!.deficit).toBe(0);
    expect(quality.target!.exempt).toBe(true);
    const capped = resolveNutritionDay({ ...base, nutritionDay: dayOf("easy", 10), goalKcalChange: -900 });
    expect(capped.target!.deficit).toBeCloseTo(600);
  });
});

describe("przenoszenie deficytu z celu na dni wolne i spokojne", () => {
  // Tydzień 2–8.11.2026 (pon.–niedz.): akcent w środę, długi bieg w niedzielę.
  const settings = { id: "s", user_id: "u", created_at: "", updated_at: null, sex: "male" as const, birth_year: 1990, height_cm: 180, weight_kg: 80, deficit_per_day: 0 };
  const steps = (day: string) => ({ id: `w-${day}`, user_id: "u", created_at: "", updated_at: null, day, steps: 12000, weight_kg: null }) as never;
  const planRow = (day: string, patch: Record<string, unknown>) =>
    ({ id: `p-${day}`, user_id: "u", created_at: "", day, race_id: null, catalog_unit_id: null, title: null, intensity: null, planned_distance_m: null, status: "planned", ...patch }) as never;
  const manualDay = (day: string, kind: string) => ({ id: `n-${day}`, user_id: "u", created_at: "", updated_at: null, day, kind, run_km: null }) as never;
  const planDays = [planRow("2026-11-04", { intensity: "Q", planned_distance_m: 10000 }), planRow("2026-11-08", { title: "D1 wybieganie", planned_distance_m: 22000 })];
  const week = { nutritionDays: [], planDays };
  const on = (day: string) => ({ day, profile: null, nutritionDay: null, planDays: null, activities: null, wellness: [steps(day)], settings });
  const withManual = (day: string, deficit: number) => resolveNutritionDay({ ...on(day), settings: { ...settings, deficit_per_day: deficit } });

  it("dzień wolny dostaje część deficytu z dnia akcentu i długiego biegu", () => {
    const monday = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week });
    // 300 × 7 dni / 5 dni z deficytem = 420 kcal
    expect(monday.deficitShift).toEqual({ averagePerDay: 300, perOpenDay: 420, exemptDays: 2 });
    expect(monday.target!.kcal).toBe(withManual("2026-11-02", 420).target!.kcal);
    expect(monday.target!.deficit).toBeGreaterThan(withManual("2026-11-02", 300).target!.deficit);
  });

  it("bez danych tygodnia i w tygodniu bez dni akcentu deficyt zostaje średni", () => {
    const alone = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300 });
    expect(alone.deficitShift).toBeNull();
    expect(alone.target!.kcal).toBe(withManual("2026-11-02", 300).target!.kcal);
    const calm = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week: { nutritionDays: [], planDays: [] } });
    expect(calm.deficitShift).toBeNull();
    expect(calm.target!.kcal).toBe(alone.target!.kcal);
    // tydzień następny nie ma w planie akcentów — wpisy z innego tygodnia się nie liczą
    const next = resolveNutritionDay({ ...on("2026-11-09"), goalKcalChange: -300, week });
    expect(next.deficitShift).toBeNull();
  });

  it("dzień akcentu zostaje bez deficytu, a przeniesienie nie przekracza 600 kcal", () => {
    const quality = resolveNutritionDay({ ...on("2026-11-04"), planDays, goalKcalChange: -300, week });
    expect(quality.kind).toBe("quality");
    expect(quality.target!.deficit).toBe(0);
    // 500 × 7 / 5 = 700 → limit 600
    const capped = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -500, week });
    expect(capped.deficitShift).toEqual({ averagePerDay: 500, perOpenDay: 600, exemptDays: 2 });
    expect(capped.target!.kcal).toBe(withManual("2026-11-02", 600).target!.kcal);
  });

  it("ręczny typ dnia ma pierwszeństwo przed planem, pominięty trening się nie liczy", () => {
    // środa ręcznie ustawiona jako wolna → zostaje 1 dzień bez deficytu: 300 × 7 / 6 = 350
    const manual = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week: { nutritionDays: [manualDay("2026-11-04", "rest")], planDays } });
    expect(manual.deficitShift).toEqual({ averagePerDay: 300, perOpenDay: 350, exemptDays: 1 });
    const skipped = [planRow("2026-11-04", { intensity: "Q", planned_distance_m: 10000, status: "skipped" }), planDays[1]!];
    expect(resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week: { nutritionDays: [], planDays: skipped } }).deficitShift?.exemptDays).toBe(1);
    // ręcznie wybrany start w sobotę dochodzi do dni bez deficytu: 300 × 7 / 4 = 525
    const race = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week: { nutritionDays: [manualDay("2026-11-07", "race")], planDays } });
    expect(race.deficitShift).toEqual({ averagePerDay: 300, perOpenDay: 525, exemptDays: 3 });
    // brak modułu planu: liczą się same ręczne wybory
    const noPlan = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: -300, week: { nutritionDays: [manualDay("2026-11-07", "long")], planDays: null } });
    expect(noPlan.deficitShift?.exemptDays).toBe(1);
  });

  it("cel zaczęty w środku tygodnia: wcześniejsze dni nie biorą udziału", () => {
    // start celu w czwartek: zostają czw.–niedz. (4 dni), bez deficytu tylko niedziela → 300 × 4 / 3 = 400
    const friday = resolveNutritionDay({ ...on("2026-11-06"), goalKcalChange: -300, goalFrom: "2026-11-05", week });
    expect(friday.deficitShift).toEqual({ averagePerDay: 300, perOpenDay: 400, exemptDays: 1 });
  });

  it("nie dotyczy ręcznego deficytu, utrzymania ani nadwyżki", () => {
    const manual = resolveNutritionDay({ ...on("2026-11-02"), settings: { ...settings, deficit_per_day: 300 }, week });
    expect(manual.deficitShift).toBeNull();
    expect(manual.target!.kcal).toBe(withManual("2026-11-02", 300).target!.kcal);
    expect(resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: 0, week }).deficitShift).toBeNull();
    const gain = resolveNutritionDay({ ...on("2026-11-02"), goalKcalChange: 275, week });
    expect(gain.deficitShift).toBeNull();
    expect(gain.target!.surplus).toBeCloseTo(275);
  });

  it("repozytorium zwraca ręczne typy dni i plan tylko z tygodnia danego dnia", async () => {
    const { store, repo } = setup();
    expect(await repo.weekFor("2026-11-04")).toEqual({ nutritionDays: [], planDays: null, activities: null });
    await repo.saveDay("2026-11-02", { kind: "rest" });
    await repo.saveDay("2026-11-08", { kind: "long" });
    await repo.saveDay("2026-11-09", { kind: "quality" });
    const plan = localCollection<{ id: string; created_at: string; user_id: string; day: string }>(store, "plan_days");
    await plan.insert({ user_id: LOCAL_USER_ID, day: "2026-11-01" });
    await plan.insert({ user_id: LOCAL_USER_ID, day: "2026-11-04" });
    await plan.insert({ user_id: "ktoś-inny", day: "2026-11-05" });
    const found = await repo.weekFor("2026-11-04");
    expect(found.nutritionDays.map((d) => d.day).sort()).toEqual(["2026-11-02", "2026-11-08"]);
    expect(found.planDays?.map((p) => p.day)).toEqual(["2026-11-04"]);
  });
});

describe("wpis z produktu i oceny pór dnia", () => {
  it("sztuki → gramy, makro, cukry/błonnik/sód; brak gramatury porcji = null", async () => {
    const { repo } = setup();
    const egg = await repo.addFood({ name: "Jajko", kcal_per_100g: 140, protein_g_per_100g: 12.5, fat_g_per_100g: 9.7, salt_g_per_100g: 0.35, piece_g: 60 });
    expect(foodEntry(egg, 2, "piece")).toEqual({
      food_id: egg.id,
      grams: 120,
      servings: 2,
      amount_unit: "piece",
      kcal: 168,
      protein_g: 15,
      carbs_g: 0,
      fat_g: 11.6,
      sugar_g: null,
      fiber_g: null,
      sodium_mg: 168,
    });
    expect(foodEntry(egg, 1, "serving")).toBeNull();
    expect(foodEntry(egg, 0, "g")).toBeNull();
  });

  it("produkt z OFF zachowuje grupę NOVA; pory dnia mają ocenę", async () => {
    const input = offToFoodInput({ code: "590", name: "Baton", brand: null, kcal: 500, proteinG: 5, carbsG: 60, sugarG: 45, fatG: 25, fiberG: 2, saltG: 0.3, novaGroup: 4 });
    expect(input).toMatchObject({ off_code: "590", barcode: "590", nova_group: 4 });
    const { repo } = setup();
    const bar = await repo.addFood(input);
    const entry = foodEntry(bar, 60, "g")!;
    await repo.addMeal({ day: "2026-11-02", meal_type: "snack", name: bar.name, ...entry });
    const groups = mealGroups(await repo.mealsForDay("2026-11-02"), [bar], "easy");
    expect(groups.map((g) => g.type)).toEqual(["snack"]);
    expect(groups[0]!.score!.score).toBeLessThanOrEqual(3);
    expect(groups[0]!.score!.reasons.map((r) => r.code)).toContain("processed");
  });

  it("produkt podstawowy (USDA) zapisuje się raz, z wagą sztuki; posiłek liczy się z jego wartości", async () => {
    const { repo } = setup();
    const banan = genericFood("banan")!;
    const first = await repo.findOrAddFood(genericToFoodInput(banan));
    const again = await repo.findOrAddFood(genericToFoodInput(banan));
    expect(again.id).toBe(first.id);
    expect(await repo.ownFoods()).toHaveLength(1);
    expect(first).toMatchObject({ name: "Banan", brand: null, off_code: null, kcal_per_100g: 89, piece_g: 118, source: "user" });
    expect(foodEntry(first, 1, "piece")).toMatchObject({ grams: 118, kcal: 105 });
    // inny produkt o tej samej nazwie (np. własny z innymi wartościami) nie jest nadpisywany
    await repo.addFood({ name: "Banan", kcal_per_100g: 95 });
    expect((await repo.findOrAddFood(genericToFoodInput(banan))).id).toBe(first.id);
    expect(await repo.ownFoods()).toHaveLength(2);
  });

  it("serialises concurrent addWater calls into one row", async () => {
    const { repo } = setup();
    const results = await Promise.all([repo.addWater("2026-11-05", 250), repo.addWater("2026-11-05", 250)]);
    expect(results).toEqual([250, 500]);
    expect(await repo.waterFor("2026-11-05")).toBe(500);
    expect(await repo.waterBetween("2026-11-05", "2026-11-05")).toEqual([{ day: "2026-11-05", ml: 500 }]);
  });

});

describe("typ dnia z dziennika (bez planu)", () => {
  const settings = { id: "s", user_id: "u", created_at: "", updated_at: null, sex: "male" as const, birth_year: 1990, height_cm: 180, weight_kg: 80, deficit_per_day: 0 };
  const steps = (day: string) => ({ id: `w-${day}`, user_id: "u", created_at: "", updated_at: null, day, steps: 12000, weight_kg: null }) as never;
  const run = (day: string, over: Record<string, unknown>) =>
    ({ id: `a-${day}`, user_id: "u", created_at: "", local_date: day, sport: "run", distance_m: 8000, duration_s: 2400, rpe: null, ...over }) as never;
  const on = (day: string, activities: unknown[], extra: Record<string, unknown> = {}) =>
    resolveNutritionDay({ day, profile: null, nutritionDay: null, planDays: null, activities: activities as never, wellness: [steps(day)], settings, ...extra });

  it("długi bieg (czas albo dystans) to dzień długi, akcent z RPE to akcent, reszta to easy", () => {
    expect(on("2026-11-08", [run("2026-11-08", { distance_m: 20000, duration_s: 6600 })])).toMatchObject({ kind: "long", kindSource: "journal" });
    expect(on("2026-11-08", [run("2026-11-08", { distance_m: 16000, duration_s: 3600 })]).kind).toBe("long");
    expect(on("2026-11-04", [run("2026-11-04", { rpe: 8 })])).toMatchObject({ kind: "quality", kindSource: "journal" });
    expect(on("2026-11-03", [run("2026-11-03", { rpe: 4 })])).toMatchObject({ kind: "easy", kindSource: "journal" });
    expect(on("2026-11-03", [])).toMatchObject({ kind: "rest", kindSource: "default" });
  });

  it("plan i ręczny wybór mają pierwszeństwo przed dziennikiem", () => {
    const long = run("2026-11-08", { distance_m: 20000, duration_s: 6600 });
    const planRow = { id: "p", user_id: "u", created_at: "", day: "2026-11-08", race_id: null, catalog_unit_id: null, title: null, intensity: "E", planned_distance_m: 6000, status: "planned" } as never;
    const planned = on("2026-11-08", [long], { planDays: [planRow] });
    expect(planned.kindSource).toBe("plan");
    const manual = on("2026-11-08", [long], { nutritionDay: { id: "n", user_id: "u", created_at: "", updated_at: null, day: "2026-11-08", kind: "rest", run_km: null } as never });
    expect(manual).toMatchObject({ kind: "rest", kindSource: "manual" });
  });

  it("długi bieg z dziennika w niedzielę daje ten sam podział deficytu w poniedziałek i w środę", () => {
    const week = { nutritionDays: [], planDays: null, activities: [run("2026-11-08", { distance_m: 20000, duration_s: 6600 })] as never };
    const monday = on("2026-11-02", [], { goalKcalChange: -300, week });
    const wednesday = on("2026-11-04", [], { goalKcalChange: -300, week });
    expect(monday.deficitShift).toEqual({ averagePerDay: 300, perOpenDay: 350, exemptDays: 1 });
    expect(wednesday.deficitShift).toEqual(monday.deficitShift);
    const withoutJournal = on("2026-11-02", [], { goalKcalChange: -300, week: { nutritionDays: [], planDays: null } });
    expect(withoutJournal.deficitShift).toBeNull();
  });
});
