// What is new between a coach and an athlete, read from rows both sides already have (comments, plan days, workouts).
// RLS decides what comes back: a coach gets nothing about an athlete who does not share it, and never a Strava
// workout. Counting and the "seen" rule live in @wydolni/core/coach-news. Read-only.

import type { SupabaseClient } from "@supabase/supabase-js";
import { sortThread, type ThreadComment } from "@wydolni/core/activity-comments";
import type { NoteLog } from "@wydolni/core/strength-execution";
import { newsSince, type CommentThread, type PlanNewsDay } from "@wydolni/core/coach-news";
import { type ActivityComment, COMMENT_COLUMNS, type CommentRow, toComment } from "./activity-comments";
import { coachDisplayName } from "./strength-coach";
import { chunks, FILTER_CHUNK, type WydolniClient } from "./supabase";

export interface NewsThread extends CommentThread {
  /** Whose workout it is. */
  ownerId: string;
  title: string | null;
  sport: string;
  day: string;
}

/** Enough for a month of talks with several people; more would not fit any screen. */
const MAX_COMMENTS = 200;

function rowsOf<T>(res: { data: unknown; error: { message: string } | null }): T[] {
  if (res.error) throw new Error("coach news: read refused");
  return (res.data ?? []) as T[];
}

/** Recent comments written by others under workouts the user can see: their own and their athletes'. */
export async function commentThreads(client: WydolniClient, me: string, today: string): Promise<NewsThread[]> {
  const db = client as unknown as SupabaseClient;
  const comments = rowsOf<{ id: string; author_id: string; activity_id: string; created_at: string }>(
    await db
      .from("comments")
      .select("id, author_id, activity_id, created_at")
      .neq("author_id", me)
      .not("activity_id", "is", null)
      .eq("status", "visible")
      .gte("created_at", newsSince(today))
      .order("created_at", { ascending: false })
      .limit(MAX_COMMENTS),
  );
  if (comments.length === 0) return [];
  const byActivity = new Map<string, ThreadComment[]>();
  for (const c of comments) byActivity.set(c.activity_id, [...(byActivity.get(c.activity_id) ?? []), { id: c.id, authorId: c.author_id, createdAt: c.created_at }]);
  const parts = await Promise.all(
    chunks([...byActivity.keys()], FILTER_CHUNK).map((ids) => db.from("activities").select("id, user_id, title, sport, local_date").in("id", ids)),
  );
  const activities = parts.flatMap((part) => rowsOf<{ id: string; user_id: string; title: string | null; sport: string; local_date: string }>(part));
  return activities.map((a) => ({ activityId: a.id, ownerId: a.user_id, title: a.title, sport: a.sport, day: a.local_date, comments: byActivity.get(a.id) ?? [] }));
}

/** Days of the user's own plan after today that someone else changed last. */
export async function planChanges(client: WydolniClient, me: string, today: string): Promise<PlanNewsDay[]> {
  const db = client as unknown as SupabaseClient;
  const rows = rowsOf<{ day: string; updated_by: string | null; updated_at: string }>(
    await db.from("plan_days").select("day, updated_by, updated_at").eq("user_id", me).gt("day", today).neq("updated_by", me),
  );
  return rows.map((r) => ({ day: r.day, updatedBy: r.updated_by, updatedAt: r.updated_at }));
}

/** Coach replies under the user's strength exercises touched in the last weeks (which are new: core/strength-reply). */
export async function strengthReplies(client: WydolniClient, me: string, today: string): Promise<{ id: string; coachReply: string }[]> {
  const db = client as unknown as SupabaseClient;
  const rows = rowsOf<{ id: string; coach_reply: string }>(
    await db.from("strength_exercise_logs").select("id, coach_reply").eq("athlete_id", me).neq("coach_reply", "").gte("updated_at", newsSince(today)),
  );
  return rows.map((r) => ({ id: r.id, coachReply: r.coach_reply }));
}

export interface AthleteActivityNews {
  workoutsAddedAt: string[];
  planNotesAt: string[];
}

/**
 * When each athlete added workouts and last touched a plan day that carries their note. Newest first: the server cuts an
 * answer at 1000 rows, so with many athletes only the oldest rows can be missing.
 */
