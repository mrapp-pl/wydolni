import type { Tables } from "@wydolni/db";
import { describe, expect, it } from "vitest";
import type { ActivityRow, ActivityStreamRow } from "./activities";
import type { AiMessage, AiSession, AiSettings, CoachAthlete } from "./coach";
import { createConsentsRepo } from "./consents";
import type { GoalRow } from "./goals";
import type { HabitLogRow, HabitRow } from "./habits";
import { migrateDeviceToAccount } from "./migrate";
import { createNutritionRepo, type Food, type FoodFavorite, type Meal, type MealTemplate, type NutritionDay, type NutritionSettings, type Recipe, type SettingsInput, type WaterDay } from "./nutrition";
import type { PlanDayRow } from "./plan";
import type { ProfileRow, ZonesRow } from "./profile";
import type { RaceResultRow, RaceRow } from "./races";
import { deleteAllData, deleteModuleData, exportAllData } from "./account";
import { withRemote } from "./remote";
import type { Shoe } from "./shoes";
import { memoryStore } from "./store";
import type { StrengthExerciseLogRow, StrengthLibraryRow, StrengthPrescriptionRow, StrengthProgramRow, StrengthSessionRow, StrengthSetLogRow } from "./strength";
import { type AccountTable, supabaseRemote, TABLE_SPECS, type TableSpec } from "./supabase";
import { fakeSupabase, seedProfile, TABLE_COLUMNS } from "./testing/fake-supabase";
import type { WellnessDay } from "./wellness";

// PostgREST refuses a whole row when one of its fields has no column (PGRST204), so a field that exists only in our own
// type makes the form fail for everybody with an account, while local mode works.

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

/** The row the repositories write to each account table. A new table must be added here (the type is exhaustive). */
interface WrittenRows extends Record<AccountTable, object> {
  shoes: Shoe;
  races: RaceRow;
  race_results: RaceResultRow;
  plan_days: PlanDayRow;
  athlete_zones: ZonesRow;
  wellness_days: WellnessDay;
  meals: Meal;
  recipes: Recipe;
  nutrition_settings: NutritionSettings;
  nutrition_days: NutritionDay;
  food_favorites: FoodFavorite;
  meal_templates: MealTemplate;
  water_days: WaterDay;
  goals: GoalRow;
  habits: HabitRow;
  habit_logs: HabitLogRow;
  coach_athletes: CoachAthlete;
  ai_sessions: AiSession;
  ai_messages: AiMessage;
  ai_settings: AiSettings;
  foods: Food;
  strength_programs: StrengthProgramRow;
  strength_sessions: StrengthSessionRow;
  strength_prescriptions: StrengthPrescriptionRow;
  strength_exercise_logs: StrengthExerciseLogRow;
  strength_set_logs: StrengthSetLogRow;
  strength_library: StrengthLibraryRow;
  profiles: ProfileRow;
  activities: ActivityRow;
  activity_streams: ActivityStreamRow;
}
type FieldsWithoutColumn = { [K in AccountTable]: Exclude<keyof WrittenRows[K], keyof Tables<K>> extends infer F extends string ? `${K}.${F}` : never }[AccountTable];
/** Every such field needs a `toDb` that takes it out. The type check fails when one is missing from this list, or is too many. */
const WITHOUT_COLUMN: Record<FieldsWithoutColumn, unknown> = {
  "activities.catalog_unit_code": "E1", // becomes catalog_unit_id
  "nutrition_settings.water_ml_per_kg": 35, // stays on the device
};

const SETTINGS: SettingsInput = { sex: "male", birth_year: 1985, height_cm: 181, weight_kg: 76, deficit_per_day: 250, water_ml_per_kg: null };

function account() {
  const fake = fakeSupabase({ userId: ME });
  seedProfile(fake, ME);
  const device = memoryStore();
  return { fake, device, store: withRemote(device, supabaseRemote(fake.client)) };
}

describe("every field written to the account has a column", () => {
  it("reads the columns of all account tables", () => {
    for (const table of Object.keys(TABLE_SPECS)) expect(TABLE_COLUMNS.get(table)?.has("created_at"), table).toBe(true);
  });

  it.each(Object.entries(WITHOUT_COLUMN))("%s is taken out before the write", (path, value) => {
    const [table, field] = path.split(".") as [AccountTable, string];
    const spec: TableSpec = TABLE_SPECS[table];
    const written = Object.keys(spec.toDb?.({ user_id: ME, [field]: value }, ME) ?? { [field]: value });
    expect(written.filter((key) => !TABLE_COLUMNS.get(table)!.has(key))).toEqual([]);
  });

  it("the fake account refuses an unknown column like the real one", async () => {
    const { fake } = account();
    const { error } = await fake.client.from("nutrition_settings").insert({ user_id: ME, water_ml_per_kg: 35 } as never);
    expect(error?.code).toBe("PGRST204");
  });
});

