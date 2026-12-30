// Ready strength plans for a runner without a coach (web: /app/silownia/gotowe-plany): what each week holds.
// Which days the sessions fall on: ./strength-ready-days. Pure data and functions; texts live in the i18n files.
// Not re-exported from the package index (it brings the whole catalogue): import from "@wydolni/core/strength-ready-plans".
//
// Rules of every plan (tests guard them): two sessions a week; each covers squat or lunge, hinge, calf, hip and trunk;
// effort is written as reps in reserve and never below 2; the user picks the load, no kilograms anywhere; a slot never
// gets more sets and more reps in the same week; every fourth week of an 8-week plan is easier; jumps only in the two
// plans for people who already train strength.
//
// Sources of these rules, consulted as published abstracts and summaries (own words; the exact sets, reps, rest and jump
// counts are our own cautious choice, not taken from any of them):
// - Blagrove, Howatson, Hayes 2018, Sports Med 48:1117–1149 (doi 10.1007/s40279-017-0835-7): strength work added to
//   running, two to three sessions a week.
// - Llanos-Lagos, Ramirez-Campillo, Moran, Sáez de Villarreal 2024, Sports Med 54:895–932 (doi 10.1007/s40279-023-01978-y):
//   heavy, plyometric and combined methods.
// - Šuc, Šarko, Pleša, Kozinc 2022, Sports 10(7):98: strength plus a little plyometrics for the lower limb.
// - ACSM position stand on resistance training 2026, Med Sci Sports Exerc: regular simple training at least twice a
//   week; training to failure adds nothing consistent for a healthy adult.
// - Spiering et al. 2021, J Strength Cond Res 35(5):1449–1458: strength is kept on much less volume when effort stays.
// - Doma, Deakin, Bentley 2017, Sports Med 47:2187–2200 (doi 10.1007/s40279-017-0758-3): a strength session can weaken
//   running for hours to days (used in ./strength-ready-days).
import { exerciseByKey } from "./strength-catalog";
import { estimatePlannedStrengthMinutes } from "./strength-load";
import type { StrengthPrescription } from "./strength";

export type ReadyPlanId = "home" | "gymStart" | "gymRegular" | "season";
export const READY_PLAN_IDS: readonly ReadyPlanId[] = ["home", "gymStart", "gymRegular", "season"];

/** What a row trains. `calfBent` = calf with the knee bent. */
export type ReadyPattern = "squat" | "hinge" | "calfStraight" | "calfBent" | "hip" | "trunk" | "jump";

/** Short hint for a row; the text is `strength.ready.notes.<code>`. */
export type ReadyNote = "warmUp" | "slow" | "support" | "bentKnee" | "total" | "carry" | "jump" | "boxJump" | "dumbbells";

export interface ReadyRow {
  pattern: ReadyPattern;
  catalogKey: string;
  exercise: string;
  sets: number;
  /** Coach notation: `8+8` = per side, `20m+20m` = metres per side. */
  repsText: string;
  /** `rir3`; empty for jumps, which are never done tired. */
  rir: string;
  tempo: string;
  restText: string;
  notes: readonly ReadyNote[];
  optional: boolean;
}

export type ReadyLabel = "A" | "B";
export interface ReadySession {
  week: number;
  label: ReadyLabel;
  rows: readonly ReadyRow[];
}
export interface ReadyPlan {
  id: ReadyPlanId;
  weeks: number;
  /** Weeks with less work on purpose. */
  easierWeeks: readonly number[];
  sessions: readonly ReadySession[];
}

export const READY_PLAN_RULES = {
  /** Minutes of warm-up counted into the session time shown to the user. */
  warmUpMinutes: 8,
  minRir: 2,
  /** Most weekly sets a loading week may add over the loading week before it. */
  maxWeeklySetGrowth: 0.2,
  /** An easier week holds at most this share of the sets of the week before. */
  easierWeekShare: 0.7,
  /** Most jumps in a week (all sets of both sessions). */
  maxWeeklyJumps: 60,
} as const;

