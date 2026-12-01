// Bieganie do pracy: dla dystansu w jedną stronę, tempa, dni w tygodniu i tygodni w roku liczy czas jednego
// dnia (tam i z powrotem), kilometry w tygodniu i w roku oraz czas w roku. Czysta arytmetyka.

export const RUN_COMMUTE_RANGE = {
  oneWayKm: { min: 0.5, max: 50 },
  paceSPerKm: { min: 120, max: 1200 },
  daysPerWeek: { min: 1, max: 7 },
  weeksPerYear: { min: 1, max: 52 },
} as const;

export interface RunCommuteInput {
  oneWayKm: number;
  paceSPerKm: number;
  /** dni biegania do pracy w tygodniu (całkowite); każdy dzień = droga tam i z powrotem */
  daysPerWeek: number;
  /** tygodnie w roku, w których biegasz do pracy (całkowite) */
  weeksPerYear: number;
}

export interface RunCommuteResult {
  /** czas drogi w jedną stronę [s] */
  oneWaySeconds: number;
  /** czas jednego dnia, tam i z powrotem [s] */
  dailySeconds: number;
  dailyKm: number;
  weeklyKm: number;
  yearlyKm: number;
  yearlySeconds: number;
}

/** null poza zakresem (0,5–50 km, tempo 2:00–20:00/km, 1–7 dni, 1–52 tygodnie; dni i tygodnie całkowite). */
export function runCommute(input: RunCommuteInput): RunCommuteResult | null {
  const { oneWayKm, paceSPerKm, daysPerWeek, weeksPerYear } = input;
  const r = RUN_COMMUTE_RANGE;
  if (!Number.isFinite(oneWayKm) || oneWayKm < r.oneWayKm.min || oneWayKm > r.oneWayKm.max) return null;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < r.paceSPerKm.min || paceSPerKm > r.paceSPerKm.max) return null;
  if (!Number.isInteger(daysPerWeek) || daysPerWeek < r.daysPerWeek.min || daysPerWeek > r.daysPerWeek.max) return null;
  if (!Number.isInteger(weeksPerYear) || weeksPerYear < r.weeksPerYear.min || weeksPerYear > r.weeksPerYear.max) return null;
  const dailyKm = oneWayKm * 2;
  const weeklyKm = dailyKm * daysPerWeek;
  const yearlyKm = weeklyKm * weeksPerYear;
  return {
    oneWaySeconds: oneWayKm * paceSPerKm,
    dailySeconds: dailyKm * paceSPerKm,
    dailyKm,
    weeklyKm,
    yearlyKm,
    yearlySeconds: yearlyKm * paceSPerKm,
  };
}
