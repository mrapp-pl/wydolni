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
  sport?: string;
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
export function isLongSession(s: Pick<RecoverySession, "durationMin" | "distanceKm">): boolean {
  const C = RECOVERY_MEAL;
  if (!finite(s.durationMin) || s.durationMin <= 0) return false;
  if (s.durationMin >= C.longMin) return true;
  return finite(s.distanceKm) && s.distanceKm >= C.longKm;
}

/** Hard by perceived effort over at least `hardMinMin` minutes (the `quality` day kind). */
export function isHardSession(s: Pick<RecoverySession, "durationMin" | "rpe">): boolean {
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

/**
 * A long or hard session and the time after it that the recovery note looks at. Minutes since the day's local midnight.
 * Sessions that overlap or follow each other without a break are one block (a manual entry plus the watch file of the
 * same run, a warm-up run straight into weights): `startMin` and `sessionEndMin` are those of the whole block.
 */
export interface RecoveryWindow<T extends RecoverySession = RecoverySession> {
  /** the block's longest long or hard session */
  session: T;
  /** the block's sessions as the user did them, in time order: a run and the weights right after it are two parts */
  parts: RecoveryPart<T>[];
  startMin: number;
  /** when the block ended = when the window opens; can pass 1440 */
  sessionEndMin: number;
  /** when the window closes: `windowMin` later or at the start of the next block; never before `sessionEndMin`, can pass 1440 */
  windowEndMin: number;
  /** `windowEndMin` cut at 24:00 for the day's timeline; null when the block itself ended at or after midnight */
  shownEndMin: number | null;
}

/** One training inside a block; two records of the same training (or a run split in two) are one part. */
export interface RecoveryPart<T extends RecoverySession = RecoverySession> {
  session: T;
  startMin: number;
  endMin: number;
}

/**
 * Another sport starts a new part, unless it mostly overlaps the previous one (the same training saved twice under two
 * sports). Start times are whole minutes, so a small overlap between back-to-back sessions is normal.
 */
function blockParts<T extends RecoverySession>(sessions: readonly T[]): RecoveryPart<T>[] {
  const parts: RecoveryPart<T>[] = [];
  for (const s of sessions) {
    const endMin = s.startMin + s.durationMin;
    const last = parts.at(-1);
    const overlap = last ? Math.min(last.endMin, endMin) - s.startMin : 0;
    if (last && (last.session.sport === s.sport || overlap > Math.min(s.durationMin, last.endMin - last.startMin) / 2)) {
      if (s.durationMin > last.session.durationMin) last.session = s;
      last.endMin = Math.max(last.endMin, endMin);
    } else {
      const startMin = last ? Math.max(s.startMin, last.endMin) : s.startMin;
      parts.push({ session: s, startMin, endMin: Math.max(startMin, endMin) });
    }
  }
  return parts;
}

/** Windows of a day's long and hard sessions in time order, each with its own start — the one rule for the recovery note and the timeline. */
export function recoveryWindows<T extends RecoverySession>(sessions: readonly T[]): RecoveryWindow<T>[] {
  const sorted = sessions.filter((s) => finite(s.startMin) && finite(s.durationMin) && s.durationMin > 0).sort((a, b) => a.startMin - b.startMin);
  const blocks: { startMin: number; endMin: number; sessions: T[] }[] = [];
  for (const s of sorted) {
    const endMin = s.startMin + s.durationMin;
    const last = blocks.at(-1);
    if (last && s.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, endMin);
      last.sessions.push(s);
    } else blocks.push({ startMin: s.startMin, endMin, sessions: [s] });
  }
  return blocks.flatMap((b, i) => {
    const session = b.sessions.filter(isLongOrHardSession).reduce<T | null>((best, s) => (best && best.durationMin >= s.durationMin ? best : s), null);
    if (!session) return [];
    const windowEndMin = Math.min(b.endMin + RECOVERY_MEAL.windowMin, blocks[i + 1]?.startMin ?? Infinity);
    return [{ session, parts: blockParts(b.sessions), startMin: b.startMin, sessionEndMin: b.endMin, windowEndMin, shownEndMin: b.endMin >= 1440 ? null : Math.min(windowEndMin, 1440) }];
  });
}

/** Whether a meal at `atMin` falls in the window (both ends included). */
export function inRecoveryWindow(w: Pick<RecoveryWindow, "sessionEndMin" | "windowEndMin">, atMin: number): boolean {
  return finite(atMin) && atMin >= w.sessionEndMin && atMin <= w.windowEndMin;
}

/**
 * One day's sessions and meals → a note about the latest long/hard session that has meals logged in its window,
 * or null. The windows come from `recoveryWindows`.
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
