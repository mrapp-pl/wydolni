// Strength training: domain types, plan-vs-done, volume, "last time" and progression helpers.
// Pure functions only (plan: docs/plans/strength-training.md §3, §6). Notation parsing lives in strength-notation.ts.
// Convention: `null` on a set log means "as planned" (the one-tap default); loadKg is the TOTAL kg moved in that set.
import { parseLoad, parseReps, parseRir, parseSets, type RepsValue } from "./strength-notation";

export type StrengthProgramStatus = "draft" | "active" | "archived";
export type StrengthLogStatus = "done" | "partial" | "skipped" | "substituted";
export type StrengthSide = "left" | "right";

export interface StrengthProgram {
  id: string;
  athleteId: string;
  /** `null` after the author's account was deleted (the program stays with the athlete). */
  authorId: string | null;
  title: string;
  startsOn: string | null; // YYYY-MM-DD
  weeks: number;
  status: StrengthProgramStatus;
  notes: string;
}

export interface StrengthSession {
  id: string;
  programId: string;
  week: number; // 1…n
  label: string; // "A", "B", …
  position: number;
  plannedOn: string | null; // YYYY-MM-DD
}

export interface StrengthPrescription {
  id: string;
  sessionId: string;
  position: number;
  exercise: string;
  catalogKey: string | null;
  repsText: string;
  sets: number | null;
  rir: string;
  tempo: string;
  restText: string;
  loadText: string;
  coachComment: string;
  videoUrl: string;
  optional: boolean;
}

export interface StrengthSetLog {
  id: string;
  exerciseLogId: string;
  setNo: number; // 1…
  side: StrengthSide | null;
  repsDone: number | null;
  distanceM: number | null;
  loadKg: number | null;
  rir: number | null;
  done: boolean;
}

export interface StrengthExerciseLog {
  id: string;
  prescriptionId: string;
  athleteId: string;
  status: StrengthLogStatus;
  substitute: string;
  athleteNote: string;
  coachReply: string;
  loggedAt: string; // ISO timestamp
  sets: StrengthSetLog[];
}

// ---------- planned numbers ----------

export interface PlannedSet {
  side: StrengthSide | null;
  reps: number | null; // null for distance or unknown
  distanceM: number | null;
  loadKg: number | null;
  rir: number | null;
}

function plannedFor(rx: StrengthPrescription): PlannedSet[] {
  const sets = parseSetsCount(rx.sets);
  const reps = parseReps(rx.repsText).parsed;
  const load = parseLoad(rx.loadText).parsed;
  const rirParsed = parseRir(rx.rir).parsed;
  const loadKg = load?.kind === "kg" ? load.totalKg : null;
  const rir = rirParsed?.kind === "rir" ? rirParsed.value : null;
  const out: PlannedSet[] = [];
  for (let i = 0; i < sets; i++) {
    for (const [side, value] of sidesOf(reps)) {
      out.push({ side, reps: reps?.kind === "reps" ? value : null, distanceM: reps?.kind === "distance" ? value : null, loadKg, rir });
    }
  }
  return out;
}

function parseSetsCount(sets: number | null): number {
  const parsed = parseSets(sets === null ? "" : String(sets)).parsed;
  return parsed?.kind === "sets" ? parsed.count : 0;
}

function sidesOf(reps: RepsValue | null): Array<[StrengthSide | null, number | null]> {
  if (reps === null || reps.kind === "none") return [[null, null]];
  if (reps.second === null) return [[null, reps.first]];
  return [["left", reps.first], ["right", reps.second]];
}

/** Planned set list of a prescription (one entry per side for unilateral work). */
export function plannedSets(rx: StrengthPrescription): PlannedSet[] {
  return plannedFor(rx);
}

// ---------- plan vs done ----------

export type PlanComparison = "pending" | "as_planned" | "changed" | "skipped" | "substituted";

export interface PlanVsDone {
  status: PlanComparison;
  plannedSets: number;
  doneSets: number;
  /** Human-readable reasons for `changed`: "sets", "reps", "load", "rir". */
  differences: Array<"sets" | "reps" | "load" | "rir">;
}

/** Compares a prescription with the athlete's log. `null` log = nothing recorded yet. */
export function comparePlanVsDone(rx: StrengthPrescription, log: StrengthExerciseLog | null): PlanVsDone {
  const planned = plannedFor(rx);
  const base = { plannedSets: planned.length, doneSets: 0, differences: [] as PlanVsDone["differences"] };
  if (log === null) return { ...base, status: "pending" };
  if (log.status === "skipped") return { ...base, status: "skipped" };
  const done = log.sets.filter((s) => s.done);
  if (log.status === "substituted") return { ...base, doneSets: done.length, status: "substituted" };
  // A log with only a note (e.g. imported from the coach's sheet) and no ticked set is not an execution yet.
  if (done.length === 0) return { ...base, status: "pending" };
  const differences = new Set<PlanVsDone["differences"][number]>();
  if (done.length !== planned.length) differences.add("sets");
  const pool = [...planned];
  for (const set of done) {
    const idx = pool.findIndex((p) => p.side === set.side);
    const plan = pool.splice(idx === -1 ? 0 : idx, 1)[0];
    if (plan === undefined) continue;
    if (set.repsDone !== null && plan.reps !== null && set.repsDone !== plan.reps) differences.add("reps");
    if (set.distanceM !== null && plan.distanceM !== null && set.distanceM !== plan.distanceM) differences.add("reps");
    if (set.loadKg !== null && plan.loadKg !== null && set.loadKg !== plan.loadKg) differences.add("load");
    if (set.rir !== null && plan.rir !== null && set.rir !== plan.rir) differences.add("rir");
  }
  const diff = [...differences];
  return { plannedSets: planned.length, doneSets: done.length, differences: diff, status: diff.length === 0 ? "as_planned" : "changed" };
}

