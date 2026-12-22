// Strength sessions from the strength module as training load (issue #2099). The load model (`training-load.ts`)
// is minutes × RPE; a module session has neither a stopwatch time nor a session RPE, so both are ESTIMATED from the
// logged sets: work time from reps × tempo, rest from the coach's rest notation, effort from the logged RIR.
// Pure functions only. Not re-exported from the package index: import from "@wydolni/core/strength-load".
import { warsawLocalDate } from "./activity-model";
import { plannedSets, type PlannedSet, type StrengthExerciseLog, type StrengthPrescription, type StrengthSide } from "./strength";
import { parseRest, parseTempo } from "./strength-notation";
import type { SessionItem } from "./strength-session";
import type { LoadActivity } from "./training-load";

/** Every assumption of the estimate in one place (seconds unless stated otherwise). */
export const STRENGTH_LOAD_RULES = {
  /** Seconds per rep when the tempo is not written or not readable (`X` phases count as 1 s). */
  defaultRepSeconds: 3,
  /** A set with an unknown rep count (e.g. "max", empty). */
  defaultSetSeconds: 40,
  /** A distance set (`20m`, farmer's walk). */
  distanceSetSeconds: 45,
  /** Rest between sets when the coach wrote none (or it is not readable). */
  defaultRestBetweenSets: 90,
  /** Rest between the sides of a unilateral set when the coach wrote none. */
  defaultRestBetweenSides: 10,
  /** Setup and walking between exercises, once per exercise with at least one done set. */
  changeoverSeconds: 60,
  /** Clamp of the session estimate, in minutes. */
  minMinutes: 5,
  maxMinutes: 150,
  /** Session RPE from the average logged RIR: ≤ 1 → 8, ≤ 2 → 7, otherwise (or no RIR at all) 6. */
  rpeHard: 8,
  rpeModerate: 7,
  rpeDefault: 6,
} as const;

interface DoneSet {
  setNo: number;
  side: StrengthSide | null;
  reps: number | null;
  distanceM: number | null;
  rir: number | null;
}

const sideOrder = (s: StrengthSide | null) => (s === "left" ? 0 : s === "right" ? 1 : 2);

/**
 * Sets that count as done for one exercise. Ticked sets win; empty fields fall back to the plan ("as planned").
 * A finished exercise (`done` / `substituted`) logged without any ticked set counts as its planned sets.
 * Skipped, missing and untouched logs give no sets.
 */
function doneSets(rx: StrengthPrescription, log: StrengthExerciseLog | null): DoneSet[] {
  if (log === null || log.status === "skipped") return [];
  const planned = plannedSets(rx);
  const ticked = log.sets.filter((s) => s.done);
  if (ticked.length === 0) {
    if (log.status !== "done" && log.status !== "substituted") return [];
    const perSet = planned.some((p) => p.side !== null) ? 2 : 1;
    return planned.map((p, i) => ({ setNo: Math.floor(i / perSet) + 1, side: p.side, reps: p.reps, distanceM: p.distanceM, rir: p.rir }));
  }
  const pool: PlannedSet[] = [...planned];
  return [...ticked]
    .sort((a, b) => a.setNo - b.setNo || sideOrder(a.side) - sideOrder(b.side))
    .map((s) => {
      const idx = pool.findIndex((p) => p.side === s.side);
      const plan = idx === -1 ? pool.shift() : pool.splice(idx, 1)[0];
      return {
        setNo: s.setNo,
        side: s.side,
        reps: s.repsDone ?? plan?.reps ?? null,
        distanceM: s.distanceM ?? plan?.distanceM ?? null,
        rir: s.rir ?? plan?.rir ?? null,
      };
    });
}

function repSeconds(tempoText: string): number {
  const { parsed } = parseTempo(tempoText);
  if (parsed === null || parsed.kind === "none") return STRENGTH_LOAD_RULES.defaultRepSeconds;
  const phase = (p: number | "X") => (p === "X" ? 1 : p);
  const total = phase(parsed.eccentric) + phase(parsed.bottom) + phase(parsed.concentric) + phase(parsed.top);
  return total > 0 ? total : STRENGTH_LOAD_RULES.defaultRepSeconds;
}

