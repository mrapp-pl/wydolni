// Step test ("Test progu"): several equal steps, each faster than the previous one, with a short rest in between
// (e.g. 8 × 4 min, 1 min standing). Pure description of what was recorded.
//
// Without lactate the module never names a threshold: it gives heart rate at each pace, the same for earlier tests, and
// the pace at which an already known threshold heart rate was reached. With lactate typed by the user it adds two
// published ways of reading the curve (fixed 4 mmol/l, Dmax), each reported under its own name.

import { detectIntervals } from "./activity-analysis";
import { prepareSamples, type ActivitySample, type PreparedSample } from "./activity-model";

export const STEP_TEST_RULES = {
  /** fewer steps do not make a curve */
  minSteps: 4,
  minStepS: 120,
  maxStepS: 600,
  /** step lengths may differ from their median by this share */
  durationTolerance: 0.15,
  maxRestS: 180,
  /** GPS noise: a step may read up to 1% slower than the previous one … */
  minSpeedRatio: 0.99,
  /** … but the last one has to be clearly faster than the first */
  minTotalSpeedGain: 1.12,
  /** heart rate of a step = average of its last minute */
  hrWindowS: 60,
  /** cut off both ends of a step for pace: getting up to speed and the uncertainty of the detected edge */
  paceTrimS: 10,
} as const;

/** Standing rest vs running: below ~1.5 m/s (11:07 per km) nobody is running a step. */
const STANDING_PACE_S_PER_KM = 1000 / 1.5;

export interface StepTestStep {
  /** 1-based */
  index: number;
  durationS: number;
  distanceM: number;
  paceSPerKm: number;
  /** time-weighted average over the last 60 s; null without enough heart-rate samples */
  hrLast60: number | null;
  maxHr: number | null;
  /** rest after this step, s; null after the last one */
  restS: number | null;
}

export interface StepTest {
  steps: StepTestStep[];
}

interface RawRep {
  startT: number;
  endT: number;
}

const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

function distanceAt(p: readonly PreparedSample[], t: number): number {
  const i = p.findIndex((s) => s.t >= t);
  if (i < 0) return p[p.length - 1]!.d;
  if (i === 0) return p[0]!.d;
  const a = p[i - 1]!;
  const b = p[i]!;
  return a.d + ((b.d - a.d) * (t - a.t)) / (b.t - a.t);
}

/** Time-weighted heart rate in (from, to]; each sample stands for the time since the previous one. */
function hrIn(p: readonly PreparedSample[], from: number, to: number): { avg: number | null; max: number | null } {
  let sum = 0;
  let weight = 0;
  let max: number | null = null;
  for (const s of p) {
    if (s.hr === undefined || s.t <= from || s.t > to) continue;
    const w = Math.min(s.dt, s.t - from);
    sum += s.hr * w;
    weight += w;
    max = max === null ? s.hr : Math.max(max, s.hr);
  }
  return { avg: weight >= (to - from) / 2 ? sum / weight : null, max };
}

function toSteps(p: readonly PreparedSample[], reps: readonly RawRep[]): StepTestStep[] {
  const trim = STEP_TEST_RULES.paceTrimS;
  return reps.map((r, i) => {
    const inner = r.endT - r.startT - 2 * trim;
    const innerM = distanceAt(p, r.endT - trim) - distanceAt(p, r.startT + trim);
    const next = reps[i + 1];
    return {
      index: i + 1,
      durationS: r.endT - r.startT,
      distanceM: distanceAt(p, r.endT) - distanceAt(p, r.startT),
      paceSPerKm: innerM > 0 ? inner / (innerM / 1000) : 0,
      hrLast60: hrIn(p, r.endT - STEP_TEST_RULES.hrWindowS, r.endT).avg,
      maxHr: hrIn(p, r.startT, r.endT).max,
      restS: next ? next.startT - r.endT : null,
    };
  });
}

function isStepTest(steps: readonly StepTestStep[]): boolean {
  const rules = STEP_TEST_RULES;
  if (steps.length < rules.minSteps || steps.some((s) => s.paceSPerKm <= 0)) return false;
  const typical = median(steps.map((s) => s.durationS));
  if (typical < rules.minStepS || typical > rules.maxStepS) return false;
  if (steps.some((s) => Math.abs(s.durationS - typical) > typical * rules.durationTolerance)) return false;
  if (steps.slice(0, -1).some((s) => s.restS === null || s.restS > rules.maxRestS)) return false;
  for (let i = 1; i < steps.length; i++) if (steps[i - 1]!.paceSPerKm / steps[i]!.paceSPerKm < rules.minSpeedRatio) return false;
  return steps[0]!.paceSPerKm / steps[steps.length - 1]!.paceSPerKm >= rules.minTotalSpeedGain;
}