/** One line of a session over the whole plan: a value per week. */
interface Slot {
  pattern: ReadyPattern;
  /** One exercise, or the first and the second half of the plan. */
  key: string | readonly [string, string];
  sets: readonly number[];
  reps: readonly number[];
  rest: string;
  tempo?: string;
  notes?: readonly ReadyNote[];
  metres?: true;
  optional?: true;
}
interface PlanSource {
  rir: readonly number[];
  easierWeeks: readonly number[];
  A: readonly Slot[];
  B: readonly Slot[];
}

const SLOW = "3011";
const EASIER = [4, 8] as const;

const SOURCES: Record<ReadyPlanId, PlanSource> = {
  home: {
    rir: [4, 3, 3, 4, 3, 3, 3, 4],
    easierWeeks: EASIER,
    A: [
      { pattern: "squat", key: ["bodyweight-squat", "reverse-lunge"], sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [10, 12, 12, 10, 8, 10, 10, 8], rest: "75s", tempo: SLOW, notes: ["slow"] },
      { pattern: "hinge", key: "single-leg-rdl", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 10, 12, 12, 8], rest: "75s", tempo: SLOW, notes: ["support"] },
      { pattern: "calfStraight", key: ["standing-calf-raise", "single-leg-calf-raise"], sets: [2, 2, 2, 2, 2, 2, 3, 2], reps: [12, 15, 15, 12, 8, 10, 10, 8], rest: "60s", tempo: "2111" },
      { pattern: "hip", key: "clamshell", sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [12, 15, 15, 12, 15, 15, 15, 12], rest: "45s" },
      { pattern: "trunk", key: "dead-bug", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [10, 12, 12, 10, 12, 14, 14, 10], rest: "45s", notes: ["total"] },
    ],
    B: [
      { pattern: "squat", key: "split-squat", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 10, 12, 12, 8], rest: "75s", tempo: SLOW, notes: ["slow"] },
      { pattern: "hinge", key: ["glute-bridge", "single-leg-glute-bridge"], sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [12, 15, 15, 12, 8, 10, 10, 8], rest: "60s", tempo: "2021" },
      { pattern: "calfBent", key: ["standing-calf-raise", "single-leg-calf-raise"], sets: [2, 2, 2, 2, 2, 2, 3, 2], reps: [12, 15, 15, 12, 8, 10, 10, 8], rest: "60s", tempo: "2111", notes: ["bentKnee"] },
      { pattern: "hip", key: "lateral-lunge", sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [6, 8, 8, 6, 8, 10, 10, 6], rest: "60s", tempo: "2011" },
      { pattern: "trunk", key: ["bird-dog", "side-to-side-plank"], sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [10, 12, 12, 10, 6, 8, 8, 6], rest: "45s" },
    ],
  },
  gymStart: {
    rir: [4, 3, 3, 4, 3, 3, 3, 4],
    easierWeeks: EASIER,
    A: [
      { pattern: "squat", key: "goblet-squat", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 8, 10, 10, 8], rest: "120s" },
      { pattern: "hinge", key: "romanian-deadlift", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 8, 10, 10, 8], rest: "120s" },
      { pattern: "calfStraight", key: "standing-calf-raise", sets: [2, 2, 2, 2, 2, 2, 3, 2], reps: [12, 15, 15, 12, 12, 15, 15, 12], rest: "75s" },
      { pattern: "hip", key: "clamshell", sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [12, 15, 15, 12, 15, 15, 15, 12], rest: "45s" },
      { pattern: "trunk", key: "dead-bug", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [10, 12, 12, 10, 12, 14, 14, 10], rest: "45s", notes: ["total"] },
    ],
    B: [
      { pattern: "squat", key: "split-squat", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 8, 10, 10, 8], rest: "90s", notes: ["dumbbells"] },
      { pattern: "hinge", key: "hip-thrust", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [10, 12, 12, 10, 8, 10, 10, 8], rest: "120s" },
      { pattern: "calfBent", key: "seated-calf-raise", sets: [2, 2, 2, 2, 2, 2, 3, 2], reps: [12, 15, 15, 12, 12, 15, 15, 12], rest: "75s" },
      { pattern: "hip", key: "suitcase-carry", metres: true, sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [20, 30, 30, 20, 30, 30, 30, 20], rest: "60s", notes: ["carry"] },
      { pattern: "trunk", key: "pallof-press", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [8, 10, 10, 8, 10, 12, 12, 8], rest: "45s" },
    ],
  },
  gymRegular: {
    rir: [3, 3, 3, 4, 3, 2, 2, 4],
    easierWeeks: EASIER,
    A: [
      { pattern: "jump", key: "pogo-jumps", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [15, 15, 20, 15, 20, 20, 15, 15], rest: "60s", notes: ["jump"] },
      { pattern: "squat", key: "back-squat", sets: [3, 3, 4, 2, 4, 4, 4, 2], reps: [6, 6, 6, 5, 5, 5, 5, 5], rest: "150s" },
      { pattern: "hinge", key: "romanian-deadlift", sets: [3, 3, 3, 2, 3, 3, 3, 2], reps: [6, 8, 8, 6, 6, 8, 8, 6], rest: "90s" },
      { pattern: "calfStraight", key: "single-leg-calf-raise", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 10, 12, 12, 8], rest: "60s", notes: ["dumbbells"] },
      { pattern: "hip", key: "single-leg-hip-thrust", sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [8, 10, 10, 8, 8, 10, 10, 8], rest: "60s" },
      { pattern: "trunk", key: "pallof-press", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [8, 10, 10, 8, 10, 12, 12, 8], rest: "45s" },
    ],
    B: [
      { pattern: "jump", key: "box-jump", sets: [3, 3, 3, 2, 3, 3, 3, 2], reps: [3, 4, 4, 3, 4, 5, 5, 3], rest: "60s", notes: ["boxJump"] },
      { pattern: "squat", key: "split-squat", sets: [3, 3, 3, 2, 3, 3, 3, 2], reps: [6, 8, 8, 6, 6, 8, 8, 6], rest: "120s", notes: ["dumbbells"] },
      { pattern: "hinge", key: "single-leg-rdl", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [8, 10, 10, 8, 8, 10, 10, 8], rest: "90s", notes: ["dumbbells"] },
      { pattern: "calfBent", key: "seated-calf-raise", sets: [2, 2, 3, 2, 3, 3, 3, 2], reps: [10, 12, 12, 10, 10, 12, 12, 10], rest: "75s" },
      { pattern: "hip", key: "suitcase-carry", metres: true, sets: [2, 2, 2, 1, 2, 2, 2, 1], reps: [20, 30, 30, 20, 30, 30, 30, 20], rest: "60s", notes: ["carry"] },
      { pattern: "trunk", key: "side-to-side-plank", sets: [2, 2, 2, 1, 2, 2, 3, 1], reps: [6, 8, 8, 6, 8, 10, 10, 6], rest: "45s" },
    ],
  },
  // Every squat, hinge and calf exercise here is also in `home` and `gymRegular`: nothing new in the race season.
  season: {
    rir: [3, 3, 3, 3],
    easierWeeks: [],
    A: [
      { pattern: "jump", key: "pogo-jumps", sets: [2, 2, 2, 2], reps: [15, 15, 15, 15], rest: "60s", notes: ["jump"], optional: true },
      { pattern: "squat", key: "split-squat", sets: [3, 3, 3, 3], reps: [6, 6, 6, 6], rest: "120s", tempo: "2011", notes: ["dumbbells"] },
      { pattern: "hinge", key: "single-leg-rdl", sets: [2, 2, 2, 2], reps: [6, 6, 6, 6], rest: "120s", tempo: "2011", notes: ["dumbbells"] },
      { pattern: "calfStraight", key: "single-leg-calf-raise", sets: [2, 2, 2, 2], reps: [8, 8, 8, 8], rest: "75s", tempo: "2111", notes: ["dumbbells"] },
      { pattern: "hip", key: "single-leg-glute-bridge", sets: [1, 1, 1, 1], reps: [10, 10, 10, 10], rest: "45s", tempo: "2021" },
      { pattern: "trunk", key: "dead-bug", sets: [2, 2, 2, 2], reps: [12, 12, 12, 12], rest: "45s", notes: ["total"] },
    ],
    B: [
      { pattern: "squat", key: "split-squat", sets: [2, 2, 2, 2], reps: [6, 6, 6, 6], rest: "120s", tempo: "2011", notes: ["dumbbells"] },
      { pattern: "hinge", key: "single-leg-rdl", sets: [3, 3, 3, 3], reps: [6, 6, 6, 6], rest: "120s", tempo: "2011", notes: ["dumbbells"] },
      { pattern: "calfBent", key: "single-leg-calf-raise", sets: [2, 2, 2, 2], reps: [8, 8, 8, 8], rest: "75s", tempo: "2111", notes: ["bentKnee"] },
      { pattern: "hip", key: "clamshell", sets: [1, 1, 1, 1], reps: [15, 15, 15, 15], rest: "45s" },
      { pattern: "trunk", key: "side-to-side-plank", sets: [2, 2, 2, 2], reps: [8, 8, 8, 8], rest: "45s" },
    ],
  },
};