function setSeconds(set: DoneSet, perRep: number): number {
  const R = STRENGTH_LOAD_RULES;
  if (set.distanceM !== null && set.distanceM > 0) return R.distanceSetSeconds;
  if (set.reps !== null && Number.isFinite(set.reps) && set.reps > 0) return set.reps * perRep;
  return R.defaultSetSeconds;
}

function restSeconds(rx: StrengthPrescription): { sets: number; sides: number } {
  const R = STRENGTH_LOAD_RULES;
  const { parsed } = parseRest(rx.restText);
  if (parsed === null || parsed.kind === "none") return { sets: R.defaultRestBetweenSets, sides: R.defaultRestBetweenSides };
  return { sets: parsed.betweenSetsS ?? R.defaultRestBetweenSets, sides: parsed.betweenSidesS ?? R.defaultRestBetweenSides };
}

/** Seconds spent on one exercise: work of every done set, rest between consecutive done sets, one changeover. */
function exerciseSeconds(rx: StrengthPrescription, sets: readonly DoneSet[]): number {
  if (sets.length === 0) return 0;
  const perRep = repSeconds(rx.tempo);
  const rest = restSeconds(rx);
  let total = STRENGTH_LOAD_RULES.changeoverSeconds;
  sets.forEach((set, i) => {
    total += setSeconds(set, perRep);
    const next = sets[i + 1];
    if (next !== undefined) total += next.setNo === set.setNo ? rest.sides : rest.sets;
  });
  return total;
}

export interface StrengthSessionEstimate {
  /** Estimated session time in whole minutes (0 when nothing was done; otherwise clamped to the rules). */
  minutes: number;
  /** Session effort 1–10 from the logged RIR. */
  rpe: number;
  /** minutes × RPE, the unit of `training-load.ts`. */
  load: number;
  /** Done set entries (each side of a unilateral set counts once). */
  sets: number;
  /** Always true: neither time nor effort was measured. */
  estimated: true;
}

/** Session RPE from the average RIR of the done sets (see `STRENGTH_LOAD_RULES`). */
function rpeFromRir(rirs: readonly number[]): number {
  const R = STRENGTH_LOAD_RULES;
  if (rirs.length === 0) return R.rpeDefault;
  const avg = rirs.reduce((a, b) => a + b, 0) / rirs.length;
  if (avg <= 1) return R.rpeHard;
  if (avg <= 2) return R.rpeModerate;
  return R.rpeDefault;
}

/** Estimated time, effort and load of one strength session from its logged sets. */
export function estimateStrengthSession(items: readonly SessionItem[]): StrengthSessionEstimate {
  const R = STRENGTH_LOAD_RULES;
  let seconds = 0;
  let sets = 0;
  const rirs: number[] = [];
  for (const { prescription, log } of items) {
    const done = doneSets(prescription, log);
    seconds += exerciseSeconds(prescription, done);
    sets += done.length;
    for (const s of done) if (s.rir !== null && Number.isFinite(s.rir) && s.rir >= 0) rirs.push(s.rir);
  }
  if (sets === 0) return { minutes: 0, rpe: R.rpeDefault, load: 0, sets: 0, estimated: true };
  const minutes = Math.min(R.maxMinutes, Math.max(R.minMinutes, Math.round(seconds / 60)));
  const rpe = rpeFromRir(rirs);
  return { minutes, rpe, load: minutes * rpe, sets, estimated: true };
}

/** Estimated minutes of one strength session (0 when nothing was done) — e.g. `strengthMin` of the kcal target. */
export function estimateStrengthSessionMinutes(items: readonly SessionItem[]): number {
  return estimateStrengthSession(items).minutes;
}

/** The local day a session was trained: the Warsaw day of its latest log, otherwise the planned day, otherwise null. */
export function strengthSessionDay(session: { plannedOn: string | null }, items: readonly SessionItem[]): string | null {
  let latest: string | null = null;
  for (const { log } of items) {
    if (log === null || log.status === "skipped" || Number.isNaN(Date.parse(log.loggedAt))) continue;
    if (latest === null || log.loggedAt > latest) latest = log.loggedAt;
  }
  return latest !== null ? warsawLocalDate(latest) : session.plannedOn;
}

