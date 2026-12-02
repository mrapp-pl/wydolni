// Track lane: how much longer a lap in an outer lane is than in lane 1 of a standard 400 m track.
// Both bends are semicircles, so each lane further out adds 2 * pi * laneWidth per lap; straights are the same.
// Assumes the usual lane width of 1.22 m; a lap in lane 1 is the reference 400 m.

export const TRACK_LANE_WIDTH_M = 1.22;
export const TRACK_LAP_M = 400;

export const TRACK_LANE_RANGE = {
  lane: { min: 1, max: 8 },
  laps: { min: 1, max: 100 },
  paceSPerKm: { min: 120, max: 1200 },
} as const;

export interface TrackLaneResult {
  /** extra distance per lap compared to lane 1 [m], one decimal (also the stagger of a 400 m race) */
  extraPerLapM: number;
  /** extra distance over all laps [m], one decimal */
  extraTotalM: number;
  /** extra time at the given pace [s], rounded to 1 s */
  extraSeconds: number;
  /** distance of one lap in this lane [m], one decimal */
  lapM: number;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/** Lane and laps are whole numbers; null for a value outside the range or non-finite. */
export function trackLane(lane: number, laps: number, paceSPerKm: number): TrackLaneResult | null {
  const r = TRACK_LANE_RANGE;
  const ok = (v: number, b: { min: number; max: number }) => Number.isFinite(v) && v >= b.min && v <= b.max;
  if (!Number.isInteger(lane) || !Number.isInteger(laps) || !ok(lane, r.lane) || !ok(laps, r.laps) || !ok(paceSPerKm, r.paceSPerKm)) return null;

  const extraPerLap = 2 * Math.PI * TRACK_LANE_WIDTH_M * (lane - 1);
  const extraTotal = extraPerLap * laps;
  return {
    extraPerLapM: round1(extraPerLap),
    extraTotalM: round1(extraTotal),
    extraSeconds: Math.round((extraTotal / 1000) * paceSPerKm),
    lapM: round1(TRACK_LAP_M + extraPerLap),
  };
}