function rowOf(slot: Slot, week: number, source: PlanSource): ReadyRow {
  const i = week - 1;
  const key = typeof slot.key === "string" ? slot.key : slot.key[i < source.rir.length / 2 ? 0 : 1];
  const exercise = exerciseByKey(key);
  if (!exercise) throw new Error(`Unknown exercise key: ${key}`);
  const one = `${slot.reps[i]}${slot.metres ? "m" : ""}`;
  // A bird dog alternates sides within the set, so its reps are a total; the exercise that replaces it goes side by side.
  const notes: ReadyNote[] = [...(slot.notes ?? []), ...(key === "bird-dog" ? (["total"] as const) : [])];
  return {
    pattern: slot.pattern,
    catalogKey: key,
    exercise: exercise.namePl,
    sets: slot.sets[i]!,
    repsText: exercise.unilateral ? `${one}+${one}` : one,
    rir: slot.pattern === "jump" ? "" : `rir${source.rir[i]}`,
    tempo: slot.tempo ?? "",
    restText: slot.rest,
    notes,
    optional: slot.optional ?? false,
  };
}

/** The whole plan, week by week. */
export function readyPlan(id: ReadyPlanId): ReadyPlan {
  const source = SOURCES[id];
  const weeks = source.rir.length;
  const sessions = Array.from({ length: weeks }, (_, i) => i + 1).flatMap((week) =>
    (["A", "B"] as const).map((label): ReadySession => ({
      week,
      label,
      rows: source[label].map((slot, n) => {
        const row = rowOf(slot, week, source);
        return n === 0 ? { ...row, notes: ["warmUp", ...row.notes] } : row;
      }),
    })),
  );
  return { id, weeks, easierWeeks: source.easierWeeks, sessions };
}

