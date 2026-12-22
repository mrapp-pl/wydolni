// "Did I eat for recovery?": after a long or hard session, compare carbs and protein logged in the following hours with
// the common sports-nutrition guideline per kg of body weight. Data and reason codes only — the UI writes the text.
// Informational, never a scold: no session, no body weight, or nothing logged in the window → null (nothing is shown).

import { LONG_RUN_FROM_KM } from "./meals";

export const RECOVERY_MEAL = {
  /** meals logged up to this long after the session ended are checked */
  windowMin: 240,
  carbsGPerKg: 1.0,
  proteinGPerKg: 0.3,
  /** below this part of the guideline a nutrient is `low` (same tolerance as the hard-day fuel check) */
  lowBelow: 0.8,
  /** a session is "long or hard" from this duration… */
  longMin: 75,
  /** …or this distance… */
  longKm: LONG_RUN_FROM_KM,
  /** …or from this perceived effort (1–10) when it lasted at least `hardMinMin` minutes */
  hardRpe: 7,
  hardMinMin: 30,
} as const;

export interface RecoverySession {
  /** minutes since local midnight when the session started */
  startMin: number;
  durationMin: number;
  distanceKm?: number | null;
  /** perceived effort 1–10 */
  rpe?: number | null;
}

export interface RecoveryMeal {
  /** minutes since local midnight when the meal was eaten/logged */
  atMin: number;
  carbsG: number | null;
  proteinG: number | null;
}

export type RecoveryStatus = "ok" | "low";

export interface RecoveryNutrient {
  /** null = no meal in the window had a value for it */
  loggedG: number | null;
  targetG: number;
  /** grams still missing to the guideline (0 when ok or unknown) */
  gapG: number;
  status: RecoveryStatus | "unknown";
}

export interface RecoveryMealNote {
  /** minutes since local midnight when the checked session ended */
  sessionEndMin: number;
  mealsInWindow: number;
  carbs: RecoveryNutrient;
  protein: RecoveryNutrient;
  /** overall: `low` when any known nutrient is low */
  status: RecoveryStatus;
  /** nutrients to suggest adding ("consider adding…"), in display order */
  hints: Array<"carbs" | "protein">;
}

const finite = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Long by duration or distance (the `long` day kind). */
export function isLongSession(s: RecoverySession): boolean {
  const C = RECOVERY_MEAL;
  if (!finite(s.durationMin) || s.durationMin <= 0) return false;
  if (s.durationMin >= C.longMin) return true;
  return finite(s.distanceKm) && s.distanceKm >= C.longKm;
}

/** Hard by perceived effort over at least `hardMinMin` minutes (the `quality` day kind). */
export function isHardSession(s: RecoverySession): boolean {
  const C = RECOVERY_MEAL;
  if (!finite(s.durationMin) || s.durationMin <= 0) return false;
  return finite(s.rpe) && s.rpe >= C.hardRpe && s.durationMin >= C.hardMinMin;
}

export function isLongOrHardSession(s: RecoverySession): boolean {
  return isLongSession(s) || isHardSession(s);
}

/**
 * A day's runs → the day kind they imply: `long` when any run is long, else `quality` when any is hard, else `easy`;
 * null without runs. Same thresholds as `isLongOrHardSession`, so there is one rule for "long or hard".
 */
export function dayKindFromRuns(runs: readonly RecoverySession[]): "long" | "quality" | "easy" | null {
  if (runs.length === 0) return null;
  if (runs.some(isLongSession)) return "long";
  if (runs.some(isHardSession)) return "quality";
  return "easy";
}

function nutrient(values: Array<number | null>, targetG: number): RecoveryNutrient {
  const known = values.filter((v): v is number => finite(v) && v >= 0);
  if (known.length === 0) return { loggedG: null, targetG, gapG: 0, status: "unknown" };
  const loggedG = known.reduce((a, b) => a + b, 0);
  const ok = loggedG >= targetG * RECOVERY_MEAL.lowBelow;
  return { loggedG: Math.round(loggedG * 10) / 10, targetG, gapG: ok ? 0 : Math.round((targetG - loggedG) * 10) / 10, status: ok ? "ok" : "low" };
}

/** A long or hard session and the time after it that the recovery note looks at. Minutes since the day's local midnight. */
export interface RecoveryWindow<T extends RecoverySession = RecoverySession> {
  session: T;
  startMin: number;
  /** when the session ended = when the window opens; can pass 1440 */
  sessionEndMin: number;
  /** when the window closes: `windowMin` later or at the start of the next session; can pass 1440 */
  windowEndMin: number;
  /** `windowEndMin` cut at 24:00 for the day's timeline; null when the session itself ended at or after midnight */
  shownEndMin: number | null;
}

/** Windows of a day's long and hard sessions in time order — the one rule for the recovery note and the timeline. */
export function recoveryWindows<T extends RecoverySession>(sessions: readonly T[]): RecoveryWindow<T>[] {
  const sorted = sessions.filter((s) => finite(s.startMin) && finite(s.durationMin) && s.durationMin > 0).sort((a, b) => a.startMin - b.startMin);
  return sorted.flatMap((session, i) => {
    if (!isLongOrHardSession(session)) return [];
    const sessionEndMin = session.startMin + session.durationMin;
    const next = sorted[i + 1];
    const windowEndMin = Math.min(sessionEndMin + RECOVERY_MEAL.windowMin, next ? next.startMin : Infinity);
    return [{ session, startMin: session.startMin, sessionEndMin, windowEndMin, shownEndMin: sessionEndMin >= 1440 ? null : Math.min(windowEndMin, 1440) }];
  });
}

/** Whether a meal at `atMin` falls in the window (both ends included). */
export function inRecoveryWindow(w: Pick<RecoveryWindow, "sessionEndMin" | "windowEndMin">, atMin: number): boolean {
  return finite(atMin) && atMin >= w.sessionEndMin && atMin <= w.windowEndMin;
}

/**
 * One day's sessions and meals → a note about the latest long/hard session that has meals logged in its window,
 * or null. A session's window ends at the earlier of `windowMin` after it ended and the start of the next session.
 */
export function recoveryMealCheck(input: {
  bodyWeightKg: number | null;
  sessions: readonly RecoverySession[];
  meals: readonly RecoveryMeal[];
}): RecoveryMealNote | null {
  const C = RECOVERY_MEAL;
  if (!finite(input.bodyWeightKg) || input.bodyWeightKg <= 0) return null;
  const carbsTarget = Math.round(C.carbsGPerKg * input.bodyWeightKg);
  const proteinTarget = Math.round(C.proteinGPerKg * input.bodyWeightKg);

  for (const w of recoveryWindows(input.sessions).reverse()) {
    const inWindow = input.meals.filter((m) => inRecoveryWindow(w, m.atMin));
    if (inWindow.length === 0) continue;
    const carbs = nutrient(inWindow.map((m) => m.carbsG), carbsTarget);
    const protein = nutrient(inWindow.map((m) => m.proteinG), proteinTarget);
    const hints: Array<"carbs" | "protein"> = [];
    if (carbs.status === "low") hints.push("carbs");
    if (protein.status === "low") hints.push("protein");
    return { sessionEndMin: w.sessionEndMin, mealsInWindow: inWindow.length, carbs, protein, status: hints.length > 0 ? "low" : "ok", hints };
  }
  return null;
}
