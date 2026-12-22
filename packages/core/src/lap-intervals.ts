// Interval structure read from the laps the watch recorded. A structured workout (or a runner pressing the lap button)
// already marks where every repetition starts and ends, with exact distance and time, so guessing from speed is only the
// fallback (`detectIntervals` in ./activity-analysis). Pure functions; auto-laps alone never give a structure.

import type { ActivityLap } from "./activity-model";
import { median } from "./stats";

/** Consecutive laps that form one piece of the session. */
export interface LapBlock {
  /** seconds from the start of the activity (wall clock) */
  startT: number;
  endT: number;
  /** stopwatch time, s */
  timerS: number;
  /** wall-clock time including pauses, s */
  elapsedS: number;
  /** null when the file has no distance or an impossible one (treadmill) */
  distanceM: number | null;
  laps: ActivityLap[];
}

export interface LapStructure {
  reps: LapBlock[];
  /** `gaps[i]` = what was run or rested between rep i and rep i + 1; empty when one rep went straight into the next */
  gaps: LapBlock[][];
}

type Kind = "work" | "rest" | "none";
interface Block extends LapBlock {
  kind: Kind;
  step: number | undefined;
}

const REST: ReadonlySet<string> = new Set(["rest", "recovery"]);
/** Warm-up, cool-down and "other" steps: never a repetition, but not a rest label either. */
const NEUTRAL: ReadonlySet<string> = new Set(["warmup", "cooldown", "other"]);

/** Faster than this (1:51/km) over a lap is a sensor error, not running. */
const MAX_LAP_SPEED = 9;
/** Slower than this a repetition has no usable distance (treadmill or indoor recording). */
const MIN_REP_SPEED = 0.5;
/** Shorter work laps are an accidental double press of the button, s. */
const MIN_REP_LAP_S = 5;
/** A "float" is at least this much slower than the fast steps on both sides. */
const FLOAT_MAX_RATIO = 0.95;
/** A one-off active step this much slower than the repetitions is easy running. */
const EASY_MAX_RATIO = 0.85;
/** A one-off active step this many times longer than the repetitions, joined to them without a rest, is easy running. */
const LONG_STEADY_RATIO = 3;
/** Button-pressed laps count as intervals only with this contrast between neighbours and between all fast and slow laps. */
const MANUAL_MIN_CONTRAST = 1.1;
/** Without any rest label from the watch we ask for more repetitions before calling it a structure. */
const MIN_REPS_UNLABELLED = 3;

const lapTimer = (l: ActivityLap): number => (l.timerS !== null && l.timerS > 0 ? l.timerS : l.elapsedS);

function lapDistance(l: ActivityLap, kind: Kind): number | null {
  const time = lapTimer(l);
  if (l.distanceM === null || !Number.isFinite(l.distanceM) || l.distanceM < 0 || time <= 0) return null;
  const speed = l.distanceM / time;
  if (speed > MAX_LAP_SPEED || (kind === "work" && speed < MIN_REP_SPEED)) return null;
  return l.distanceM;
}

const speedOf = (b: Pick<LapBlock, "distanceM" | "timerS">): number | null =>
  b.distanceM !== null && b.timerS > 0 ? b.distanceM / b.timerS : null;

function toBlock(l: ActivityLap, kind: Kind): Block {
  return {
    kind,
    step: l.wktStep,
    startT: l.startT,
    endT: l.startT + l.elapsedS,
    timerS: lapTimer(l),
    elapsedS: l.elapsedS,
    distanceM: lapDistance(l, kind),
    laps: [l],
  };
}

function join(a: Block, b: Block): Block {
  return {
    ...a,
    endT: b.endT,
    timerS: a.timerS + b.timerS,
    elapsedS: a.elapsedS + b.elapsedS,
    distanceM: a.distanceM !== null && b.distanceM !== null ? a.distanceM + b.distanceM : null,
    laps: [...a.laps, ...b.laps],
  };
}

