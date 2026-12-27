// One workout of the running plan edited by hand: the form (catalog unit + distance or time), shared by the athlete's
// own editor and by a coach with `plan_write`, and what a coach may do with a given day. Pure functions, no I/O;
// the database (RLS, triggers) is the real gate, this only keeps the screens honest.

import { addDays, isIsoDate, startOfWeek } from "./calendar";
import { CATALOG, getUnit } from "./catalog";
import { parseDecimalInRange } from "./calculators";
import { formatKm } from "./plan-week";

export type AmountKind = "km" | "min";

/** Form values as typed. `unit` is a catalog code; "" = the workout has none (e.g. run-walk) and keeps its name. */
export interface WorkoutForm {
  unit: string;
  kind: AmountKind;
  amount: string;
}

/** Longest workout the form takes: 100 km or 24 hours. */
export const WORKOUT_FORM_LIMITS = { km: 100, min: 24 * 60 } as const;

/** Plan day → form values. A day with a distance is edited in km, a day with time only in minutes. */
export function workoutFormOf(day: { unit: string | null; km: number; durationS: number | null }): WorkoutForm {
  const unit = day.unit ?? "";
  if (day.km > 0) return { unit, kind: "km", amount: formatKm(day.km) };
  if ((day.durationS ?? 0) > 0) return { unit, kind: "min", amount: String(Math.max(1, Math.round(day.durationS! / 60))) };
  return { unit, kind: "km", amount: "" };
}

/** Typed amount → km or seconds; null = not a number above zero within the limits (minutes: whole). */
export function readWorkoutAmount(form: Pick<WorkoutForm, "kind" | "amount">): { km: number } | { durationS: number } | null {
  const value = parseDecimalInRange(form.amount, 0, WORKOUT_FORM_LIMITS[form.kind]);
  if (value === null || value <= 0) return null;
  if (form.kind === "km") return { km: value };
  return Number.isInteger(value) ? { durationS: value * 60 } : null;
}

/** Same unit and amount? Compared as shown, so 14.25 km displayed as "14,3" is not a change when nobody touched it. */
export function sameWorkout(a: WorkoutForm, b: WorkoutForm): boolean {
  return a.unit === b.unit && a.kind === b.kind && a.amount.trim().replace(".", ",") === b.amount.trim().replace(".", ",");
}

/** Unit for a code typed on the keyboard: "e1" is E1, not E10; an unfinished code takes the first unit that starts with it. */
export function unitForTyped(typed: string): string | null {
  const code = typed.toUpperCase();
  if (code === "") return null;
  return getUnit(code)?.code ?? CATALOG.find((u) => u.code.startsWith(code))?.code ?? null;
}

// --- coach -------------------------------------------------------------------------------------

export interface CoachPlanDay {
  status: "planned" | "done" | "changed" | "skipped";
  /** Race day added from the athlete's race list. */
  race: boolean;
  athleteNote: string | null;
  /** A past day with a run in the journal: it happened, even if the athlete has not marked the plan day. */
  ran?: boolean;
}

/**
 * Why a coach cannot change the workout of a day: `race` (belongs to the athlete's race list) or `finished` (the
 * athlete marked it done, changed or skipped, or ran that day: rewriting it would falsify what they did). null = free to edit.
 */
export function coachEditLock(day: CoachPlanDay): "race" | "finished" | null {
  if (day.race) return "race";
  return day.status === "planned" && !day.ran ? null : "finished";
}

/** As `coachEditLock`, plus `note`: deleting the day would delete the athlete's own note with it. */
export function coachRemoveLock(day: CoachPlanDay): "race" | "finished" | "note" | null {
  return coachEditLock(day) ?? (day.athleteNote === null ? null : "note");
}

/** Longest own description of a workout (same limit as the coach note). */
export const COACH_DESCRIPTION_MAX_LENGTH = 2000;

/** How far ahead a coach can plan (guards against a mistyped year). */
export const COACH_PLAN_MAX_DAYS_AHEAD = 366;

/** Date chosen by a coach: from today on; a day that keeps its own date (`current`) is always fine. */
export function coachDayError(day: string, today: string, current?: string): "invalid" | "past" | "far" | null {
  if (!isIsoDate(day)) return "invalid";
  if (day === current) return null;
  if (day < today) return "past";
  return day > addDays(today, COACH_PLAN_MAX_DAYS_AHEAD) ? "far" : null;
}

/** Where a workout lands on `day`: after the workouts already there, in the training phase of that week. */
export function planSlot<P extends string>(
  days: readonly { id: string; day: string; position: number; phase: P | null }[],
  day: string,
  movingId?: string,
): { position: number; phase: P | null } {
  const others = days.filter((d) => d.id !== movingId);
  const monday = startOfWeek(day);
  return {
    position: Math.max(-1, ...others.filter((d) => d.day === day).map((d) => d.position)) + 1,
    phase: others.find((d) => d.phase !== null && startOfWeek(d.day) === monday)?.phase ?? null,
  };
}
