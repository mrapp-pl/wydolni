// Which coach replies the athlete has already seen — kept only in this browser (no server field for it).
// The rule itself lives in @wydolni/core (strength-reply.ts); this file only reads and writes localStorage.
import { parseSeenReplies, type SeenReplies } from "@wydolni/core/strength-reply";

// `wydolni:` prefix: "Usuń wszystkie dane" removes every key with it (packages/data/src/account.ts).
const KEY = "wydolni:strengthSeenReplies";

export function readSeenReplies(): SeenReplies {
  try {
    return parseSeenReplies(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function writeSeenReplies(seen: SeenReplies): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // Private mode or full storage: the marker simply shows again next time.
  }
}
