// Maps Garmin Connect activity type keys (as found in the "Export Your Data" summaries and the Connect UI)
// to our `ActivitySport`. Pure; unknown keys fall back to "other" so nothing is silently counted as a run.

import type { ActivitySport } from "./activity-model";
import { sportFromKey } from "./sport-map";

/** Garmin Connect `typeKey` (case and separators are normalised) -> our sport. */
export function garminActivityType(typeKey: unknown): ActivitySport {
  return sportFromKey(typeKey);
}
