// "When did I last eat before this run?" (#2207) — a plain fact on the run detail, never a verdict.
// Only meals with a real clock time (`eaten_at`) count; no guessing from `created_at`. Times are absolute instants,
// so midnight and daylight-saving days need no special handling. Items logged together (same meal type and time)
// form one meal and their kcal add up.

export const LAST_MEAL_BEFORE = {
  /** meals eaten up to this many hours before the start are considered */
  maxHours: 8,
} as const;

export interface TimedMealRow {
  /** ISO instant the meal was eaten; null = no clock time (ignored) */
  eatenAt: string | null;
  mealType: string;
  kcal: number | null;
}

export interface LastMealBefore {
  /** whole minutes between the meal and the start */
  minutesBefore: number;
  mealType: string;
  /** kcal of every item of that meal (null when none had kcal) */
  kcal: number | null;
}

/** The latest timed meal at or before `startIso`, within `maxHours`; null without one. */
export function lastMealBefore(
  meals: readonly TimedMealRow[],
  startIso: string,
  options: { maxHours?: number } = {},
): LastMealBefore | null {
  const startMs = Date.parse(startIso);
  if (!Number.isFinite(startMs)) return null;
  const maxMs = (options.maxHours ?? LAST_MEAL_BEFORE.maxHours) * 3_600_000;
  let bestMs = -Infinity;
  let bestType = "";
  for (const m of meals) {
    if (m.eatenAt === null) continue;
    const at = Date.parse(m.eatenAt);
    if (!Number.isFinite(at) || at > startMs || startMs - at > maxMs) continue;
    if (at > bestMs) {
      bestMs = at;
      bestType = m.mealType;
    }
  }
  if (bestMs === -Infinity) return null;
  const same = meals.filter((m) => m.eatenAt !== null && Date.parse(m.eatenAt) === bestMs && m.mealType === bestType);
  const kcals = same.map((m) => m.kcal).filter((k): k is number => typeof k === "number" && Number.isFinite(k) && k >= 0);
  return {
    minutesBefore: Math.round((startMs - bestMs) / 60_000),
    mealType: bestType,
    kcal: kcals.length === 0 ? null : Math.round(kcals.reduce((a, b) => a + b, 0)),
  };
}