/** Auto-laps inside one step (or inside one steady run when there are no steps) belong together. */
function sameBlock(a: Block, b: Block): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind !== "work") return true;
  if (a.step !== undefined || b.step !== undefined) return a.step === b.step;
  const [x, y] = [speedOf(a), speedOf(b)];
  return x === null || y === null || Math.abs(x - y) <= 0.1 * Math.max(x, y);
}

function kindOf(l: ActivityLap, inWorkout: boolean): Kind {
  const intensity = l.intensity;
  if (intensity !== undefined && REST.has(intensity)) return "rest";
  if (intensity !== undefined && NEUTRAL.has(intensity)) return "none";
  // Running on after the last step of the workout: the watch keeps lapping, but it is no longer the session.
  if (inWorkout && l.wktStep === undefined) return "none";
  return lapTimer(l) < MIN_REP_LAP_S ? "none" : "work";
}

/** Steps labelled "active" that are really the easy part between fast ones (1 km fast / 1 km float). */
function markFloats(blocks: Block[]): void {
  const byStep = new Map<number, Block[]>();
  for (const b of blocks) {
    if (b.kind === "work" && b.step !== undefined) byStep.set(b.step, [...(byStep.get(b.step) ?? []), b]);
  }
  // Repeated steps are compared by their average speed: a single tired repetition must not look like a float.
  const stepSpeed = new Map<number, number | null>();
  for (const [step, list] of byStep) {
    const known = list.filter((b) => b.distanceM !== null);
    const time = known.reduce((s, b) => s + b.timerS, 0);
    stepSpeed.set(step, time > 0 ? known.reduce((s, b) => s + b.distanceM!, 0) / time : null);
  }
  const speed = (b: Block | undefined) => (b?.kind === "work" && b.step !== undefined ? (stepSpeed.get(b.step) ?? null) : null);
  const floats = new Set<number>();
  blocks.forEach((b, i) => {
    const [before, own, after] = [speed(blocks[i - 1]), speed(b), speed(blocks[i + 1])];
    if (before !== null && own !== null && after !== null && own <= FLOAT_MAX_RATIO * Math.min(before, after)) floats.add(b.step!);
  });
  for (const b of blocks) if (b.kind === "work" && b.step !== undefined && floats.has(b.step)) b.kind = "rest";
}

/** Easy running that the workout labels "active" (the run before strides, a jog between sets) is not a repetition. */
function dropEasyRunning(blocks: Block[]): void {
  const work = blocks.filter((b) => b.kind === "work");
  const count = (b: Block) => work.filter((w) => w.step === b.step).length;
  const repeated = work.filter((b) => b.step !== undefined && count(b) > 1);
  const easy = work.filter((b) => {
    if (repeated.includes(b)) return false;
    const others = repeated.length ? repeated : work.filter((w) => w !== b);
    if (others.length < 2) return false;
    const speeds = others.map(speedOf).filter((v): v is number => v !== null);
    const own = speedOf(b);
    if (own !== null && speeds.length && own <= EASY_MAX_RATIO * median(speeds)) return true;
    if (b.timerS < LONG_STEADY_RATIO * median(others.map((o) => o.timerS))) return false;
    const i = blocks.indexOf(b);
    const joined = i === 0 || blocks[i - 1]!.kind === "work" || blocks[i + 1]?.kind === "work";
    return joined || own === null;
  });
  for (const b of easy) b.kind = "none";
}

function fromWorkout(laps: readonly ActivityLap[]): LapStructure | null {
  const inWorkout = laps.some((l) => l.wktStep !== undefined);
  const labelled = laps.some((l) => l.intensity !== undefined && REST.has(l.intensity));
  if (!inWorkout && !labelled) return null;

  const blocks: Block[] = [];
  for (const l of laps) {
    const next = toBlock(l, kindOf(l, inWorkout));
    const last = blocks[blocks.length - 1];
    if (last && sameBlock(last, next)) blocks[blocks.length - 1] = join(last, next);
    else blocks.push(next);
  }
  markFloats(blocks);
  dropEasyRunning(blocks);

  const at = blocks.flatMap((b, i) => (b.kind === "work" ? [i] : []));
  const gaps = at.slice(1).map((to, k) => blocks.slice(at[k]! + 1, to));
  if (!gaps.some((g) => g.length > 0)) return null;
  const restLabel = gaps.some((g) => g.some((b) => b.laps.some((l) => l.intensity !== undefined && REST.has(l.intensity))));
  if (at.length < (restLabel ? 2 : MIN_REPS_UNLABELLED)) return null;
  return { reps: at.map((i) => blocks[i]!), gaps };
}

