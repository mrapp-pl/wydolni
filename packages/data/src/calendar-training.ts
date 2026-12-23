// Training facts for one calendar day: any logged activity (not only runs) or a done plan day counts as trained,
// any non-skipped plan day with a title, unit or distance counts as planned. Marker only — kcal targets stay in resolveNutritionDay.

import type { Tables } from "@wydolni/db";
import { createActivitiesRepo } from "./activities";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";
import { strengthCalendarDays } from "./strength-calendar";

export interface CalendarTrainingFacts {
  trained: boolean;
  trainingPlanned: boolean;
  /** headline of the first planned (non-skipped) plan day with a title, else null */
  plannedTitle: string | null;
  /** distance of the first planned plan day that has one, else null */
  plannedDistanceM: number | null;
}

type ActivityLite = Pick<Tables<"activities">, "local_date" | "sport">;
type PlanDayLite = Pick<Tables<"plan_days">, "day" | "status" | "planned_distance_m" | "title" | "catalog_unit_id">;

/** A dated strength session (see `strengthCalendarDays`): it counts as planned, and as trained once complete. */
export interface StrengthDayLite {
  day: string;
  done: boolean;
}

export function calendarTrainingFacts(
  day: string,
  activities: readonly ActivityLite[] | null,
  planDays: readonly PlanDayLite[] | null,
  strength: readonly StrengthDayLite[] = [],
): CalendarTrainingFacts {
  const plan = (planDays ?? []).filter((p) => p.day === day);
  const strengthToday = strength.filter((x) => x.day === day);
  const trained = (activities ?? []).some((a) => a.local_date === day) || plan.some((p) => p.status === "done") || strengthToday.some((x) => x.done);
  const trainingPlanned =
    plan.some((p) => p.status !== "skipped" && ((p.planned_distance_m ?? 0) > 0 || (p.title ?? "").trim() !== "" || p.catalog_unit_id != null)) ||
    strengthToday.length > 0;
  const planned = plan.filter((p) => p.status !== "skipped");
  const plannedTitle = planned.map((p) => (p.title ?? "").trim()).find((x) => x !== "") ?? null;
  const plannedDistanceM = planned.map((p) => p.planned_distance_m ?? 0).find((m) => m > 0) ?? null;
  return { trained, trainingPlanned, plannedTitle, plannedDistanceM };
}

/**
 * Dates in [from, to] with a finished training of any kind (journal entry or a complete strength session) — what the
 * food calendar marks as "trained", for week views that otherwise know only running kilometres.
 */
export async function trainedDates(store: KeyValueStore, from: string, to: string): Promise<string[]> {
  const [activities, strength] = await Promise.all([
    createActivitiesRepo(store).activities.listBetween("local_date", from, to, (a) => a.user_id === LOCAL_USER_ID),
    strengthCalendarDays(store, from, to).catch(() => []),
  ]);
  return [...new Set([...activities.map((a) => a.local_date), ...strength.filter((s) => s.done).map((s) => s.day)])].sort();
}
