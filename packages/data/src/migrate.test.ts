import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { deviceCollection, type BaseRow, type NewRow } from "./collection";
import { createGoalsRepo } from "./goals";
import { LOCAL_USER_ID } from "./index";
import { dismissMigration, heldCount, migrateDeviceToAccount, pendingMigration } from "./migrate";
import { createNutritionRepo } from "./nutrition";
import { createProfileRepo } from "./profile";
import { createRacesRepo } from "./races";
import { createShoesRepo } from "./shoes";
import { memoryStore } from "./store";
import { supabaseBackend } from "./supabase";
import { fakeSupabase, seedProfile } from "./testing/fake-supabase";
import { createWellnessRepo } from "./wellness";

const ME = "11111111-1111-4111-8111-111111111111";

type Fake = ReturnType<typeof fakeSupabase>;

/** Zgody art. 9 na koncie (jak po onboardingu „Witaj”). */
function grantOnAccount(fake: Fake, ...purposes: ("health_data" | "nutrition_data")[]) {
  for (const purpose of purposes) {
    fake.rows("consents").push({ id: `c-${purpose}`, created_at: "2026-11-02T09:00:00Z", user_id: ME, purpose, granted: true });
  }
}

/** Konto ze wszystkimi zgodami art. 9. */
function consentingAccount() {
  const fake = fakeSupabase({ userId: ME });
  grantOnAccount(fake, "health_data", "nutrition_data");
  return fake;
}

/** Urządzenie z danymi z kilku modułów i powiązaniami między nimi. */
async function deviceWithData() {
  const store = memoryStore({ "wydolni:theme": "dark" });
  const shoe = await createShoesRepo(store).add({ brand: "Brand", model: "Daily" });
  const race = await createRacesRepo(store).add({ name: "Bieg Niepodległości", raceDate: "2026-11-11", distanceKm: 10, priority: "A" });
  const run = await createActivitiesRepo(store).addManual({
    started_at: "2026-11-02T06:00:00Z",
    local_date: "2026-11-02",
    distance_m: 8000,
    shoe_id: shoe.id,
    catalog_unit_code: "E1",
  });
  await createRacesRepo(store).setResult(race.id, { officialTimeS: 2400 });
  await createWellnessRepo(store).saveDay("2026-11-02", { weight_kg: 70.2 });
  await createWellnessRepo(store).saveDay("2026-11-03", { weight_kg: 70.0 });
  const nutrition = createNutritionRepo(store);
  const food = await nutrition.addFood({ name: "Owsianka", kcal_per_100g: 370 });
  const recipe = await nutrition.addRecipe({ name: "Owsianka z mlekiem", servings: 1, ingredients: [{ food_id: food.id, grams: 60 }] });
  await nutrition.addMeal({ day: "2026-11-02", meal_type: "breakfast", name: "Owsianka", food_id: food.id, recipe_id: recipe.id, kcal: 220 });
  await createProfileRepo(store).save({ heightCm: 180, level: "B", displayName: "Ola" });
  return { store, shoe, race, run, food };
}

