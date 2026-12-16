// "New coach reply" marker for the athlete (plan: docs/plans/strength-training.md §4a, stage 5).
// Pure functions. The table has no reply timestamp, so "seen" is remembered per exercise log as a fingerprint of the
// reply that was shown (never the text itself): a reply counts as new until the athlete has seen exactly this text
// (an edited reply gives a different fingerprint, so it is new again).
import type { StrengthExerciseLog } from "./strength";
import { textFingerprint } from "./strength-execution";

/** Exercise log id → fingerprint of the coach reply the athlete has already seen (stored locally, per device). */
export type SeenReplies = Readonly<Record<string, string>>;

type ReplyLog = Pick<StrengthExerciseLog, "id" | "coachReply">;

/** True when the coach wrote a reply the athlete has not seen yet. Empty or whitespace-only replies never count. */
export function isReplyUnseen(log: ReplyLog | null, seen: SeenReplies): boolean {
  if (log === null) return false;
  const reply = log.coachReply.trim();
  return reply !== "" && seen[log.id] !== textFingerprint(reply);
}

/** Number of unseen replies among the logs (e.g. one session or one week). */
export function countUnseenReplies(logs: ReadonlyArray<ReplyLog | null>, seen: SeenReplies): number {
  return logs.reduce((n, log) => n + (isReplyUnseen(log, seen) ? 1 : 0), 0);
}

/** The seen map after the athlete has opened these logs; returns the same object when nothing changes. */
export function markRepliesSeen(logs: ReadonlyArray<ReplyLog | null>, seen: SeenReplies): SeenReplies {
  let next: Record<string, string> | null = null;
  for (const log of logs) {
    if (!isReplyUnseen(log, seen) || log === null) continue;
    next ??= { ...seen };
    next[log.id] = textFingerprint(log.coachReply);
  }
  return next ?? seen;
}

/** Parses the stored JSON; anything unexpected gives an empty map (everything counts as new, nothing breaks). */
export function parseSeenReplies(raw: string | null | undefined): SeenReplies {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(value)) if (typeof v === "string") out[k] = v;
    return out;
  } catch {
    return {};
  }
}
