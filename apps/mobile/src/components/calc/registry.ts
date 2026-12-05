// Kalkulatory w aplikacji — wybrane z listy na stronie /kalkulatory (apps/web/src/components/calc/registry.ts),
// z tymi samymi identyfikatorami i grupami. Teksty: calc.calculators.<id>; liczenie wyłącznie przez @wydolni/core.

import { MOBILE_CALC_SLUGS } from "@wydolni/core/site";

/** Klucze `MOBILE_CALC_SLUGS` (core): każdy kalkulator w aplikacji ma stronę metodyki na stronie. */
export type MobileCalcId = keyof typeof MOBILE_CALC_SLUGS;


export type MobileCalcGroup = "training" | "nutrition";

export const MOBILE_CALCULATORS: readonly { id: MobileCalcId; group: MobileCalcGroup }[] = [
  { id: "pace", group: "training" },
  { id: "predict", group: "training" },
  { id: "trainingPaces", group: "training" },
  { id: "hrZones", group: "training" },
  { id: "pbGap", group: "training" },
  { id: "speed", group: "training" },
  { id: "treadmillSpeed", group: "training" },
  { id: "course", group: "training" },
  { id: "timeConvert", group: "training" },
  { id: "progression", group: "training" },
  { id: "carbo", group: "nutrition" },
  { id: "gels", group: "nutrition" },
  { id: "runWalkPace", group: "training" },
  { id: "shoeCost", group: "training" },
  { id: "cutoff", group: "training" },
  { id: "heat", group: "training" },
  { id: "altitudePace", group: "training" },
  { id: "wind", group: "training" },
];

export const isMobileCalcId = (value: unknown): value is MobileCalcId =>
  typeof value === "string" && MOBILE_CALCULATORS.some((calc) => calc.id === value);

/** Goals of the calculators screen (same names as on the web hub: `calc.hub.goals.<goal>`). */
export const MOBILE_CALC_GOALS = ["before", "training", "paceTime", "trail", "fuelGear"] as const;
export type MobileCalcGoal = (typeof MOBILE_CALC_GOALS)[number];

/** Goal per calculator; the Record makes the compiler reject a calculator without one. */
export const MOBILE_CALC_GOAL: Record<MobileCalcId, MobileCalcGoal> = {
  pace: "paceTime",
  predict: "before",
  trainingPaces: "training",
  hrZones: "training",
  pbGap: "before",
  speed: "paceTime",
  treadmillSpeed: "paceTime",
  course: "trail",
  timeConvert: "paceTime",
  progression: "training",
  carbo: "fuelGear",
  gels: "fuelGear",
  runWalkPace: "paceTime",
  shoeCost: "fuelGear",
  cutoff: "trail",
  heat: "training",
  altitudePace: "trail",
  wind: "training",
};

/** Featured tools with a computed example (`calcExample` in core); all of them exist in the app. */
export const MOBILE_FEATURED = ["pace", "predict", "trainingPaces", "gels"] as const satisfies readonly MobileCalcId[];

/**
 * Next steps under a tool: up to `limit` other tools from the same goal, starting right after `id` in the goal's order
 * (so neighbours differ from tool to tool instead of always being the first three).
 */
export function mobileCalcNeighbours(id: MobileCalcId, limit = 3): MobileCalcId[] {
  const goal = MOBILE_CALC_GOAL[id];
  const ids = MOBILE_CALCULATORS.filter((calc) => MOBILE_CALC_GOAL[calc.id] === goal).map((calc) => calc.id);
  const at = ids.indexOf(id);
  return [...ids.slice(at + 1), ...ids.slice(0, at)].slice(0, limit);
}
