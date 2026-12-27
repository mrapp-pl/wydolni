import type { SupabaseClient } from "@supabase/supabase-js";
import type { WydolniClient } from "./supabase";

/**
 * Has someone else (a coach) written a strength plan for this athlete? Then the plan must be reachable even when the
 * athlete never switched the strength module on. Archived plans do not count; a refusal counts as "no".
 */
export async function hasProgramFromCoach(client: WydolniClient, athleteId: string): Promise<boolean> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("strength_programs")
    .select("id")
    .eq("athlete_id", athleteId)
    .neq("author_id", athleteId)
    .neq("status", "archived")
    .limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

/** Has the user anyone who coaches them (any permission)? A refusal counts as "no". */
export async function hasCoach(client: WydolniClient, athleteId: string): Promise<boolean> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db.from("coach_links").select("id").eq("athlete_id", athleteId).eq("status", "active").limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}

/** Has the athlete an active coach who may write their running plan (`plan_write`)? A refusal counts as "no". */
export async function hasPlanCoach(client: WydolniClient, athleteId: string): Promise<boolean> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("coach_links")
    .select("id")
    .eq("athlete_id", athleteId)
    .eq("status", "active")
    .contains("permissions", ["plan_write"])
    .limit(1);
  return !error && Array.isArray(data) && data.length > 0;
}
