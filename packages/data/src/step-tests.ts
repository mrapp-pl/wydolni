// Earlier step tests of the same person, found in the recordings (nothing marks an activity as a test in the database).

import { sortBySimilarity } from "@wydolni/core/activity-compare";
import { isRunLike } from "@wydolni/core/activity-model";
import { type StepTest, stepTestFromSamples } from "@wydolni/core/step-test";
import type { ActivitiesRepo, ActivityRow } from "./activities";

/** A repeated protocol covers a similar distance, so only the closest recordings are opened. */
export const STEP_TEST_CANDIDATES = 12;
const MAX_DISTANCE_DIFF = 0.3;
/** Earlier tests shown next to the current one. */
export const EARLIER_TESTS_SHOWN = 3;

export interface EarlierStepTest {
  id: string;
  localDate: string;
  test: StepTest;
}

/** Newest first. Rows from Strava are never analysed; a recording that cannot be read is skipped. */
export async function earlierStepTests(repo: Pick<ActivitiesRepo, "list" | "getStream">, activity: Pick<ActivityRow, "id" | "distance_m" | "started_at">): Promise<EarlierStepTest[]> {
  const distance = activity.distance_m;
  if (!distance) return [];
  const rows = (await repo.list()).filter(
    (r) =>
      r.source !== "strava" &&
      isRunLike(r.sport) &&
      r.started_at < activity.started_at &&
      r.distance_m !== null &&
      Math.abs(r.distance_m - distance) <= distance * MAX_DISTANCE_DIFF,
  );
  const found: EarlierStepTest[] = [];
  for (const row of sortBySimilarity(activity, rows).slice(0, STEP_TEST_CANDIDATES)) {
    const stream = await repo.getStream(row.id).catch(() => null);
    const test = stepTestFromSamples(stream?.samples);
    if (test) found.push({ id: row.id, localDate: row.local_date, test });
  }
  return found.sort((a, b) => b.localDate.localeCompare(a.localDate)).slice(0, EARLIER_TESTS_SHOWN);
}
