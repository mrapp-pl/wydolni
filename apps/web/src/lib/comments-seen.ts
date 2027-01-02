// When this browser last opened each activity thread (activity id → time of the newest comment seen), one's own plan
// changed by a coach, and each athlete's card. Only for the "new" markers and counts; there is no server field for it.
// The rules live in @wydolni/core (activity-comments, coach-news).
import { parseSeenComments, withSeenThread } from "@wydolni/core/activity-comments";

// `wydolni:` prefix: "Usuń wszystkie dane" removes it (account.ts wipes that prefix).
const KEY = "wydolni:activityCommentsSeen";

export function readSeenComments(): Record<string, string> {
  try {
    return parseSeenComments(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export { athleteSeenKey, planSeenKey } from "@wydolni/core/activity-comments";

export function markCommentsSeen(activityId: string, newestAt: string | null): void {
  if (!newestAt) return;
  try {
    const seen = readSeenComments();
    const next = withSeenThread(seen, activityId, newestAt);
    if (next !== seen) window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode or full storage: the marker simply shows again next time
  }
}
