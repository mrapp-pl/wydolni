import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";
import { lastCommentAt, planSeenKey } from "@wydolni/core/activity-comments";
import { warsawLocalDate, warsawLocalTime } from "@wydolni/core/activity-model";
import { formatDayLabel, todayLocal } from "@wydolni/core/calendar";
import { lastPlanChangeAt, planNews, unreadThreads, type PlanNews } from "@wydolni/core/coach-news";
import { countUnseenReplies, markRepliesSeen } from "@wydolni/core/strength-reply";
import { activeCoach, coachTalks, planChanges, strengthReplies, type CoachTalkThread } from "@wydolni/data/coach-news";
import { markSeen, readSeenComments } from "@/lib/commentsSeen";
import { useHasCoach } from "@/lib/coaching";
import { readSeenReplies, writeSeenReplies } from "@/lib/strengthReplySeen";
import { supabase } from "@/lib/supabase";

export interface CoachTalk {
  me: string;
  /** null = nobody coaches the user now; earlier talks stay readable */
  coach: { id: string; name: string | null } | null;
  threads: CoachTalkThread[];
  unread: (CoachTalkThread & { unread: number })[];
  plan: PlanNews | null;
  /** unseen replies under strength exercises */
  replies: number;
  /** Marks everything new as seen on this phone. */
  markAllSeen: () => Promise<void>;
}

export async function signedInUser(): Promise<string | null> {
  return (await supabase?.auth.getSession())?.data.session?.user.id ?? null;
}

/** "2 sty, 18:40" in Polish time. */
export const messageTime = (iso: string): string => `${formatDayLabel(warsawLocalDate(iso), "dayMonthShort")}, ${warsawLocalTime(iso)}`;

async function load(): Promise<CoachTalk | null> {
  const me = await signedInUser();
  if (!supabase || !me) return null;
  const today = todayLocal();
  const [coach, threads, days, replies, seen, seenReplies] = await Promise.all([
    activeCoach(supabase, me),
    coachTalks(supabase, me, today),
    planChanges(supabase, me, today),
    strengthReplies(supabase, me, today),
    readSeenComments(),
    readSeenReplies(),
  ]);
  const unread = unreadThreads(threads, me, seen);
  return {
    me,
    coach,
    threads,
    unread,
    plan: planNews(days, me, seen[planSeenKey(me)], today),
    replies: countUnseenReplies(replies, seenReplies),
    markAllSeen: async () => {
      await writeSeenReplies(markRepliesSeen(replies, await readSeenReplies()));
      await markSeen({ [planSeenKey(me)]: lastPlanChangeAt(days, me), ...Object.fromEntries(unread.map((x) => [x.activityId, lastCommentAt(x.comments)])) });
    },
  };
}

/** Everything between the user and their coach, read again on every focus. `ready` is false until the first answer. */
export function useCoachTalk(enabled = true): { talk: CoachTalk | null; ready: boolean; failed: boolean; reload: () => void } {
  const [state, setState] = useState<{ talk: CoachTalk | null; ready: boolean; failed: boolean }>({ talk: null, ready: false, failed: false });
  const [tick, setTick] = useState(0);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let alive = true;
      load().then(
        (talk) => alive && setState({ talk, ready: true, failed: false }),
        // A failed reload keeps what is already on the screen.
        () => alive && setState((prev) => (prev.ready && !prev.failed ? prev : { talk: null, ready: true, failed: true })),
      );
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `tick` asks again
    }, [enabled, tick]),
  );
  return { ...state, reload: () => setTick((n) => n + 1) };
}

/** Opening the plan is seeing the coach's changes in it. */
export function useMarkPlanSeen(): void {
  const coached = useHasCoach();
  useEffect(() => {
    if (!coached || !supabase) return;
    const client = supabase;
    void signedInUser()
      .then(async (me) => {
        if (me) await markSeen({ [planSeenKey(me)]: lastPlanChangeAt(await planChanges(client, me, todayLocal()), me) });
      })
      .catch(() => undefined);
  }, [coached]);
}
