/**
 * Calendar navigation rules shared by the phone and the web: when the "Today" button is needed and how a horizontal
 * swipe maps to a step. Dates are `YYYY-MM-DD` (callers pass the Europe/Warsaw day), no clock is read here.
 */
import { addDays, startOfMonth, startOfWeek } from "./calendar";

export type CalendarViewKind = "week" | "month";

/** True when the visible month (month view) or visible week (week view) is the one that contains `today`. */
export function isCurrentPeriod(view: CalendarViewKind, focus: string, today: string): boolean {
  return view === "month" ? startOfMonth(focus) === startOfMonth(today) : startOfWeek(focus) === startOfWeek(today);
}

/** The "Today" button is hidden while the current month (or week) is already on screen. */
export function showTodayButton(view: CalendarViewKind, focus: string, today: string): boolean {
  return !isCurrentPeriod(view, focus, today);
}

export const SWIPE_MIN_DX = 60;
/** The swipe must be clearly horizontal, otherwise it is a scroll. */
export const SWIPE_DOMINANCE = 1.5;

/** Swipe left = next period (+1), swipe right = previous (-1), anything short or diagonal = 0 (no step). */
export function swipeStep(dx: number, dy: number, minDx: number = SWIPE_MIN_DX): -1 | 0 | 1 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  if (Math.abs(dx) < minDx || Math.abs(dx) < Math.abs(dy) * SWIPE_DOMINANCE) return 0;
  return dx < 0 ? 1 : -1;
}

/** Should a gesture that just started moving be claimed as a swipe (horizontal clearly beats vertical)? */
export function isHorizontalDrag(dx: number, dy: number): boolean {
  return Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * SWIPE_DOMINANCE;
}

/** Left/right arrow without modifiers steps a day (-1 / +1); every other key (or a shortcut such as Alt+Left) = 0. */
export function dayKeyStep(key: string, mods: { alt?: boolean; ctrl?: boolean; meta?: boolean; shift?: boolean } = {}): -1 | 0 | 1 {
  if (mods.alt || mods.ctrl || mods.meta || mods.shift) return 0;
  return key === "ArrowLeft" ? -1 : key === "ArrowRight" ? 1 : 0;
}

/** The previous (-1) or next (+1) calendar day as `YYYY-MM-DD`; DST-safe because it counts calendar days, not hours. */
export function neighbourDay(day: string, dir: -1 | 1): string {
  return addDays(day, dir);
}
