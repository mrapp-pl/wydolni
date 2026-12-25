// Plan pod 5 km, 10 km i półmaraton dopasowany do poziomu biegacza (czas docelowy albo ostatni wynik).
//
// The level (plan-levels.ts) says where a runner like this usually ends up: weekly km, long run, which hard sessions.
// The runner's own numbers always win: the block starts from the km they run now, grows by about 8% a week with lighter
// weeks in between, and fits the days they have. Doses of every session are counted from the km of that very week.
// Weeks are counted back from the race: base (B) → strengthening (B+) → race-specific (S) → lighter week and race week (T).
// The result has the same shape as generateBlock(), so saving, reading and the week rules work unchanged.

import { addDays, daysBetween, isoWeekday, nextMonday } from "./calendar";
import { type Phase, getUnit, isRotatedUnit } from "./catalog";
import {
  type BlockRace,
  CALMER_FACTOR,
  type GeneratedBlock,
  type GeneratedDay,
  type GeneratedWeek,
  MIN_BASE_KM,
  WEEKLY_GROWTH,
  raceKind,
  toPlannedSession,
} from "./generator";
import { DISTANCE_KM, type PaceZone, fitnessIndex, timeForFitnessIndex } from "./paces";
import { HARD_DAYS, LEVEL_DISTANCE_KM, type LevelKind, type RunnerLevel, allowsThirdHardDay, runnerLevel } from "./plan-levels";
import { type PlanPaces, indexFromThreshold, planPaces } from "./plan-paces";
import { raceWeekMonday } from "./plan-start";
import { round1 } from "./round";
import { type WeekKind, WEEK_RULES, maxIntensityShareFor, maxLongShareFor, sessionShareFor, validateBlock } from "./rules";
import { formatPace } from "./time";

export type RunningDays = 3 | 4 | 5 | 6 | 7;

export interface LevelPlanInput {
  race: BlockRace;
  today: string;
  /** km the runner covers in a normal week now */
  baseWeeklyKm: number;
  daysPerWeek: RunningDays;
  /** time the runner trains for on the race distance (s) */
  targetSeconds?: number | null;
  /** a recent result typed for this plan; wins over the profile */
  result?: { distanceKm: number; seconds: number } | null;
  /** from the profile: fitness index or 10 km pace (s/km) and the lab threshold pace (s/km) */
  profile?: { fitnessIndex?: number | null; t10k?: number | null; labThresholdPace?: number | null };
  otherRaces?: BlockRace[];
  /** catalog units of the week just before the plan, so its first week does not repeat them */
  lastUnits?: readonly string[];
  /** one hard day a week and a lower peak */
  calmer?: boolean;
}

/** Why the week peaks where it does; the screen turns it into one sentence. */
export type VolumeReason =
  | { code: "reachesLevel"; fromKm: number; peakKm: number }
  | { code: "keepsVolume"; km: number }
  | { code: "limitedByTime"; fromKm: number; peakKm: number; levelKm: number }
  | { code: "limitedByDays"; fromKm: number; peakKm: number; levelKm: number; levelDays: number }
  | { code: "calmer"; fromKm: number; peakKm: number }
  | { code: "tooFewDaysForVolume"; fromKm: number; peakKm: number };

/** Honest remarks shown before saving; none of them predicts a result. */
export type PlanNote =
  | { code: "shortTime"; weeks: number; usualWeeks: number }
  | { code: "farFromVolume"; peakKm: number; levelKm: number }
  | { code: "targetFasterThanForm"; pace: string };

export interface LevelDay extends GeneratedDay {
  /** paces of this day, kept with the plan so they do not change later */
  paces: PlanPaces;
  /** km of hard running, hills included */
  hardKm: number;
}

export interface LevelWeek extends GeneratedWeek {
  longKm: number;
  hardKm: number;
  hardDays: number;
  /** the most important session of the week (a race in a race week) */
  key: { date: string; title: string; zone: PaceZone | null; pace: string | null; long: boolean; race: boolean } | null;
  /** the week's races leave too few running days for its usual km (below `RACE_WEEK_KM_SHARE`) */
  lessForRaces: boolean;
  /** other races of the week, besides the one in `key` */
  otherRaces: { date: string; title: string }[];
}

export interface LevelPlan extends Omit<GeneratedBlock, "weeks" | "days"> {
  weeks: LevelWeek[];
  days: LevelDay[];
  level: RunnerLevel;
  /** paces used in the whole plan, race pace included */
  paces: PlanPaces;
  racePace: number;
  raceZone: PaceZone;
  reason: VolumeReason;
  notes: PlanNote[];
  /** races in the time of the plan that are not in it (see `missingRaces`) */
  missingRaces: MissingRace[];
}

/** Share of the current level's time a target may be faster by before race-pace runs are slowed down to it. */
export const MAX_TARGET_STRETCH = 0.97;
/** Below this part of the level's weekly km the target is called far from the present volume. */
const FAR_VOLUME_SHARE = 0.75;
const USUAL_WEEKS: Record<LevelKind, number> = { "5k": 8, "10k": 10, hm: 12 };
const RACE_ZONE: Record<LevelKind, PaceZone> = { "5k": "T5K", "10k": "T10K", hm: "THM" };
/** Week before the race week: part of the last full week. */
const LIGHTER_WEEK: Record<LevelKind, number> = { "5k": 0.85, "10k": 0.8, hm: 0.75 };
/** Long run by phase, as a part of the level's longest run. */
const LONG_BASE = 0.85;
const LONG_BUILD = 0.95;
/** Race-specific weeks counted back from the race (3 = third week before it, the biggest one). */
const SPECIFIC_LONG: Record<number, number> = { 3: 1, 4: 0.96, 5: 0.92 };
const SPECIFIC_DOSE: Record<number, number> = { 3: 1, 4: 0.85, 5: 0.7 };
const MIN_EASY = 3;
const LONG_GROWTH_KM = 2;
const STRIDES = { reps: 6, km: 0.6 } as const;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const kmText = (km: number) => String(round1(km)).replace(".", ",");
const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function levelKind(distanceKm: number): LevelKind | null {
  const kind = raceKind(distanceKm);
  return kind === "marathon" || !(distanceKm > 0) ? null : kind;
}

/** Number of weeks from the next Monday to the race week, both included; 0 = too late to plan. */
export function weeksToRace(today: string, raceDate: string): number {
  const start = nextMonday(today);
  const last = raceWeekMonday(raceDate);
  return last < start ? 0 : Math.floor(daysBetween(start, last) / 7) + 1;
}

/**
 * Full and lighter weeks before the last two: at most 3 full weeks in a row, and the last three weeks before the
 * lighter one are full, so the biggest race-specific week never falls on a rest week.
 */
