// Strength: per-exercise history series and next-load suggestion (plan: docs/plans/strength-training.md §7 phase 4).
// Pure functions. Builds on `ExerciseHistoryEntry` / `lastTime` from strength.ts; nothing here is applied automatically.
import { parseReps, parseRir } from "./strength-notation";
import type { ExerciseHistoryEntry, StrengthPrescription } from "./strength";

export interface HistoryTarget {
  exercise: string;
  catalogKey: string | null;
}

export interface ExerciseHistoryPoint {
  loggedAt: string;
  /** Heaviest ticked set (total kg); null when no ticked set had a load (bodyweight, empty). */
  topLoadKg: number | null;
  /** Reps of that heaviest set (ties: more reps). */
  repsAtTop: number | null;
  /** Σ reps of ticked sets (distance sets add nothing). */
  totalReps: number;
  /** Σ reps × load over ticked sets with a known load. */
  tonnageKg: number;
  sets: number;
  /** Mean RIR of ticked sets that have one; null when none. */
  avgRir: number | null;
}

/** Lower-case, no diacritics, single spaces — the fallback key when there is no catalog key. */
export function normalizeExerciseName(name: string): string {
  return name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\u0142/g, "l").trim().replace(/\s+/g, " ");
}

/** Catalog key first (both sides have one); otherwise the normalized name. */
export function sameExercise(a: HistoryTarget, b: HistoryTarget): boolean {
  if (a.catalogKey !== null && b.catalogKey !== null) return a.catalogKey === b.catalogKey;
  return normalizeExerciseName(a.exercise) === normalizeExerciseName(b.exercise);
}

/** Dated series (oldest first) for one exercise across sessions. Skipped and substituted logs and logs without ticked sets are left out. */
export function exerciseHistory(entries: readonly ExerciseHistoryEntry[], target: HistoryTarget): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = [];
  for (const entry of entries) {
    if (!sameExercise(entry, target)) continue;
    const { log } = entry;
    if (log.status === "skipped" || log.status === "substituted") continue;
    const done = log.sets.filter((s) => s.done);
    if (done.length === 0) continue;
    let top: { load: number; reps: number | null } | null = null;
    let totalReps = 0;
    let tonnage = 0;
    const rirs: number[] = [];
    for (const s of done) {
      const reps = s.repsDone ?? 0;
      totalReps += reps;
      if (s.loadKg !== null) {
        tonnage += reps * s.loadKg;
        if (top === null || s.loadKg > top.load || (s.loadKg === top.load && (s.repsDone ?? 0) > (top.reps ?? 0))) {
          top = { load: s.loadKg, reps: s.repsDone };
        }
      }
      if (s.rir !== null) rirs.push(s.rir);
    }
    points.push({
      loggedAt: log.loggedAt,
      topLoadKg: top?.load ?? null,
      repsAtTop: top?.reps ?? null,
      totalReps,
      tonnageKg: Math.round(tonnage * 100) / 100,
      sets: done.length,
      avgRir: rirs.length === 0 ? null : Math.round((rirs.reduce((a, b) => a + b, 0) / rirs.length) * 10) / 10,
    });
  }
  return points.sort((a, b) => (a.loggedAt < b.loggedAt ? -1 : a.loggedAt > b.loggedAt ? 1 : 0));
}

export type LoadSuggestionReason =
  | "no_history" // nothing logged with a load
  | "easier_than_planned" // reps reached and RIR clearly above the prescribed one
  | "as_planned" // keep the load
  | "reps_missed" // fewer reps than prescribed at the top set
  | "harder_than_planned"; // RIR clearly below the prescribed one

export interface LoadSuggestion {
  reason: LoadSuggestionReason;
  /** Suggested total kg; null when there is no history. Never applied automatically. */
  loadKg: number | null;
  /** Load of the last result it is based on. */
  basedOnKg: number | null;
}

/** Smallest sensible jump: 1 kg below 20 kg, 2.5 kg from 20 kg. */
export function loadStep(kg: number): number {
  return kg < 20 ? 1 : 2.5;
}

/**
 * Next load from the last result and the prescription: add one step when the target reps were reached with at least
 * 2 RIR more than prescribed; keep it when reps or RIR were about right; keep (and flag) it when reps were missed or
 * it was much harder than planned. Needs a prescribed RIR to judge ease; without one it holds the load.
 */
export function suggestNextLoad(
  rx: Pick<StrengthPrescription, "repsText" | "rir">,
  history: readonly ExerciseHistoryPoint[],
): LoadSuggestion {
  const last = [...history].reverse().find((p) => p.topLoadKg !== null);
  if (last === undefined || last.topLoadKg === null) return { reason: "no_history", loadKg: null, basedOnKg: null };
  const base = last.topLoadKg;
  const hold = (reason: LoadSuggestionReason): LoadSuggestion => ({ reason, loadKg: base, basedOnKg: base });
  const reps = parseReps(rx.repsText).parsed;
  const target = reps?.kind === "reps" ? Math.min(reps.first, reps.second ?? reps.first) : null;
  if (target !== null && last.repsAtTop !== null && last.repsAtTop < target) return hold("reps_missed");
  const rirParsed = parseRir(rx.rir).parsed;
  const planned = rirParsed?.kind === "rir" ? rirParsed.value : null;
  if (planned === null || last.avgRir === null) return hold("as_planned");
  if (last.avgRir >= planned + 2) {
    return { reason: "easier_than_planned", loadKg: Math.round((base + loadStep(base)) * 100) / 100, basedOnKg: base };
  }
  if (last.avgRir <= planned - 2) return hold("harder_than_planned");
  return hold("as_planned");
}

export interface HistoryBar {
  loggedAt: string;
  topLoadKg: number;
  repsAtTop: number | null;
  /** Bar height 20…100 (% of the tallest bar); every bar is 100 when all loads are equal. */
  heightPct: number;
}

/**
 * Last `limit` sessions that had a load (oldest first) as chart bars. Sessions without a load (bodyweight)
 * are left out; the chart needs numbers and the list below it carries the same values as text.
 */
export function historyBars(history: readonly ExerciseHistoryPoint[], limit = 6): HistoryBar[] {
  const withLoad = history.filter((p): p is ExerciseHistoryPoint & { topLoadKg: number } => p.topLoadKg !== null).slice(-Math.max(0, limit));
  if (withLoad.length === 0) return [];
  const max = Math.max(...withLoad.map((p) => p.topLoadKg));
  return withLoad.map((p) => ({
    loggedAt: p.loggedAt,
    topLoadKg: p.topLoadKg,
    repsAtTop: p.repsAtTop,
    heightPct: max <= 0 ? 100 : Math.max(20, Math.round((p.topLoadKg / max) * 100)),
  }));
}
