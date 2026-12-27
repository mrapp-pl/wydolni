// A coach with `plan_write` builds the athlete's running plan: add, change, move and delete one `plan_days` row.
// The workout itself (unit, amount, km of work, HR limit) comes from the same helper as the athlete's own editor
// (`workoutFields`), counted from the ATHLETE's level, result and zones.
//
// Boundaries (RLS and the `guard_plan_day_notes` trigger are the gate, checked again here):
//  - only the columns in `CoachPlanFields` ever leave the client: never `status`, the athlete's note or `race_id`;
//  - a change or delete goes through only when the row is still the version the coach saw (`updated_at`), still
//    `planned` and not a race day — all in one statement, so an athlete's edit in between is never overwritten;
//  - a day with the athlete's note cannot be deleted (the note would go with it; the coach cannot restore it).

import type { SupabaseClient } from "@supabase/supabase-js";
import { getUnit } from "@wydolni/core/catalog";
import { dropPlanPaces } from "@wydolni/core/plan-paces";
import { isFittedDay } from "@wydolni/core/plan-week";
import { COACH_DESCRIPTION_MAX_LENGTH, planSlot, sameWorkout, type WorkoutForm } from "@wydolni/core/workout-form";
import { editedWorkoutFields, workoutFormFields, workoutFormOfRow, type PlanDayRow, type WorkoutAthlete } from "./plan";
import { coachErrorResult } from "./strength-coach";
import type { WydolniClient } from "./supabase";

/** Everything a coach may set on a plan day besides the coach note (`setCoachNote`). */
export type CoachPlanFields = Pick<
  PlanDayRow,
  "day" | "position" | "phase" | "catalog_unit_id" | "title" | "description" | "planned_distance_m" | "planned_duration_s" | "intensity" | "hr_limit"
>;

const WRITABLE = [
  "day", "position", "phase", "catalog_unit_id", "title", "description", "planned_distance_m", "planned_duration_s", "intensity", "hr_limit",
] as const satisfies readonly (keyof CoachPlanFields)[];

/** `conflict` = the athlete (or another coach) changed, finished or removed the day meanwhile; nothing was saved. */
export type CoachPlanResult = { ok: true; id: string } | { ok: false; reason: "no_access" | "conflict" | "failed" };

/** The coach's form: workout, date and own description ("" = the catalog's description of the unit). */
export interface CoachWorkout {
  workout: WorkoutForm;
  day: string;
  description: string;
}

/** Plan day → the coach's form; generated text is left out, so choosing another unit brings its own description. */
export function coachWorkoutOf(row: PlanDayRow): CoachWorkout {
  const workout = workoutFormOfRow(row);
  const own = row.description !== null && !isFittedDay(row.intensity) && row.description !== getUnit(workout.unit)?.description;
  return { workout, day: row.day, description: own ? row.description! : "" };
}

/**
 * Columns to save for the coach's form: all of them for a new workout (`row` null), only the changed ones for an
 * existing day (empty object = nothing to save). null = the amount cannot be read.
 */
export function coachWorkoutPatch(
  form: CoachWorkout,
  row: PlanDayRow | null,
  days: readonly PlanDayRow[],
  athlete: WorkoutAthlete,
  timeTitle: (seconds: number) => string,
): Partial<CoachPlanFields> | null {
  const { workout } = form;
  const patch: Partial<CoachPlanFields> = {};
  if (row === null || !sameWorkout(workout, workoutFormOfRow(row))) {
    const fields = row === null ? workoutFormFields(workout, athlete, timeTitle) : editedWorkoutFields(workout, row, athlete, timeTitle);
    if (!fields) return null;
    Object.assign(patch, fields);
  }
  const before = row ? coachWorkoutOf(row) : null;
  const own = form.description.trim().slice(0, COACH_DESCRIPTION_MAX_LENGTH);
  if (own !== "") {
    if (own !== row?.description) patch.description = own;
    else delete patch.description;
    // A day of a level-based plan is read from its generated text; with the coach's words it is no longer such a day,
    // so its paces and its name ("4×1 km") go and the words are shown to the athlete.
    if (row && patch.intensity === undefined && isFittedDay(row.intensity)) Object.assign(patch, { title: null, intensity: dropPlanPaces(row.intensity) });
  } else if (before && before.description !== "") {
    patch.description = getUnit(workout.unit)?.description ?? null;
  }
  if (row === null) Object.assign(patch, { day: form.day, ...planSlot(days, form.day) });
  else if (form.day !== row.day) Object.assign(patch, { day: form.day, position: planSlot(days, form.day, row.id).position });
  return patch;
}