export function buildPattern(weeks: number): ("build" | "recovery")[] {
  if (weeks <= 0) return [];
  const groups = Math.ceil((weeks + 1) / (WEEK_RULES.maxBuildWeeksInRow + 1));
  const builds = weeks - (groups - 1);
  const size = Math.floor(builds / groups);
  const larger = builds % groups;
  const out: ("build" | "recovery")[] = [];
  for (let g = 0; g < groups; g++) {
    if (g > 0) out.push("recovery");
    const n = size + (g >= groups - larger ? 1 : 0);
    for (let k = 0; k < n; k++) out.push("build");
  }
  return out;
}

/** Phases of all weeks; the last two are always the lighter week and the race week. */
export function levelPhases(weeks: number): Phase[] {
  if (weeks <= 0) return [];
  const taper = Math.min(2, weeks);
  const rest = weeks - taper;
  const specific = Math.min(4, Math.ceil(rest * 0.4));
  const build = Math.min(4, Math.ceil((rest - specific) * 0.5));
  return [
    ...Array<Phase>(rest - specific - build).fill("B"),
    ...Array<Phase>(build).fill("B+"),
    ...Array<Phase>(specific).fill("S"),
    ...Array<Phase>(taper).fill("T"),
  ];
}

// --- form: target, result, profile ------------------------------------------------

interface Form {
  kind: LevelKind;
  level: RunnerLevel;
  paces: PlanPaces;
  racePace: number;
  limitedTarget: boolean;
}

function readForm(input: LevelPlanInput): Form | null {
  const { distanceKm } = input.race;
  const kind = levelKind(distanceKm);
  if (!kind) return null;
  const target = input.targetSeconds && input.targetSeconds > 0 ? input.targetSeconds : null;
  const lab = input.profile?.labThresholdPace && input.profile.labThresholdPace > 0 ? input.profile.labThresholdPace : null;
  const t10k = input.profile?.t10k ?? null;
  const current =
    (input.result ? fitnessIndex(input.result.distanceKm, input.result.seconds) : null) ??
    (lab !== null ? indexFromThreshold(lab) : null) ??
    (input.profile?.fitnessIndex || null) ??
    (t10k !== null && t10k > 0 ? fitnessIndex(DISTANCE_KM["10k"], t10k * DISTANCE_KM["10k"]) : null);
  const now = current !== null ? timeForFitnessIndex(current, distanceKm) : null;
  if (target === null && now === null) return null;
  // Race pace: the target, but not much faster than the present level; without a target, the present level.
  const floor = now !== null ? now * MAX_TARGET_STRETCH : 0;
  const seconds = target === null ? now! : Math.max(target, floor);
  const targetIndex = fitnessIndex(distanceKm, seconds);
  if (targetIndex === null) return null;
  // Training paces come from the present level; a target slower than an old result keeps them on the slower side.
  const index = current === null ? targetIndex : Math.min(current, targetIndex);
  const levelSeconds = timeForFitnessIndex(targetIndex, LEVEL_DISTANCE_KM[kind]);
  if (levelSeconds === null) return null;
  // times on the table's own distances stay exactly as typed
  const exact = Math.abs(distanceKm - LEVEL_DISTANCE_KM[kind]) < 0.05 ? seconds : levelSeconds;
  const racePace = seconds / distanceKm;
  return {
    kind,
    level: runnerLevel(kind, exact),
    paces: { ...planPaces({ index, labThresholdPace: lab }), [RACE_ZONE[kind]]: { fast: racePace, slow: racePace } },
    racePace,
    limitedTarget: target !== null && target < floor,
  };
}

// --- sessions -----------------------------------------------------------------------

interface Session {
  unit: string;
  title: string;
  /** what to do between the warm-up and the cool-down */
  main: string;
  zone: PaceZone | null;
  /** km counted in the zone (0 for hills: they have no pace) */
  workKm: number;
  hardKm: number;
  jogKm: number;
}

interface RepOption {
  unit: string;
  km: number;
  jogKm: number;
  restS: number;
}

interface WeekContext {
  weekKm: number;
  phase: Phase;
  avoid: ReadonlySet<string>;
  paces: PlanPaces;
}

const paceText = (paces: PlanPaces, zone: PaceZone): string => {
  const p = paces[zone];
  if (!p) return "";
  const a = formatPace(p.fast);
  const b = formatPace(p.slow);
  return `${a === b ? a : `${a}–${b}`}/km`;
};

const ZONE_WORDS: Partial<Record<PaceZone, string>> = {
  Q: "w tempie progowym",
  I: "w tempie zbliżonym do 5 km",
  R: "szybko, ale swobodnie",
};