describe("nutrition settings on the account", () => {
  it("saves them, new and changed, and keeps the water target on this device", async () => {
    const { fake, device, store } = account();
    const repo = createNutritionRepo(store);
    await repo.saveSettings(SETTINGS);
    expect(fake.rows("nutrition_settings")).toHaveLength(1);

    expect((await repo.saveSettings({ ...SETTINGS, weight_kg: 75, water_ml_per_kg: 40 })).water_ml_per_kg).toBe(40);
    expect(fake.rows("nutrition_settings")[0]).toMatchObject({ weight_kg: 75 });
    expect(fake.rows("nutrition_settings")[0]).not.toHaveProperty("water_ml_per_kg");
    expect(await createNutritionRepo(store).getSettings()).toMatchObject({ weight_kg: 75, water_ml_per_kg: 40 });
    // The value belongs to this account, not to whoever signs in next on the same device.
    fake.setUser(OTHER);
    seedProfile(fake, OTHER);
    await repo.saveSettings(SETTINGS);
    expect((await repo.getSettings())?.water_ml_per_kg).toBeNull();
    fake.setUser(ME);
    expect((await repo.getSettings())?.water_ml_per_kg).toBe(40);

    await repo.saveSettings({ ...SETTINGS, water_ml_per_kg: null });
    expect((await repo.getSettings())?.water_ml_per_kg).toBeNull();
    expect(await device.getItem("wydolni:v1:nutrition_settings")).toBeNull();
  });

  it("an account whose table has the column keeps its value until one is chosen here", async () => {
    const { fake, store } = account();
    const repo = createNutritionRepo(store);
    await repo.saveSettings({ ...SETTINGS, water_ml_per_kg: undefined });
    Object.assign(fake.rows("nutrition_settings")[0]!, { water_ml_per_kg: 38 });
    expect((await repo.getSettings())?.water_ml_per_kg).toBe(38);
  });

  it("a refused save changes nothing on the device either", async () => {
    const { fake, store } = account();
    fake.failNextInsert("nutrition_settings");
    const repo = createNutritionRepo(store);
    await expect(repo.saveSettings({ ...SETTINGS, water_ml_per_kg: 40 })).rejects.toThrow();
    await repo.saveSettings({ ...SETTINGS, water_ml_per_kg: undefined });
    expect((await repo.getSettings())?.water_ml_per_kg).toBeUndefined();
  });

  it("moving the settings from the device to the account keeps the water target", async () => {
    const { device, store } = account();
    await createNutritionRepo(device).saveSettings({ ...SETTINGS, water_ml_per_kg: 36 });
    await createConsentsRepo(store).grant("nutrition_data", { text: "invented consent", channel: "web" });
    const result = await migrateDeviceToAccount(store, (await store.remote!.current())!);
    expect(result.moved.nutrition_settings).toBe(1);
    expect(await createNutritionRepo(store).getSettings()).toMatchObject({ sex: "male", water_ml_per_kg: 36 });
  });

  it("is in the export, and goes away with the nutrition data", async () => {
    const { store } = account();
    const repo = createNutritionRepo(store);
    await repo.saveSettings({ ...SETTINGS, water_ml_per_kg: 40 });
    expect(Object.values((await exportAllData(store, { source: "active" })).other)).toContain(40);
    await deleteModuleData(store, ["nutrition"]);
    expect(Object.values((await exportAllData(store, { source: "active" })).other)).not.toContain(40);
    await repo.saveSettings({ ...SETTINGS, water_ml_per_kg: 40 });
    await deleteAllData(store);
    expect((await store.getAllKeys!()).filter((k) => k.includes("water-ml"))).toEqual([]);
  });

  it("without an account everything stays in one row on the device", async () => {
    const device = memoryStore();
    await createNutritionRepo(device).saveSettings({ ...SETTINGS, water_ml_per_kg: 40 });
    expect(JSON.parse((await device.getItem("wydolni:v1:nutrition_settings"))!)[0]).toMatchObject({ water_ml_per_kg: 40 });
    expect(await device.getAllKeys!()).toEqual(["wydolni:v1:nutrition_settings"]);
  });
});
