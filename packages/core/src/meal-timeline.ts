import { warsawLocalTime } from "./activity-model";
import { mealTotals, type Nutrients } from "./meals";

/** What the timeline needs from a logged meal. `eaten_at` is an ISO timestamp or null when no time was set. */
export interface TimelineMealInput {
  eaten_at: string | null;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
}

/** Meals eaten within this many minutes of the previous meal share one time block. */
export const TIMELINE_BLOCK_MINUTES = 30;
/** A gap of at least this many minutes between two blocks is marked as a long gap. */
export const TIMELINE_LONG_GAP_MINUTES = 240;

export interface TimelineBlock<T extends TimelineMealInput> {
  /** Clock time (Europe/Warsaw, HH:MM) of the first meal in the block. */
  time: string;
  /** Minutes after local midnight of the first meal in the block. */
  minutes: number;
  meals: T[];
  totals: Nutrients;
  /** Minutes since the last meal of the previous block; null for the first block. */
  gapBeforeMinutes: number | null;
  /** True when `gapBeforeMinutes` reaches the long-gap threshold. */
  longGapBefore: boolean;
}

export interface MealTimeline<T extends TimelineMealInput> {
  /** Meals with a time, in time order, grouped into blocks. */
  blocks: TimelineBlock<T>[];
  /** Meals without a (valid) time, in the order they were passed in (callers pass them in meal-type order). */
  untimed: T[];
}

function minutesOfDay(iso: string): number | null {
  const time = warsawLocalTime(iso);
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/**
 * Groups a day's meals by the time they were eaten: time-ordered blocks (meals within `blockMinutes` of the previous
 * one share a block) with macro totals, and the gap between blocks (marked long from `longGapMinutes`).
 * Meals without a time are returned separately, keeping their input order. Pure; nothing is stored.
 */
export function mealTimeline<T extends TimelineMealInput>(
  meals: readonly T[],
  options: { blockMinutes?: number; longGapMinutes?: number } = {},
): MealTimeline<T> {
  const blockMinutes = options.blockMinutes ?? TIMELINE_BLOCK_MINUTES;
  const longGap = options.longGapMinutes ?? TIMELINE_LONG_GAP_MINUTES;
  // Order and gaps by the real instant: the wall clock jumps on the DST nights (#core-edge-audit).
  const timed: { meal: T; minutes: number; at: number; index: number }[] = [];
  const untimed: T[] = [];
  meals.forEach((meal, index) => {
    const minutes = meal.eaten_at === null ? null : minutesOfDay(meal.eaten_at);
    if (minutes === null) untimed.push(meal);
    else timed.push({ meal, minutes, at: Date.parse(meal.eaten_at as string) / 60_000, index });
  });
  timed.sort((a, b) => a.at - b.at || a.index - b.index);

  const blocks: TimelineBlock<T>[] = [];
  let lastAt = 0;
  for (const { meal, minutes, at } of timed) {
    const current = blocks[blocks.length - 1];
    if (current && at - lastAt <= blockMinutes) {
      current.meals.push(meal);
    } else {
      const gap = current ? Math.round(at - lastAt) : null;
      blocks.push({
        time: warsawLocalTime(meal.eaten_at as string),
        minutes,
        meals: [meal],
        totals: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
        gapBeforeMinutes: gap,
        longGapBefore: gap !== null && gap >= longGap,
      });
    }
    lastAt = at;
  }
  for (const block of blocks) {
    block.totals = mealTotals(block.meals);
  }
  return { blocks, untimed };
}
