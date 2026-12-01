// Tygodniowy wolumen: dla kilometrów w tygodniu, średniego tempa i liczby biegów liczy czas biegania w tygodniu,
// dystans i czas jednego biegu oraz sumy roczne (52 tygodnie). Czysta arytmetyka, bez zaleceń treningowych.

export const WEEKLY_VOLUME_RANGE = {
  weeklyKm: { min: 1, max: 300 },
  paceSPerKm: { min: 120, max: 1200 },
  runs: { min: 1, max: 14 },
} as const;

export const WEEKS_PER_YEAR = 52;

export interface WeeklyVolumeResult {
  weeklySeconds: number;
  kmPerRun: number;
  secondsPerRun: number;
  yearlyKm: number;
  yearlySeconds: number;
}

/** null poza zakresem (1–300 km, tempo 2:00–20:00/km, 1–14 biegów w tygodniu, liczba biegów całkowita). */
export function weeklyVolume(weeklyKm: number, paceSPerKm: number, runs: number): WeeklyVolumeResult | null {
  const r = WEEKLY_VOLUME_RANGE;
  if (!Number.isFinite(weeklyKm) || weeklyKm < r.weeklyKm.min || weeklyKm > r.weeklyKm.max) return null;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < r.paceSPerKm.min || paceSPerKm > r.paceSPerKm.max) return null;
  if (!Number.isInteger(runs) || runs < r.runs.min || runs > r.runs.max) return null;
  const weeklySeconds = weeklyKm * paceSPerKm;
  return {
    weeklySeconds,
    kmPerRun: weeklyKm / runs,
    secondsPerRun: weeklySeconds / runs,
    yearlyKm: weeklyKm * WEEKS_PER_YEAR,
    yearlySeconds: weeklySeconds * WEEKS_PER_YEAR,
  };
}
