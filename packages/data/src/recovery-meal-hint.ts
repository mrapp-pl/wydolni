// "Did I eat for recovery?" note on the nutrition day (shared by web and phone).
// Gathers the day's sessions and meals; every number and rule comes from @wydolni/core.

import { mealMinutesOnDay, mealTimeOnDay } from "@wydolni/core/eating-window";
import { localDay } from "@wydolni/core/local-day";
import { type RecoveryMealNote, recoveryMealCheck } from "@wydolni/core/recovery-meal";
import type { NutritionDayInput, ResolvedNutritionDay } from "./nutrition-day";
import { daySessions } from "./training-meals";

interface TimedMeal {
  created_at: string;
  /** when the meal was eaten (ISO UTC), set from the meal time field (#2199); null = unknown */
  eaten_at?: string | null;
  carbs_g?: number | null;
  protein_g?: number | null;
}

/**
 * Note for the viewed day, or null. A meal counts at its eating time when it has one (`mealTimeOnDay`, #2202). Today a
 * meal without one counts at the moment it was logged; on a past day a meal without an eating time is ignored, so past
 * days without times show nothing. No body weight, no long/hard session or no meal after it → null.
 */
export function recoveryMealForDay(
  input: NutritionDayInput,
  resolved: ResolvedNutritionDay,
  meals: readonly TimedMeal[],
  today: string = localDay(),
): RecoveryMealNote | null {
  if (input.day > today || meals.length === 0) return null;
  const sessions = daySessions(input);
  if (sessions.length === 0) return null;
  const timed = meals.flatMap((m) => {
    const atMin = input.day === today ? (mealTimeOnDay(input.day, { eaten_at: m.eaten_at ?? null, created_at: m.created_at })?.minutes ?? null) : mealMinutesOnDay(input.day, m.eaten_at ?? null);
    return atMin === null ? [] : [{ atMin, carbsG: m.carbs_g ?? null, proteinG: m.protein_g ?? null }];
  });
  return recoveryMealCheck({ bodyWeightKg: resolved.weightKg, sessions, meals: timed });
}
