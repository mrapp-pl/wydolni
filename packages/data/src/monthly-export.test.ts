import { describe, expect, it } from "vitest";
import type { Tables } from "@wydolni/db";
import { localCollection, type NewRow } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { buildMonthlyExport, type ExportLabels, monthDays, monthlyExportFileName } from "./monthly-export";
import { createNutritionRepo } from "./nutrition";
import { createRacesRepo } from "./races";
import { memoryStore } from "./store";
import { readStoredZip } from "./xlsx-read";
import { mealTimeToIso } from "@wydolni/core/eating-window";

const labels: ExportLabels = {
  sheet: (k) => `S:${k}`,
  column: (k) => k,
  mealType: (t) => `M:${t}`,
  dayKind: (k) => `K:${k}`,
  sport: (s) => `Sp:${s}`,
  planStatus: (s) => `P:${s}`,
  racePriority: (p) => p.toUpperCase(),
  shoeRole: (r) => `R:${r}`,
  shoeWear: (w) => `W:${w}`,
  amountUnit: (u, v) => `${v} ${u}`,
  offSource: "Open Food Facts (ODbL)",
  ownSource: "własny",
};

const activity = (o: Partial<Tables<"activities">>): NewRow<Tables<"activities">> => ({
  user_id: LOCAL_USER_ID,
  source: "manual",
  sport: "run",
  started_at: "2026-11-03T07:00:00Z",
  local_date: "2026-11-03",
  distance_m: 10000,
  duration_s: 3000,
  elapsed_s: null,
  avg_hr: 150,
  max_hr: 170,
  avg_cadence: null,
  avg_power: null,
  elevation_gain_m: 40,
  elevation_loss_m: null,
  title: "Easy",
  notes: null,
  rpe: null,
  training_load: null,
  shoe_id: null,
  plan_day_id: null,
  catalog_unit_id: null,
  external_id: null,
  source_synced_at: null,
  source_expires_at: null,
  ...o,
});

describe("monthDays", () => {
  it("dni miesiąca, także luty przestępny; śmieci = pusta lista", () => {
    expect(monthDays("2026-11")).toHaveLength(30);
    expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
    expect(monthDays("2026-1")).toEqual([]);
    expect(monthlyExportFileName("2026-11")).toBe("wydolni-2026-11.xlsx");
  });
});

