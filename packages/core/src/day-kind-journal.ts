// Day type from the journal (#2242): used for the nutrition day when neither a manual choice nor the plan decides.
// No new thresholds: catalog units map like plan entries (`dayKindFromPlan`), and "long" / "hard" are the same
// predicates as the recovery-meal check (`isLongSession`, `isHardSession`).
import { dayKindFromPlan, type DayKind } from "./meals";
import { isHardSession, isLongSession } from "./recovery-meal";

export interface JournalRunForKind {
  distanceKm: number | null;
  durationMin: number | null;
  /** perceived effort 1–10 */
  rpe?: number | null;
  /** catalog unit code saved on the activity (e.g. "D1") */
  unitCode?: string | null;
}

const RANK: Record<DayKind, number> = { rest: 0, easy: 1, quality: 2, long: 3, race: 4 };
const heavier = (a: DayKind, b: DayKind): DayKind => (RANK[b] > RANK[a] ? b : a);

/** "long" / "quality" / "easy" for the day's runs (the heaviest wins); null without runs. Never "race" or "rest". */
export function dayKindFromRuns(runs: readonly JournalRunForKind[]): DayKind | null {
  if (runs.length === 0) return null;
  let kind: DayKind = "easy";
  for (const r of runs) {
    const fromUnit = r.unitCode ? dayKindFromPlan([{ unit_code: r.unitCode, planned_distance_m: (r.distanceKm ?? 0) * 1000 }]) : null;
    if (fromUnit === "long" || fromUnit === "quality") kind = heavier(kind, fromUnit);
    const session = { durationMin: r.durationMin ?? 0, distanceKm: r.distanceKm, rpe: r.rpe };
    if (isLongSession(session)) kind = heavier(kind, "long");
    else if (isHardSession(session)) kind = heavier(kind, "quality");
  }
  return kind;
}