// ---------- volume ----------

export interface StrengthVolume {
  sets: number;
  reps: number;
  distanceM: number;
  /** Σ reps × loadKg over sets with a known load (bodyweight and unset loads add nothing). */
  tonnageKg: number;
}

const EMPTY_VOLUME: StrengthVolume = { sets: 0, reps: 0, distanceM: 0, tonnageKg: 0 };

function addVolume(a: StrengthVolume, b: StrengthVolume): StrengthVolume {
  return { sets: a.sets + b.sets, reps: a.reps + b.reps, distanceM: a.distanceM + b.distanceM, tonnageKg: a.tonnageKg + b.tonnageKg };
}

/** Volume of the plan (what the coach prescribed). Each side of a unilateral set counts as one set entry. */
export function plannedVolume(prescriptions: readonly StrengthPrescription[]): StrengthVolume {
  let total = EMPTY_VOLUME;
  for (const rx of prescriptions) {
    for (const p of plannedFor(rx)) {
      total = addVolume(total, {
        sets: 1,
        reps: p.reps ?? 0,
        distanceM: p.distanceM ?? 0,
        tonnageKg: p.reps !== null && p.loadKg !== null ? p.reps * p.loadKg : 0,
      });
    }
  }
  return total;
}

/** Volume actually done: ticked sets only; empty fields fall back to the plan ("as planned"). */
export function doneVolume(
  prescriptions: readonly StrengthPrescription[],
  logs: readonly StrengthExerciseLog[],
): StrengthVolume {
  let total = EMPTY_VOLUME;
  for (const rx of prescriptions) {
    const log = logs.find((l) => l.prescriptionId === rx.id);
    if (log === undefined || log.status === "skipped") continue;
    const planned = plannedFor(rx);
    const pool = [...planned];
    for (const set of log.sets.filter((s) => s.done)) {
      const idx = pool.findIndex((p) => p.side === set.side);
      const plan = pool.splice(idx === -1 ? 0 : idx, 1)[0];
      const reps = set.repsDone ?? plan?.reps ?? 0;
      const load = set.loadKg ?? plan?.loadKg ?? null;
      total = addVolume(total, {
        sets: 1,
        reps,
        distanceM: set.distanceM ?? plan?.distanceM ?? 0,
        tonnageKg: load !== null ? reps * load : 0,
      });
    }
  }
  return total;
}

// ---------- last time ----------

export interface LastTime {
  loggedAt: string;
  loadKg: number | null;
  reps: number | null;
}

export interface ExerciseHistoryEntry {
  exercise: string;
  catalogKey: string | null;
  log: StrengthExerciseLog;
  /** RIR from the prescription (`plannedSets`); a set ticked "as planned" stores `rir: null` and means this one */
  plannedRir?: number | null;
}

function exerciseKey(e: { exercise: string; catalogKey: string | null }): string {
  return e.catalogKey ?? e.exercise.trim().toLowerCase();
}

/** Latest non-skipped log of the same exercise: the heaviest ticked set's load and reps ("ostatnio 40 kg × 10"). */
export function lastTime(
  target: { exercise: string; catalogKey: string | null },
  history: readonly ExerciseHistoryEntry[],
  before?: string,
): LastTime | null {
  const key = exerciseKey(target);
  const candidates = history
    .filter((h) => exerciseKey(h) === key && h.log.status !== "skipped" && h.log.status !== "substituted")
    .filter((h) => before === undefined || h.log.loggedAt < before)
    .filter((h) => h.log.sets.some((s) => s.done && s.loadKg !== null))
    .sort((a, b) => (a.log.loggedAt < b.log.loggedAt ? 1 : -1));
  const latest = candidates[0];
  if (latest === undefined) return null;
  let best: StrengthSetLog | null = null;
  for (const s of latest.log.sets) {
    if (!s.done || s.loadKg === null) continue;
    if (best === null || s.loadKg > (best.loadKg ?? 0)) best = s;
  }
  return best === null ? null : { loggedAt: latest.log.loggedAt, loadKg: best.loadKg, reps: best.repsDone };
}

// ---------- progression (copy a week) ----------

export interface ProgressionOptions {
  addReps?: number;
  /** Reps never go above this (per side). */
  repsCap?: number;
  addKg?: number;
}

function formatNumber(n: number): string {
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

/**
 * Returns new `repsText` and `loadText` for the copy of a prescription. Text that cannot be parsed is returned unchanged
 * (nothing the coach wrote is "corrected"); distance reps and empty/bodyweight loads are not touched.
 */
export function progressPrescription(
  rx: Pick<StrengthPrescription, "repsText" | "loadText">,
  options: ProgressionOptions,
): { repsText: string; loadText: string } {
  let repsText = rx.repsText;
  let loadText = rx.loadText;
  const reps = parseReps(rx.repsText).parsed;
  if (options.addReps !== undefined && options.addReps !== 0 && reps?.kind === "reps") {
    const cap = options.repsCap ?? Number.POSITIVE_INFINITY;
    const bump = (n: number): number => Math.min(Math.max(n + options.addReps!, 1), Math.max(cap, n));
    const first = bump(reps.first);
    repsText = reps.second === null ? String(first) : `${first}+${bump(reps.second)}`;
  }
  const load = parseLoad(rx.loadText).parsed;
  if (options.addKg !== undefined && options.addKg !== 0 && load?.kind === "kg") {
    const each = Math.max(Math.round((load.eachKg + options.addKg) * 100) / 100, 0);
    if (each > 0) loadText = load.count === 1 ? `${formatNumber(each)}kg` : `${load.count}x${formatNumber(each)}kg`;
  }
  return { repsText, loadText };
}
