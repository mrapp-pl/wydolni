// Training load from heart rate, on the SAME scale as minutes × session RPE (`training-load.ts`).
//
// Method: Banister's training impulse from the heart-rate reserve,
//   impulse = minutes × x × 0.64 × e^(1.92 × x),   x = (average HR − resting HR) / (HRmax − resting HR).
// Published in Morton R.H., Fitz-Clarke J.R., Banister E.W. (1990), "Modeling human performance in running",
// J Appl Physiol 69(3):1171–1177, and Banister E.W. (1991) in "Physiological Testing of Elite Athletes".
// Written from the formula, no third-party code.
//
// One scale: the impulse is divided by the user's own impulse per minute at threshold heart rate, and an hour at
// threshold is worth `THRESHOLD_RPE` per minute. The 0.64 factor cancels out, so only the exponent matters:
//   effort (1–10 scale) = THRESHOLD_RPE × (x / xT) × e^(1.92 × (x − xT))
// The same papers give 1.67 as the exponent for women. We do not know the sex here (it is nutrition data under its
// own consent), so 1.92 is used for everyone; for easy running 1.67 would give a load up to about 9% higher.
//
// Known limit: the input is the AVERAGE heart rate of the activity (lists do not load recordings). The curve is
// convex, so sessions with a varied heart rate come out slightly too low (0–4% on a small set of real runs, including
// short hill repeats and 1 km intervals, compared with the same formula per sample). The card says so.
// A training hint, not a health assessment.

import { PACE_COEFFICIENTS } from "./paces";

export const BANISTER = { factor: 0.64, exponent: 1.92 } as const;

const Q = PACE_COEFFICIENTS.Q;

/** Session effort (1–10) that an hour at threshold heart rate stands for: the RPE of the threshold zone in our own table. */
export const THRESHOLD_RPE = Q.rpe.min;
/** Threshold as a share of HRmax when only one of the two is known: the middle of the threshold zone (86–91% → 88.5%). */
export const THRESHOLD_HRMAX_SHARE = ((Q.hrmaxPct?.min ?? 86) + (Q.hrmaxPct?.max ?? 91)) / 200;

export const HR_LOAD_RULES = {
  /** Our assumption when there is no measurement; always shown to the user as an assumption. */
  assumedHrRest: 60,
  /** Accepted inputs, bpm; a resting value outside the range counts as not given. */
  hrRest: { min: 30, max: 100 },
  hrMax: { min: 120, max: 230 },
  /** Threshold as a share of the reserve; outside it HRmax and threshold contradict each other. */
  thresholdReserve: { min: 0.65, max: 0.98 },
  /** An average closer to rest than this is a sensor fault, not a workout. */
  minReserve: 0.1,
  /** Shorter sessions are mostly the heart rate still rising. */
  minDurationS: 300,
  /** Top of the RPE scale: heart rate never makes a minute heavier than a rated 10. */
  maxEffort: 10,
} as const;

/** Runs, walks and rides. Strength and swimming: heart rate does not follow the effort (or the strap does not work). */
export const HR_LOAD_SPORTS: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill", "walk", "hike", "ride"]);

export interface HrLoadProfile {
  hrMax: number;
  hrRest: number;
  hrThreshold: number;
  /** Which of the three we assumed instead of reading from the user's data. */
  assumed: { hrMax: boolean; hrRest: boolean; hrThreshold: boolean };
}

export type HrLoadInputs =
  | { kind: "ready"; profile: HrLoadProfile }
  /** neither HRmax nor a threshold heart rate */
  | { kind: "missing" }
  /** the values contradict each other (e.g. threshold above HRmax) */
  | { kind: "implausible" };

const given = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;
const within = (v: number, r: { min: number; max: number }) => v >= r.min && v <= r.max;

/**
 * The user's own numbers → the profile the load is scaled with. The threshold comes in the order of
 * `resolveHrZones`: LT2 from a lab test, then LTHR, then a share of HRmax (assumed). LT2 counts without LT1, but not
 * when the two contradict each other (LT1 ≥ LT2).
 */
export function resolveHrLoadInputs(input: {
  hrMax?: number | null;
  lthr?: number | null;
  lt1?: number | null;
  lt2?: number | null;
  /** measured resting heart rate */
  hrRest?: number | null;
}): HrLoadInputs {
  const R = HR_LOAD_RULES;
  const labOk = given(input.lt2) && !(given(input.lt1) && input.lt1 >= input.lt2);
  const threshold = labOk ? (input.lt2 as number) : given(input.lthr) ? input.lthr : null;
  const max = given(input.hrMax) ? input.hrMax : null;
  if (threshold === null && max === null) return { kind: "missing" };
  const hrMax = max ?? Math.round((threshold as number) / THRESHOLD_HRMAX_SHARE);
  const hrThreshold = threshold ?? Math.round((max as number) * THRESHOLD_HRMAX_SHARE);
  const measuredRest = given(input.hrRest) && within(input.hrRest, R.hrRest);
  const hrRest = measuredRest ? (input.hrRest as number) : R.assumedHrRest;
  if (!within(hrMax, R.hrMax) || !within((hrThreshold - hrRest) / (hrMax - hrRest), R.thresholdReserve)) return { kind: "implausible" };
  return {
    kind: "ready",
    profile: { hrMax, hrRest, hrThreshold, assumed: { hrMax: max === null, hrRest: !measuredRest, hrThreshold: threshold === null } },
  };
}

/** Banister's training impulse; `reserve` = share of the heart-rate reserve (0–1). */
export const banisterImpulse = (minutes: number, reserve: number): number =>
  minutes * reserve * BANISTER.factor * Math.exp(BANISTER.exponent * reserve);

export interface HrSession {
  sport: string;
  durationS: number;
  avgHr?: number | null;
}

/** Has the session a heart rate we would count from, given a profile (right sport, long enough)? */
export function hasLoadHr(s: HrSession): s is HrSession & { avgHr: number } {
  return HR_LOAD_SPORTS.has(s.sport) && given(s.avgHr) && Number.isFinite(s.durationS) && s.durationS >= HR_LOAD_RULES.minDurationS;
}

/**
 * Average effort of a session on the 1–10 RPE scale from its average heart rate (multiply by minutes for the load).
 * Null = do not use heart rate: other sport, too short, no reading, average above HRmax or almost at rest.
 */
export function hrEffort(s: HrSession, profile: HrLoadProfile): number | null {
  if (!hasLoadHr(s)) return null;
  const span = profile.hrMax - profile.hrRest;
  const reserve = (s.avgHr - profile.hrRest) / span;
  if (!(reserve >= HR_LOAD_RULES.minReserve && reserve <= 1)) return null;
  const atThreshold = banisterImpulse(1, (profile.hrThreshold - profile.hrRest) / span);
  return Math.min(HR_LOAD_RULES.maxEffort, (THRESHOLD_RPE * banisterImpulse(1, reserve)) / atThreshold);
}