const isButton = (l: ActivityLap | undefined) => l?.trigger === "manual";
const isEnd = (l: ActivityLap | undefined) => /^session/i.test(l?.trigger ?? "");

/** Fast and slow laps closed with the button in turns, e.g. a track session without a programmed workout. */
function fromButton(laps: readonly ActivityLap[]): LapStructure | null {
  // Wall-clock speed: a rest with the stopwatch stopped is slow, not fast.
  const speeds = laps.map((l) => {
    const d = lapDistance(l, "rest");
    return d !== null && l.elapsedS >= MIN_REP_LAP_S ? d / l.elapsedS : null;
  });
  let best: [number, number] | null = null;
  for (let i = 0; i < laps.length; i++) {
    // The boundary before the first fast lap must come from the button as well.
    if (speeds[i] === null || (i > 0 && !isButton(laps[i - 1]))) continue;
    let minFast = speeds[i]!;
    let maxSlow = 0;
    let end = i;
    for (let k = i + 1; k < laps.length && isButton(laps[k - 1]); k++) {
      const v = speeds[k]!;
      if (speeds[k] === null || !(isButton(laps[k]) || (isEnd(laps[k]) && k === laps.length - 1))) break;
      if ((k - i) % 2) maxSlow = Math.max(maxSlow, v);
      else minFast = Math.min(minFast, v);
      if (minFast < MIN_REP_SPEED || minFast < MANUAL_MIN_CONTRAST * maxSlow) break;
      if ((k - i) % 2 === 0) end = k;
    }
    if (!best || end - i > best[1] - best[0]) best = [i, end];
  }
  if (!best || (best[1] - best[0]) / 2 + 1 < MIN_REPS_UNLABELLED) return null;
  const run = laps.slice(best[0], best[1] + 1);
  return {
    reps: run.filter((_, k) => k % 2 === 0).map((l) => toBlock(l, "work")),
    gaps: run.filter((_, k) => k % 2 === 1).map((l) => [toBlock(l, "rest")]),
  };
}

/**
 * Repetitions and rests from the laps, or null when the laps do not clearly describe an interval session:
 * 1. laps with workout steps or rest labels: work laps separated by rest, recovery or float; warm-up, cool-down, laps
 *    after the end of the workout and one-off easy running are not repetitions; auto-laps inside a step are joined;
 * 2. otherwise at least three fast laps in turns with clearly slower ones, all closed with the lap button.
 */
export function lapStructure(laps: readonly ActivityLap[] | null | undefined): LapStructure | null {
  const usable = (laps ?? [])
    .filter((l) => Number.isFinite(l.startT) && Number.isFinite(l.elapsedS) && l.elapsedS > 0)
    .sort((a, b) => a.startT - b.startT);
  if (usable.length < 3) return null;
  return fromWorkout(usable) ?? fromButton(usable);
}

/**
 * Indoors the watch guesses distance from arm swing. The guess is unusable when the repetitions come out no faster than
 * the rests, or when repetitions of the same length in time differ a lot in distance.
 */
export function indoorDistancesUsable({ reps, gaps }: LapStructure): boolean {
  const known = (blocks: readonly LapBlock[]) => blocks.map(speedOf).filter((v): v is number => v !== null);
  const fast = known(reps);
  if (fast.length < reps.length) return false;
  const slow = known(gaps.flat());
  if (slow.length && median(fast) <= median(slow)) return false;
  const times = reps.map((r) => r.timerS);
  const sameTime = Math.max(...times) - Math.min(...times) <= 0.1 * Math.max(...times);
  return !sameTime || Math.max(...fast) <= 1.5 * Math.min(...fast);
}
