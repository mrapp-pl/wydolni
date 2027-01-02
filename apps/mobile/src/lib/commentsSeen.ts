// When this phone last opened each workout conversation and the plan changed by a coach. Device only, like the web twin
// (apps/web/src/lib/comments-seen.ts); the rules live in @wydolni/core/activity-comments.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { parseSeenComments, withSeenThread } from "@wydolni/core/activity-comments";

// `wydolni:` prefix: "Usuń wszystkie dane" removes every key with it (packages/data/src/account.ts).
const KEY = "wydolni:activityCommentsSeen";

export async function readSeenComments(): Promise<Record<string, string>> {
  try {
    return parseSeenComments(await AsyncStorage.getItem(KEY));
  } catch {
    return {};
  }
}

// One write at a time: marking several threads at once must not lose any of them.
let writing: Promise<void> = Promise.resolve();

/** Marks threads (or the plan) as seen up to the given time. */
export function markSeen(marks: Readonly<Record<string, string | null>>): Promise<void> {
  writing = writing.then(async () => {
    const seen = await readSeenComments();
    const next = Object.entries(marks).reduce((map, [key, at]) => withSeenThread(map, key, at), seen);
    if (next === seen) return;
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // The marker simply shows again next time.
    }
  });
  return writing;
}
