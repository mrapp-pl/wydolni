// Copying a meal to another day keeps its Warsaw clock time (#2208): breakfast eaten at 7:30 copies as 7:30 on the
// target day, also across a daylight-saving change (the instant moves, the wall-clock time does not).
// A time later than "now" on today is kept on purpose: it is the user's habit, not a future meal.

import { warsawDateTimeToIso, warsawLocalTime } from "./activity-model";

/** `eatenAt` moved to `toDay` with the same Warsaw HH:MM; null when there is no (valid) time. */
export function mealTimeOnDay(eatenAt: string | null | undefined, toDay: string): string | null {
  if (eatenAt == null || !Number.isFinite(Date.parse(eatenAt))) return null;
  return warsawDateTimeToIso(toDay, warsawLocalTime(eatenAt));
}
