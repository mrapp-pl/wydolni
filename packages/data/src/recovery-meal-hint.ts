// "Did I eat for recovery?" note on the nutrition day (shared by web and phone).
// Gathers the day's sessions and meals; every number and rule comes from @wydolni/core.

import { warsawLocalTime } from "@wydolni/core/activity-model";
import { mealTimeOnDay } from "@wydolni/core/eating-window";
import { localDay } from "@wydolni/core/local-day";
import { type RecoveryMealNote, type RecoverySession, recoveryMealCheck } from "@wydolni/core/recovery-meal";
import type { NutritionDayInput, ResolvedNutritionDay } from "./nutrition-day";

interface TimedMeal {
  /** when the meal was eaten (#2199); null/absent = no time typed */
  eaten_at?: string | null;
  created_at: string;
  carbs_g?: number | null;
  protein_g?: number | null;
}

/** minutes since local (Warsaw) midnight, null for an unreadable time */
function minutesOf(iso: string): number | null {
  const [h, m] = warsawLocalTime(iso).split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? (h as number) * 60 + (m as number) : null;
}

/**
 * Note for the viewed day, or null. A meal's time is its eating time (`eaten_at`, #2199), else the moment it was saved
 * when that was on the same day (shared rule `mealTimeOnDay`). Today, meals without a usable time are skipped. Another
 * day shows the note only when every meal of that day has a time, so back-filled days without times show nothing
 * rather than a false "not enough". No body weight, no long/hard session or no meal after it → null.
 */
export function recoveryMealForDay(
  input: NutritionDayInput,
  resolved: ResolvedNutritionDay,
  meals: readonly TimedMeal[],
  today: string = localDay(),
): RecoveryMealNote | null {
  if (meals.length === 0 || input.day > today) return null;
  const times = meals.map((m) => mealTimeOnDay(input.day, { eaten_at: m.eaten_at ?? null, created_at: m.created_at }));
  if (input.day !== today && times.some((x) => x === null)) return null;
  const sessions: RecoverySession[] = [];
  for (const a of input.activities ?? []) {
    if (a.local_date !== input.day || !a.duration_s || a.duration_s <= 0) continue;
    const startMin = minutesOf(a.started_at);
    if (startMin === null) continue;
    sessions.push({ startMin, durationMin: a.duration_s / 60, distanceKm: a.distance_m ? a.distance_m / 1000 : null, rpe: a.rpe });
  }
  if (sessions.length === 0) return null;
  const timed = meals.flatMap((m, i) => {
    const at = times[i];
    return at ? [{ atMin: at.minutes, carbsG: m.carbs_g ?? null, proteinG: m.protein_g ?? null }] : [];
  });
  return recoveryMealCheck({ bodyWeightKg: resolved.weightKg, sessions, meals: timed });
}
