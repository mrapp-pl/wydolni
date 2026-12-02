// Kalkulatory w aplikacji — wybrane z listy na stronie /kalkulatory (apps/web/src/components/calc/registry.ts),
// z tymi samymi identyfikatorami i grupami. Teksty: calc.calculators.<id>; liczenie wyłącznie przez @wydolni/core.

export type MobileCalcId = "pace" | "predict" | "trainingPaces" | "hrZones" | "pbGap" | "speed" | "course" | "progression" | "carbo" | "gels" | "runWalkPace";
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
  { id: "progression", group: "training" },
  { id: "timeConvert", group: "training" },
  { id: "carbo", group: "nutrition" },
  { id: "gels", group: "nutrition" },
  { id: "runWalkPace", group: "training" },
  { id: "shoeCost", group: "training" },
  { id: "cutoff", group: "training" },
];

export const isMobileCalcId = (value: unknown): value is MobileCalcId =>
  typeof value === "string" && MOBILE_CALCULATORS.some((calc) => calc.id === value);