/** The longest run of neighbouring reps that reads as a step test (a warm-up and a cool-down fall out on their own). */
function longestTest(p: readonly PreparedSample[], reps: readonly RawRep[]): StepTestStep[] | null {
  for (let n = reps.length; n >= STEP_TEST_RULES.minSteps; n--) {
    for (let from = 0; from + n <= reps.length; from++) {
      const steps = toSteps(p, reps.slice(from, from + n));
      if (isStepTest(steps)) return steps;
    }
  }
  return null;
}

/**
 * Reads the steps of a step test from the recording, or null when it does not look like one. Steps are found with
 * `detectIntervals`: first split by standing rests, then (jogged rests) by its own fast/slow split.
 */
export function stepTestFromSamples(samples: readonly ActivitySample[] | null | undefined): StepTest | null {
  if (!samples?.length) return null;
  const p = prepareSamples(samples);
  for (const options of [{ thresholdPaceSPerKm: STANDING_PACE_S_PER_KM }, {}]) {
    const found = detectIntervals(samples, options);
    const steps = found ? longestTest(p, found.reps) : null;
    if (steps) return { steps };
  }
  return null;
}

// ── Reading the curve ────────────────────────────────────────────────────────

const speedOf = (paceSPerKm: number) => 1000 / paceSPerKm;

/**
 * y at x on a line drawn through neighbouring points sorted by x. No extrapolation: null outside the measured range.
 */
function interpolateAt(points: readonly { x: number; y: number }[], x: number): number | null {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i]!;
    if (b.x === x) return b.y;
    const a = sorted[i - 1];
    if (a && a.x < x && x < b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
  }
  return null;
}

/** The same planned pace never reads identically twice; this far (share of speed) past the first or last step its own value counts. */
const EDGE_TOLERANCE = 0.015;

/** Heart rate (last minute) of a test at a given pace, linear in speed between two steps; null outside its paces. */
export function hrAtPace(test: StepTest, paceSPerKm: number): number | null {
  const points = test.steps.flatMap((s) => (s.hrLast60 === null ? [] : [{ x: speedOf(s.paceSPerKm), y: s.hrLast60 }]));
  if (!points.length || !(paceSPerKm > 0)) return null;
  const speed = speedOf(paceSPerKm);
  const lo = Math.min(...points.map((p) => p.x));
  const hi = Math.max(...points.map((p) => p.x));
  if (speed < lo * (1 - EDGE_TOLERANCE) || speed > hi * (1 + EDGE_TOLERANCE)) return null;
  return interpolateAt(points, Math.min(hi, Math.max(lo, speed)));
}

export type Crossing = { kind: "at"; paceSPerKm: number } | { kind: "above" } | { kind: "notReached" };

/**
 * First pace at which `value` rises to `target`, linear in speed between two steps.
 * "above" = already the first step is over the target; "notReached" = no step gets there. Null without two values.
 */
function firstCrossing(points: readonly { speed: number; value: number }[], target: number): Crossing | null {
  const sorted = [...points].sort((a, b) => a.speed - b.speed);
  if (sorted.length < 2) return null;
  if (sorted[0]!.value > target) return { kind: "above" };
  for (let i = 0; i < sorted.length; i++) {
    const b = sorted[i]!;
    if (b.value < target) continue;
    const a = sorted[i - 1];
    if (!a || b.value === target) return { kind: "at", paceSPerKm: 1000 / b.speed };
    return { kind: "at", paceSPerKm: 1000 / (a.speed + ((b.speed - a.speed) * (target - a.value)) / (b.value - a.value)) };
  }
  return { kind: "notReached" };
}

/**
 * Pace at which a KNOWN heart rate (e.g. LT2 from the profile) was reached. Not a threshold estimate: in steps of a few
 * minutes with rests heart rate lags behind effort, so this pace tends to look faster than the real threshold pace.
 */
export function paceAtHr(test: StepTest, hr: number): Crossing | null {
  return firstCrossing(
    test.steps.flatMap((s) => (s.hrLast60 === null ? [] : [{ speed: speedOf(s.paceSPerKm), value: s.hrLast60 }])),
    hr,
  );
}

export interface StepComparisonRow {
  paceSPerKm: number;
  hr: number | null;
  /** heart rate of each earlier test at this pace, same order as the input; null outside its range */
  earlier: { hr: number | null; diff: number | null }[];
}

/** Heart rate at the paces of `current` next to earlier tests (whole bpm; diff = current − earlier, negative = lower now). */
export function compareStepTests(current: StepTest, earlier: readonly StepTest[]): StepComparisonRow[] {
  const whole = (v: number | null) => (v === null ? null : Math.round(v));
  return current.steps.map((s) => {
    const hr = whole(s.hrLast60);
    return {
      paceSPerKm: s.paceSPerKm,
      hr,
      earlier: earlier.map((test) => {
        const before = whole(hrAtPace(test, s.paceSPerKm));
        return { hr: before, diff: hr === null || before === null ? null : hr - before };
      }),
    };
  });
}

