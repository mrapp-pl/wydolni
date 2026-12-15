// "Why this number?" for the daily kcal target: a typed, ordered list of the inputs and rules that `dayTarget` already
// applied. Adds no calculation: every value is read from the `DayTargetResult` (and the few facts next to it), so the
// sheet can never disagree with the number on screen. Wording lives in the translation files; guidance only.

import type { DayKind, DayTargetResult } from "./meals";

export type TargetReason =
  /** Not enough data for a target (no profile or no weight): the only reason returned then. */
  | { code: "noData" }
  /** Energy need of the day (kcal) and how much of it came from the run. */
  | { code: "energy"; tdeeKcal: number; runKcal: number }
  /** The day type (rest, easy, quality, long, race) that sets the carbohydrate range. */
  | { code: "dayKind"; kind: DayKind; source: "manual" | "plan" | "default" }
  /** A run of the day with its distance, taken from the journal, the plan or typed in by the user. */
  | { code: "run"; km: number; source: "journal" | "manual" | "plan" }
  /** Strength training of the day: logged in the journal, or estimated from the sets logged in the strength module. */
  | { code: "strength"; minutes: number; kcal: number; source: "journal" | "module" }
  | { code: "deficit"; kcal: number; from: "goal" | "manual" }
  | { code: "surplus"; kcal: number; from: "goal" | "manual" }
  /** No deficit today because the day is a training or race day. */
  | { code: "exempt"; kind: DayKind }
  | { code: "maintenance" }
  | { code: "minor" }
  | { code: "carbsProtected" }
  | { code: "carbsReduced" }
  | { code: "kcalFloor"; kcal: number }
  /** Protein, fat and carbohydrate ranges are counted from this (reference) body weight. */
  | { code: "weightBasis"; referenceKg: number; actualKg: number | null };

export interface TargetReasonsInput {
  target: DayTargetResult | null;
  kind: DayKind;
  kindSource: "manual" | "plan" | "default";
  runKm: number;
  runSource: "journal" | "manual" | "plan" | "none";
  energySource: "goal" | "manual";
  weightKg: number | null;
  /** minutes of strength training counted in the target and where they came from (absent = none) */
  strengthMin?: number;
  strengthSource?: "journal" | "module" | "none";
}

/** Reasons behind the day's kcal target, most important first. A day without a target returns `[{ code: "noData" }]`. */
export function dayTargetReasons(input: TargetReasonsInput): TargetReason[] {
  const { target } = input;
  if (target === null) return [{ code: "noData" }];
  const out: TargetReason[] = [{ code: "energy", tdeeKcal: Math.round(target.energy.tdee), runKcal: Math.round(target.energy.run) }];
  if (input.runSource !== "none" && input.runKm > 0) out.push({ code: "run", km: input.runKm, source: input.runSource });
  const strengthSource = input.strengthSource ?? "none";
  if (strengthSource !== "none" && (input.strengthMin ?? 0) > 0 && target.energy.strength > 0.5) {
    out.push({ code: "strength", minutes: Math.round(input.strengthMin ?? 0), kcal: Math.round(target.energy.strength), source: strengthSource });
  }
  out.push({ code: "dayKind", kind: input.kind, source: input.kindSource });
  if (!target.reductionAllowed) out.push({ code: "minor" });
  if (target.surplus > 0.5) out.push({ code: "surplus", kcal: Math.round(target.surplus), from: input.energySource });
  else if (target.deficit > 0.5) out.push({ code: "deficit", kcal: Math.round(target.deficit), from: input.energySource });
  else if (target.exempt) out.push({ code: "exempt", kind: input.kind });
  else out.push({ code: "maintenance" });
  if (target.carbsProtected) out.push({ code: "carbsProtected" });
  if (target.carbsReduced) out.push({ code: "carbsReduced" });
  if (target.kcalFloor !== null) out.push({ code: "kcalFloor", kcal: Math.round(target.kcalFloor) });
  out.push({ code: "weightBasis", referenceKg: target.macros.referenceWeightKg, actualKg: input.weightKg });
  return out;
}
