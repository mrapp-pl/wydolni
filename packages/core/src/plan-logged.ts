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

export interface WithLoggedRunsOptions {
  /**
   * What a day whose runs are far from the plan (the recap's "off": outside ±50 %) becomes: "changed" (a run was
   * done, in another form — the week card's wording) or "planned" (not counted as done — the adherence proposal,
   * which must agree with the recap's compliance, where "off" is not a hit). Default "changed".
   */
  offAs?: "changed" | "planned";
}

/**
 * Plan days with the journal applied: still-"planned" entries of a date with logged runs become "done" when the day's
 * runs are within the recap's good/close band of the **day's** plan (all non-skipped entries of that date summed, as
 * in the recap), otherwise `offAs`. Entries the user marked keep their status; skipped stays skipped; days without a
 * run are unchanged. Several runs on one date are summed. Returns new objects; the input is not mutated.
 */
export function withLoggedRuns(days: readonly AdaptDay[], runs: readonly LoggedRun[], options: WithLoggedRunsOptions = {}): AdaptDay[] {
  const offAs = options.offAs ?? "changed";
  const byDate = new Map<string, { distanceKm: number; durationS: number }>();
  for (const r of runs) {
    const km = Number.isFinite(r.distanceKm) && r.distanceKm > 0 ? r.distanceKm : 0;
    const s = r.durationS !== undefined && Number.isFinite(r.durationS) && r.durationS > 0 ? r.durationS : 0;
    if (km === 0 && s === 0) continue;
    const e = byDate.get(r.date) ?? { distanceKm: 0, durationS: 0 };
    byDate.set(r.date, { distanceKm: e.distanceKm + km, durationS: e.durationS + s });
  }
  const planByDate = new Map<string, { distanceKm: number; durationS: number }>();
  for (const d of days) {
    if (d.status === "skipped") continue;
    const e = planByDate.get(d.date) ?? { distanceKm: 0, durationS: 0 };
    planByDate.set(d.date, { distanceKm: e.distanceKm + Math.max(0, d.distanceKm || 0), durationS: e.durationS + Math.max(0, d.durationS || 0) });
  }
  const statusByDate = new Map<string, AdaptDay["status"]>();
  for (const [date, done] of byDate) {
    const plan = planByDate.get(date);
    if (!plan) continue;
    const c = complianceOf(plan, done, true);
    statusByDate.set(date, c === "good" || c === "close" ? "done" : offAs);
  }
  return days.map((d) => {
    if (d.status !== "planned") return d;
    const status = statusByDate.get(d.date);
    return status === undefined || status === "planned" ? d : { ...d, status };
  });
}
