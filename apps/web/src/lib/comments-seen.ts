// When this browser last opened each activity thread (activity id → time of the newest comment seen). Only for the
// "Nowy" marker and the unread count; there is no server field for it. The rule lives in @wydolni/core.
import { parseSeenComments } from "@wydolni/core/activity-comments";

// `wydolni:` prefix: "Usuń wszystkie dane" removes it (account.ts wipes that prefix).
const KEY = "wydolni:activityCommentsSeen";
/** Keep the map small: only the most recently seen threads. */
const MAX_ENTRIES = 300;

export function readSeenComments(): Record<string, string> {
  try {
    return parseSeenComments(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function markCommentsSeen(activityId: string, newestAt: string | null): void {
  if (!newestAt) return;
  try {
    const seen = readSeenComments();
    if ((seen[activityId] ?? "") >= newestAt) return;
    const next = Object.entries({ ...seen, [activityId]: newestAt })
      .sort((a, b) => (a[1] < b[1] ? 1 : -1))
      .slice(0, MAX_ENTRIES);
    window.localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(next)));
  } catch {
    // private mode or full storage: the marker simply shows again next time
  }
}