describe("buildMonthlyExport", () => {
  it("7 arkuszy; dzienniki tylko z miesiąca, bez danych ze Stravy; produkty z atrybucją ODbL", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    const oats = await repo.addFood({ name: "Płatki owsiane", off_code: "590", kcal_per_100g: 372, nova_group: 1 });
    await repo.addFood({ name: "Jajko", kcal_per_100g: 140, piece_g: 60 });
    await repo.addMeal({ day: "2026-11-03", meal_type: "breakfast", name: "Płatki owsiane", food_id: oats.id, grams: 80, kcal: 297.6, protein_g: 10.8, fiber_g: 8, sodium_mg: 4 });
    await repo.addMeal({ day: "2026-11-03", meal_type: "breakfast", name: "Jajko", grams: 120, servings: 2, amount_unit: "piece", kcal: 168, protein_g: 15 });
    await repo.addMeal({ day: "2026-10-31", meal_type: "dinner", name: "Październik", kcal: 500 });
    await repo.addWater("2026-11-03", 1500);
    await repo.saveSettings({ sex: "male", birth_year: 1990, height_cm: 180, weight_kg: 74, deficit_per_day: 0 });
    await localCollection<Tables<"wellness_days">>(store, "wellness_days").insert({
      user_id: LOCAL_USER_ID,
      day: "2026-11-04",
      weight_kg: 73.6,
      steps: 9000,
      sleep_minutes: 450,
      sleep_quality: null,
      mood: null,
      energy: null,
      resting_hr: 46,
      hrv_ms: 70,
      readiness: 8,
      note: null,
      source: "manual",
    });
    const shoes = localCollection<Tables<"shoes">>(store, "shoes");
    const shoe = await shoes.insert({
      user_id: LOCAL_USER_ID,
      brand: "Nike",
      model: "Pegasus 41",
      nickname: null,
      role: "daily",
      status: "active",
      initial_distance_m: 100000,
      limit_distance_m: 650000,
      is_public: false,
      notes: null,
      purchased_on: null,
      retired_on: null,
    });
    const acts = localCollection<Tables<"activities">>(store, "activities");
    await acts.insert(activity({ shoe_id: shoe.id }));
    await acts.insert(activity({ source: "strava", title: "Ze Stravy", local_date: "2026-11-05", started_at: "2026-11-05T07:00:00Z" }));
    await localCollection<Tables<"plan_days">>(store, "plan_days").insert({
      user_id: LOCAL_USER_ID,
      day: "2026-11-03",
      position: 0,
      title: "E1 Rozbieganie",
      description: null,
      catalog_unit_id: null,
      intensity: "E",
      planned_distance_m: 12000,
      planned_duration_s: null,
      hr_limit: null,
      phase: null,
      status: "done",
      race_id: null,
      athlete_note: null,
      coach_note: null,
      created_by: null,
      updated_by: null,
    });

    const { fileName, bytes, sheets } = await buildMonthlyExport(store, "2026-11", labels);
    expect(fileName).toBe("wydolni-2026-11.xlsx");
    expect(sheets.map((s) => s.name)).toEqual(["S:calories", "S:body", "S:training", "S:planVsDone", "S:races", "S:shoes", "S:foods"]);
    const [calories, body, training, plan, races, shoeSheet, foods] = sheets;

    expect(calories!.rows).toHaveLength(2);
    const egg = calories!.rows.find((r) => r[3] === "Jajko")!;
    const oatsRow = calories!.rows.find((r) => r[3] === "Płatki owsiane")!;
    expect(egg).toEqual(expect.arrayContaining([{ date: "2026-11-03" }, "M:breakfast", "2 piece", 120, 168]));
    expect(oatsRow).toEqual(expect.arrayContaining(["80 g", 80, 297.6]));
    const score = egg.at(-1);
    expect(typeof score).toBe("number");
    expect(oatsRow.at(-1)).toBe(score); // ocena całej pory dnia

    expect(body!.rows.map((r) => r[0])).toEqual([{ date: "2026-11-03" }, { date: "2026-11-04" }, { date: "2026-11-05" }]);
    const nov3 = body!.rows[0]!;
    expect(nov3[1]).toBe("K:easy"); // bieg z dziennika → easy
    expect(nov3[3]).toBe(466); // zjedzone kcal
    expect(nov3[12]).toBe(1500); // woda
    expect(nov3[13]).toBe(2750); // cel wody 74 kg × 33 ml (2450) + 300 ml na dzień treningowy
    expect(body!.rows[1]![14]).toBe(73.6);
    expect(body!.rows[1]![16]).toBe(7.5);

    expect(training!.rows).toHaveLength(1);
    expect(training!.rows[0]).toEqual(expect.arrayContaining(["Sp:run", "Easy", 10, "50:00", "5:00", "Nike Pegasus 41"]));
    expect(plan!.rows[0]).toEqual([{ date: "2026-11-03" }, null, "E1 Rozbieganie", 12, 10, -2, "P:done"]);
    expect(races!.rows).toEqual([]);
    expect(shoeSheet!.rows[0]).toEqual(expect.arrayContaining(["Nike Pegasus 41", "R:daily", 110, 650, "W:ok"]));
    expect(foods!.rows.map((r) => [r[0], r.at(-1)])).toEqual([
      ["Jajko", "własny"],
      ["Płatki owsiane", "Open Food Facts (ODbL)"],
    ]);

    const files = readStoredZip(bytes);
    expect([...files.keys()].filter((k) => k.startsWith("xl/worksheets/"))).toHaveLength(7);
    expect(files.get("xl/worksheets/sheet3.xml")).not.toContain("Ze Stravy");
  });

  it("pusty magazyn: arkusze z samymi nagłówkami; zły miesiąc = błąd", async () => {
    const store = memoryStore();
    const { sheets } = await buildMonthlyExport(store, "2026-11", labels);
    expect(sheets.every((s) => s.rows.length === 0)).toBe(true);
    await expect(buildMonthlyExport(store, "listopad", labels)).rejects.toThrow();
  });

  it("starty: panel eksportuje bez kolumny prognozy, telefon z nią; liczba kolumn zgadza się z wierszem", async () => {
    const store = memoryStore();
    await createRacesRepo(store).add({ name: "Dycha", raceDate: "2026-11-15", distanceKm: 10, priority: "A", goalTimeS: 3000, predictedTimeS: 2900 });
    const races = async (options?: { raceForecast: boolean }) => (await buildMonthlyExport(store, "2026-11", labels, options)).sheets.find((x) => x.name === "S:races")!;
    const phone = await races();
    expect(phone.columns.map((c) => c.header)).toContain("prediction");
    expect(phone.rows[0]).toContain("48:20");
    const web = await races({ raceForecast: false });
    expect(web.columns.map((c) => c.header)).not.toContain("prediction");
    expect(web.rows[0]).not.toContain("48:20");
    expect(web.rows[0]).toContain("50:00");
    expect(web.rows[0]).toHaveLength(web.columns.length);
  });

  it("kolumna Godzina (#2205): czas jedzenia w strefie Warszawy, w porze dnia najpierw wpisy z godziną", async () => {
    const store = memoryStore();
    const repo = createNutritionRepo(store);
    await repo.addMeal({ day: "2026-11-03", meal_type: "breakfast", name: "Bez godziny", kcal: 100 });
    await repo.addMeal({ day: "2026-11-03", meal_type: "breakfast", name: "Kawa", kcal: 50, eaten_at: mealTimeToIso("2026-11-03", "9:15") });
    await repo.addMeal({ day: "2026-11-03", meal_type: "breakfast", name: "Owsianka", kcal: 400, eaten_at: mealTimeToIso("2026-11-03", "7:30") });
    await repo.addMeal({ day: "2026-11-03", meal_type: "lunch", name: "Obiad", kcal: 700, eaten_at: mealTimeToIso("2026-11-03", "13:05") });
    const { sheets } = await buildMonthlyExport(store, "2026-11", labels);
    const calories = sheets[0]!;
    expect(calories.columns.map((c) => c.header).slice(0, 4)).toEqual(["date", "meal", "mealTime", "name"]);
    expect(calories.rows.map((r) => [r[1], r[2], r[3]])).toEqual([
      ["M:breakfast", "07:30", "Owsianka"],
      ["M:breakfast", "09:15", "Kawa"],
      ["M:breakfast", null, "Bez godziny"],
      ["M:lunch", "13:05", "Obiad"],
    ]);
  });
});
