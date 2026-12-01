// Easy/hard split of weekly distance: with a chosen share of "hard" running (e.g. the popular 80/20 rule of thumb)
// returns easy and hard kilometres and the distance of one quality session. Plain arithmetic, not a training plan.

export const INTENSITY_SPLIT_RANGE = {
  weeklyKm: { min: 1, max: 300 },
  hardPercent: { min: 0, max: 50 },
  hardSessions: { min: 1, max: 5 },
} as const;

export interface IntensitySplitResult {
  easyKm: number;
  hardKm: number;
  kmPerHardSession: number;
}

/** null out of range (1–300 km, 0–50 % hard, 1–5 whole quality sessions) or not finite. */
export function intensitySplit(weeklyKm: number, hardPercent: number, hardSessions: number): IntensitySplitResult | null {
  const r = INTENSITY_SPLIT_RANGE;
  if (!Number.isFinite(weeklyKm) || weeklyKm < r.weeklyKm.min || weeklyKm > r.weeklyKm.max) return null;
  if (!Number.isFinite(hardPercent) || hardPercent < r.hardPercent.min || hardPercent > r.hardPercent.max) return null;
  if (!Number.isInteger(hardSessions) || hardSessions < r.hardSessions.min || hardSessions > r.hardSessions.max) return null;
  const hardKm = (weeklyKm * hardPercent) / 100;
  return { easyKm: weeklyKm - hardKm, hardKm, kmPerHardSession: hardKm / hardSessions };
}