export async function athletesActivity(client: WydolniClient, athleteIds: readonly string[], today: string): Promise<Map<string, AthleteActivityNews>> {
  const out = new Map<string, AthleteActivityNews>(athleteIds.map((id) => [id, { workoutsAddedAt: [], planNotesAt: [] }]));
  if (athleteIds.length === 0) return out;
  const db = client as unknown as SupabaseClient;
  const since = newsSince(today);
  const [workouts, notes] = await Promise.all([
    db.from("activities").select("user_id, created_at").in("user_id", [...athleteIds]).gte("local_date", since).order("created_at", { ascending: false }),
    db.from("plan_days").select("user_id, updated_by, updated_at").in("user_id", [...athleteIds]).gte("day", since).not("athlete_note", "is", null).order("updated_at", { ascending: false }),
  ]);
  for (const w of rowsOf<{ user_id: string; created_at: string }>(workouts)) out.get(w.user_id)?.workoutsAddedAt.push(w.created_at);
  for (const n of rowsOf<{ user_id: string; updated_by: string | null; updated_at: string }>(notes)) {
    // The coach's own edit of a noted day is not the athlete's news.
    if (n.updated_by === n.user_id) out.get(n.user_id)?.planNotesAt.push(n.updated_at);
  }
  return out;
}

/**
 * Notes under strength exercises without a reply, of every athlete who shares strength (which are new:
 * core/strength-execution). Newest first: the server cuts an answer at 1000 rows, so only the oldest can be missing.
 */
export async function strengthNotes(client: WydolniClient, athleteIds: readonly string[]): Promise<(NoteLog & { athleteId: string })[]> {
  const db = client as unknown as SupabaseClient;
  const rows = rowsOf<{ id: string; athlete_id: string; athlete_note: string; coach_reply: string }>(
    await db.from("strength_exercise_logs").select("id, athlete_id, athlete_note, coach_reply").in("athlete_id", [...athleteIds]).eq("coach_reply", "").neq("athlete_note", "").order("updated_at", { ascending: false }),
  );
  return rows.map((r) => ({ id: r.id, athleteId: r.athlete_id, athleteNote: r.athlete_note, coachReply: r.coach_reply }));
}

/** One workout of the signed-in athlete with its whole recent conversation, oldest message first. */
export interface CoachTalkThread extends NewsThread {
  comments: ActivityComment[];
}

/** Recent conversations under the user's own workouts, the most recently written first. */
export async function coachTalks(client: WydolniClient, me: string, today: string): Promise<CoachTalkThread[]> {
  const db = client as unknown as SupabaseClient;
  const rows = rowsOf<CommentRow>(
    await db
      .from("comments")
      .select(COMMENT_COLUMNS)
      .not("activity_id", "is", null)
      .eq("status", "visible")
      .gte("created_at", newsSince(today))
      .order("created_at", { ascending: false })
      .limit(MAX_COMMENTS),
  );
  const byActivity = new Map<string, ActivityComment[]>();
  for (const r of rows) if (r.activity_id) byActivity.set(r.activity_id, [...(byActivity.get(r.activity_id) ?? []), toComment(r)]);
  if (byActivity.size === 0) return [];
  // Comments under an athlete's workout come back too when the user coaches someone; `user_id` leaves only their own.
  const parts = await Promise.all(
    chunks([...byActivity.keys()], FILTER_CHUNK).map((ids) => db.from("activities").select("id, user_id, title, sport, local_date").eq("user_id", me).in("id", ids)),
  );
  return parts
    .flatMap((part) => rowsOf<{ id: string; user_id: string; title: string | null; sport: string; local_date: string }>(part))
    .map((a) => ({ activityId: a.id, ownerId: a.user_id, title: a.title, sport: a.sport, day: a.local_date, comments: sortThread(byActivity.get(a.id) ?? []) }))
    .sort((a, b) => b.comments.at(-1)!.createdAt.localeCompare(a.comments.at(-1)!.createdAt));
}

/** Who coaches the user now (the oldest active link); null = nobody. The name may be empty when the coach gave none. */
export async function activeCoach(client: WydolniClient, me: string): Promise<{ id: string; name: string | null } | null> {
  const db = client as unknown as SupabaseClient;
  const id = rowsOf<{ coach_id: string }>(await db.from("coach_links").select("coach_id").eq("athlete_id", me).eq("status", "active").order("created_at", { ascending: true }).limit(1))[0]?.coach_id;
  return id ? { id, name: await coachDisplayName(client, id) } : null;
}
