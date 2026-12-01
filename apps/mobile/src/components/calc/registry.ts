// Kalkulatory w aplikacji — te same co na stronie /kalkulatory (apps/web/src/components/calc/registry.ts),
// w tej samej kolejności i grupach. Teksty: calc.calculators.<id>; liczenie wyłącznie przez @wydolni/core.

export type MobileCalcId = "pace" | "predict" | "trainingPaces" | "hrZones" | "pbGap" | "course" | "carbo" | "gels";

export type MobileCalcGroup = "training" | "nutrition";

export const MOBILE_CALCULATORS: readonly { id: MobileCalcId; group: MobileCalcGroup }[] = [
  { id: "pace", group: "training" },
  { id: "predict", group: "training" },
  { id: "trainingPaces", group: "training" },
  { id: "hrZones", group: "training" },
  { id: "pbGap", group: "training" },
  { id: "course", group: "training" },
  { id: "carbo", group: "nutrition" },
  { id: "gels", group: "nutrition" },
];

export const isMobileCalcId = (value: unknown): value is MobileCalcId =>
  typeof value === "string" && MOBILE_CALCULATORS.some((calc) => calc.id === value);
