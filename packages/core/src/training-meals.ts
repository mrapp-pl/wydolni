// Eating around training: where a session sits between the day's timed meals (#2219), carbs eaten 1–4 h before a long or
// hard session (#2193) and the last meal before a run (#2207). Facts only — no targets and no verdicts. Only a real
// eating time (`eaten_at`) counts; the moment a meal was saved never stands in for it. The windows before a start are
// measured between instants, so midnight and the DST nights need no special case. The UI writes the text.

import { warsawLocalDate } from "./activity-model";
import { mealMinutesOnDay } from "./eating-window";
import { mealTimeline, type MealTimeline, type TimelineBlock, type TimelineMealInput } from "./meal-timeline";
import { inRecoveryWindow, isLongOrHardSession, type RecoverySession, type RecoveryWindow } from "./recovery-meal";

export const PRE_SESSION_RULES = {
  /** meals from this many minutes before the start… */
  fromMin: 240,
  /** …to this many minutes before it (both ends included) */
  toMin: 60,
} as const;

/** A meal eaten longer than this before the start is too far back to mention. */
export const LAST_MEAL_MAX_HOURS = 8;

export type TrainingTimelineItem<T extends TimelineMealInput, S extends RecoverySession> =
  | {
      kind: "meals";
      block: TimelineBlock<T>;
      /** a meal of this block falls in a session's recovery window */
      afterTraining: boolean;
      /** a session sits between this block and the previous one */
      sessionBefore: boolean;
    }
  | { kind: "session"; window: RecoveryWindow<S> };

/** The day's meal blocks with its long and hard sessions placed between them by start time. */
export function trainingTimeline<T extends TimelineMealInput, S extends RecoverySession>(
  day: string,
  timeline: MealTimeline<T>,
  windows: readonly RecoveryWindow<S>[],
): TrainingTimelineItem<T, S>[] {
  const items: TrainingTimelineItem<T, S>[] = [];
  const waiting = [...windows].sort((a, b) => a.startMin - b.startMin);
  for (const block of timeline.blocks) {
    const minutes = block.meals.map((m) => mealMinutesOnDay(day, m.eaten_at)).filter((m): m is number => m !== null);
    const at = minutes[0] ?? block.minutes;
    let sessionBefore = false;
    while (waiting[0] && waiting[0].startMin <= at) {
      items.push({ kind: "session", window: waiting[0] });
      waiting.shift();
      sessionBefore = true;
    }
    items.push({ kind: "meals", block, afterTraining: minutes.some((m) => windows.some((w) => inRecoveryWindow(w, m))), sessionBefore });
  }
  return [...items, ...waiting.map((window) => ({ kind: "session" as const, window }))];
}

export interface PreSessionInput extends RecoverySession {
  /** ISO start of the session */
  startIso: string;
}

export interface PreSessionCarbs {
  /**
   * `logged`: carbs are known; `noCarbs`: meals in the window, none with a carb value; `noMeal`: no timed meal in the
   * window; `noTimes`: no meal of the day has an eating time, so nothing can be said.
   */
  status: "logged" | "noCarbs" | "noMeal" | "noTimes";
  carbsG: number | null;
  /** meals that could change the sum: no eating time, or in the window without a carb value */
  incomplete: number;
}

/**
 * Carbs from the day's meals eaten 4 h to 1 h before the session. Null when there is nothing to say: an easy session, no
 * logged food, an unreadable start, or a window that opens before the day does (that food belongs to the previous day).
 */
export function preSessionCarbs(
  day: string,
  meals: readonly Pick<TimelineMealInput, "eaten_at" | "carbs_g">[],
  session: PreSessionInput,
): PreSessionCarbs | null {
  const start = Date.parse(session.startIso);
  if (meals.length === 0 || !Number.isFinite(start) || !isLongOrHardSession(session)) return null;
  const opens = start - PRE_SESSION_RULES.fromMin * 60_000;
  if (warsawLocalDate(new Date(opens).toISOString()) < day) return null;
  const closes = start - PRE_SESSION_RULES.toMin * 60_000;
  const timed = meals.flatMap((m) => {
    const at = m.eaten_at === null ? NaN : Date.parse(m.eaten_at);
    return Number.isFinite(at) ? [{ at, carbs: m.carbs_g }] : [];
  });
  const untimed = meals.length - timed.length;
  if (timed.length === 0) return { status: "noTimes", carbsG: null, incomplete: untimed };
  const inWindow = timed.filter((m) => m.at >= opens && m.at <= closes);
  const known = inWindow.map((m) => m.carbs).filter((c): c is number => c !== null && Number.isFinite(c) && c >= 0);
  const incomplete = untimed + inWindow.length - known.length;
  if (inWindow.length === 0) return { status: "noMeal", carbsG: null, incomplete };
  if (known.length === 0) return { status: "noCarbs", carbsG: null, incomplete };
  return { status: "logged", carbsG: Math.round(known.reduce((a, b) => a + b, 0)), incomplete };
}

export interface LastMealBefore<M extends string = string> {
  minutesBefore: number;
  mealType: M;
  /** kcal of that meal's entries eaten together; null when none has a value */
  kcal: number | null;
}

/**
 * The last timed meal before a start, at most `maxHours` earlier, or null. Entries of the same meal type eaten together
 * (one timeline block) are one meal, so pasta and sauce logged separately give a single kcal value.
 */
export function lastMealBefore<M extends string>(
  meals: readonly (TimelineMealInput & { meal_type: M })[],
  startIso: string,
  { maxHours = LAST_MEAL_MAX_HOURS }: { maxHours?: number } = {},
): LastMealBefore<M> | null {
  const start = Date.parse(startIso);
  if (!Number.isFinite(start)) return null;
  const before = meals.filter((m) => {
    const minutes = m.eaten_at === null ? NaN : (start - Date.parse(m.eaten_at)) / 60_000;
    return minutes > 0 && minutes <= maxHours * 60;
  });
  const block = mealTimeline(before).blocks.at(-1);
  const last = block?.meals.at(-1);
  if (!block || !last?.eaten_at) return null;
  const kcal = block.meals.filter((m) => m.meal_type === last.meal_type).flatMap((m) => (m.kcal !== null && Number.isFinite(m.kcal) ? [m.kcal] : []));
  return {
    minutesBefore: Math.round((start - Date.parse(last.eaten_at)) / 60_000),
    mealType: last.meal_type,
    kcal: kcal.length === 0 ? null : Math.round(kcal.reduce((a, b) => a + b, 0)),
  };
}
