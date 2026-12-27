// The heart-rate inputs of the training load (core `hr-load.ts`): HRmax and threshold from the current zones version,
// resting heart rate from the last 28 days of `wellness_days`. Health data: read only, never logged, never public.

import { resolveHrLoadInputs, type HrLoadInputs } from "@wydolni/core/hr-load";
import { BASELINE, personalThresholds } from "@wydolni/core/wellness";
import { addDays } from "@wydolni/core/local-day";
import { createConsentsRepo } from "./consents";
import { optionalCollection } from "./optional";
import { createProfileRepo } from "./profile";
import type { KeyValueStore } from "./store";
import type { WellnessDay } from "./wellness";
import { LOCAL_USER_ID } from "./index";

export interface HrLoadOptions {
  /**
   * May the resting heart rate be read? Omitted = the user's own store: decided by their health-data consent.
   * A coach passes whether the athlete shared health data (`wellness_read`); RLS checks it again.
   */
  readResting?: boolean;
}

export async function loadHrLoadInputs(store: KeyValueStore, today: string, options: HrLoadOptions = {}): Promise<HrLoadInputs> {
  const zones = await createProfileRepo(store).current(today);
  const allowed = options.readResting ?? (await createConsentsRepo(store).isGranted("health_data"));
  let resting: number | null = null;
  if (allowed) {
    const from = addDays(today, -BASELINE.days);
    const wellness = await optionalCollection<WellnessDay>(store, "wellness_days");
    const rows = wellness ? await wellness.list((w) => w.user_id === LOCAL_USER_ID && w.day >= from && w.day < today) : [];
    resting = personalThresholds(rows, today).rhrBaseline ?? null;
  }
  return resolveHrLoadInputs({ hrMax: zones?.hr_max, lthr: zones?.lthr, lt1: zones?.lt1_hr, lt2: zones?.lt2_hr, hrRest: resting ?? zones?.hr_rest });
}
