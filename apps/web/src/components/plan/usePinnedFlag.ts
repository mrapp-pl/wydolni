import { useState } from "react";

/**
 * Keeps the first known value of a flag for the whole visit (#1207 review): the plan tools are placed once, when the
 * screen opens, so generating a plan or browsing an empty week does not move them — moving would remount the panels
 * and lose their state ("Zapisano N treningów"). `null` = not known yet (data still loading).
 */
export function usePinnedFlag(value: boolean | null): boolean | null {
  const [pinned, setPinned] = useState<boolean | null>(value);
  if (pinned === null && value !== null) {
    setPinned(value);
    return value;
  }
  return pinned;
}