// ── Lactate (optional, typed by the user) ────────────────────────────────────

export const LACTATE_RANGE = { min: 0.3, max: 30 } as const;
/** Fixed blood-lactate concentration of the 4 mmol/l method. */
export const FIXED_LACTATE = 4;
/** A cubic goes exactly through four points, so Dmax would only follow measurement noise. */
export const DMAX_MIN_POINTS = 5;

export interface CurveReading {
  paceSPerKm: number;
  /** heart rate of the test at this pace */
  hr: number | null;
}

export interface LactateReading {
  /** steps with a usable value */
  points: number;
  /**
   * Fixed 4 mmol/l, linear interpolation between steps.
   * Mader A. et al., Sportarzt Sportmed 27 (1976) 80–88, 109–112; Heck H. et al., "Justification of the 4-mmol/l lactate
   * threshold", Int J Sports Med 6 (1985) 117–130. Limit: one value for everybody; individual maximal lactate steady
   * state differs a lot, and the result moves with step length and sampling.
   */
  fixed4: { kind: "at"; reading: CurveReading } | { kind: "above" } | { kind: "notReached" } | null;
  /**
   * Dmax: third-degree polynomial through all points; the point of the curve farthest from the line joining its ends.
   * Cheng B. et al., "A new approach for the determination of ventilatory and lactate thresholds", Int J Sports Med 13
   * (1992) 518–522. Limit: depends on where the test starts and ends. Null below `DMAX_MIN_POINTS` or without a
   * convex curve.
   */
  dmax: CurveReading | null;
}

/** Least-squares cubic c0 + c1·x + c2·x² + c3·x³ (normal equations, Gaussian elimination); null when singular. */
function fitCubic(points: readonly { x: number; y: number }[]): [number, number, number, number] | null {
  const n = 4;
  const m = Array.from({ length: n }, (_, r) => [
    ...Array.from({ length: n }, (_, c) => points.reduce((acc, p) => acc + p.x ** (r + c), 0)),
    points.reduce((acc, p) => acc + p.y * p.x ** r, 0),
  ]);
  for (let c = 0; c < n; c++) {
    let pivot = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[pivot]![c]!)) pivot = r;
    if (Math.abs(m[pivot]![c]!) < 1e-9) return null;
    [m[c], m[pivot]] = [m[pivot]!, m[c]!];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  return [0, 1, 2, 3].map((i) => m[i]![n]! / m[i]![i]!) as [number, number, number, number];
}

function dmaxSpeed(points: readonly { speed: number; value: number }[]): number | null {
  if (points.length < DMAX_MIN_POINTS) return null;
  const speeds = points.map((p) => p.speed);
  const lo = Math.min(...speeds);
  const span = Math.max(...speeds) - lo;
  if (!(span > 0)) return null;
  // Speed scaled to 0–1 keeps the normal equations well conditioned.
  const c = fitCubic(points.map((p) => ({ x: (p.speed - lo) / span, y: p.value })));
  if (!c) return null;
  const at = (x: number) => c[0] + c[1] * x + c[2] * x ** 2 + c[3] * x ** 3;
  const slope = at(1) - at(0);
  // Distance to the chord is largest where the curve is parallel to it: c1 + 2·c2·x + 3·c3·x² = slope.
  const [qa, qb, qc] = [3 * c[3], 2 * c[2], c[1] - slope];
  const disc = qb ** 2 - 4 * qa * qc;
  const roots = Math.abs(qa) < 1e-9 ? (Math.abs(qb) < 1e-9 ? [] : [-qc / qb]) : disc < 0 ? [] : [(-qb + Math.sqrt(disc)) / (2 * qa), (-qb - Math.sqrt(disc)) / (2 * qa)];
  const below = (x: number) => at(0) + slope * x - at(x);
  const best = roots.filter((x) => x > 0 && x < 1 && below(x) > 1e-6).sort((a, b) => below(b) - below(a))[0];
  return best === undefined ? null : lo + best * span;
}

/** `lactate[i]` belongs to step i + 1; null = not measured. Null without at least two values in range. */
export function lactateReading(test: StepTest, lactate: readonly (number | null)[]): LactateReading | null {
  const points = test.steps.flatMap((s, i) => {
    const value = lactate[i] ?? null;
    return value !== null && value >= LACTATE_RANGE.min && value <= LACTATE_RANGE.max ? [{ speed: speedOf(s.paceSPerKm), value }] : [];
  });
  if (points.length < 2) return null;
  const reading = (paceSPerKm: number): CurveReading => ({ paceSPerKm, hr: hrAtPace(test, paceSPerKm) });
  const crossing = firstCrossing(points, FIXED_LACTATE);
  const speed = dmaxSpeed(points);
  return {
    points: points.length,
    fixed4: crossing?.kind === "at" ? { kind: "at", reading: reading(crossing.paceSPerKm) } : crossing,
    dmax: speed === null ? null : reading(1000 / speed),
  };
}
