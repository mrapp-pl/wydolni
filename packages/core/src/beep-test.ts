// Beep test (20 m multistage shuttle run, Léger protocol): level + shuttle reached → shuttles, distance and speed.
// Speed and distance only; no fitness or health interpretation. Standard variant: 20 m, start 8.5 km/h, +0.5 km/h per level.

export const BEEP_SHUTTLE_LENGTH_M = 20;
export const BEEP_START_SPEED_KMH = 8.5;
export const BEEP_SPEED_STEP_KMH = 0.5;

/** Shuttles in each level (index 0 = level 1) of the standard 21-level protocol. */
export const BEEP_SHUTTLES_PER_LEVEL: readonly number[] = [
  7, 8, 8, 9, 9, 10, 10, 11, 11, 11, 12, 12, 13, 13, 13, 14, 14, 15, 15, 16, 16,
];

export const BEEP_LEVELS = BEEP_SHUTTLES_PER_LEVEL.length;

export interface BeepLevelRow {
  level: number;
  speedKmh: number;
  paceSPerKm: number;
  shuttles: number;
  /** shuttles completed at the end of this level */
  cumulativeShuttles: number;
  /** distance in metres at the end of this level */
  cumulativeDistanceM: number;
}

export interface BeepResult {
  level: number;
  shuttle: number;
  totalShuttles: number;
  distanceM: number;
  /** speed (km/h) of the level reached */
  speedKmh: number;
  /** pace (s/km) of the level reached */
  paceSPerKm: number;
}

const isInt = (n: number) => Number.isInteger(n);

/** Speed (km/h) required at a level; null outside 1…BEEP_LEVELS. */
export function beepSpeedKmh(level: number): number | null {
  if (!isInt(level) || level < 1 || level > BEEP_LEVELS) return null;
  return BEEP_START_SPEED_KMH + (level - 1) * BEEP_SPEED_STEP_KMH;
}

/** Full level table (21 rows). Pace is exact; callers format it with the shared time helpers. */
export function beepLevelTable(): BeepLevelRow[] {
  let cumulative = 0;
  return BEEP_SHUTTLES_PER_LEVEL.map((shuttles, i) => {
    cumulative += shuttles;
    const speedKmh = BEEP_START_SPEED_KMH + i * BEEP_SPEED_STEP_KMH;
    return {
      level: i + 1,
      speedKmh,
      paceSPerKm: 3600 / speedKmh,
      shuttles,
      cumulativeShuttles: cumulative,
      cumulativeDistanceM: cumulative * BEEP_SHUTTLE_LENGTH_M,
    };
  });
}

/**
 * Result for the last completed shuttle: `level` 1…21 and `shuttle` 1…shuttles of that level.
 * Returns null for non-integers or values outside the protocol.
 */
export function beepTestResult(level: number, shuttle: number): BeepResult | null {
  if (!isInt(level) || !isInt(shuttle)) return null;
  const shuttlesInLevel = BEEP_SHUTTLES_PER_LEVEL[level - 1];
  if (shuttlesInLevel === undefined || shuttle < 1 || shuttle > shuttlesInLevel) return null;
  const before = BEEP_SHUTTLES_PER_LEVEL.slice(0, level - 1).reduce((a, b) => a + b, 0);
  const totalShuttles = before + shuttle;
  const speedKmh = BEEP_START_SPEED_KMH + (level - 1) * BEEP_SPEED_STEP_KMH;
  return {
    level,
    shuttle,
    totalShuttles,
    distanceM: totalShuttles * BEEP_SHUTTLE_LENGTH_M,
    speedKmh,
    paceSPerKm: 3600 / speedKmh,
  };
}
