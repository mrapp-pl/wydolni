import type { Page } from "@playwright/test";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { memoryStore } from "@wydolni/data";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createConsentsRepo } from "@wydolni/data/consents";
import { createGoalsRepo } from "@wydolni/data/goals";
import { createHabitsRepo } from "@wydolni/data/habits";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { createPlanRepo, type PlanDayInput } from "@wydolni/data/plan";
import { createProfileRepo } from "@wydolni/data/profile";
import { createWellnessRepo } from "@wydolni/data/wellness";

// Seeded local-mode panel for screenshots and measurements (#1145, decision 73).
// A fresh browser shows the first-run card on /app, which hid every "with data" layout from the screenshot set.
// This builds a realistic three-week history with the real data-layer repos on an in-memory store and copies the
// resulting keys into the test browser's localStorage before the page loads. Invented sample values only: no account,
// no secrets, no real person's data, nothing leaves the test browser.

const KM = 1000;

/** Sample plan: easy, quality and long runs around today, so Today, the week strip and adherence all have rows. */
function planDays(today: string): PlanDayInput[] {
  const rows: PlanDayInput[] = [];
  for (let offset = -14; offset <= 13; offset++) {
    const day = addDays(today, offset);
    const slot = ((offset % 7) + 7) % 7;
    if (slot === 0) rows.push({ day, unit: "E1", title: "Bieg spokojny", distanceKm: 8, durationS: 48 * 60, phase: "B" });
    if (slot === 2) rows.push({ day, unit: "P1", title: "Bieg progowy", distanceKm: 10, durationS: 52 * 60, phase: "B" });
    if (slot === 4) rows.push({ day, unit: "E4", title: "Trucht regeneracyjny", distanceKm: 6, durationS: 36 * 60, phase: "B" });
    if (slot === 6) rows.push({ day, unit: "D1", title: "Wybieganie", distanceKm: 16, durationS: 100 * 60, phase: "B" });
  }
  return rows;
}

/** localStorage entries of a panel with three weeks of sample data, keyed as the web app stores them. */
export async function buildPanelSeed(today: string = todayLocal()): Promise<Record<string, string>> {
  const store = memoryStore();

  await createProfileRepo(store).save({
    displayName: "Ola",
    birthYear: 1990,
    level: "B",
    heightCm: 168,
    ageConfirmed: true,
    userType: "both",
    startGoal: null,
    modules: ["running", "nutrition"],
  });

  const consents = createConsentsRepo(store);
  for (const purpose of ["health_data", "nutrition_data"] as const) {
    await consents.grant(purpose, { text: `e2e sample consent: ${purpose}`, channel: "web" });
  }

  await createPlanRepo(store).replacePlanned(addDays(today, -14), addDays(today, 13), planDays(today));

  // Runs done on most planned days of the last two weeks (one missed, to show the adherence state).
  const activities = createActivitiesRepo(store);
  for (let offset = -14; offset < 0; offset++) {
    const slot = ((offset % 7) + 7) % 7;
    if (offset === -5 || ![0, 2, 4, 6].includes(slot)) continue;
    const km = slot === 6 ? 15.6 : slot === 2 ? 10.2 : slot === 0 ? 8.1 : 6.0;
    const day = addDays(today, offset);
    await activities.addManual({
      started_at: `${day}T06:30:00.000Z`,
      local_date: day,
      sport: "run",
      title: slot === 2 ? "Tempo nad rzeką" : "Bieg",
      duration_s: Math.round(km * 330),
      distance_m: Math.round(km * KM),
      avg_hr: slot === 2 ? 158 : 142,
      rpe: slot === 2 ? 7 : 4,
    });
  }

  const wellness = createWellnessRepo(store);
  for (let offset = -20; offset <= 0; offset++) {
    const day = addDays(today, offset);
    await wellness.saveDay(day, {
      weight_kg: Math.round((66.4 - offset * -0.03 + (offset % 3) * 0.1) * 10) / 10,
      sleep_minutes: 420 + ((offset * 17) % 50),
      resting_hr: 52 + (offset % 3),
      hrv_ms: 62 + (offset % 5),
      steps: 7000 + ((offset * 913) % 4000),
    });
  }

  const nutrition = createNutritionRepo(store);
  for (const offset of [-2, -1, 0]) {
    const day = addDays(today, offset);
    await nutrition.addMeal({ day, meal_type: "breakfast", name: "Owsianka z bananem", grams: 350, kcal: 480, protein_g: 16, carbs_g: 82, fat_g: 10 });
    await nutrition.addMeal({ day, meal_type: "lunch", name: "Kurczak, ryż i warzywa", grams: 450, kcal: 640, protein_g: 45, carbs_g: 78, fat_g: 14 });
    if (offset < 0) await nutrition.addMeal({ day, meal_type: "dinner", name: "Kanapki z twarożkiem", grams: 280, kcal: 520, protein_g: 28, carbs_g: 60, fat_g: 16 });
    await nutrition.addWater(day, offset === 0 ? 1000 : 2000);
  }

  const goals = createGoalsRepo(store);
  await goals.saveSimple({ kind: "steps", target: 8000, startDate: addDays(today, -20) });
  await goals.saveSimple({ kind: "sleep", target: 7.5, startDate: addDays(today, -20) });

  const habits = createHabitsRepo(store);
  const stretch = await habits.add({ name: "Rozciąganie", kind: "stretching" });
  for (const offset of [-3, -2, -1]) await habits.setChecked(stretch.id, addDays(today, offset), true);

  const out: Record<string, string> = {};
  for (const key of (await store.getAllKeys?.()) ?? []) {
    const value = await store.getItem(key);
    if (value !== null) out[key] = value;
  }
  // The first-run card stays away, as for anyone who has already used the panel.
  out["wydolni.firstRun.dismissed"] = "1";
  return out;
}

/** Writes the seed into localStorage before any page script runs (every navigation in this page's context). */
export async function seedPanel(page: Page, today?: string): Promise<void> {
  const seed = await buildPanelSeed(today);
  await page.addInitScript((entries: Record<string, string>) => {
    // Only once per context: later navigations must keep what the test itself saved.
    if (window.localStorage.getItem("wydolni.e2e.seeded")) return;
    for (const [key, value] of Object.entries(entries)) window.localStorage.setItem(key, value);
    window.localStorage.setItem("wydolni.e2e.seeded", "1");
  }, seed);
}
