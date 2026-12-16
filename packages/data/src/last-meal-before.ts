// Loader for "time since the last meal before a run" (#2207): the user's own meals of the run's Warsaw day and the day
// before (a dinner before an early-morning run), handed to core `lastMealBefore`. Only meals with `eaten_at` count.
// Reads the user's own meals only — never another user's and nothing goes to AI.

import { warsawLocalDate } from "@wydolni/core/activity-model";
import { addDays } from "@wydolni/core/calendar";
import { lastMealBefore, type LastMealBefore } from "@wydolni/core/last-meal-before";
import { createNutritionRepo } from "./nutrition";
import type { KeyValueStore } from "./store";

export async function lastMealBeforeRun(store: KeyValueStore, startIso: string): Promise<LastMealBefore | null> {
  if (!Number.isFinite(Date.parse(startIso))) return null;
  const repo = createNutritionRepo(store);
  const day = warsawLocalDate(startIso);
  const [before, same] = await Promise.all([repo.mealsForDay(addDays(day, -1)), repo.mealsForDay(day)]);
  return lastMealBefore(
    [...before, ...same].map((m) => ({ eatenAt: m.eaten_at, mealType: m.meal_type, kcal: m.kcal })),
    startIso,
  );
}
