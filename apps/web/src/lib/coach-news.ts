"use client";

import { useEffect, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { athleteNews, lastPlanChangeAt, planNews, unreadThreads, type AthleteNews, type PlanNews } from "@wydolni/core/coach-news";
import { countAwaitingReply } from "@wydolni/core/strength-execution";
import { countUnseenReplies, markRepliesSeen } from "@wydolni/core/strength-reply";
import type { CoachAthleteLink } from "@wydolni/data/coach-athletes";
import { athletesActivity, commentThreads, planChanges, strengthNotes, strengthReplies, type NewsThread } from "@wydolni/data/coach-news";
import type { WydolniClient } from "@wydolni/data/supabase";
import { athleteSeenKey, markCommentsSeen, planSeenKey, readSeenComments } from "./comments-seen";
import { useHasCoach } from "./coaching";
import { readCoachSeenNotes } from "./strength-coach-seen";
import { readSeenReplies, writeSeenReplies } from "./strength-reply-seen";
import { browserClient } from "./supabase/client";

// "Something new waits for you" on both sides of a coach link: rows both sides already read, compared with the marks
// this browser keeps (comments-seen.ts). Asked only when the link exists; a refusal or an error shows nothing.

async function session(): Promise<{ client: WydolniClient; me: string } | null> {
  const client = browserClient();
  if (!client) return null;
  const { data } = await client.auth.getSession();
  const me = data.session?.user.id;
  return me ? { client, me } : null;
}

/** Runs `load` once per `key` (null = not at all) and keeps the last answer. */
function useAnswer<T>(key: string | null, load: () => Promise<T | null>): T | null {
  const [answer, setAnswer] = useState<{ key: string; value: T | null } | null>(null);
  useEffect(() => {
    if (key === null) return;
    let alive = true;
    void load().then(
      (value) => {
        if (alive) setAnswer({ key, value });
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names everything `load` depends on
  }, [key]);
  return answer !== null && answer.key === key ? answer.value : null;
}

export interface CoachMessages {
  threads: (NewsThread & { unread: number })[];
  plan: PlanNews | null;
  /** Unseen replies under strength exercises. */
  replies: number;
  /** Marks everything listed here as seen on this device. */
  markSeen: () => void;
}

/** What the coach left for the signed-in athlete: unread comments under own workouts, replies in strength and changed days ahead. */
export function useCoachMessages(): CoachMessages | null {
  const coached = useHasCoach();
  return useAnswer(coached ? "me" : null, async () => {
    const s = await session();
    if (!s) return null;
    const today = todayLocal();
    const [threads, days, replies] = await Promise.all([
      commentThreads(s.client, s.me, today),
      planChanges(s.client, s.me, today),
      strengthReplies(s.client, s.me, today),
    ]);
    const seen = readSeenComments();
    const own = unreadThreads(threads.filter((thread) => thread.ownerId === s.me), s.me, seen);
    return {
      threads: own,
      plan: planNews(days, s.me, seen[planSeenKey(s.me)], today),
      replies: countUnseenReplies(replies, readSeenReplies()),
      markSeen: () => {
        writeSeenReplies(markRepliesSeen(replies, readSeenReplies()));
        markCommentsSeen(planSeenKey(s.me), lastPlanChangeAt(days, s.me));
        for (const thread of own) markCommentsSeen(thread.activityId, thread.comments.reduce((max, c) => (c.createdAt > max ? c.createdAt : max), ""));
      },
    };
  });
}

/** Opening the plan is seeing the coach's changes in it. */
export function useMarkPlanSeen(): void {
  const coached = useHasCoach();
  useEffect(() => {
    if (!coached) return;
    void session()
      .then(async (s) => {
        if (s) markCommentsSeen(planSeenKey(s.me), lastPlanChangeAt(await planChanges(s.client, s.me, todayLocal()), s.me));
      })
      .catch(() => undefined);
  }, [coached]);
}

/** What the coach has not seen yet, per athlete; null while asking and when nobody is coached. */
export function useAthletesNews(coach: { coachId: string; athletes: readonly CoachAthleteLink[] } | null): Map<string, AthleteNews> | null {
  const ids = coach?.athletes.map((a) => a.athleteId) ?? [];
  return useAnswer(coach && ids.length > 0 ? `${coach.coachId}:${ids.join(",")}` : null, async () => {
    const client = browserClient();
    if (!client || !coach) return null;
    const today = todayLocal();
    const [threads, activity, notes] = await Promise.all([commentThreads(client, coach.coachId, today), athletesActivity(client, ids, today), strengthNotes(client, ids)]);
    const seen = readSeenComments();
    const unread = unreadThreads(threads, coach.coachId, seen);
    return new Map(
      ids.map((id) => {
        const comments = unread.filter((thread) => thread.ownerId === id).reduce((sum, thread) => sum + thread.unread, 0);
        const waiting = countAwaitingReply(notes.filter((n) => n.athleteId === id), readCoachSeenNotes());
        return [id, athleteNews({ workoutsAddedAt: [], planNotesAt: [], ...activity.get(id), unreadComments: comments, strengthNotes: waiting }, seen[athleteSeenKey(id)])];
      }),
    );
  });
}
