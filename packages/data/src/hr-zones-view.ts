// "Time in heart-rate bands" card on activity detail: which of its three states to show. The numbers come from core
// (`athleteZones`, `hrBands`, `timeInHrBands`); this only decides between "no card", "set up zones" and "bands".
// Same decision as the web card (apps/web/src/components/journal/HrZonesCard.tsx).

import { timeInHrBands, type TimeInZones } from "@wydolni/core/activity-analysis";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { hrBands, type HrBand } from "@wydolni/core/zones";
import { athleteInputFromZones, type ZonesRow } from "./profile";

export type HrZonesView =
  | { kind: "none" }
  | { kind: "noZones" }
  | { kind: "bands"; bands: HrBand[]; time: TimeInZones };

/**
 * - `none`: Strava-sourced row, no heart-rate samples, or the profile is still loading (`profile === undefined`);
 * - `noZones`: heart rate recorded but the profile has no usable zones (or no heart-rate time inside them);
 * - `bands`: four bands with time and share.
 */
export function hrZonesView(
  input: { source: string; samples: readonly ActivitySample[] | undefined },
  profile: ZonesRow | null | undefined,
): HrZonesView {
  const { source, samples } = input;
  if (source === "strava" || !samples?.some((s) => s.hr !== undefined) || profile === undefined) return { kind: "none" };
  const set = athleteZones(profile ? (athleteInputFromZones(profile) ?? {}) : {}).hr;
  const bands = hrBands(set);
  const time = timeInHrBands(samples, set);
  return bands && time && time.totalS > 0 ? { kind: "bands", bands, time } : { kind: "noZones" };
}
