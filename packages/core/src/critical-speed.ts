// Critical speed from two all-out efforts: CS = (D2 - D1) / (T2 - T1), D' = D1 - CS x T1.
// The two-parameter model holds for efforts of roughly 2-30 minutes. Plain arithmetic, no health claims.

export const CRITICAL_SPEED = {
  /** efforts outside this duration are not described well by the model */
  minSeconds: 120,
  maxSeconds: 1800,
  /** the longer effort must last at least this many times the shorter one, or the fit is unstable */
  minTimeRatio: 1.3,
} as const;

export interface Effort {
  km: number;
  seconds: number;
}

export interface CriticalSpeedResult {
  /** critical speed [m/s] */
  speedMps: number;
  /** critical pace [s/km], unrounded (display through formatPace) */
  paceSPerKm: number;
  /** anaerobic distance reserve D' [m], rounded to 1 m */
  reserveM: number;
}

/** null for efforts outside the model range, too close in duration, or a longer effort that is not further than the shorter. */
export function criticalSpeed(a: Effort, b: Effort): CriticalSpeedResult | null {
  for (const e of [a, b]) {
    if (!Number.isFinite(e.km) || e.km <= 0 || !Number.isFinite(e.seconds)) return null;
    if (e.seconds < CRITICAL_SPEED.minSeconds || e.seconds > CRITICAL_SPEED.maxSeconds) return null;
  }
  const [short, long] = a.seconds <= b.seconds ? [a, b] : [b, a];
  if (long.seconds / short.seconds < CRITICAL_SPEED.minTimeRatio) return null;
  const dM = (long.km - short.km) * 1000;
  const speedMps = dM / (long.seconds - short.seconds);
  if (!(speedMps > 0)) return null;
  const reserveM = short.km * 1000 - speedMps * short.seconds;
  if (reserveM < 0) return null;
  return { speedMps, paceSPerKm: 1000 / speedMps, reserveM: Math.round(reserveM) };
}
