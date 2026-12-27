// Applies an accepted "your form may have changed" suggestion: a new zones version with only T10K replaced.
// Shared by web and mobile; the note text is passed in (this package has no UI strings).

import { athleteZones } from "@wydolni/core/athlete";
import type { FitnessUpdateSuggestion } from "@wydolni/core/fitness-update";
import { athleteInputFromZones, type ProfileRepo, type ZonesRow } from "./profile";

/** New zones version = previous one with T10K swapped; heart-rate and lab data stay unchanged. */
export async function applyFitnessSuggestion(
  repo: Pick<ProfileRepo, "addVersion">,
  current: ZonesRow,
  suggestion: FitnessUpdateSuggestion,
  today: string,
  note: string,
) {
  const base = athleteInputFromZones(current);
  const basis = { kind: "10k" as const, timeSeconds: Math.round(suggestion.suggestedT10kSPerKm * 10) };
  const zones = athleteZones({ ...base, basis, t10k: null });
  return repo.addVersion({
    validFrom: today,
    source: base?.hrReport || (current.lt1_hr && current.lt2_hr) ? "lab_test" : "field_test",
    hrMax: current.hr_max,
    hrRest: current.hr_rest,
    lthr: current.lthr,
    lt1Hr: current.lt1_hr,
    lt2Hr: current.lt2_hr,
    lt1PaceSecPerKm: current.lt1_pace_s_per_km,
    lt2PaceSecPerKm: current.lt2_pace_s_per_km,
    paceZones: { basis, t10k: zones.t10k },
    hrZones: zones.hr,
    note,
  });
}
