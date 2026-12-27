// What waits for each side of a coach link: the coach's changes in the athlete's plan, unread comments, new workouts and
// notes of an athlete. Counted from existing rows and the "seen" marks this browser keeps; nothing is sent anywhere.

import { countUnreadComments, type ThreadComment } from "./activity-comments";
import { addDays } from "./calendar";

/** How far back news is looked for: older things are history, not news. */
export const COACH_NEWS_DAYS = 28;

export interface PlanNewsDay {
  day: string;
  /** Account that last changed the row; null when unknown (nothing to announce). */
  updatedBy: string | null;
  updatedAt: string;
}

export interface PlanNews {
  /** Changed days after today (today's session is on the first screen already). */
  days: number;
  from: string;
  to: string;
}

/** Days after today that someone else (the coach) changed after the athlete last looked; null = nothing new. */
export function planNews(days: readonly PlanNewsDay[], me: string, seenAt: string | null | undefined, today: string): PlanNews | null {
  const fresh = days.filter((d) => d.day > today && d.updatedBy !== null && d.updatedBy !== me && (!seenAt || d.updatedAt > seenAt)).map((d) => d.day);
  if (fresh.length === 0) return null;
  const sorted = [...new Set(fresh)].sort();
  return { days: sorted.length, from: sorted[0]!, to: sorted[sorted.length - 1]! };
}

/** Newest change made by someone else: what "seen" stores when the athlete opens the plan. */
export function lastPlanChangeAt(days: readonly PlanNewsDay[], me: string): string | null {
  return days.reduce<string | null>((max, d) => (d.updatedBy !== null && d.updatedBy !== me && (max === null || d.updatedAt > max) ? d.updatedAt : max), null);
}

export interface CommentThread {
  activityId: string;
  comments: readonly ThreadComment[];
}

/** Threads with comments the viewer has not read yet, the most recently written first. */
export function unreadThreads<T extends CommentThread>(threads: readonly T[], viewerId: string, seen: Readonly<Record<string, string>>): (T & { unread: number })[] {
  const newest = (t: CommentThread) => t.comments.reduce((max, c) => (c.createdAt > max ? c.createdAt : max), "");
  return threads
    .map((t) => ({ ...t, unread: countUnreadComments(t.comments, viewerId, seen[t.activityId]) }))
    .filter((t) => t.unread > 0)
    .sort((a, b) => newest(b).localeCompare(newest(a)));
}

export interface AthleteNews {
  workouts: number;
  comments: number;
  planNotes: number;
  /** Notes under strength exercises that wait for a reply (which count: strength-execution.ts). */
  strengthNotes: number;
}

/**
 * What the coach has not seen of one athlete. Workouts and plan notes count from the coach's last visit: before the
 * first one there is no mark, and an athlete's whole history would be "new", so only comments and strength notes are counted.
 */
export function athleteNews(
  input: { workoutsAddedAt: readonly string[]; planNotesAt: readonly string[]; unreadComments: number; strengthNotes: number },
  visitedAt: string | null | undefined,
): AthleteNews {
  const after = (times: readonly string[]) => (visitedAt ? times.filter((at) => at > visitedAt).length : 0);
  return { workouts: after(input.workoutsAddedAt), comments: input.unreadComments, planNotes: after(input.planNotesAt), strengthNotes: input.strengthNotes };
}

export const hasNews = (n: AthleteNews): boolean => n.workouts + n.comments + n.planNotes + n.strengthNotes > 0;

/** First day (YYYY-MM-DD) that can still bring news. */
export const newsSince = (today: string): string => addDays(today, -COACH_NEWS_DAYS);
