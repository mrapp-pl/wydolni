// The weekly report without repeats: which sentence opens it and which "vs last week" chips still say something new
// next to the observations (issue #2312). Import: "@wydolni/core/week-report".

import type { WeekDelta, WeekDeltaKey } from "./week-deltas";
import { OBSERVATION_RULES, type Observation, type ObservationRule } from "./week-observations";

/** `list` = show the observations; `quiet` = enough entries, nothing stands out; `thin` = too few entries to say anything. */
export type WeekNoteKind = "list" | "quiet" | "thin";

export function weekNoteKind(observations: readonly Observation[], loggedDays: number): WeekNoteKind {
  if (observations.length > 0) return "list";
  return loggedDays >= OBSERVATION_RULES.minLoggedDays ? "quiet" : "thin";
}

/** Observations that already give the number of a chip. */
const SAID_BY: Record<WeekDeltaKey, readonly ObservationRule[]> = {
  kcal: [],
  runKm: ["VOLUME_UP", "VOLUME_DOWN"],
  sleepHours: ["SLEEP_SHORT", "SLEEP_UP", "SLEEP_DOWN", "RHR_ELEVATED_SLEEP"],
  weightKg: ["WEIGHT_CHANGE", "WEIGHT_LOSS_FAST"],
};

/** The chips whose number no observation above them has given yet. */
export function deltasNotSaid(deltas: readonly WeekDelta[], observations: readonly Observation[]): WeekDelta[] {
  const said = new Set(observations.map((o) => o.rule));
  return deltas.filter((d) => !SAID_BY[d.key].some((rule) => said.has(rule)));
}
