// One rule for "was this planned day done?" (#2130): a plan day the user did not tick still counts when a run was
// logged on its date — the same matching the last-week recap uses (`complianceOf` in week-recap.ts). Used by the
// weekly adherence proposal and the "this week" consistency card, so the cards on one screen never disagree.

import type { AdaptDay } from "./plan-adapt";
import { complianceOf } from "./week-recap";

export interface LoggedRun {
  date: string;
  distanceKm: number;
  durationS?: number;
}

/**
 * Plan days with the journal applied: a day still "planned" with a run logged on its date becomes "done" when the
 * run is within the recap's good/close band of the planned amount, otherwise "changed" (a different run, still a
 * run). Days the user marked keep their status; a skipped day stays skipped; days without a run are unchanged.
 * Several runs on one date are summed (as in the recap). Returns new objects; the input is not mutated.
 */
export function withLoggedRuns(days: readonly AdaptDay[], runs: readonly LoggedRun[]): AdaptDay[] {
  const byDate = new Map<string, { distanceKm: number; durationS: number }>();
  for (const r of runs) {
    const km = Number.isFinite(r.distanceKm) && r.distanceKm > 0 ? r.distanceKm : 0;
    const s = r.durationS !== undefined && Number.isFinite(r.durationS) && r.durationS > 0 ? r.durationS : 0;
    if (km === 0 && s === 0) continue;
    const e = byDate.get(r.date) ?? { distanceKm: 0, durationS: 0 };
    byDate.set(r.date, { distanceKm: e.distanceKm + km, durationS: e.durationS + s });
  }
  return days.map((d) => {
    if (d.status !== "planned") return d;
    const done = byDate.get(d.date);
    if (!done) return d;
    const status = complianceOf({ distanceKm: d.distanceKm, durationS: d.durationS }, done, true);
    return { ...d, status: status === "good" || status === "close" ? "done" : "changed" };
  });
}
