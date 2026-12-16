// Carbs eaten 1–4 h before a hard or long session (issue #2193), from meal times (`eaten_at`). A fact for the nutrition
// day, never a verdict or a target. Uses the shared hard-session rule (`isLongOrHardSession`).
// Import: "@wydolni/core/pre-session-carbs".
import { isLongOrHardSession, type RecoverySession } from "./recovery-meal";

export const PRE_SESSION = {
  /** window start, minutes before the session start */
  fromMinBefore: 240,
  /** window end, minutes before the session start */
  toMinBefore: 60,
} as const;

export interface PreSessionMeal {
  /** minutes since local midnight when it was eaten; null = no time set */
  atMin: number | null;
  carbsG: number | null;
}

export interface PreSessionCarbs {
  /** session start, minutes since local midnight */
  sessionStartMin: number;
  /** carbs of the meals eaten inside the window (meals without carbs count as 0 g) */
  carbsG: number;
  mealsInWindow: number;
  /** meals of the day without a time: they may belong to the window, so the line says they were left out */
  untimedMeals: number;
}

/**
 * For the first long or hard session of the day: carbs eaten 4 h to 1 h before its start. Null without such a session,
 * or when the window starts before midnight (the evening before lives in another day's log, so the sum would be partial).
 */
export function preSessionCarbs(sessions: readonly RecoverySession[], meals: readonly PreSessionMeal[]): PreSessionCarbs | null {
  const hard = sessions.filter(isLongOrHardSession).sort((a, b) => a.startMin - b.startMin)[0];
  if (!hard) return null;
  const from = hard.startMin - PRE_SESSION.fromMinBefore;
  const to = hard.startMin - PRE_SESSION.toMinBefore;
  if (from < 0) return null;
  let carbsG = 0;
  let mealsInWindow = 0;
  let untimedMeals = 0;
  for (const m of meals) {
    if (m.atMin === null || !Number.isFinite(m.atMin)) {
      untimedMeals++;
      continue;
    }
    if (m.atMin < from || m.atMin > to) continue;
    mealsInWindow++;
    if (m.carbsG !== null && Number.isFinite(m.carbsG) && m.carbsG > 0) carbsG += m.carbsG;
  }
  return { sessionStartMin: hard.startMin, carbsG: Math.round(carbsG), mealsInWindow, untimedMeals };
}
