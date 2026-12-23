// Easy-running share per week for the 8-week table on Trends (#2171): reads heart-rate recordings of the 8 weeks once
// and lets core count (`weeklyEasyShare`). Shared by web and phone.

import { timeInHrBands, type TimeInZones } from "@wydolni/core/activity-analysis";
import { isRunLike } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { weeklyEasyShare } from "@wydolni/core/week-easy-share";
import { WEEK_LOAD_INTAKE } from "@wydolni/core/week-load-intake";
import type { HrZoneSet } from "@wydolni/core/zones";
import { createActivitiesRepo } from "./activities";
import { athleteInputFromZones, createProfileRepo } from "./profile";
import type { KeyValueStore } from "./store";

/** Heart-rate zones of the user's current profile; null when the profile has none. */
export async function currentHrZones(store: KeyValueStore, today: string): Promise<HrZoneSet | null> {
  const row = await createProfileRepo(store).current(today);
  return row ? athleteZones(athleteInputFromZones(row) ?? {}).hr : null;
}

/**
 * Counted runs of this session, so coming back to Trends does not download the recordings again. The key has the zones
 * and `updated_at`, so new zones or an edited run are counted anew. Only minutes per zone, in memory, never stored.
 */
const counted = new Map<string, TimeInZones | null>();
const COUNTED_MAX = 500;

/**
 * Whole percent of heart-rate time in the easy zone per week, oldest first, for the same weeks as `weekLoadVsIntake`;
 * null for a week with fewer than two runs with heart rate. Null altogether when no week has a value. Strava rows are
 * never read.
 */
export async function loadWeeklyEasyShare(store: KeyValueStore, today: string): Promise<(number | null)[] | null> {
  const zones = await currentHrZones(store, today);
  if (!zones) return null;
  const repo = createActivitiesRepo(store);
  const thisWeek = startOfWeek(today);
  const weeks = Array.from({ length: WEEK_LOAD_INTAKE.weeks }, (_, i) => addDays(thisWeek, -7 * (WEEK_LOAD_INTAKE.weeks - 1 - i)));
  const runs = (await repo.list()).filter(
    (a) => a.source !== "strava" && isRunLike(a.sport) && a.avg_hr !== null && a.local_date >= weeks[0]! && a.local_date <= today,
  );
  const key = (a: (typeof runs)[number]) => `${a.id}|${a.updated_at}|${JSON.stringify(zones)}`;
  const missing = runs.filter((a) => !counted.has(key(a)));
  if (counted.size + missing.length > COUNTED_MAX) counted.clear();
  const toRead = runs.filter((a) => !counted.has(key(a)));
  const streams = await repo.getStreams(toRead.map((a) => a.id));
  for (const a of toRead) counted.set(key(a), timeInHrBands(streams.get(a.id)?.samples ?? [], zones));
  const shares = weeklyEasyShare(
    weeks,
    runs.map((a) => ({ date: a.local_date, zones: counted.get(key(a)) ?? null })),
  );
  return shares.some((s) => s !== null) ? shares : null;
}