export interface StrengthLoadSession {
  session: { plannedOn: string | null };
  items: readonly SessionItem[];
}

/**
 * Module sessions as `LoadActivity` rows: sport `strength`, `rpe` null and the RIR-based effort in `estimatedRpe`, so
 * `sessionLoad` gives minutes × that effort and counts the session as estimated. Sessions with nothing done or without
 * a day are left out. With `journal`, duplicates are dropped (see `withoutJournalDuplicates`). Sorted by day.
 */
export function strengthLoadActivities(
  sessions: readonly StrengthLoadSession[],
  journal: readonly Pick<LoadActivity, "date" | "sport">[] = [],
): LoadActivity[] {
  const out: LoadActivity[] = [];
  for (const { session, items } of sessions) {
    const est = estimateStrengthSession(items);
    if (est.sets === 0) continue;
    const date = strengthSessionDay(session, items);
    if (date === null) continue;
    out.push({ date, durationS: est.minutes * 60, rpe: null, sport: "strength", unitCode: null, race: false, estimatedRpe: est.rpe });
  }
  return withoutJournalDuplicates(out, journal).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Dedupe: a day that already has a journal activity with sport `strength` keeps the journal entry only (the user
 * logged the same session twice), so module rows on that day are dropped.
 */
export function withoutJournalDuplicates<T extends Pick<LoadActivity, "date">>(
  moduleRows: readonly T[],
  journal: readonly Pick<LoadActivity, "date" | "sport">[],
): T[] {
  const journalStrengthDays = new Set(journal.filter((a) => a.sport === "strength").map((a) => a.date));
  return moduleRows.filter((r) => !journalStrengthDays.has(r.date));
}

/**
 * Estimated minutes of a session that has not been trained yet: every exercise still to do counts as its planned sets.
 * Optional and skipped exercises are left out, so a session skipped as a whole is 0.
 */
export function estimatePlannedStrengthMinutes(items: readonly SessionItem[]): number {
  const asDone = items
    .filter(({ prescription, log }) => !prescription.optional && log?.status !== "skipped")
    .map(({ prescription }): SessionItem => ({
      prescription,
      log: { id: "", prescriptionId: prescription.id, athleteId: "", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "", sets: [] },
    }));
  return estimateStrengthSession(asDone).minutes;
}

export interface StrengthDayMinutes {
  /** Minutes to add to the day's energy need (0 = nothing). */
  minutes: number;
  /** `logged`: done (journal entry or ticked sets); `planned`: a session planned for the day and not trained yet; `none`. */
  source: "logged" | "planned" | "none";
}

/**
 * Strength minutes of one local day for the kcal target. A journal activity with sport `strength` wins with its measured
 * duration, so the target does not drop when the watch imports the finished session, and nothing is counted twice; an
 * entry without a duration leaves the estimate below in place. Otherwise trained sessions count by their done sets, and
 * a session planned for the day with nothing done counts by its planned sets.
 */
export function strengthMinutesOn(
  day: string,
  sessions: readonly StrengthLoadSession[],
  journal: readonly Pick<LoadActivity, "date" | "sport" | "durationS">[] = [],
): StrengthDayMinutes {
  const measuredS = journal.reduce((sum, a) => (a.sport === "strength" && a.date === day && Number.isFinite(a.durationS) && a.durationS > 0 ? sum + a.durationS : sum), 0);
  const measured = Math.round(measuredS / 60);
  if (measured > 0) return { minutes: measured, source: "logged" };
  let logged = 0;
  let planned = 0;
  for (const { session, items } of sessions) {
    const est = estimateStrengthSession(items);
    if (est.sets > 0) {
      if (strengthSessionDay(session, items) === day) logged += est.minutes;
    } else if (session.plannedOn === day) {
      planned += estimatePlannedStrengthMinutes(items);
    }
  }
  if (logged > 0) return { minutes: logged, source: "logged" };
  if (planned > 0) return { minutes: planned, source: "planned" };
  return { minutes: 0, source: "none" };
}
