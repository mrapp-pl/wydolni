// Maps Garmin Connect activity type keys (as found in the "Export Your Data" summaries and the Connect UI)
// to our `ActivitySport`. Pure; unknown keys fall back to "other" so nothing is silently counted as a run.

import type { ActivitySport } from "./activity-model";

const GARMIN_TYPE_KEYS: Readonly<Record<string, ActivitySport>> = {
  running: "run",
  street_running: "run",
  track_running: "run",
  indoor_running: "treadmill",
  treadmill_running: "treadmill",
  virtual_run: "treadmill",
  trail_running: "trail_run",
  walking: "walk",
  casual_walking: "walk",
  speed_walking: "walk",
  hiking: "hike",
  cycling: "ride",
  road_biking: "ride",
  gravel_cycling: "ride",
  mountain_biking: "ride",
  indoor_cycling: "ride",
  virtual_ride: "ride",
  e_bike_fitness: "ride",
  e_bike_mountain: "ride",
  lap_swimming: "swim",
  open_water_swimming: "swim",
  strength_training: "strength",
};

/** Garmin Connect `typeKey` (case and separators are normalised) -> our sport. */
export function garminActivityType(typeKey: unknown): ActivitySport {
  if (typeof typeKey !== "string") return "other";
  const key = typeKey.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return Object.hasOwn(GARMIN_TYPE_KEYS, key) ? GARMIN_TYPE_KEYS[key]! : "other";
}