export interface ReadyPlanChoice {
  place: "home" | "gym";
  level: "new" | "regular";
  /** In the middle of the race season; only for someone who already trains strength. */
  season: boolean;
}

/** The plan for the user's answers. The season plan works with dumbbells and without any equipment. */
export function readyPlanFor({ place, level, season }: ReadyPlanChoice): ReadyPlanId {
  if (level === "regular" && season) return "season";
  if (place === "home") return "home";
  return level === "regular" ? "gymRegular" : "gymStart";
}

/** One more rep in reserve (`rir2` → `rir3`). */
const easierRir = (rir: string) => rir.replace(/\d+$/, (n) => String(Number(n) + 1));

/** The same session shortly before a race: no jumps, one set less of everything (at least one stays) and one more rep in reserve. */
export function lighterReadyRows(rows: readonly ReadyRow[]): ReadyRow[] {
  const kept = rows.filter((r) => r.pattern !== "jump").map((r) => ({ ...r, sets: Math.max(1, r.sets - 1), rir: easierRir(r.rir) }));
  return kept.map((r, i) => (i === 0 && !r.notes.includes("warmUp") ? { ...r, notes: ["warmUp", ...r.notes] } : r));
}

const asPrescription = (r: ReadyRow): StrengthPrescription => ({
  id: "", sessionId: "", position: 0, exercise: r.exercise, catalogKey: r.catalogKey, repsText: r.repsText, sets: r.sets, rir: r.rir,
  tempo: r.tempo, restText: r.restText, loadText: "", coachComment: "", videoUrl: "", optional: r.optional,
});

/** Estimated minutes of a session with its warm-up, by the same estimate as the training load; optional rows left out. */
export function readySessionMinutes(rows: readonly ReadyRow[]): number {
  return READY_PLAN_RULES.warmUpMinutes + estimatePlannedStrengthMinutes(rows.map((r) => ({ prescription: asPrescription(r), log: null })));
}
