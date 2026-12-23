// Maps Garmin Connect activity type keys (as found in the "Export Your Data" summaries and the Connect UI)
// to our `ActivitySport`. Pure; unknown keys fall back to "other" so nothing is silently counted as a run.

import type { ActivitySport } from "./activity-model";
import { sportFromKey } from "./sport-map";

/** Garmin Connect `typeKey` (case and separators are normalised) -> our sport. */
export function garminActivityType(typeKey: unknown): ActivitySport {
  return sportFromKey(typeKey);
}

/**
 * Garmin `workout_rpe` (0–100 in steps of 10; FIT files and the account export) → the app's 1–10 scale. The watch writes
 * 0 when the runner skipped the question, so 0, a missing field and values outside the scale all mean "not rated".
 */
export function fitRpe(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100) return null;
  return Math.max(1, Math.round(value / 10));
}
