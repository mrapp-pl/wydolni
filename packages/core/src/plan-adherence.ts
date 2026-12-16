// Weekly adherence: what was planned vs. done in one training week and a suggestion for the next one.
// Pure rules (no AI): completion thresholds plus the existing limits from `plan-adapt.ts`, `rules.ts` and
// `training-load.ts`. The result is a suggestion object only — applying it needs explicit user confirmation in the UI.
// The suggestion never raises the next week above the plan (factor <= 1), so it stays within `WEEK_RULES.maxVolumeIncrease`.

import { addDays, startOfWeek } from "./calendar";
import { FEELING_FACTORS, type AdaptChange, type AdaptDay, type AdaptStatus, type FeelingReason } from "./plan-adapt";
import { withLoggedRuns, type LoggedRun } from "./plan-logged";
import { round1 } from "./round";
import { WEEK_RULES } from "./rules";
import type { LoadStatus } from "./training-load";

/** Completion (done or changed days / all planned days) from which the plan is kept as it is. */
export const ADHERENCE_KEEP_FROM = 0.8;
/** Below this completion the next week is eased; between the two thresholds the week is repeated. */
export const ADHERENCE_REDUCE_BELOW = 0.5;
/** Factor for the next week after a clearly missed week. */
export const MISSED_WEEK_FACTOR = WEEK_RULES.recoveryVolumeFactor;

export type NextWeekCode = "NO_PLAN" | "KEEP" | "REPEAT_WEEK" | "REDUCE_LOAD";
export type NextWeekReason = "NO_PLAN" | "ON_TRACK" | "PARTLY_DONE" | "MOSTLY_MISSED" | "FEELING_ILL" | "FEELING_PAIN" | "FEELING_TIRED" | "LOAD_HIGH" | "EXTRA_RUNS";

export interface NextWeekProposal {
  code: NextWeekCode;
  reasons: NextWeekReason[];
  /** Multiplier of the next planned week's volume, always in (0, 1]; 1 = no change. */
  factor: number;
  /** Planned km of the reviewed week times `factor` (a reference for the UI), or null without a plan. */
  referenceKm: number | null;
}

export interface WeeklyAdherence {
  weekStart: string;
  weekEnd: string;
  plannedKm: number;
  doneKm: number;
  plannedDurationS: number;
  doneDurationS: number;
  counts: Record<AdaptStatus, number>;
  /** Done-or-changed days divided by planned days, 0…1; null without a plan. */
  completion: number | null;
  /** Unplanned runs logged in the journal this week. */
  extraRuns: number;
  extraKm: number;
  next: NextWeekProposal;
}

export interface WeeklyAdherenceInput {
  /** Any date of the reviewed week (the week runs Monday–Sunday). */
  weekOf: string;
  /** Unplanned runs from the journal (not matched to a plan day). */
  extra?: { runs: number; km: number };
  /** The feeling the user reported during the week, if any. */
  feeling?: FeelingReason | null;
  /** Current load status from `loadStatus`, if available. */
  load?: Pick<LoadStatus, "state" | "spike"> | null;
  /**
   * Runs logged in the journal (any dates). A planned day the user did not tick counts as done (or changed) when a
   * run was logged on its date — the same rule as the last-week recap (`withLoggedRuns`).
   */
  runs?: readonly LoggedRun[];
}

const isFinished = (s: AdaptStatus) => s === "done" || s === "changed";

export function weeklyAdherence(days: readonly AdaptDay[], input: WeeklyAdherenceInput): WeeklyAdherence {
  const weekStart = startOfWeek(input.weekOf);
  const weekEnd = addDays(weekStart, 6);
  // A run far from the plan ("off" in the recap) is not counted as done here, so the proposal agrees with the
  // recap's compliance (#2130 review).
  const week = (input.runs ? withLoggedRuns(days, input.runs, { offAs: "planned" }) : days).filter((d) => d.date >= weekStart && d.date <= weekEnd);
  const counts: Record<AdaptStatus, number> = { planned: 0, done: 0, changed: 0, skipped: 0 };
  let plannedKm = 0;
  let doneKm = 0;
  let plannedDurationS = 0;
  let doneDurationS = 0;
  for (const d of week) {
    counts[d.status] += 1;
    plannedKm += d.distanceKm;
    plannedDurationS += d.durationS;
    if (isFinished(d.status)) {
      doneKm += d.distanceKm;
      doneDurationS += d.durationS;
    }
  }
  const extraRuns = Math.max(0, Math.floor(input.extra?.runs ?? 0));
  const extraKm = round1(Math.max(0, input.extra?.km ?? 0));
  const completion = week.length === 0 ? null : (counts.done + counts.changed) / week.length;

  const result = {
    weekStart,
    weekEnd,
    plannedKm: round1(plannedKm),
    doneKm: round1(doneKm),
    plannedDurationS,
    doneDurationS,
    counts,
    completion: completion === null ? null : Math.round(completion * 100) / 100,
    extraRuns,
    extraKm,
  };
  return { ...result, next: proposeNextWeek(result.plannedKm, completion, input, extraKm) };
}

