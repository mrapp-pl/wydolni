// Runner goals for the calculators hub (web, panel). Display only: no change to URLs or maths.
// Built on the task categories in categories.ts, with explicit overrides for trail and nutrition/gear tools.
import type { GoalTone } from "@/components/ui/GoalTile";
import { FEATURED_EXAMPLE_IDS, type FeaturedExampleId } from "@wydolni/core/calc-examples";
import { CALC_CATEGORY, type CalcCategory } from "./categories";
import { CALCULATORS, type CalcId } from "./registry";

export const CALC_GOALS = ["before", "training", "paceTime", "trail", "fuelGear"] as const;
export type CalcGoal = (typeof CALC_GOALS)[number];

export const GOAL_TONE: Record<CalcGoal, GoalTone> = { before: "move", training: "body", paceTime: "accent", trail: "rest", fuelGear: "food" };

const TRAIL: readonly CalcId[] = ["kmEffort", "cutoff", "aidSplits", "verticalSpeed", "naismith", "slopePace", "course", "routeGrade", "hillRepeats", "altitudePace"];
const FUEL_GEAR: readonly CalcId[] = ["carbo", "gels", "runKcal", "shoeMileage", "shoeCost", "raceBudget", "outfit"];

const BY_CATEGORY: Record<CalcCategory, CalcGoal> = {
  goals: "before",
  raceDay: "before",
  training: "training",
  conditions: "training",
  paceTimes: "paceTime",
  adjustments: "paceTime",
  converters: "paceTime",
  gear: "fuelGear",
};

export function goalOf(id: CalcId): CalcGoal {
  if (TRAIL.includes(id)) return "trail";
  if (FUEL_GEAR.includes(id)) return "fuelGear";
  return BY_CATEGORY[CALC_CATEGORY[id]];
}

export function calcsForGoal(goal: CalcGoal): CalcId[] {
  return CALCULATORS.filter((c) => goalOf(c.id) === goal).map((c) => c.id);
}

/** The featured tools (cards with a computed example). Order = order on the hub. */
export const FEATURED: readonly (CalcId & FeaturedExampleId)[] = FEATURED_EXAMPLE_IDS;

/** Max entries shown in a goal before the nested "show all" disclosure. All stay in the DOM. */
export const GOAL_PREVIEW = 8;