const repText = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m` : `${kmText(km)} km`);

/** Repetitions: the first option that is not last week's, fits the session limit and gives at least `min` repeats. */
function reps(options: RepOption[], zone: PaceZone, dose: number, ctx: WeekContext, words: string, min = 2, max = 16): Session | null {
  const share = sessionShareFor(zone, ctx.phase);
  const cap = share === null ? dose : ctx.weekKm * share;
  for (const o of options) {
    if (ctx.avoid.has(o.unit)) continue;
    const n = Math.min(max, Math.round(dose / o.km), Math.floor(cap / o.km + 1e-9));
    if (n < min) continue;
    const title = `${n}×${repText(o.km)}`;
    const work = round1(n * o.km);
    return {
      unit: o.unit,
      title,
      main: `${title} ${words} (${paceText(ctx.paces, zone)}), przerwa ${clockText(o.restS)} truchtu`,
      zone,
      workKm: work,
      hardKm: work,
      jogKm: o.jogKm * (n - 1),
    };
  }
  return null;
}

function threshold(share: number, budget: number, ctx: WeekContext): Session | null {
  const dose = Math.min(ctx.weekKm * share, budget, ctx.weekKm * (sessionShareFor("Q", ctx.phase) ?? share));
  const half: RepOption = { unit: "P3", km: 0.5, jogKm: 0.15, restS: 60 };
  const one: RepOption = { unit: "P3", km: 1, jogKm: 0.25, restS: 60 };
  const oneHalf: RepOption = { unit: "P5", km: 1.5, jogKm: 0.3, restS: 90 };
  const two: RepOption = { unit: "P4", km: 2, jogKm: 0.3, restS: 90 };
  const twoAlt: RepOption = { ...two, unit: "P6" };
  const three: RepOption = { unit: "P7", km: 3, jogKm: 0.4, restS: 120 };
  const options = dose < 2 ? [half] : dose < 3.5 ? [one, oneHalf, half] : dose < 7 ? [one, two, oneHalf] : [two, three, twoAlt, oneHalf];
  const withCap = { ...ctx, weekKm: Math.min(ctx.weekKm, budget / (sessionShareFor("Q", ctx.phase) ?? share)) };
  const session = reps(options, "Q", dose, withCap, ZONE_WORDS.Q!);
  if (session) return session;
  // small weeks: one continuous stretch
  const km = Math.floor(dose * 2 + 1e-9) / 2;
  if (km < 1 || ctx.avoid.has("P1")) return null;
  const title = `${kmText(km)} km ciągiem`;
  return { unit: "P1", title, main: `${title} ${ZONE_WORDS.Q} (${paceText(ctx.paces, "Q")})`, zone: "Q", workKm: km, hardKm: km, jogKm: 0 };
}

/** Hills (lower volume) or 200 m repetitions, never the same two weeks in a row. */
function speed(level: RunnerLevel, ctx: WeekContext, dose = 1): Session | null {
  const hills = (n: number): Session => ({
    unit: "G2",
    title: `${n}×200 m podbieg`,
    main: `${n}×200 m pod górę, mocno i równo, bez pilnowania tempa; w dół truchtem`,
    zone: null,
    workKm: 0,
    hardKm: round1(n * 0.2),
    jogKm: 0.2 * n,
  });
  const nHills = Math.round(clamp(ctx.weekKm / 5, 4, 10) * dose);
  const flat: RepOption[] = [{ unit: "K3", km: 0.2, jogKm: 0.2, restS: 75 }];
  const nFlat = clamp(ctx.weekKm / 6, 4, 14) * dose;
  const quick = () => reps(flat, "R", nFlat * 0.2, ctx, ZONE_WORDS.R!, 4, 14);
  const hill = () => (ctx.avoid.has("G2") ? null : hills(nHills));
  return level.peakKm < 50 ? (hill() ?? quick()) : (quick() ?? hill());
}

function vo2(ctx: WeekContext): Session | null {
  const slower = (ctx.paces.T5K?.fast ?? 0) > 280;
  const rep = (unit: string, km: number, restS: number): RepOption => ({ unit, km, jogKm: 0.35, restS });
  const options = slower ? [rep("V2", 0.8, 150), rep("V7", 0.4, 90)] : [rep("V1", 1, 120), rep("V2", 0.8, 120), rep("V5", 1.2, 150)];
  const dose = clamp(ctx.weekKm * 0.075, 1.2, 6);
  const small = [rep("V7", 0.4, 90), rep("K5", 0.4, 90)];
  return reps(options, "I", dose, ctx, ZONE_WORDS.I!, 3) ?? reps(small, "I", dose, ctx, ZONE_WORDS.I!, 3);
}

/** Race-pace session of a 5 km or 10 km plan; `back` = weeks counted back from the race (1 = race week). */
function raceReps(kind: "5k" | "10k", back: number, ctx: WeekContext): Session | null {
  const w = ctx.weekKm;
  const words = "w tempie startowym";
  if (kind === "5k") {
    const n = clamp(w * 0.09, 2, 6);
    const dose = back >= 4 ? n + 1 : back === 2 ? n * 0.7 : n;
    const km: RepOption = { unit: "S10", km: 1, jogKm: 0.25, restS: back >= 4 ? 120 : 90 };
    const longer: RepOption = { unit: "V5", km: 1.2, jogKm: 0.3, restS: 120 };
    const small: RepOption[] = [{ unit: "K5", km: 0.4, jogKm: 0.2, restS: 75 }, { unit: "V7", km: 0.4, jogKm: 0.2, restS: 75 }];
    return reps(back % 2 === 1 ? [km, longer] : [longer, km], "T5K", dose, ctx, words) ?? reps(small, "T5K", dose, ctx, words);
  }
  const n = clamp(w * 0.13, 2, 12);
  const dose = back === 4 ? n + 1 : back === 2 ? n * 0.7 : n;
  const one: RepOption = { unit: "S1", km: 1, jogKm: 0.2, restS: 90 };
  const middle: RepOption = { unit: "S2", km: 1.5, jogKm: 0.25, restS: 105 };
  const two: RepOption = { unit: "S5", km: 2, jogKm: 0.3, restS: 120 };
  const small: RepOption[] = [{ unit: "K7", km: 0.4, jogKm: 0.1, restS: 60 }, { unit: "K6", km: 0.4, jogKm: 0.1, restS: 60 }];
  const order = back === 3 ? [two, middle, one] : back === 4 ? [one, middle] : [middle, one];
  return reps(order, "T10K", dose, ctx, words) ?? reps(small, "T10K", dose, ctx, words);
}

/** Race-pace parts of a half marathon long run, e.g. 3×3 km with 1 km easy between them. */
function raceLong(km: number, back: number, ctx: WeekContext, budget: number): { unit: string; n: number; rep: number } | null {
  const full = clamp(ctx.weekKm * 0.135, 4, 15);
  const dose = full * (back === 2 ? 0.6 : (SPECIFIC_DOSE[back] ?? 0.6));
  const rep = dose <= 7 ? 2 : dose <= 11 ? 3 : dose <= 13 ? 4 : 5;
  const cap = Math.min(ctx.weekKm * (sessionShareFor("THM", ctx.phase) ?? 0), budget);
  const unit = ["D5", "D6", "D7"].find((u) => !ctx.avoid.has(u));
  if (!unit) return null;
  for (const r of [rep, 2, 1]) {
    // at least 3 km easy before the first part and 1 km after the last one
    const n = Math.min(Math.max(2, Math.round(dose / r)), Math.floor(cap / r + 1e-9), Math.floor((km - 3) / (r + 1)));
    if (n >= 2) return { unit, n, rep: r };
  }
  return null;
}

// --- weeks --------------------------------------------------------------------------

const LAYOUT: Record<RunningDays, { first: number; second: number | null; easy: number[] }> = {
  3: { first: 2, second: null, easy: [5] },
  4: { first: 2, second: 4, easy: [6] },
  5: { first: 2, second: 5, easy: [3, 6] },
  6: { first: 2, second: 5, easy: [1, 3, 6] },
  7: { first: 2, second: 5, easy: [1, 3, 4, 6] },
};
const LONG_DAY = 7;

const isRotated = (code: string | undefined): boolean => {
  const u = code ? getUnit(code) : undefined;
  return u ? isRotatedUnit(u) : false;
};

function easyRun(date: string, week: number, phase: Phase, km: number, paces: PlanPaces, strides: boolean, split = false): LevelDay {
  const code = strides ? (phase === "T" ? "K1" : "E5") : "E1";
  const parts = split && km > 15 ? [Math.round(km * 0.6), km - Math.round(km * 0.6)] : null;
  return {
    date,
    week,
    phase,
    kind: "run",
    unit: code,
    title: `${km} km spokojnie${strides ? ` + ${STRIDES.reps}×100 m` : ""}`,
    description: [
      `Spokojny bieg, w którym możesz swobodnie rozmawiać (${paceText(paces, "E")}).`,
      ...(strides ? [`Na koniec ${STRIDES.reps} przebieżek po 100 m, szybko i luźno, z marszem między nimi.`] : []),
      ...(parts ? [`Możesz go podzielić na dwa biegi: ${parts[0]} i ${parts[1]} km.`] : []),
    ].join(" "),
    distanceKm: km,
    workKm: strides ? { R: STRIDES.km } : {},
    quality: false,
    long: false,
    paces: { E: paces.E! },
    hardKm: strides ? STRIDES.km : 0,
  };
}

function qualityRun(date: string, week: number, phase: Phase, s: Session, warmKm: number, paces: PlanPaces): LevelDay {
  const km = Math.ceil(warmKm * 2 + s.jogKm + s.hardKm - 1e-9);
  return {
    date,
    week,
    phase,
    kind: "run",
    unit: s.unit,
    title: s.title,
    description: `Rozgrzewka ok. ${kmText(warmKm)} km (${paceText(paces, "E")}). ${s.main}. Schłodzenie ok. ${kmText(warmKm)} km.`,
    distanceKm: km,
    workKm: s.zone && s.workKm > 0 ? { [s.zone]: s.workKm } : {},
    quality: true,
    long: false,
    paces: { ...(s.zone ? { [s.zone]: paces[s.zone] } : {}), E: paces.E! },
    hardKm: s.hardKm,
  };
}

function longRun(date: string, week: number, phase: Phase, km: number, paces: PlanPaces, part: LongPart | null): LevelDay {
  const base = { date, week, phase, kind: "run" as const, distanceKm: km, quality: false, long: true };
  const easy = `Spokojny długi bieg, w którym możesz swobodnie rozmawiać (${paceText(paces, "L")}).`;
  if (!part) return { ...base, unit: "D1", title: `${km} km spokojnie`, description: easy, workKm: {}, paces: { L: paces.L! }, hardKm: 0 };
  const work = round1(part.n * part.rep);
  const race = part.zone === "THM";
  return {
    ...base,
    unit: part.unit,
    quality: true,
    title: race ? `${km} km, w tym ${part.n}×${repText(part.rep)}` : `${km} km, ostatnie ${kmText(work)} km w tempie progowym`,
    description: race
      ? `Zacznij spokojnie (${paceText(paces, "L")}). W środku ${part.n}×${repText(part.rep)} w tempie startowym (${paceText(paces, "THM")}), między odcinkami 1 km spokojnie. Ostatni kilometr luźno.`
      : `Zacznij spokojnie (${paceText(paces, "L")}), a ostatnie ${kmText(work)} km przebiegnij w tempie progowym (${paceText(paces, "Q")}).`,
    workKm: { [part.zone]: work },
    paces: { [part.zone]: paces[part.zone], L: paces.L! },
    hardKm: work,
  };
}

interface LongPart {
  unit: string;
  zone: "THM" | "Q";
  n: number;
  rep: number;
}

function raceRow(race: BlockRace, week: number, phase: Phase): LevelDay {
  return {
    date: race.date,
    week,
    phase,
    kind: "race",
    title: race.name,
    description: `Start ${race.priority}: ${kmText(race.distanceKm)} km.`,
    distanceKm: round1(race.distanceKm),
    workKm: {},
    quality: false,
    long: false,
    ...(race.id ? { raceId: race.id } : {}),
    paces: {},
    hardKm: 0,
  };
}

/** Spreads km over `slots` runs as evenly as whole km allow, none longer than `cap`; the first runs get the extra km. */
function spread(km: number, slots: number, cap: number): number[] {
  if (slots <= 0) return [];
  const total = clamp(Math.floor(km), MIN_EASY * slots, Math.max(MIN_EASY, cap) * slots);
  const each = Math.floor(total / slots);
  const extra = total - each * slots;
  return Array.from({ length: slots }, (_, i) => each + (i < extra ? 1 : 0));
}

/** Like `spread`, with a limit for each run; km above a run's limit go to the others, and are left out when all are full. */
function spreadCapped(km: number, caps: readonly number[]): number[] {
  const max = Math.max(0, ...caps);
  const fixed = new Map<number, number>();
  for (;;) {
    const open = caps.flatMap((_, i) => (fixed.has(i) ? [] : [i]));
    const kms = spread(km - sum([...fixed.values()]), open.length, max);
    const over = open.filter((slot, i) => kms[i]! > caps[slot]!);
    if (over.length === 0) return caps.map((_, i) => fixed.get(i) ?? kms[open.indexOf(i)]!);
    for (const slot of over) fixed.set(slot, caps[slot]!);
  }
}

interface WeekPlanInput {
  index: number;
  monday: string;
  phase: Phase;
  kind: WeekKind;
  /** weeks counted back from the race, 1 = race week */
  back: number;
  /** km to aim at */
  target: number;
  longGoal: number;
  /** the long run may grow up to this when the week's other runs are just as long */
  longMax: number;
  form: Form;
  days: RunningDays;
  calmer: boolean;
  third: boolean;
  avoid: ReadonlySet<string>;
  /** km the doses are counted from, when some runs of the week will be cut before an early race */
  doseKm?: number;
  /** number of this week in its phase, for sessions taken in turns */
  turn: number;
  /** other races of this week, by date, at most one a day */
  races: readonly BlockRace[];
  /** weekday of a race right after this week, counted on from it: 8 = next Monday, 9 = next Tuesday */
  nextRace?: number | undefined;
  /** km of the long run on the Sunday just before this week; not set when there was none (always in week 1) */
  sundayLong?: number | undefined;
}

const totalKm = (days: LevelDay[]) => sum(days.map((d) => d.distanceKm));

/** Below this part of the week's planned km the preview says that the races are the reason. */
export const RACE_WEEK_KM_SHARE = 0.7;
/** Long run moved to the middle of the week by a race at its end, as a part of the usual one (whole with 3 running days: no other run could take its km). */
const MOVED_LONG = 0.85;

/** Easy run next to a long run or a race, as a part of the long run: on Monday after Sunday's, and on the day before a race. */
const SHORT_EASY_SHARE = 0.6;
/** Easy run on the day before a race: never more km than this. */
export const RACE_EVE_MAX_KM = 8;

/**
 * Weekday of the long run: Sunday, or the middle of the week when a race comes on Friday or later (or right after the
 * week). It never falls on a race day, the day before a race, or two days before the race that moved it,
 * nor on Monday, the day after the long run of the week before; null = no long run this week, its km go to easy runs.
 */
function longDay(races: readonly number[]): number | null {
  if (!races.some((d) => d >= 5)) return LONG_DAY;
  return [3, 2, 4].find((d) => races.every((r) => r < d || r - d > 2)) ?? null;
}

/** Hard sessions leave room for easy running: without it the week gets one hard session less. */
const GOOD_EASY = 4;

/**
 * One week at exactly `target` km. When the days cannot hold that many km, it is built again for what fits (doses are
 * counted from the week's real km); when hard sessions would push the easy runs out, it gets fewer of them.
 */
function buildWeek(w: WeekPlanInput): LevelDay[] {
  const allowed = w.kind === "recovery" || w.calmer ? 1 : HARD_DAYS;
  let days: LevelDay[] = [];
  for (let hard = allowed; hard >= 0; hard--) {
    days = fitWeek(w, hard);
    const easy = days.filter((d) => d.kind === "run" && !d.long && !d.quality);
    const roomy = easy.length === 0 || totalKm(easy) >= GOOD_EASY * easy.length;
    if (totalKm(days) <= w.target && (roomy || hard <= 1)) return days;
  }
  return days;
}

function fitWeek(w: WeekPlanInput, hard: number): LevelDay[] {
  const ahead = racesAhead(w);
  if (ahead.length > 0) return fitRaceWeek({ ...w, longGoal: longDay(ahead) === LONG_DAY || w.days <= 3 ? w.longGoal : w.longGoal * MOVED_LONG }, hard);
  let km = w.target;
  let longGoal = w.longGoal;
  let days: LevelDay[] = [];
  for (let guard = 0; guard < 60; guard++) {
    days = weekOf({ ...w, longGoal }, km, hard);
    const placed = totalKm(days);
    const long = days.find((d) => d.long)?.distanceKm ?? 0;
    const easiest = Math.max(0, ...days.filter((d) => d.kind === "run" && !d.long).map((d) => d.distanceKm));
    if (placed > km && long - 1 > easiest) longGoal = long - 1;
    // easy runs as long as the long run: a longer long run first, as far as the level and the week allow
    else if (long > 0 && easiest >= long && long + 1 <= Math.min(w.longMax, km * maxLongShareFor(w.days))) longGoal = long + 1;
    else if (placed < km && placed >= MIN_EASY) km = placed;
    else return days;
  }
  return days;
}

/** Weekdays of the races in the week and right after it. */
const racesAhead = (w: WeekPlanInput): number[] => [...w.races.map((r) => isoWeekday(r.date)), ...(w.nextRace !== undefined ? [w.nextRace] : [])];

/**
 * A week with another race keeps the km aimed at, as far as its days hold them: only the long run is cut when it is too
 * large a part of the week. The km themselves are not lowered to what fits, because the caps of the runs come from them.
 */
function fitRaceWeek(w: WeekPlanInput, hard: number): LevelDay[] {
  let longGoal = w.longGoal;
  let doseKm = w.doseKm ?? w.target;
  let days: LevelDay[] = [];
  for (let guard = 0; guard < 60; guard++) {
    days = weekOf({ ...w, longGoal, doseKm }, w.target, hard);
    const placed = totalKm(days);
    const long = days.find((d) => d.long)?.distanceKm ?? 0;
    if (long > MIN_EASY && (placed > w.target || long > placed * maxLongShareFor(days.length))) longGoal = long - 1;
    else if (doseKm > placed) doseKm = placed;
    else return days;
  }
  return days;
}

function weekOf(w: WeekPlanInput, weekKm: number, allowedHard: number): LevelDay[] {
  const { form, index, monday } = w;
  const { kind, level, paces } = form;
  const phase: Phase = w.kind === "recovery" ? "R" : w.phase;
  const doseKm = Math.min(weekKm, w.doseKm ?? weekKm);
  const ctx: WeekContext = { weekKm: doseKm, phase, avoid: w.avoid, paces };
  const layout = LAYOUT[w.days];
  const dateOf = (weekday: number) => addDays(monday, weekday - 1);
  const warm = weekKm >= 75 ? 3 : weekKm >= 25 ? 2 : 1.5;
  const raceWeekdays = w.races.map((r) => isoWeekday(r.date));
  let budget = doseKm * maxIntensityShareFor(phase);

  // long run; a race at least as long takes its place
  const raceAhead = racesAhead(w);
  const longOn = longDay(raceAhead);
  const moved = longOn !== LONG_DAY;
  // after Sunday's long run Monday is short or free when this week's long run comes in the middle of the week or not at all
  const mondayMax = moved && w.sundayLong ? Math.max(MIN_EASY, Math.floor(w.sundayLong * SHORT_EASY_SHARE)) : null;
  const usualLong = Math.max(MIN_EASY, Math.floor(Math.min(w.longGoal, weekKm * maxLongShareFor(w.days)) + 1e-9));
  const longKm = longOn === null || w.races.some((r) => r.distanceKm >= usualLong) ? 0 : usualLong;

  // hard sessions, the most important first
  let part: LongPart | null = null;
  let first: Session | null = null;
  let second: Session | null = null;
  const take = (s: Session | null): Session | null => {
    if (!s || s.hardKm > budget + 1e-9) return null;
    budget -= s.hardKm;
    return s;
  };
  const specific = w.phase === "S" || w.phase === "T";
  // strides are kept in the budget from the start
  const strides = doseKm * (sessionShareFor("R", phase) ?? 0) >= STRIDES.km;
  if (strides) budget -= STRIDES.km;

  if (allowedHard === 0 || raceAhead.length > 0) {
    // easy running only: a race stands in for the hard sessions
  } else if (w.kind === "recovery") {
    first = take(threshold(0.07, budget, ctx));
  } else if (specific && kind === "hm") {
    const found = raceLong(longKm, w.back, ctx, budget);
    if (found) {
      part = { ...found, zone: "THM" };
      budget -= round1(found.n * found.rep);
    }
    if (allowedHard > 1 || !part) first = take(threshold(w.phase === "T" ? 0.06 : 0.08, budget, ctx));
    if (part && w.third && w.phase === "S" && w.back % 2 === 1) second = take(speed(level, ctx, 0.6));
  } else if (specific && kind !== "hm") {
    first = take(raceReps(kind, w.back, ctx));
    if (allowedHard > 1 && layout.second !== null && w.phase === "S") second = take(threshold(0.07, budget, ctx));
  } else {
    const main = w.phase === "B+" ? () => vo2(ctx) : () => threshold(0.09, budget, ctx);
    const other = w.phase === "B+" ? () => threshold(0.09, budget, ctx) : () => speed(level, ctx);
    if (allowedHard > 1 && layout.second !== null) {
      first = take(main());
      second = take(other());
    } else {
      // one hard run a week: the two kinds take turns
      first = take(w.turn % 2 === 0 ? main() : other()) ?? take(w.turn % 2 === 0 ? other() : main());
    }
  }
  if (first === null && second !== null) {
    first = second;
    second = null;
  }
  // third hard day of the fastest 5 and 10 km runners and of everyone at that level in B+: a threshold finish, every other week
  if (w.third && w.kind === "build" && !part && first && second && w.phase !== "B" && w.turn % 2 === 0 && !ctx.avoid.has("D4")) {
    const km = Math.floor(Math.min(weekKm * 0.045, budget, 5));
    if (km >= 3) {
      part = { unit: "D4", zone: "Q", n: 1, rep: km };
      budget -= km;
    }
  }

  // days
  const out: LevelDay[] = [];
  const slots = new Set<number>(moved ? [1, 2, 3, 4, 5, 6, 7] : layout.easy);
  if (first) out.push(qualityRun(dateOf(layout.first), index, phase, first, warm, paces));
  else slots.add(layout.first);
  if (layout.second !== null) {
    if (second) out.push(qualityRun(dateOf(layout.second), index, phase, second, warm, paces));
    else slots.add(layout.second);
  }
  if (longKm > 0) {
    out.push(longRun(dateOf(longOn!), index, phase, longKm, paces, part));
    slots.delete(longOn!);
  }
  if (raceAhead.length > 0) {
    // every race takes one of the running days; the days before the races and next to the moved long run rest first
    for (const d of raceWeekdays) slots.delete(d);
    const used = new Set([...slots, ...out.map((d) => isoWeekday(d.date))]);
    for (const d of raceWeekdays) used.delete(d);
    const beside = moved && longKm > 0 ? [longOn! + 1, longOn! - 1, 1] : [];
    const rest = [...raceAhead.map((d) => d - 1), ...(mondayMax !== null ? [1] : []), ...beside, ...(moved ? raceAhead.map((d) => d - 2) : []), ...raceAhead.map((d) => d + 1), 6, 3, 1, 4, 2, 5, 7];
    for (const near of rest) if (used.size + w.races.length > w.days && slots.delete(near)) used.delete(near);
    const raceDates = new Set(w.races.map((r) => r.date));
    for (let i = out.length - 1; i >= 0; i--) if (raceDates.has(out[i]!.date)) out.splice(i, 1);
    out.push(...w.races.map((r) => raceRow(r, index, phase)));
  }

  const longest = longKm > 0 ? longKm : usualLong;
  const rest = weekKm - sum(out.map((d) => d.distanceKm));
  let easy = [...slots].sort((a, b) => a - b);
  // too few km for all the days: drop easy runs, but keep one
  const dropOrder = [1, 4, 3, 5, 2, 6];
  while (easy.length > 1 && rest < MIN_EASY * easy.length) {
    const drop = dropOrder.find((d) => easy.includes(d))!;
    easy = easy.filter((d) => d !== drop);
  }
  const eves = raceAhead.map((d) => d - 1);
  const eve = easy.filter((d) => eves.includes(d)).at(-1);
  const stridesDay = !strides || easy.length === 0 ? null : eve !== undefined ? eve : layout.second !== null && easy.includes(layout.second) && w.days < 6 ? layout.second : easy.includes(6) ? 6 : easy[easy.length - 1]!;
  const eveMax = Math.max(MIN_EASY, Math.min(RACE_EVE_MAX_KM, Math.floor(usualLong * SHORT_EASY_SHARE)));
  const caps = easy.map((d) => Math.min(longest, eves.includes(d) ? eveMax : longest, d === 1 && mondayMax !== null ? mondayMax : longest));
  spreadCapped(rest, caps).forEach((km, i) => {
    const wd = easy[i]!;
    out.push(easyRun(dateOf(wd), index, phase, km, paces, wd === stridesDay && km >= 4, w.days >= 6));
  });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** The last days: short easy runs, one short session at race pace four days before, strides the day before. */
function raceWeek(w: WeekPlanInput, race: BlockRace, lastFullKm: number, previousKm: number): LevelDay[] {
  const { form, index, monday, phase } = w;
  const { kind, paces } = form;
  const sunday = addDays(monday, 6);
  const end = race.date > sunday ? race.date : sunday;
  const strides = lastFullKm >= 75 ? 6 : lastFullKm >= 40 ? 4 : 3;
  const easyKm = clamp(Math.round(lastFullKm * 0.09), MIN_EASY, 12);
  const warm = lastFullKm >= 75 ? 3 : lastFullKm >= 25 ? 2 : 1.5;
  const zone = RACE_ZONE[kind];
  const out: LevelDay[] = [];
  let sessionDate: string | null = null;
  for (let date = monday; date <= end; date = addDays(date, 1)) {
    const before = daysBetween(date, race.date);
    if (before === 0) out.push(raceRow(race, index, phase));
    else if (before === 1) {
      const day = easyRun(date, index, phase, strides, paces, false);
      out.push({ ...day, unit: "K10", workKm: { R: 0.4 }, hardKm: 0.4 });
    } else if (before === 4) sessionDate = date;
    else if (before === 6 && w.days > 4) out.push(easyRun(date, index, phase, easyKm, paces, false));
    else if (before === 5 && w.days > 6) out.push(easyRun(date, index, phase, easyKm, paces, false));
    else if (before === 3 && w.days > 5) out.push(easyRun(date, index, phase, easyKm, paces, false));
    // the race is before Friday: two short jogs after it
    else if (before === -2 || before === -4) out.push(easyRun(date, index, phase, strides, paces, false));
  }
  // another race in the same week stands in for the short session and takes a running day
  if (w.races.length > 0) {
    if (sessionDate !== null) out.push(easyRun(sessionDate, index, phase, MIN_EASY, paces, false));
    sessionDate = null;
    const raceDates = new Set(w.races.map((r) => r.date));
    for (let i = out.length - 1; i >= 0; i--) if (raceDates.has(out[i]!.date)) out.splice(i, 1);
    // rest first on the days next to the other races, then on the ones nearest the main race
    const near = (d: LevelDay) => Math.min(...w.races.map((r) => Math.abs(daysBetween(d.date, r.date))));
    const runs = () => out.filter((d) => d.kind === "run").sort((a, b) => near(a) - near(b) || b.date.localeCompare(a.date));
    while (runs().length > 0 && runs().length + w.races.length + 1 > w.days) out.splice(out.indexOf(runs()[0]!), 1);
    for (const [i, d] of out.entries()) {
      const eve = w.races.some((r) => daysBetween(d.date, r.date) === 1);
      if (eve && d.unit === "E1" && d.distanceKm > RACE_EVE_MAX_KM) out[i] = easyRun(d.date, index, phase, RACE_EVE_MAX_KM, paces, false);
    }
    out.push(...w.races.map((r) => raceRow(r, index, phase)));
  }
  // less running than in the lighter week before: the easy runs nearest the race go first
  const room = Math.max(MIN_EASY, previousKm - 1 - (sessionDate !== null ? Math.ceil(warm * 2 + 1) : 0));
  const jogs = () => out.filter((d) => d.unit === "E1" && d.date < race.date);
  while (jogs().length > 0 && sum(out.filter((d) => d.date < race.date).map((d) => d.distanceKm)) > room) {
    out.splice(out.indexOf(jogs().at(-1)!), 1);
  }
  if (sessionDate !== null) {
    const beforeKm = sum(out.filter((d) => d.kind === "run" && d.date < race.date).map((d) => d.distanceKm));
    const others = sum(out.filter((d) => d.date <= sunday).map((d) => d.distanceKm));
    const rep: RepOption =
      kind === "5k" ? { unit: "S10", km: 1, jogKm: 0.25, restS: 120 } : kind === "10k" ? { unit: "S1", km: 1, jogKm: 0.2, restS: 120 } : { unit: "S6", km: w.target >= 60 ? 2 : 1, jogKm: 0.3, restS: 120 };
    const maxReps = kind === "hm" ? 2 : 3;
    const make = (km: number) => {
      const ctx: WeekContext = { weekKm: others + warm * 2 + km, phase, avoid: w.avoid, paces };
      const intense = ctx.weekKm * WEEK_RULES.maxIntensityShare - 0.4;
      return reps([rep, { ...rep, km: 1 }, { ...rep, km: 0.5, jogKm: 0.2, restS: 90 }], zone, Math.min(km, intense), ctx, "w tempie startowym", 2, maxReps);
    };
    let session: Session | null = null;
    for (const km of [rep.km * maxReps, 2, 1.5, 1]) {
      const s = make(km);
      const sessionKm = s ? Math.ceil(warm * 2 + s.hardKm + s.jogKm - 1e-9) : 0;
      const weekAll = others + sessionKm;
      const limit = Math.min(weekAll * (sessionShareFor(zone, phase) ?? 1), weekAll * WEEK_RULES.maxIntensityShare - 0.4);
      if (s && s.workKm <= Math.min(km, limit) + 1e-9 && beforeKm + sessionKm < previousKm) {
        session = s;
        break;
      }
    }
    out.push(session ? qualityRun(sessionDate, index, phase, session, warm, paces) : easyRun(sessionDate, index, phase, MIN_EASY, paces, false));
  }
  // strides the day before, fewer of them when hardly anything else is left in the week
  const eve = out.find((d) => d.unit === "K10");
  if (eve) {
    const km = sum(out.filter((d) => (eve.date <= sunday ? d.date <= sunday : true)).map((d) => d.distanceKm));
    const n = clamp(Math.floor(km * (sessionShareFor("R", phase) ?? 0) * 10 + 1e-9), 2, 4);
    eve.title = `${eve.distanceKm} km spokojnie + ${n}×100 m`;
    eve.description = `Krótko i spokojnie (${paceText(paces, "E")}), na koniec ${n} swobodne przebieżki po 100 m.`;
    eve.workKm = { R: round1(n * 0.1) };
    eve.hardKm = round1(n * 0.1);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

/** A race early in its week: the last long run and hard session of the week before would come too close to it. */
function clearBeforeRace(days: LevelDay[], raceDate: string, easyKm: number, paces: PlanPaces): LevelDay[] {
  return days.map((d) => {
    const before = daysBetween(d.date, raceDate);
    if (d.kind === "race" || before <= 0 || before > 5) return d;
    if (d.long || (d.quality && before < 4) || d.distanceKm > easyKm * 1.5) return easyRun(d.date, d.week, d.phase, Math.min(d.distanceKm, easyKm), paces, false);
    return d;
  });
}

/** A race in the time of a plan that did not get its own day, and why. */
export interface MissingRace {
  race: BlockRace;
  /** sameDay: another race is on that day; oneAWeek: the plan takes one other race a week (marathon block) */
  reason: "sameDay" | "oneAWeek";
}

/** Races between the first and the last day of a plan that are not among its days. */
export function missingRaces(plan: Pick<GeneratedBlock, "start" | "end" | "days">, races: readonly BlockRace[]): MissingRace[] {
  const placed = plan.days.filter((d) => d.kind === "race");
  // two races of one day and one name: each day of the plan accounts for one of them
  const left = [...placed];
  return races.flatMap((race): MissingRace[] => {
    if (plan.days.length === 0 || race.date < plan.start || race.date > plan.end) return [];
    const i = left.findIndex((d) => d.date === race.date && (race.id && d.raceId ? d.raceId === race.id : d.title === race.name));
    if (i >= 0) {
      left.splice(i, 1);
      return [];
    }
    return [{ race, reason: placed.some((d) => d.date === race.date) ? "sameDay" : "oneAWeek" }];
  });
}

/** Other races the plan can take: one a day (the more important, then the longer one), none on the main race's day. */
function placeableRaces(input: LevelPlanInput, start: string): BlockRace[] {
  const byDate = new Map<string, BlockRace>();
  const best = [...(input.otherRaces ?? [])].sort((a, b) => a.priority.localeCompare(b.priority) || b.distanceKm - a.distanceKm);
  for (const r of best) if (r.date >= start && r.date !== input.race.date && !byDate.has(r.date)) byDate.set(r.date, r);
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function keySession(days: LevelDay[], kind: LevelKind, paces: PlanPaces, raceDate: string): LevelWeek["key"] {
  const races = days.filter((d) => d.kind === "race");
  const race = races.find((d) => d.date === raceDate) ?? races[0];
  if (race) return { date: race.date, title: race.title, zone: null, pace: null, long: false, race: true };
  const raceZone = RACE_ZONE[kind];
  const rank = (d: LevelDay) => ((d.workKm[raceZone] ?? 0) > 0 ? 4 : (d.workKm.I ?? 0) > 0 ? 3 : d.quality && !d.long ? 2 : d.long ? 1 : 0);
  const best = [...days].sort((a, b) => rank(b) - rank(a) || a.date.localeCompare(b.date))[0];
  if (!best) return null;
  const zone = (Object.keys(best.workKm) as PaceZone[]).find((z) => z !== "R" || best.quality) ?? null;
  return { date: best.date, title: best.title, zone, pace: paceText(paces, zone ?? "E"), long: best.long, race: false };
}

/**
 * The plan, or null when the distance has no levels (marathon and longer) or nothing says how fast the runner is.
 * `weeks` is empty when the race is too close.
 */
export function generateLevelPlan(input: LevelPlanInput): LevelPlan | null {
  const form = readForm(input);
  if (!form) return null;
  const { race } = input;
  const { kind, level, paces } = form;
  const calmer = input.calmer === true;
  const days = input.daysPerWeek;
  const start = nextMonday(input.today);
  const count = weeksToRace(input.today, race.date);
  const phases = levelPhases(count);
  const pattern = buildPattern(count - Math.min(2, count));

  const base = Math.max(MIN_BASE_KM, Math.round(input.baseWeeklyKm));
  const levelKm = Math.round(level.peakKm);
  const daysShare = Math.min(1, days / level.days);
  const peak = Math.max(base, Math.round(level.peakKm * daysShare * (calmer ? CALMER_FACTOR : 1)));
  // the long run is also limited by time on the feet
  const easyMiddle = (paces.L!.fast + paces.L!.slow) / 2;
  const longPeak = Math.min(level.longKm * (calmer ? CALMER_FACTOR : 1), (WEEK_RULES.maxLongMinutes * 60) / easyMiddle);
  const third = !calmer && allowsThirdHardDay(level, days);
  const others = placeableRaces(input, start);

  const allDays: LevelDay[] = [];
  const weeks: LevelWeek[] = [];
  let lastFull: number | null = null;
  let lastLong: number | null = null;
  let previousKm = base;
  let sundayLong: number | undefined;
  let avoid: ReadonlySet<string> = new Set((input.lastUnits ?? []).filter(isRotated));
  const turns: Partial<Record<Phase, number>> = {};

  phases.forEach((phase, i) => {
    const back = count - i;
    const index = i + 1;
    const monday = addDays(start, i * 7);
    const sunday = addDays(monday, 6);
    const last = back === 1 && race.date > sunday ? race.date : sunday;
    const races = others.filter((r) => r.date >= monday && r.date <= last);
    // a race on Monday or Tuesday moves the long run of the week before away from Sunday
    const next = back > 1 ? others.find((r) => r.date > sunday && r.date <= addDays(sunday, 2)) : undefined;
    const nextRace = next ? 7 + daysBetween(sunday, next.date) : undefined;
    const planned = pattern[i];
    const weekKind: WeekKind = back === 1 || races.length > 0 ? "race" : back === 2 ? "taper" : planned === "recovery" ? "recovery" : next ? "race" : "build";
    const full: number = lastFull ?? base;
    let target: number;
    // a planned lighter week stays lighter when there is a race in it
    if (back > 2 && planned === "recovery") target = Math.floor(full * WEEK_RULES.recoveryVolumeFactor);
    else if (back <= 2) target = Math.floor(full * LIGHTER_WEEK[kind]);
    else if (weekKind === "race" || lastFull === null) target = full;
    else {
      const most = Math.floor(full * (1 + WEEK_RULES.maxVolumeIncrease) + 1e-9);
      target = Math.max(full, Math.min(peak, most, Math.max(full + 1, Math.floor(full * WEEKLY_GROWTH))));
    }

    const share = phase === "B" ? LONG_BASE : phase === "B+" ? LONG_BUILD : (SPECIFIC_LONG[back] ?? 0.9);
    const limit = lastLong === null ? Number.POSITIVE_INFINITY : lastLong + LONG_GROWTH_KM;
    const lighter = weekKind === "recovery" || back === 2;
    // race-specific weeks never go back to a shorter long run than the one already done
    const goal = phase === "S" ? Math.max(longPeak * share, Math.min(lastLong ?? 0, longPeak)) : longPeak * share;
    const longGoal = lighter ? (lastLong ?? longPeak) * 0.75 : Math.min(goal, limit);
    const longMax = lighter ? (lastLong ?? longPeak) * 0.85 : Math.min(longPeak, limit);
    const turn = turns[phase] ?? 0;
    const weekInput: WeekPlanInput = { index, monday, phase, kind: weekKind, back, target, longGoal, longMax, form, days, calmer, third, avoid, turn, races, ...(nextRace ? { nextRace } : {}), ...(sundayLong ? { sundayLong } : {}) };

    const raced = back > 1 && (races.length > 0 || next !== undefined);
    // the same week without the other races, to say openly when they take a large part of its km
    const usualKm = raced ? totalKm(buildWeek({ ...weekInput, races: [], nextRace: undefined, kind: back === 2 ? "taper" : (planned ?? "build") })) : 0;
    let weekDays = back === 1 ? raceWeek(weekInput, race, full, previousKm) : buildWeek(weekInput);
    if (back === 2 && daysBetween(sunday, race.date) < 6) {
      const easyKm = clamp(Math.round(full * 0.09), 4, 10);
      const cleared = clearBeforeRace(weekDays, race.date, easyKm, paces);
      const doseKm = sum(cleared.map((d) => d.distanceKm));
      weekDays = clearBeforeRace(buildWeek({ ...weekInput, doseKm }), race.date, easyKm, paces);
    }
    if (weekKind === "build") turns[phase] = turn + 1;

    const volume = round1(sum(weekDays.map((d) => d.distanceKm)));
    const long = weekDays.find((d) => d.long)?.distanceKm ?? 0;
    if (weekKind === "build") {
      lastFull = volume;
      lastLong = Math.max(lastLong ?? 0, long);
    }
    if (back > 1) previousKm = volume;
    sundayLong = weekDays.find((d) => d.long && d.date === sunday)?.distanceKm;
    const key = keySession(weekDays, kind, paces, race.date);
    avoid = new Set(weekDays.flatMap((d) => (d.unit && isRotated(d.unit) ? [d.unit] : [])));
    weeks.push({
      index,
      monday,
      phase: weekKind === "recovery" ? "R" : phase,
      kind: weekKind,
      volumeKm: volume,
      longKm: long,
      hardKm: round1(sum(weekDays.map((d) => d.hardKm))),
      hardDays: weekDays.filter((d) => d.quality).length,
      key,
      lessForRaces: raced && volume < usualKm * RACE_WEEK_KM_SHARE,
      otherRaces: weekDays.filter((d) => d.kind === "race" && d.date !== key?.date).map((d) => ({ date: d.date, title: d.title })),
    });
    allDays.push(...weekDays.filter((d) => d.date >= input.today));
  });

  const lastSunday = addDays(start, weeks.length * 7 - 1);
  const violations = validateBlock(
    weeks.map((w) => ({ kind: w.kind, phase: w.phase, sessions: allDays.filter((d) => d.week === w.index).map((d) => ({ ...toPlannedSession(d), fitted: true })) })),
  );
  const peakKm = Math.max(0, ...weeks.filter((w) => w.kind === "build").map((w) => w.volumeKm));
  const firstKm = weeks.find((w) => w.kind === "build")?.volumeKm ?? base;
  const end = weeks.length > 0 && race.date > lastSunday ? race.date : lastSunday;
  return {
    start,
    raceDate: race.date,
    end,
    weeks,
    days: allDays,
    violations,
    level,
    paces,
    racePace: form.racePace,
    raceZone: RACE_ZONE[kind],
    reason: volumeReason({ base, firstKm, peakKm, peak, levelKm, level, days, calmer }),
    notes: planNotes({ form, count, peakKm, levelKm }),
    missingRaces: missingRaces({ start, end, days: allDays }, input.otherRaces ?? []),
  };
}

function volumeReason(x: { base: number; firstKm: number; peakKm: number; peak: number; levelKm: number; level: RunnerLevel; days: RunningDays; calmer: boolean }): VolumeReason {
  const { base, firstKm, peakKm, levelKm } = x;
  if (peakKm > 0 && firstKm < base - 1) return { code: "tooFewDaysForVolume", fromKm: base, peakKm };
  if (peakKm <= base + 1 && base >= x.peak - 1) return { code: "keepsVolume", km: Math.max(peakKm, base) };
  if (peakKm < x.peak - 2) return { code: "limitedByTime", fromKm: base, peakKm: Math.max(peakKm, base), levelKm: x.peak };
  if (x.calmer) return { code: "calmer", fromKm: base, peakKm };
  if (x.days < x.level.days) return { code: "limitedByDays", fromKm: base, peakKm, levelKm, levelDays: x.level.days };
  return { code: "reachesLevel", fromKm: base, peakKm };
}

function planNotes(x: { form: Form; count: number; peakKm: number; levelKm: number }): PlanNote[] {
  const { form, count, peakKm, levelKm } = x;
  if (count === 0) return [];
  const notes: PlanNote[] = [];
  const usualWeeks = USUAL_WEEKS[form.kind];
  if (count < usualWeeks) notes.push({ code: "shortTime", weeks: count, usualWeeks });
  if (peakKm > 0 && peakKm < levelKm * FAR_VOLUME_SHARE) notes.push({ code: "farFromVolume", peakKm, levelKm });
  if (form.limitedTarget) notes.push({ code: "targetFasterThanForm", pace: `${formatPace(form.racePace)}/km` });
  return notes;
}
