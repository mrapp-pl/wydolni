// Efficiency factor (EF): running speed per heartbeat = speed [m/min] / average heart rate [bpm].
// A higher EF at a similar effort means more speed for the same heart rate. Two runs can be compared.

export const EFFICIENCY_RANGE = {
  paceSPerKm: { min: 120, max: 1200 },
  heartRateBpm: { min: 60, max: 230 },
} as const;

export interface EfficiencyComparison {
  efficiencyA: number;
  efficiencyB: number;
  /** change from A to B in percent, rounded to 0.1 (positive = B is more efficient) */
  changePercent: number;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** EF rounded to 0.01 m/min per bpm; null outside the range or for non-finite input. */
export function efficiencyFactor(paceSPerKm: number, avgHeartRateBpm: number): number | null {
  const { paceSPerKm: p, heartRateBpm: h } = EFFICIENCY_RANGE;
  if (!Number.isFinite(paceSPerKm) || paceSPerKm < p.min || paceSPerKm > p.max) return null;
  if (!Number.isFinite(avgHeartRateBpm) || avgHeartRateBpm < h.min || avgHeartRateBpm > h.max) return null;
  const metersPerMinute = 60000 / paceSPerKm;
  return round2(metersPerMinute / avgHeartRateBpm);
}

/** Compares two runs (A earlier, B later); null when either run is out of range. */
export function compareEfficiency(
  a: { paceSPerKm: number; heartRateBpm: number },
  b: { paceSPerKm: number; heartRateBpm: number },
): EfficiencyComparison | null {
  const ea = efficiencyFactor(a.paceSPerKm, a.heartRateBpm);
  const eb = efficiencyFactor(b.paceSPerKm, b.heartRateBpm);
  if (ea === null || eb === null) return null;
  // Compare unrounded values so rounding of the two EFs does not distort the percentage.
  const rawA = 60000 / a.paceSPerKm / a.heartRateBpm;
  const rawB = 60000 / b.paceSPerKm / b.heartRateBpm;
  return { efficiencyA: ea, efficiencyB: eb, changePercent: Math.round((rawB / rawA - 1) * 1000) / 10 };
}
