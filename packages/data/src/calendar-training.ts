// Training facts for one calendar day: any logged activity (not only runs) or a done plan day counts as trained,
// any non-skipped plan day with a title, unit or distance counts as planned. Marker only — kcal targets stay in resolveNutritionDay.

import type { DaySessionFact } from "@wydolni/core/nutrition-calendar";
import { trainingKindOf } from "@wydolni/core/week-time";
import type { Tables } from "@wydolni/db";

export interface CalendarTrainingFacts {
  trained: boolean;
  trainingPlanned: boolean;
  /** the same facts per kind of training; empty on a day without any */
  sessions: DaySessionFact[];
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

/** Is the plan day trained? "changed" means done in another form, as in the plan and on Today. */
export const planDayDone = (status: Tables<"plan_days">["status"]): boolean => status === "done" || status === "changed";

export function calendarTrainingFacts(
  day: string,
  activities: readonly ActivityLite[] | null,
  planDays: readonly PlanDayLite[] | null,
  strength: readonly StrengthDayLite[] = [],
): CalendarTrainingFacts {
  const plan = (planDays ?? []).filter((p) => p.day === day);
  const strengthToday = strength.filter((x) => x.day === day);
  // `plan_days` is the running plan; planned strength sessions come from the strength module.
  const sessions: DaySessionFact[] = [
    ...(activities ?? []).filter((a) => a.local_date === day).map((a) => ({ kind: trainingKindOf(a.sport), planned: false, done: true })),
    ...plan
      .map((p) => ({
        kind: "run" as const,
        planned: p.status !== "skipped" && ((p.planned_distance_m ?? 0) > 0 || (p.title ?? "").trim() !== "" || p.catalog_unit_id != null),
        done: planDayDone(p.status),
      }))
      .filter((s) => s.planned || s.done),
    ...strengthToday.map((x) => ({ kind: "strength" as const, planned: true, done: x.done })),
  ];
  const trained = sessions.some((s) => s.done);
  const trainingPlanned = sessions.some((s) => s.planned);
  const planned = plan.filter((p) => p.status !== "skipped");
  const plannedTitle = planned.map((p) => (p.title ?? "").trim()).find((x) => x !== "") ?? null;
  const plannedDistanceM = planned.map((p) => p.planned_distance_m ?? 0).find((m) => m > 0) ?? null;
  return { trained, trainingPlanned, sessions, plannedTitle, plannedDistanceM };
}
