// Private athlete ↔ coach thread under an activity (`public.comments` with `activity_id`). RLS lets the activity
// owner and a coach with the `activities` permission read and write (Strava activities are invisible to a coach,
// so their thread is too). Only visible comments are read; the body rules come from @wydolni/core.

import type { SupabaseClient } from "@supabase/supabase-js";
import { commentBody, sortThread, type ThreadComment } from "@wydolni/core/activity-comments";
import { coachErrorResult, type CoachResult } from "./strength-coach";
import type { WydolniClient } from "./supabase";

export interface ActivityComment extends ThreadComment {
  body: string;
  /** Set by the database when the author edits the body. */
  editedAt: string | null;
}

export type CommentRow = { id: string; author_id: string; activity_id: string | null; body: string; created_at: string; edited_at: string | null };

export const COMMENT_COLUMNS = "id, author_id, activity_id, body, created_at, edited_at";

export const toComment = (r: CommentRow): ActivityComment => ({ id: r.id, authorId: r.author_id, body: r.body, createdAt: r.created_at, editedAt: r.edited_at });

export function createActivityCommentsRepo(client: WydolniClient) {
  const db = client as unknown as SupabaseClient;

  return {
    /** The thread of one activity, oldest first (newest last). */
    async list(activityId: string): Promise<CoachResult<ActivityComment[]>> {
      const { data, error } = await db
        .from("comments")
        .select(COMMENT_COLUMNS)
        .eq("activity_id", activityId)
        .eq("status", "visible")
        .order("created_at", { ascending: true })
        .order("id", { ascending: true });
      if (error) return coachErrorResult(error);
      return { ok: true, data: sortThread(((data ?? []) as CommentRow[]).map(toComment)) };
    },

    /** Adds a comment as `authorId` (the signed-in user). An empty or too long body is refused without a request. */
    async add(activityId: string, authorId: string, text: string): Promise<CoachResult<ActivityComment>> {
      const body = commentBody(text);
      if (body === null) return { ok: false, reason: "failed" };
      const { data, error } = await db.from("comments").insert({ activity_id: activityId, author_id: authorId, body }).select(COMMENT_COLUMNS).single();
      if (error) return coachErrorResult(error);
      return { ok: true, data: toComment(data as CommentRow) };
    },

    /** Removes one's own comment (RLS refuses anyone else's). */
    async remove(id: string, authorId: string): Promise<CoachResult<null>> {
      const { error } = await db.from("comments").delete().eq("id", id).eq("author_id", authorId);
      if (error) return coachErrorResult(error);
      return { ok: true, data: null };
    },

    /** Authors and times of the threads of many activities (for unread markers on a list); no bodies. */
    async threads(activityIds: readonly string[]): Promise<CoachResult<Map<string, ThreadComment[]>>> {
      const out = new Map<string, ThreadComment[]>();
      if (activityIds.length === 0) return { ok: true, data: out };
      const { data, error } = await db
        .from("comments")
        .select("id, author_id, activity_id, created_at")
        .in("activity_id", [...activityIds])
        .eq("status", "visible");
      if (error) return coachErrorResult(error);
      for (const r of (data ?? []) as Omit<CommentRow, "body" | "edited_at">[]) {
        if (!r.activity_id) continue;
        out.set(r.activity_id, [...(out.get(r.activity_id) ?? []), { id: r.id, authorId: r.author_id, createdAt: r.created_at }]);
      }
      return { ok: true, data: out };
    },
  };
}

export type ActivityCommentsRepo = ReturnType<typeof createActivityCommentsRepo>;
