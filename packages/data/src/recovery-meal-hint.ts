// "Did I eat for recovery?" note on the nutrition day (shared by web and phone).
// Gathers the day's sessions and meals; every number and rule comes from @wydolni/core.

import { warsawLocalTime } from "@wydolni/core/activity-model";
import { localDay } from "@wydolni/core/local-day";
import { type RecoveryMealNote, type RecoverySession, recoveryMealCheck } from "@wydolni/core/recovery-meal";
import type { NutritionDayInput, ResolvedNutritionDay } from "./nutrition-day";

interface TimedMeal {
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
 * Note for the viewed day, or null. Meals carry no eaten-at time, so the moment they were logged is used; that is only
 * meaningful for today, so other days show nothing. No body weight, no long/hard session or no meal after it → null.
 */
export function recoveryMealForDay(
  input: NutritionDayInput,
  resolved: ResolvedNutritionDay,
  meals: readonly TimedMeal[],
  today: string = localDay(),
): RecoveryMealNote | null {
  if (input.day !== today || meals.length === 0) return null;
  const sessions: RecoverySession[] = [];
  for (const a of input.activities ?? []) {
    if (a.local_date !== input.day || !a.duration_s || a.duration_s <= 0) continue;
    const startMin = minutesOf(a.started_at);
    if (startMin === null) continue;
    sessions.push({ startMin, durationMin: a.duration_s / 60, distanceKm: a.distance_m ? a.distance_m / 1000 : null, rpe: a.rpe });
  }
  if (sessions.length === 0) return null;
  const timed = meals.flatMap((m) => {
    const atMin = minutesOf(m.created_at);
    return atMin === null ? [] : [{ atMin, carbsG: m.carbs_g ?? null, proteinG: m.protein_g ?? null }];
  });
  return recoveryMealCheck({ bodyWeightKg: resolved.weightKg, sessions, meals: timed });
}
