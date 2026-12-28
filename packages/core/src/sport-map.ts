// One shared key table for every import path (Apple Health / Health Connect names, Garmin Connect type keys, TCX
// Sport attributes, FIT sport names). Pure. Unknown keys return "other" so nothing is silently counted as a run.

import type { ActivitySport } from "./activity-model";

const SPORT_KEYS: Readonly<Record<string, ActivitySport>> = {
  running: "run",
  run: "run",
  street_running: "run",
  track_running: "run",
  track_and_field_running: "run",
  road_running: "run",
  jogging: "run",
  indoor_running: "treadmill",
  treadmill_running: "treadmill",
  virtual_run: "treadmill",
  trail_running: "trail_run",
  walking: "walk",
  walk: "walk",
  casual_walking: "walk",
  speed_walking: "walk",
  indoor_walking: "walk",
  hiking: "hike",
  hike: "hike",
  cycling: "ride",
  biking: "ride",
  road_biking: "ride",
  gravel_cycling: "ride",
  mountain_biking: "ride",
  indoor_cycling: "ride",
  virtual_ride: "ride",
  e_bike_fitness: "ride",
  e_bike_mountain: "ride",
  e_biking: "ride",
  swimming: "swim",
  lap_swimming: "swim",
  open_water_swimming: "swim",
  strength_training: "strength",
  traditional_strength_training: "strength",
  functional_strength_training: "strength",
};

/** Normalises a platform sport name ("Functional Strength-Training", "eBiking") to a table key. */
export function sportKey(raw: string): string {
  return raw
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

/** Platform sport name → our sport; unknown (or non-string) → "other". */
export function sportFromKey(raw: unknown): ActivitySport {
  if (typeof raw !== "string") return "other";
  const key = sportKey(raw);
  return Object.hasOwn(SPORT_KEYS, key) ? SPORT_KEYS[key]! : "other";
}

/** Every key in the shared table (for parity tests). */
export const SHARED_SPORT_KEYS: readonly string[] = Object.keys(SPORT_KEYS);