function proposeNextWeek(plannedKm: number, completion: number | null, input: WeeklyAdherenceInput, extraKm: number): NextWeekProposal {
  if (completion === null) return { code: "NO_PLAN", reasons: ["NO_PLAN"], factor: 1, referenceKm: null };
  const make = (code: NextWeekCode, reasons: NextWeekReason[], factor: number): NextWeekProposal => ({
    code,
    reasons,
    factor,
    referenceKm: round1(plannedKm * factor),
  });

  // Health first: a reported illness or pain, then tiredness, then a load spike — each only ever lowers the factor.
  if (input.feeling === "ill") return make("REDUCE_LOAD", ["FEELING_ILL"], FEELING_FACTORS.illReturn);
  if (input.feeling === "pain") return make("REDUCE_LOAD", ["FEELING_PAIN"], FEELING_FACTORS.illReturn);
  const reasons: NextWeekReason[] = [];
  let factor = 1;
  let code: NextWeekCode = "KEEP";
  if (input.feeling === "tired") {
    code = "REDUCE_LOAD";
    reasons.push("FEELING_TIRED");
    factor = FEELING_FACTORS.tiredLong;
  }
  if (input.load && (input.load.spike || input.load.state === "overreaching")) {
    code = "REDUCE_LOAD";
    reasons.push("LOAD_HIGH");
    factor = Math.min(factor, MISSED_WEEK_FACTOR);
  }
  if (code === "REDUCE_LOAD") return make(code, reasons, factor);

  if (completion < ADHERENCE_REDUCE_BELOW) return make("REDUCE_LOAD", ["MOSTLY_MISSED"], MISSED_WEEK_FACTOR);
  if (completion < ADHERENCE_KEEP_FROM) return make("REPEAT_WEEK", ["PARTLY_DONE"], 1);
  // On track. A lot of unplanned running on top of a full plan is flagged, but we never add load on top of it.
  const extra: NextWeekReason[] = plannedKm > 0 && extraKm > plannedKm * WEEK_RULES.maxVolumeIncrease ? ["ON_TRACK", "EXTRA_RUNS"] : ["ON_TRACK"];
  return make("KEEP", extra, 1);
}

/**
 * Applies a `REDUCE_LOAD` proposal to the pending run days of one week (from `from` to that week's Sunday): every run
 * is shortened by `factor`, never lengthened and never below what it already is. Races and finished days stay as they
 * are; other codes (`KEEP`, `REPEAT_WEEK`, `NO_PLAN`) change nothing. Only a suggestion — the UI saves after consent.
 */
export function adaptNextWeek(plan: readonly AdaptDay[], input: { proposal: Pick<NextWeekProposal, "code" | "factor">; from: string }): AdaptChange[] {
  const { proposal, from } = input;
  if (proposal.code !== "REDUCE_LOAD" || !(proposal.factor > 0) || proposal.factor >= 1) return [];
  const sunday = addDays(startOfWeek(from), 6);
  const changes: AdaptChange[] = [];
  for (const d of [...plan].sort((a, b) => a.date.localeCompare(b.date))) {
    if (d.kind !== "run" || d.status !== "planned" || d.date < from || d.date > sunday) continue;
    const km = d.distanceKm > 0 ? Math.min(d.distanceKm, Math.round(d.distanceKm * proposal.factor * 2) / 2) : 0;
    const durationS = d.distanceKm > 0 || d.durationS <= 0 ? 0 : Math.min(d.durationS, Math.round((d.durationS * proposal.factor) / 300) * 300);
    if (km >= d.distanceKm && (d.distanceKm > 0 || durationS >= d.durationS)) continue;
    if (km <= 0 && durationS <= 0) continue;
    changes.push({ id: d.id, date: d.date, action: "shorten", distanceKm: km, durationS, reason: "adherenceEase" });
  }
  return changes;
}