describe("przeniesienie danych z urządzenia na konto", () => {
  it("liczy, co czeka na przeniesienie; „zostaw w urządzeniu” zapamiętuje wybór dla konta", async () => {
    const { store } = await deviceWithData();
    const backend = supabaseBackend(consentingAccount().client, ME);
    const pending = await pendingMigration(store, backend);
    expect(pending).toMatchObject({ dismissed: false, heldForConsent: {}, counts: { shoes: 1, races: 1, activities: 1, wellness_days: 2, profiles: 1 } });
    expect(pending.total).toBe(10);
    await dismissMigration(store, backend);
    expect((await pendingMigration(store, backend)).dismissed).toBe(true);
  });

  it("przenosi wszystko z nowymi id i przepisanymi powiązaniami, potem czyści urządzenie", async () => {
    const { store, run } = await deviceWithData();
    const fake = consentingAccount();
    seedProfile(fake, ME, { display_name: "Konto", height_cm: null });
    // Konto ma już wagę z 2026-11-03 (np. z telefonu) — wpis z urządzenia na ten dzień jest pomijany.
    fake.rows("wellness_days").push({ id: "w0", created_at: "2026-11-01T00:00:00Z", user_id: ME, day: "2026-11-03", weight_kg: 69.9 });
    const progress: number[] = [];

    const result = await migrateDeviceToAccount(store, supabaseBackend(fake.client, ME), { onProgress: (done) => progress.push(done) });

    expect(result).toEqual({
      moved: { shoes: 1, races: 1, activities: 1, race_results: 1, foods: 1, recipes: 1, meals: 1, wellness_days: 1 },
      skipped: 1,
      keptOnDevice: [],
      heldForConsent: {},
    });
    expect(progress.at(-1)).toBe(9);

    const [shoe] = fake.rows("shoes");
    const [race] = fake.rows("races");
    const [activity] = fake.rows("activities");
    const [food] = fake.rows("foods");
    const [recipe] = fake.rows("recipes");
    expect(activity).toMatchObject({ user_id: ME, shoe_id: shoe!.id, catalog_unit_id: "c47a1000-0000-4000-8000-000000004531" });
    expect(activity!.id).not.toBe(run.id);
    expect(fake.rows("race_results")[0]).toMatchObject({ race_id: race!.id, official_time_s: 2400 });
    expect(food).toMatchObject({ owner_id: ME, source: "user" });
    expect(recipe!.ingredients).toEqual([{ food_id: food!.id, grams: 60 }]);
    expect(fake.rows("meals")[0]).toMatchObject({ food_id: food!.id, recipe_id: recipe!.id });
    expect(fake.rows("wellness_days").map((d) => [d.day, d.weight_kg])).toEqual([
      ["2026-11-03", 69.9],
      ["2026-11-02", 70.2],
    ]);
    // Profil konta ma pierwszeństwo; z urządzenia tylko puste pola.
    expect(fake.rows("profiles")[0]).toMatchObject({ display_name: "Konto", height_cm: 180, level: "B", birth_year: 1990 });

    expect(await store.getItem("wydolni:v1:shoes")).toBeNull();
    expect(await store.getItem("wydolni:v1:profiles")).toBeNull();
    expect(await store.getItem(`wydolni:migration:${ME}`)).toBeNull();
    expect(await store.getItem("wydolni:theme")).toBe("dark");
  });

  it("po przerwie wznawia bez duplikatów", async () => {
    const { store } = await deviceWithData();
    const fake = consentingAccount();
    seedProfile(fake, ME);
    const backend = supabaseBackend(fake.client, ME);
    fake.failNextInsert("race_results");

    await expect(migrateDeviceToAccount(store, backend)).rejects.toThrow(/connection lost/);
    expect(fake.rows("activities")).toHaveLength(1);
    expect(await store.getItem("wydolni:v1:activities")).not.toBeNull();

    await migrateDeviceToAccount(store, backend);
    expect(fake.rows("shoes")).toHaveLength(1);
    expect(fake.rows("activities")).toHaveLength(1);
    expect(fake.rows("race_results")).toHaveLength(1);
    expect(fake.rows("race_results")[0]!.race_id).toBe(fake.rows("races")[0]!.id);
  });

  it.each(["shoes", "races", "activities", "activity_streams", "race_results", "recipes", "meals", "wellness_days"])(
    "a row that arrived although its answer was lost is not sent twice: %s",
    async (table) => {
      const { store, run } = await deviceWithData();
      const { id: _id, ...second } = run;
      await deviceCollection<BaseRow>(store, "activities").insert({ ...second, title: "Drugi bieg tego dnia" });
      for (const activity of await deviceCollection<BaseRow>(store, "activities").exportAll())
        await deviceCollection<BaseRow>(store, "activity_streams").insert({ user_id: LOCAL_USER_ID, activity_id: activity.id, storage_bucket: "local", storage_path: `${LOCAL_USER_ID}/${activity.id}/stream.json`, format: "json", sample_count: 2 } as NewRow<BaseRow>);
      const fake = consentingAccount();
      seedProfile(fake, ME);
      const backend = supabaseBackend(fake.client, ME);
      fake.loseNextAnswer(table);

      await expect(migrateDeviceToAccount(store, backend)).rejects.toThrow(/fetch failed/);
      await migrateDeviceToAccount(store, backend);

      const expected = { shoes: 1, races: 1, activities: 2, activity_streams: 2, race_results: 1, foods: 1, recipes: 1, meals: 1, wellness_days: 2 };
      expect(Object.fromEntries(Object.keys(expected).map((name) => [name, fake.rows(name).length]))).toEqual(expected);
      // Links lead to the row that arrived, not to an empty place.
      expect(fake.rows("activities").every((a) => a.shoe_id === fake.rows("shoes")[0]!.id)).toBe(true);
      expect(new Set(fake.rows("activity_streams").map((s) => s.activity_id))).toEqual(new Set(fake.rows("activities").map((a) => a.id)));
      expect(fake.rows("race_results")[0]!.race_id).toBe(fake.rows("races")[0]!.id);
      expect(fake.rows("meals")[0]!.recipe_id).toBe(fake.rows("recipes")[0]!.id);
      expect(await store.getItem(`wydolni:migration-sending:${ME}`)).toBeNull();
    },
  );

  it("a row that never arrived is sent again, also next to a similar one already on the account", async () => {
    const { store, run } = await deviceWithData();
    const fake = consentingAccount();
    seedProfile(fake, ME);
    const backend = supabaseBackend(fake.client, ME);
    fake.rows("activities").push({ ...run, id: "a0", user_id: ME, distance_m: 9000 });
    fake.failNextInsert("activities");
    await expect(migrateDeviceToAccount(store, backend)).rejects.toThrow(/connection lost/);
    await migrateDeviceToAccount(store, backend);
    expect(fake.rows("activities").map((a) => a.distance_m)).toEqual([9000, 8000]);
  });

  it("puste urządzenie: nic do przeniesienia, migracja niczego nie psuje", async () => {
    const store = memoryStore();
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    const backend = supabaseBackend(fake.client, ME);
    expect((await pendingMigration(store, backend)).total).toBe(0);
    expect((await migrateDeviceToAccount(store, backend)).moved).toEqual({});
    expect(fake.rows("profiles")[0]!.id).toBe(ME);
    expect(LOCAL_USER_ID).not.toBe(ME);
  });

  it("bez zgód na koncie dane zdrowotne i żywieniowe zostają w urządzeniu", async () => {
    const { store } = await deviceWithData();
    const goals = createGoalsRepo(store);
    await goals.saveSimple({ kind: "weeklyKm", target: 40, startDate: "2026-11-02" });
    await goals.saveSimple({ kind: "sleep", target: 8, startDate: "2026-11-02" });
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    const backend = supabaseBackend(fake.client, ME);

    const pending = await pendingMigration(store, backend);
    expect(pending.counts).toEqual({ shoes: 1, races: 1, activities: 1, race_results: 1, goals: 1, profiles: 1 });
    expect(pending.heldForConsent).toEqual({ health_data: 3, nutrition_data: 3 });
    expect(heldCount(pending.heldForConsent)).toBe(6);

    const result = await migrateDeviceToAccount(store, backend);
    expect(result.moved).toEqual({ shoes: 1, races: 1, activities: 1, race_results: 1, goals: 1 });
    expect(result.heldForConsent).toEqual({ health_data: 3, nutrition_data: 3 });
    expect(fake.rows("wellness_days")).toHaveLength(0);
    expect(fake.rows("meals")).toHaveLength(0);
    expect(fake.rows("goals").map((g) => g.kind)).toEqual(["weekly_km"]);
    // W urządzeniu zostaje tylko to, co czeka na zgodę.
    expect(await store.getItem("wydolni:v1:shoes")).toBeNull();
    expect(JSON.parse((await store.getItem("wydolni:v1:wellness_days"))!)).toHaveLength(2);
    expect(JSON.parse((await store.getItem("wydolni:v1:goals"))!).map((g: { kind: string }) => g.kind)).toEqual(["sleep"]);

    // Po zgodzie zdrowotnej na koncie przechodzi waga i cel snu; żywienie dalej czeka.
    grantOnAccount(fake, "health_data");
    const again = await migrateDeviceToAccount(store, backend);
    expect(again.moved).toEqual({ wellness_days: 2, goals: 1 });
    expect(again.heldForConsent).toEqual({ nutrition_data: 3 });
    expect(await store.getItem("wydolni:v1:wellness_days")).toBeNull();
    expect(await store.getItem("wydolni:v1:meals")).not.toBeNull();
  });
});
