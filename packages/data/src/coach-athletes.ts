// Coach side of an athlete's account: the list of linked athletes (every active link, any permission), a read-only
// store over one athlete's rows for the existing repositories, and the coach note on a plan day.
//
// Boundaries (the same as RLS, checked again here):
//  - every query is scoped to the athlete (`user_id` / `id` = athleteId); RLS decides what the coach really gets
//    (no link or a missing permission = no rows); Strava rows never reach a coach (RLS hides them);
//  - the athlete store is read-only and covers only tables a coach permission can open — any other collection
//    (goals, habits, foods, AI…) is an empty in-memory one, so nothing of the coach's own device data leaks in;
//  - the store has no consents: a coach never reads or writes the athlete's consents (fail-closed);
//  - the only write here is `plan_days.coach_note` (the database trigger refuses any athlete note change by the
//    coach); workouts of the running plan are written by `coach-plan.ts`.

import type { SupabaseClient } from "@supabase/supabase-js";
import { parseCoachPermissions, type CoachPermission } from "@wydolni/core/coach-hub";
import { inDays, textOf, type BaseRow, type Collection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { CollectionBackend } from "./remote";
import { withRemote } from "./remote";
import { memoryStore, type KeyValueStore } from "./store";
import { coachErrorResult, invitedAthleteEmail, type CoachResult } from "./strength-coach";
import { supabaseCollection, type AccountTable, type WydolniClient } from "./supabase";

export interface CoachAthleteLink {
  linkId: string;
  athleteId: string;
  /** Name from the athlete's profile (visible through `is_linked_with`); empty when missing. */
  displayName: string;
  /** Address from the coach's own invitation; empty when the athlete sent the invitation. */
  email: string;
  /** What the athlete shared (known values only). */
  permissions: CoachPermission[];
}

/** Active links of the signed-in coach with any permission, sorted by what the coach reads (name, else address). No links (or no access) = empty list. */
export async function listCoachAthletes(client: WydolniClient, coachId: string): Promise<CoachResult<CoachAthleteLink[]>> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db.from("coach_links").select("id, athlete_id, permissions, direction, invited_email").eq("coach_id", coachId).eq("status", "active");
  if (error) return coachErrorResult(error);
  const links = (data ?? []) as { id: string; athlete_id: string; permissions: unknown; direction: string; invited_email: string | null }[];
  if (links.length === 0) return { ok: true, data: [] };
  const { data: profiles, error: profileError } = await db.from("linked_profiles").select("id, display_name").in("id", links.map((l) => l.athlete_id));
  if (profileError) return coachErrorResult(profileError);
  const names = new Map(((profiles ?? []) as { id: string; display_name: string | null }[]).map((p) => [p.id, p.display_name ?? ""]));
  return {
    ok: true,
    data: links
      .map((l) => ({
        linkId: l.id,
        athleteId: l.athlete_id,
        displayName: (names.get(l.athlete_id) ?? "").trim(),
        email: invitedAthleteEmail(l),
        permissions: parseCoachPermissions(l.permissions),
      }))
      .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email, "pl")),
  };
}

/** Does the signed-in user coach anyone (at least one active link as coach)? A refusal counts as "no". */
export async function hasActiveAthletes(client: WydolniClient, coachId: string): Promise<boolean> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db.from("coach_links").select("id").eq("coach_id", coachId).eq("status", "active").limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

/** Does the athlete have an active coach who may read activities (so the activity thread has someone to talk to)? null = the check failed. */
export async function hasActivityCoach(client: WydolniClient, athleteId: string): Promise<boolean | null> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("coach_links")
    .select("id")
    .eq("athlete_id", athleteId)
    .eq("status", "active")
    .contains("permissions", ["activities"])
    .limit(1);
  return error ? null : Array.isArray(data) && data.length > 0;
}

/** Tables a coach permission can open; the athlete store reads only these. */
export const COACH_READABLE_TABLES = [
  "activities",
  "activity_streams",
  "plan_days",
  "athlete_zones",
  "races",
  "race_results",
  "wellness_days",
  "meals",
  "nutrition_days",
  "nutrition_settings",
  "water_days",
  "profiles",
] as const satisfies readonly AccountTable[];

type ReadableTable = (typeof COACH_READABLE_TABLES)[number];
const isReadable = (name: string): name is ReadableTable => (COACH_READABLE_TABLES as readonly string[]).includes(name);

/**
 * Tables read with a fixed list: only the fields the coach's screens show or calculate from (plus the keys the
 * repositories need). `from` is the view with the same columns.
 */
export const COACH_READ_COLUMNS: Partial<Record<ReadableTable, { from?: string; columns: string }>> = {
  races: { from: "linked_races", columns: "id, user_id, name, race_date, distance_m, priority, status, goal_time_s, created_at, updated_at" },
  race_results: { from: "linked_race_results", columns: "id, user_id, race_id, official_time_s, created_at, updated_at" },
  wellness_days: { from: "linked_wellness_days", columns: "id, user_id, day, source, weight_kg, sleep_minutes, resting_hr, hrv_ms, steps, created_at, updated_at" },
  meals: {
    from: "linked_meals",
    columns:
      "id, user_id, day, meal_type, eaten_at, food_id, recipe_id, name, grams, servings, amount_unit, kcal, protein_g, carbs_g, fat_g, sugar_g, fiber_g, sodium_mg, created_at, updated_at",
  },
  nutrition_settings: { columns: "id, user_id, sex, birth_year, height_cm, weight_kg, deficit_per_day, created_at, updated_at" },
};