/**
 * Columns of copies of existing sessions, each on its new day: the workout with its description, without anything that
 * belongs to the old day (status, notes, race). Several copies on one day keep their order.
 */
export function coachPlanCopies(copies: readonly { source: PlanDayRow; day: string }[], days: readonly PlanDayRow[]): Partial<CoachPlanFields>[] {
  const placed: Pick<PlanDayRow, "id" | "day" | "position" | "phase">[] = [...days];
  return copies.map(({ source, day }, i) => {
    const { catalog_unit_id, title, description, planned_distance_m, planned_duration_s, intensity, hr_limit } = source;
    const slot = planSlot(placed, day);
    placed.push({ id: `copy-${i}`, day, ...slot });
    return { day, ...slot, catalog_unit_id, title, description, planned_distance_m, planned_duration_s, intensity, hr_limit };
  });
}

/**
 * Columns of one copied session after the coach looked at it in the form: everything of the source (its title, km of
 * work and saved paces too), except what was changed in the form. null = the amount cannot be read.
 */
export function coachCopyFields(
  form: CoachWorkout,
  source: PlanDayRow,
  days: readonly PlanDayRow[],
  athlete: WorkoutAthlete,
  timeTitle: (seconds: number) => string,
): Partial<CoachPlanFields> | null {
  const changed = coachWorkoutPatch({ ...form, day: source.day }, source, days, athlete, timeTitle);
  return changed && { ...coachPlanCopies([{ source, day: form.day }], days)[0], ...changed };
}

const pick = (fields: Partial<CoachPlanFields>): Record<string, unknown> =>
  Object.fromEntries(WRITABLE.filter((key) => fields[key] !== undefined).map((key) => [key, fields[key]]));

type Seen = Pick<PlanDayRow, "id" | "updated_at">;
const conflict = { ok: false, reason: "conflict" } as const;

/** Adds a planned workout to the athlete's plan. */
export async function addCoachPlanDay(client: WydolniClient, athleteId: string, fields: Partial<CoachPlanFields>): Promise<CoachPlanResult> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db.from("plan_days").insert({ ...pick(fields), user_id: athleteId }).select("id").single();
  if (error) return coachErrorResult(error);
  return { ok: true, id: (data as { id: string }).id };
}

/** Adds several planned workouts in one statement: either all of them are in the plan or none. */
export async function addCoachPlanDays(
  client: WydolniClient,
  athleteId: string,
  fields: readonly Partial<CoachPlanFields>[],
): Promise<{ ok: true; ids: string[] } | Extract<CoachPlanResult, { ok: false }>> {
  if (fields.length === 0) return { ok: true, ids: [] };
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db.from("plan_days").insert(fields.map((f) => ({ ...pick(f), user_id: athleteId }))).select("id");
  if (error) return coachErrorResult(error);
  return { ok: true, ids: (data as { id: string }[]).map((r) => r.id) };
}

/** Changes or moves a planned workout, only if it is still the version the coach saw. */
export async function updateCoachPlanDay(client: WydolniClient, athleteId: string, seen: Seen, fields: Partial<CoachPlanFields>): Promise<CoachPlanResult> {
  const values = pick(fields);
  if (Object.keys(values).length === 0) return { ok: true, id: seen.id };
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("plan_days")
    .update(values)
    .eq("id", seen.id)
    .eq("user_id", athleteId)
    .eq("updated_at", seen.updated_at)
    .eq("status", "planned")
    .is("race_id", null)
    .select("id")
    .maybeSingle();
  if (error) return coachErrorResult(error);
  return data ? { ok: true, id: seen.id } : conflict;
}

/** Deletes a planned workout, only if it is still the version the coach saw and has no note from the athlete. */
export async function removeCoachPlanDay(client: WydolniClient, athleteId: string, seen: Seen): Promise<CoachPlanResult> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("plan_days")
    .delete()
    .eq("id", seen.id)
    .eq("user_id", athleteId)
    .eq("updated_at", seen.updated_at)
    .eq("status", "planned")
    .is("race_id", null)
    .is("athlete_note", null)
    .select("id")
    .maybeSingle();
  if (error) return coachErrorResult(error);
  return data ? { ok: true, id: seen.id } : conflict;
}
