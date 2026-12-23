// Which Trends content belongs to which app module (#2170). With running switched off, running-only cards, notes and
// deltas are hidden; with nutrition off, the eating ones. Content without a module (sleep, weight, training load from
// any sport) always shows. No choice saved (`null`) = show everything, exactly as before modules existed.
import { type AppModule, isModuleOn } from "./app-modules";
import type { MonthDeltaKey } from "./month-deltas";
import type { PatternKind } from "./patterns-card";
import type { WeekDeltaKey } from "./week-deltas";
import type { ObservationRule } from "./week-observations";
import type { TrainingKind } from "./week-time";

/** Trends cards tied to a module. A card listed with several modules shows when any of them is on. */
export type TrendsCard =
  | "weekConsistency"
  | "weekMissed"
  | "volumeVsUsual"
  | "monthRecords"
  | "easyRunEffort"
  | "runnerForm"
  | "intakeWeight"
  | "energyExpenditure"
  | "weekLoadIntake"
  | "kcalChart";

export const TRENDS_CARD_MODULES: Readonly<Record<TrendsCard, readonly AppModule[]>> = {
  weekConsistency: ["running"], // planned runs vs logged runs
  weekMissed: ["running"],
  volumeVsUsual: ["running"], // running km vs the usual
  monthRecords: ["running"], // run days, km, longest run
  easyRunEffort: ["running"],
  runnerForm: ["running"], // pace against heart rate and cadence of easy runs
  intakeWeight: ["nutrition"],
  energyExpenditure: ["nutrition"], // TDEE from intake and weight
  weekLoadIntake: ["running", "nutrition", "strength"], // 8 weeks side by side; its columns follow `weekLoadColumns`
  kcalChart: ["nutrition"],
};

/** Week notes that only make sense with a module on; the rest (load, rest days, sleep, weight) always apply. */
export const OBSERVATION_MODULE: Readonly<Partial<Record<ObservationRule, AppModule>>> = {
  LONG_RUN_DOMINATES: "running",
  LONG_RUN_JUMP: "running",
  VOLUME_UP: "running",
  VOLUME_DOWN: "running",
  CONSISTENT: "running",
  STRENGTH_BEFORE_KEY_RUN: "running",
  NUTRITION_UNDER: "nutrition",
  NUTRITION_OVER: "nutrition",
  NUTRITION_ON_TARGET: "nutrition",
  PROTEIN_SPREAD: "nutrition",
  WEEKEND_HIGHER: "nutrition",
  WEEKEND_LOWER: "nutrition",
  HARD_DAYS_MORE: "nutrition",
  HARD_DAYS_LESS: "nutrition",
};

const DELTA_MODULE: Readonly<Partial<Record<WeekDeltaKey | MonthDeltaKey, AppModule>>> = {
  runKm: "running",
  sessions: "running",
  longRunKm: "running",
  kcal: "nutrition",
};

const on = (modules: readonly AppModule[] | null, module: AppModule | undefined) =>
  modules === null || module === undefined || isModuleOn(modules, module);

export function trendsCardVisible(card: TrendsCard, modules: readonly AppModule[] | null): boolean {
  return modules === null || TRENDS_CARD_MODULES[card].some((m) => isModuleOn(modules, m));
}

/** For `trendsObservations({ allow })`: hidden notes must not take one of the three places on the card. */
export function observationAllowed(rule: ObservationRule, modules: readonly AppModule[] | null): boolean {
  return on(modules, OBSERVATION_MODULE[rule]);
}

/** Which columns of the 8-week table to show; weight and the week always, strength when its data is passed. */
export function weekLoadColumns(modules: readonly AppModule[] | null): { running: boolean; nutrition: boolean } {
  return { running: on(modules, "running"), nutrition: on(modules, "nutrition") };
}

/** Training time by kind (`weekTimeByKind`) without running when it is off; null with fewer than two kinds left, as there. */
export function weekTimeForModules<T extends { kind: TrainingKind }>(time: readonly T[] | null, modules: readonly AppModule[] | null): T[] | null {
  const kinds = (time ?? []).filter((k) => k.kind !== "run" || on(modules, "running"));
  return kinds.length >= 2 ? kinds : null;
}

/** "Sleep and next-day pace" needs running, "intake and weight change" needs nutrition; sleep and energy always apply. */
const PATTERN_MODULE: Readonly<Partial<Record<PatternKind, AppModule>>> = { sleepPace: "running", intakeWeight: "nutrition" };

export function patternsForModules<T extends { kind: PatternKind }>(patterns: readonly T[], modules: readonly AppModule[] | null): T[] {
  return patterns.filter((p) => on(modules, PATTERN_MODULE[p.kind]));
}

export function deltasForModules<T extends { key: WeekDeltaKey | MonthDeltaKey }>(deltas: readonly T[], modules: readonly AppModule[] | null): T[] {
  return deltas.filter((d) => on(modules, DELTA_MODULE[d.key]));
}