const readOnlyError = (table: string) => Promise.reject(new Error(`${table}: read-only for the coach`));

function readOnly<T extends BaseRow>(table: string, inner: Collection<T>): Collection<T> {
  return {
    list: (where) => inner.list(where),
    listIn: (field, values) => inner.listIn(field, values),
    listBetween: (field, from, to, where) => inner.listBetween(field, from, to, where),
    column: (field) => inner.column(field),
    get: (id) => inner.get(id),
    exportAll: () => inner.exportAll(),
    insert: () => readOnlyError(table),
    insertMany: () => readOnlyError(table),
    update: () => readOnlyError(table),
    remove: () => readOnlyError(table),
    removeIn: () => readOnlyError(table),
    removeSeen: () => readOnlyError(table),
    clear: () => readOnlyError(table),
  };
}

/**
 * The athlete's profile for the coach: name and level only (`linked_profiles`), under the id the repositories use for
 * "me". The rest of the profile (birth year, height, goal, bio) stays with the athlete.
 */
function linkedProfile<T extends BaseRow>(client: WydolniClient, athleteId: string): Collection<T> {
  const db = client as unknown as SupabaseClient;
  const read = async (): Promise<T[]> => {
    const { data, error } = await db.from("linked_profiles").select("id, display_name, level").eq("id", athleteId).maybeSingle();
    if (error) throw new Error(`linked_profiles: ${error.code ?? "error"}`);
    return data ? [{ ...(data as object), id: LOCAL_USER_ID } as unknown as T] : [];
  };
  return {
    list: async (where) => (await read()).filter((row) => !where || where(row)),
    listIn: async (field, values) => (await read()).filter((row) => values.some((v) => v === row[field])),
    listBetween: async (field, from, to, where) => (await read()).filter((row) => inDays(row, field, from, to) && (where?.(row) ?? true)),
    column: async (field) => (await read()).flatMap((row) => textOf(row[field])),
    get: async (id) => (await read()).find((row) => row.id === id) ?? null,
    exportAll: read,
    insert: () => readOnlyError("profiles"),
    insertMany: () => readOnlyError("profiles"),
    update: () => readOnlyError("profiles"),
    remove: () => readOnlyError("profiles"),
    removeIn: () => readOnlyError("profiles"),
    removeSeen: () => readOnlyError("profiles"),
    clear: () => readOnlyError("profiles"),
  };
}

export interface AthleteStoreOptions {
  /** How long (ms) a full table read is reused; the coach view never writes through this store. Default 60 s. */
  cacheMs?: number;
}

export interface AthleteStore extends KeyValueStore {
  /** Forgets the cached rows of a table: the next read is fresh. Call after a write that bypasses the store. */
  refresh(table: ReadableTable): void;
}

/**
 * A store whose collections are the athlete's rows (read-only) for the existing repositories
 * (`createActivitiesRepo(store)`, `createPlanRepo(store)`, `createTrendsReader(store)`…). The repositories keep
 * writing `LOCAL_USER_ID` as "me"; the adapter maps it to the athlete, so they read the athlete's account unchanged.
 */
export function athleteStore(client: WydolniClient, athleteId: string, options: AthleteStoreOptions = {}): AthleteStore {
  const collections = new Map<string, Collection<BaseRow>>();
  const backend: CollectionBackend = {
    userId: athleteId,
    handles: isReadable,
    collection<T extends BaseRow>(name: string): Collection<T> | null {
      if (!isReadable(name)) return null;
      let collection = collections.get(name);
      if (!collection) {
        collection =
          name === "profiles"
            ? linkedProfile<BaseRow>(client, athleteId)
            : readOnly(name, supabaseCollection<BaseRow>(client, name, { userId: athleteId, cacheMs: options.cacheMs ?? 60_000, columns: COACH_READ_COLUMNS[name]?.columns, readFrom: COACH_READ_COLUMNS[name]?.from }));
        collections.set(name, collection);
      }
      return collection as unknown as Collection<T>;
    },
  };
  return { ...withRemote(memoryStore(), { current: async () => backend }), refresh: (table) => void collections.delete(table) };
}

/** Same limit as the athlete's own plan note field. */
export const COACH_NOTE_MAX_LENGTH = 2000;

/**
 * Saves the coach note of one plan day of the athlete (`plan_write`). Only `coach_note` leaves the client; an empty
 * text clears the note. Returns the saved note (null = cleared).
 */
export async function setCoachNote(client: WydolniClient, athleteId: string, planDayId: string, note: string): Promise<CoachResult<string | null>> {
  const text = note.trim().slice(0, COACH_NOTE_MAX_LENGTH);
  const value = text === "" ? null : text;
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("plan_days")
    .update({ coach_note: value })
    .eq("id", planDayId)
    .eq("user_id", athleteId)
    .select("id, coach_note")
    .maybeSingle();
  if (error) return coachErrorResult(error);
  if (!data) return { ok: false, reason: "no_access" };
  return { ok: true, data: (data as { coach_note: string | null }).coach_note };
}
