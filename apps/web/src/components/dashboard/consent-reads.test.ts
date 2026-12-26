// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { createConsentsRepo } from "@wydolni/data/consents";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { type KeyValueStore, memoryStore } from "@wydolni/data/store";

const today = "2026-12-23";
const inner = memoryStore();
const log: string[] = [];
let holdConsents: Promise<void> | null = null;
const store: KeyValueStore = {
  ...inner,
  getItem: async (key) => {
    log.push(key);
    if (key.endsWith(":consents") && holdConsents) await holdConsents;
    return inner.getItem(key);
  },
};
vi.mock("@/lib/data", async (original) => ({ ...(await original<object>()), getStore: () => store }));

import { loadDashboard } from "./model";

const read = (name: string) => log.some((key) => key.endsWith(`:${name}`));

beforeEach(async () => {
  holdConsents = null;
  if ((await createNutritionRepo(store).mealsForDay(today)).length === 0) {
    await createNutritionRepo(store).addMeal({ day: today, meal_type: "lunch", name: "Obiad testowy", kcal: 700 });
    await createWellnessRepo(store).saveDay(today, { weight_kg: 70 });
  }
  log.length = 0;
});

it("reads no meal and wellness days without consent", async () => {
  const data = await loadDashboard(today);
  expect(data.goals.data.days).toEqual([]);
  for (const name of ["meals", "nutrition_settings", "nutrition_days", "wellness_days"]) expect([name, read(name)]).toEqual([name, false]);
});

it("with consent: the plan and journal do not wait for the consent answer, meals do", async () => {
  const consents = createConsentsRepo(store);
  for (const purpose of ["nutrition_data", "health_data"] as const) await consents.grant(purpose, { text: "Treść zgody", channel: "web" });
  log.length = 0;
  let answer = () => {};
  holdConsents = new Promise((resolve) => (answer = resolve));
  const loading = loadDashboard(today);
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(read("consents") && read("plan_days") && read("activities")).toBe(true);
  expect(read("meals")).toBe(false);
  answer();
  expect((await loading).goals.data.days).toMatchObject([{ day: today, weightKg: 70, intakeKcal: 700 }]);
});
