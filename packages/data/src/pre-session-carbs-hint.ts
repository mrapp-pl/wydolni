// "Carbs before the hard session" line on the nutrition day (#2193), shared by web and phone. Gathers the day's logged
// sessions (start time in Warsaw time) and meals; every number comes from @wydolni/core.
// Meal times: `eaten_at` when set, otherwise the moment the meal was logged (`created_at`) — the same convention as the
// recovery-meal line, and like it only meaningful for today, so other days show nothing.
import { warsawLocalDate, warsawLocalTime } from "@wydolni/core/activity-model";
import { localDay } from "@wydolni/core/local-day";
import { type PreSessionCarbs, preSessionCarbs } from "@wydolni/core/pre-session-carbs";
import type { RecoverySession } from "@wydolni/core/recovery-meal";
import type { NutritionDayInput } from "./nutrition-day";

function minutesOf(iso: string): number | null {
  const [h, m] = warsawLocalTime(iso).split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? (h as number) * 60 + (m as number) : null;
}

/** The line's numbers for today, or null (another day, or no long/hard session with a start time). */
export function preSessionCarbsForDay(
  input: Pick<NutritionDayInput, "day" | "activities">,
  meals: readonly { eaten_at?: string | null; created_at?: string | null; carbs_g?: number | null }[],
  today: string = localDay(),
): PreSessionCarbs | null {
  if (input.day !== today) return null;
  const sessions: RecoverySession[] = [];
  for (const a of input.activities ?? []) {
    if (a.local_date !== input.day || !a.duration_s || a.duration_s <= 0 || !a.started_at) continue;
    const startMin = minutesOf(a.started_at);
    if (startMin === null) continue;
    sessions.push({ startMin, durationMin: a.duration_s / 60, distanceKm: a.distance_m ? a.distance_m / 1000 : null, rpe: a.rpe });
  }
  if (sessions.length === 0) return null;
  const timed = meals.map((m) => {
    const at = m.eaten_at ?? m.created_at ?? null;
    // a time on another local day (meal moved or logged late) is not a time on this day
    return { atMin: at && warsawLocalDate(at) === input.day ? minutesOf(at) : null, carbsG: m.carbs_g ?? null };
  });
  return preSessionCarbs(sessions, timed);
}
