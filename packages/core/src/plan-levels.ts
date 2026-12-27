// Runner's level for a 5 km, 10 km or half marathon plan: what a week of training usually looks like at a given race time.
// The rows are the owner's specification; between them everything is interpolated. The plan itself (level-plan.ts) always
// starts from what the runner runs now, so these are directions, not a requirement.

export type LevelKind = "5k" | "10k" | "hm";

interface LevelRow {
  /** race time in seconds */
  seconds: number;
  /** weekly km in the heaviest weeks */
  peakKm: number;
  /** running days per week */
  days: number;
  /** the longest run (km) */
  longKm: number;
}

/** From the slowest to the fastest. */
export const LEVEL_TABLE: Readonly<Record<LevelKind, readonly LevelRow[]>> = {
  "5k": [
    { seconds: 1620, peakKm: 30, days: 4, longKm: 9 },
    { seconds: 1440, peakKm: 36, days: 4, longKm: 12 },
    { seconds: 1320, peakKm: 46, days: 5, longKm: 12 },
    { seconds: 1200, peakKm: 56, days: 5, longKm: 14 },
    { seconds: 1110, peakKm: 66, days: 6, longKm: 15 },
    { seconds: 1050, peakKm: 78, days: 6, longKm: 17 },
    { seconds: 990, peakKm: 90, days: 6, longKm: 18 },
    { seconds: 930, peakKm: 108, days: 7, longKm: 20 },
  ],
  "10k": [
    { seconds: 3300, peakKm: 38, days: 4, longKm: 14 },
    { seconds: 3000, peakKm: 45, days: 5, longKm: 14 },
    { seconds: 2700, peakKm: 52, days: 5, longKm: 15 },
    { seconds: 2550, peakKm: 58, days: 5, longKm: 16 },
    { seconds: 2400, peakKm: 66, days: 6, longKm: 17 },
    { seconds: 2280, peakKm: 74, days: 6, longKm: 18 },
    { seconds: 2160, peakKm: 86, days: 6, longKm: 20 },
    { seconds: 2040, peakKm: 100, days: 7, longKm: 21 },
    { seconds: 1920, peakKm: 122, days: 7, longKm: 24 },
  ],
  hm: [
    { seconds: 7200, peakKm: 45, days: 4, longKm: 17 },
    { seconds: 6300, peakKm: 52, days: 5, longKm: 18 },
    { seconds: 6000, peakKm: 58, days: 5, longKm: 19 },
    { seconds: 5700, peakKm: 64, days: 5, longKm: 20 },
    { seconds: 5400, peakKm: 70, days: 6, longKm: 21 },
    { seconds: 5100, peakKm: 78, days: 6, longKm: 22 },
    { seconds: 4800, peakKm: 92, days: 6, longKm: 24 },
    { seconds: 4500, peakKm: 108, days: 7, longKm: 26 },
    { seconds: 4200, peakKm: 130, days: 7, longKm: 28 },
    { seconds: 3900, peakKm: 155, days: 7, longKm: 30 },
  ],
};

/** Distance (km) the times of each table are for. */
export const LEVEL_DISTANCE_KM: Readonly<Record<LevelKind, number>> = { "5k": 5, "10k": 10, hm: 21.0975 };

/** Hard days (quality sessions and long runs with a fast part) in a normal week. */
export const HARD_DAYS = 2;

/**
 * A third hard day: only for runners at these times or faster, and only with this many running days.
 * Owner's numbers: change them only here.
 */
export const THIRD_HARD_DAY: { readonly minRunningDays: number; readonly maxSeconds: Readonly<Record<LevelKind, number>> } = {
  minRunningDays: 6,
  maxSeconds: { "5k": 975, "10k": 2040, hm: 4500 },
};

export interface RunnerLevel {
  kind: LevelKind;
  /** time on the table's distance the level was read for */
  seconds: number;
  peakKm: number;
  days: number;
  longKm: number;
}

/** Level for a time on the table's distance; times outside the table take its first or last row. */
export function runnerLevel(kind: LevelKind, seconds: number): RunnerLevel {
  const rows = LEVEL_TABLE[kind];
  const slowest = rows[0]!;
  const fastest = rows[rows.length - 1]!;
  const t = Math.min(slowest.seconds, Math.max(fastest.seconds, seconds));
  const i = Math.max(1, rows.findIndex((r) => r.seconds <= t));
  const a = rows[i - 1]!;
  const b = rows[i]!;
  const x = (a.seconds - t) / (a.seconds - b.seconds);
  const mix = (from: number, to: number) => from + (to - from) * x;
  return { kind, seconds, peakKm: mix(a.peakKm, b.peakKm), days: Math.round(mix(a.days, b.days)), longKm: mix(a.longKm, b.longKm) };
}

export function allowsThirdHardDay(level: RunnerLevel, runningDays: number): boolean {
  return runningDays >= THIRD_HARD_DAY.minRunningDays && level.seconds <= THIRD_HARD_DAY.maxSeconds[level.kind];
}

/** Pace range (s/km) of a believable race time, from a very fast to a walking one. */
const RACE_PACE_RANGE = { fast: 140, slow: 720 };

/** The slowest pace (s/km) of any race a runner may enter: a vertical kilometre is far slower than a walk on the flat. */
export const ANY_RACE_SLOWEST_PACE = 3600;

/**
 * Race time typed by a runner, checked against the distance; null when it cannot be right.
 * "1:45" read as 1 min 45 s is taken as 1 h 45 min when only that fits the distance.
 * `slowestPace`: `ANY_RACE_SLOWEST_PACE` for a race that may be in the mountains. It counts only for the time as typed:
 * a pace typed by mistake ("5:00" for 10 km) must not turn into five hours.
 */
export function raceTimeFor(distanceKm: number, seconds: number | null, slowestPace: number = RACE_PACE_RANGE.slow): number | null {
  if (seconds === null || !(distanceKm > 0)) return null;
  const fits = (s: number, slowest: number) => s / distanceKm >= RACE_PACE_RANGE.fast && s / distanceKm <= slowest;
  if (fits(seconds, slowestPace)) return seconds;
  return fits(seconds * 60, RACE_PACE_RANGE.slow) ? seconds * 60 : null;
}
