// Gathers the day's sessions and meals for the "eating around training" facts (shared by web and phone).
// Every rule and number comes from @wydolni/core; nothing here is stored, sent to AI or shown to other users.

import { hasKnownStartTime, warsawLocalTime } from "@wydolni/core/activity-model";
import { addDays, localDay } from "@wydolni/core/local-day";
import { type RecoverySession, type RecoveryWindow, recoveryWindows } from "@wydolni/core/recovery-meal";
import { type LastMealBefore, type PreSessionCarbs, lastMealBefore, preSessionCarbs } from "@wydolni/core/training-meals";
import type { ActivityRow } from "./activities";
import { createConsentsRepo } from "./consents";
import { type Meal, type MealType, createNutritionRepo } from "./nutrition";
import { type NutritionDayInput, RUN_SPORTS } from "./nutrition-day";
import type { KeyValueStore } from "./store";

export interface DaySession extends RecoverySession {
  sport: ActivityRow["sport"];
  startIso: string;
}

/** The day's activities with a duration and a real start time (a manual entry saved without a time is left out). */
export function daySessions(input: Pick<NutritionDayInput, "day" | "activities">): DaySession[] {
  return (input.activities ?? []).flatMap((a) => {
    if (a.local_date !== input.day || !a.duration_s || a.duration_s <= 0 || !hasKnownStartTime(a)) return [];
    const [h, m] = warsawLocalTime(a.started_at).split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return [];
    return [{ sport: a.sport, startIso: a.started_at, startMin: h! * 60 + m!, durationMin: a.duration_s / 60, distanceKm: a.distance_m ? a.distance_m / 1000 : null, rpe: a.rpe }];
  });
}

export interface TrainingMeals {
  /** long and hard sessions of the day with the time after them, for the timeline */
  windows: RecoveryWindow<DaySession>[];
  /** carbs before the day's latest long or hard session; null = nothing to say */
  preSession: (PreSessionCarbs & { session: DaySession }) | null;
}

export function trainingMealsForDay(
  input: Pick<NutritionDayInput, "day" | "activities">,
  meals: readonly Pick<Meal, "eaten_at" | "carbs_g">[],
  today: string = localDay(),
): TrainingMeals {
  if (input.day > today) return { windows: [], preSession: null };
  const sessions = daySessions(input);
  const windows = recoveryWindows(sessions);
  // The food before the latest block of sessions counts back from where the block starts, as on the timeline.
  const block = windows.at(-1);
  const first = block && sessions.find((s) => s.startMin === block.startMin);
  const latest = block && first ? { ...block.session, startMin: first.startMin, startIso: first.startIso } : undefined;
  const carbs = latest ? preSessionCarbs(input.day, meals, latest) : null;
  return { windows, preSession: latest && carbs ? { ...carbs, session: latest } : null };
}

/**
 * The user's own last timed meal before a run, for the run detail. Null for other sports, an unknown start time, no
 * timed meal in the hours before, or without the consent to nutrition data (nothing is read then).
 */
export async function loadLastMealBefore(store: KeyValueStore, activity: Pick<ActivityRow, "sport" | "source" | "started_at" | "local_date">): Promise<LastMealBefore<MealType> | null> {
  if (!RUN_SPORTS.has(activity.sport) || !hasKnownStartTime(activity)) return null;
  if (!(await createConsentsRepo(store).isGranted("nutrition_data"))) return null;
  const nutrition = createNutritionRepo(store);
  // A run soon after midnight follows meals logged for the previous day.
  const meals = await Promise.all([nutrition.mealsForDay(addDays(activity.local_date, -1)), nutrition.mealsForDay(activity.local_date)]);
  return lastMealBefore(meals.flat(), activity.started_at);
}
