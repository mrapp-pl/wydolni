// Which athlete notes the coach has already opened — kept only in this browser (no server field for it).
// The rule itself lives in @wydolni/core (strength-execution.ts); this file only reads and writes localStorage.
import { parseCoachSeenNotes, type CoachSeenNotes } from "@wydolni/core/strength-execution";

// `wydolni:` prefix: "Usuń wszystkie dane" removes it (account.ts wipes that prefix).
const KEY = "wydolni:strengthCoachSeenNotes";

export function readCoachSeenNotes(): CoachSeenNotes {
  try {
    return parseCoachSeenNotes(window.localStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export function writeCoachSeenNotes(seen: CoachSeenNotes): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // Private mode or full storage: the badge simply shows again next time.
  }
}
