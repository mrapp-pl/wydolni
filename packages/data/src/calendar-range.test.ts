import { describe, expect, it, vi } from "vitest";
import { addDays } from "@wydolni/core/local-day";
import { loadMonth } from "./nutrition-calendar-load";
import { createNutritionRepo } from "./nutrition";
import { createPlanRepo } from "./plan";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";
import { createWellnessRepo } from "./wellness";

// Speed with a long history: a month of the calendar and a week of the plan ask only for their own days.

const ME = "11111111-1111-4111-8111-111111111111";
const FIRST = "2021-12-23";
const DAYS = 1826;

/** An account with five years of daily entries; records how many rows of each table leave the "database". */
function fiveYears() {
  const fake = fakeSupabase({ userId: ME });
  for (let i = 0; i < DAYS; i++) {
    const day = addDays(FIRST, i);
    const base = { id: `r${String(i).padStart(4, "0")}`, created_at: `${day}T06:00:00Z`, updated_at: null, user_id: ME };
    fake.rows("wellness_days").push({ ...base, day, weight_kg: 70, sleep_minutes: 430 });
    fake.rows("meals").push({ ...base, day, meal_type: "lunch", name: "Obiad", kcal: 700, protein_g: 40, carbs_g: 80, fat_g: 20 });
    fake.rows("plan_days").push({ ...base, day, status: "planned", position: 0, title: "Bieg", planned_distance_m: 8000, race_id: null, catalog_unit_id: null });
    fake.rows("activities").push({ ...base, local_date: day, started_at: `${day}T06:00:00Z`, sport: "run", distance_m: 8000, duration_s: 2700 });
  }
  const fetched: Record<string, number> = {};
  const from = fake.client.from.bind(fake.client);
  vi.spyOn(fake.client, "from").mockImplementation(((table: string) => {
    const query = from(table as "meals") as unknown as PromiseLike<{ data: unknown }>;
    const then = query.then.bind(query);
    query.then = ((ok?: (r: { data: unknown }) => unknown, fail?: (e: unknown) => unknown) =>
      then((r: { data: unknown }) => {
        fetched[table] = (fetched[table] ?? 0) + (Array.isArray(r.data) ? r.data.length : 0);
        return ok ? ok(r) : r;
      }, fail)) as typeof query.then;
    return query;
  }) as unknown as typeof fake.client.from);
  return { store: withRemote(memoryStore(), supabaseRemote(fake.client)), fetched, fake };
}

describe("five years of history", () => {
  it("a calendar month fetches its own six weeks, not the whole account", async () => {
    const { store, fetched } = fiveYears();
    const month = await loadMonth({ store, nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store) }, "2026-12-01", true, "2026-12-10");
    const cells = month.weeks.flat();
    expect(cells.find((c) => c.date === "2026-12-09")).toMatchObject({ eatenKcal: 700, trained: true, weightKg: 70 });
    const last = addDays(FIRST, DAYS - 1);
    const inGrid = cells.filter((c) => c.date <= last).length;
    expect(fetched.meals).toBe(inGrid);
    expect(fetched.activities).toBe(inGrid);
    expect(fetched.plan_days).toBe(inGrid);
    // plus the 35 days of baseline before the grid
    expect(fetched.wellness_days).toBe(inGrid + 35);
  });

  it("with the strength module on, the journal gives only the strength workouts besides the visible days", async () => {
    const { store, fetched, fake } = fiveYears();
    for (const row of fake.rows("activities").filter((_, i) => i % 100 === 0)) row.sport = "strength"; // 19 of 1826
    const month = await loadMonth({ store, nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store) }, "2026-11-01", true, "2026-12-10", true);
    expect(fetched.activities).toBe(month.weeks.flat().length + 19);
  });

  it("a plan week fetches the week and moving a session checks only its day", async () => {
    const { store, fetched } = fiveYears();
    const plan = createPlanRepo(store);
    const rows = await plan.listRange("2026-12-07", "2026-12-13");
    await plan.executed("2026-12-07", "2026-12-13");
    expect(fetched).toMatchObject({ plan_days: 7, activities: 7 });
    await plan.applyPatches([{ row: rows[0]!, patch: { day: "2026-12-08" } }]);
    expect(fetched.plan_days).toBeLessThanOrEqual(8);
  });

  it("the runs of a plan week come with a week of margin, not with the whole journal", async () => {
    const { store, fetched } = fiveYears();
    expect(await createPlanRepo(store).runDates("2026-12-07", "2026-12-13")).toHaveLength(7);
    expect(fetched).toMatchObject({ plan_days: 7, activities: 21 });
  });
});
