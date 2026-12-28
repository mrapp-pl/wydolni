// Today's readiness verdict (easy / normal / rest) from the user's own baseline and recent load.
// Advisory training guidance only: no diagnosis, never "rest" from a single weak signal.
// Built on `recoveryForDay` (flags against personal thresholds) and `loadStatus` (training load). The HRV signal is the
// 7-day mean vs the user's normal range (`hrvTrend`) when there is enough history, else today's single value.

import { addDays } from "./calendar";
import { type RecoveryFlagCode } from "./recovery";
import { type HrvTrend, hrvTrend } from "./signal-baseline";
import type { TrendDay } from "./trends";
import { type LoadActivity, type LoadStatus, runLoadStatus } from "./training-load";
import { type WellnessRow, personalThresholds, recoveryForDay } from "./wellness";

export type ReadinessVerdict = "easy" | "normal" | "rest";
export type ReadinessReason = RecoveryFlagCode | "LOAD_SPIKE" | "LOAD_HIGH";

export interface Readiness {
  verdict: ReadinessVerdict;
  /** Signals behind the verdict (UI maps each code to a Polish message key). */
  reasons: ReadinessReason[];
  /**
   * `low` when the personal baseline is too thin (neither RHR nor HRV baseline has enough samples)
   * or today has fewer than two measured signals. Show a softer wording then.
   */
  confidence: "low" | "ok";
}

/** Signal counts that move the verdict. A signal = one recovery flag or one load signal. */
export const READINESS_RULES = {
  /** this many signals (or more) -> easy */
  easyAt: 2,
  /** this many signals (or more) -> rest */
  restAt: 3,
  /** today needs at least this many measured values for `ok` confidence */
  minMeasured: 2,
} as const;

/** How many readiness signals were measured that day; a row with only a weight, steps or meals has none. */
const measuredSignals = (row: WellnessRow): number =>
  [row.resting_hr, row.hrv_ms, row.sleep_minutes, row.readiness].filter((v) => v !== null && v !== undefined && Number.isFinite(v)).length;

/**
 * Verdict for `day`. Returns null without a wellness row for that day (we never judge a day by other days' data).
 * `illness` (user note) alone means rest. `recentLoad` is optional: without it only recovery signals count.
 */
export function readiness(
  rows: WellnessRow[],
  day: string,
  recentLoad?: LoadStatus | null,
  opts: { illness?: boolean } = {},
): Readiness | null {
  const today = rows.find((r) => r.day === day);
  if (!today) return null;
  const assessment = recoveryForDay(rows, day);
  if (!assessment) return null;

  const reasons: ReadinessReason[] = assessment.flags.map((f) => f.code);
  applyHrvTrend(reasons, hrvTrend(rows, day));
  if (opts.illness && !reasons.includes("ILLNESS")) reasons.push("ILLNESS");
  if (recentLoad && recentLoad.state !== "noData") {
    if (recentLoad.spike) reasons.push("LOAD_SPIKE");
    if (recentLoad.state === "overreaching") reasons.push("LOAD_HIGH");
  }

  const signals = reasons.filter((r) => r !== "ILLNESS").length;
  let verdict: ReadinessVerdict = "normal";
  if (reasons.includes("ILLNESS") || signals >= READINESS_RULES.restAt) verdict = "rest";
  else if (signals >= READINESS_RULES.easyAt) verdict = "easy";

  const thresholds = personalThresholds(rows, day);
  const hasBaseline = thresholds.rhrBaseline !== undefined || thresholds.hrvBaseline !== undefined;
  const confidence = hasBaseline && measuredSignals(today) >= READINESS_RULES.minMeasured ? "ok" : "low";

  return { verdict, reasons, confidence };
}

/**
 * With enough history the 7-day HRV trend replaces the single-morning HRV flag: one low morning inside the normal
 * range no longer counts, a 7-day mean below the range does. It stays one signal of several (rest needs `restAt`).
 */
function applyHrvTrend(reasons: ReadinessReason[], trend: HrvTrend): void {
  if (trend.state === "insufficient") return;
  const at = reasons.indexOf("HRV_LOW");
  if (trend.state === "below") {
    if (at === -1) reasons.splice(reasons[0] === "RHR_HIGH" ? 1 : 0, 0, "HRV_LOW");
  } else if (at !== -1) {
    reasons.splice(at, 1);
  }
}

export interface ReadinessReasonView {
  code: ReadinessReason;
  /** numbers for the Polish message, e.g. today's value and the personal baseline */
  values: { value?: number; baseline?: number };
}

export type ReadinessView =
  | { kind: "none" }
  | {
      kind: "ready";
      verdict: ReadinessVerdict;
      confidence: Readiness["confidence"];
      reasons: ReadinessReasonView[];
      /** 7-day HRV mean vs the normal range; absent while the history is too thin */
      hrvTrend?: HrvTrend;
    };

const MAX_REASONS = 3;

/**
 * Card model shared by web and phone: verdict plus up to three reasons with their numbers.
 * `none` when `day` has no wellness entry: we never judge a day by other days' data.
 */
export function readinessView(rows: WellnessRow[], day: string, recentLoad?: LoadStatus | null): ReadinessView {
  const result = readiness(rows, day, recentLoad);
  if (!result) return { kind: "none" };
  const todayRow = rows.find((r) => r.day === day);
  const thresholds = personalThresholds(rows, day);
  const trend = hrvTrend(rows, day);
  const useTrend = trend.state !== "insufficient";
  const reasons = result.reasons.slice(0, MAX_REASONS).map((code): ReadinessReasonView => {
    if (code === "RHR_HIGH") return { code, values: { value: todayRow?.resting_hr ?? undefined, baseline: thresholds.rhrBaseline } };
    if (code === "HRV_LOW") {
      return useTrend
        ? { code, values: { value: trend.mean7, baseline: trend.usual } }
        : { code, values: { value: todayRow?.hrv_ms ?? undefined, baseline: thresholds.hrvBaseline } };
    }
    return { code, values: {} };
  });
  return { kind: "ready", verdict: result.verdict, confidence: result.confidence, reasons, ...(useTrend ? { hrvTrend: trend } : {}) };
}

export type ReadinessSignalKey = "rhr" | "hrv" | "sleep" | "load";
export type ReadinessSignalState = "noData" | "ok" | "flagged";

export interface ReadinessSignalRow {
  key: ReadinessSignalKey;
  state: ReadinessSignalState;
  /** today's value: bpm (rhr), ms (hrv), hours (sleep); absent for load or without data */
  value?: number;
  /** the user's own baseline for the same unit; absent while the baseline is too thin */
  baseline?: number;
  /** `avg7`: HRV row shows the 7-day mean vs the 60-day usual (the same numbers the verdict used) */
  basis?: "today" | "avg7";
}

/**
 * Every signal behind the verdict, today vs the user's own baseline. Missing signals are listed as `noData`
 * (never hidden). Guidance only: a flag here is one input, the verdict still needs several (see `readiness`).
 * `recentLoad` is optional; without it the load row is `noData`.
 */
export function readinessBreakdown(rows: WellnessRow[], day: string, recentLoad?: LoadStatus | null): ReadinessSignalRow[] | null {
  const result = readiness(rows, day, recentLoad);
  const todayRow = rows.find((r) => r.day === day);
  if (!result || !todayRow) return null;
  const thresholds = personalThresholds(rows, day);
  const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);
  const row = (key: ReadinessSignalKey, value: number | undefined, baseline: number | undefined, flagged: boolean): ReadinessSignalRow => {
    const out: ReadinessSignalRow = { key, state: value === undefined ? "noData" : flagged ? "flagged" : "ok" };
    if (value !== undefined) out.value = value;
    if (baseline !== undefined) out.baseline = baseline;
    return out;
  };
  const trend = hrvTrend(rows, day);
  const hrvRow =
    trend.state === "insufficient"
      ? row("hrv", has(todayRow.hrv_ms) ? todayRow.hrv_ms : undefined, thresholds.hrvBaseline, result.reasons.includes("HRV_LOW"))
      : { ...row("hrv", trend.mean7, trend.usual, result.reasons.includes("HRV_LOW")), basis: "avg7" as const };
  const sleepHours = has(todayRow.sleep_minutes) ? Math.round((todayRow.sleep_minutes / 60) * 10) / 10 : undefined;
  const loadRow: ReadinessSignalRow = {
    key: "load",
    state: !recentLoad || recentLoad.state === "noData" ? "noData" : result.reasons.some((r) => r === "LOAD_SPIKE" || r === "LOAD_HIGH") ? "flagged" : "ok",
  };
  return [
    row("rhr", has(todayRow.resting_hr) ? todayRow.resting_hr : undefined, thresholds.rhrBaseline, result.reasons.includes("RHR_HIGH")),
    hrvRow,
    row("sleep", sleepHours, undefined, result.reasons.includes("SLEEP_SHORT")),
    loadRow,
  ];
}

export interface ReadinessRuleView {
  verdict: ReadinessVerdict;
  /** recovery and load signals that count towards the verdict (a recorded illness note is counted separately) */
  signals: number;
  illness: boolean;
  /** how many signals move the verdict to easy / rest (same constants the verdict uses) */
  easyAt: number;
  restAt: number;
}

/**
 * The rule that produced the verdict, for the "how it was counted" line. No new maths: it repeats the counts
 * `readiness` already used. Null without a wellness entry for `day`.
 */
export function readinessRuleView(
  rows: WellnessRow[],
  day: string,
  recentLoad?: LoadStatus | null,
  opts: { illness?: boolean } = {},
): ReadinessRuleView | null {
  const result = readiness(rows, day, recentLoad, opts);
  if (!result) return null;
  const illness = result.reasons.includes("ILLNESS");
  return {
    verdict: result.verdict,
    signals: result.reasons.filter((r) => r !== "ILLNESS").length,
    illness,
    easyAt: READINESS_RULES.easyAt,
    restAt: READINESS_RULES.restAt,
  };
}

/** Days of strength-module sessions (ending with the judged day) that count towards readiness: Today card and history. */
export const EXTRA_LOAD_DAYS = 28;

export interface ReadinessHistoryDay {
  day: string;
  view: ReadinessView;
}

/**
 * The verdict of each of the last `days` days (oldest first, ending with `today`), recomputed from the logged data.
 * A past day only sees data up to itself (wellness rows and training days), so a later entry never changes an earlier
 * verdict, and `today` gets the same verdict as the Today card for the same inputs. A day without any measured signal
 * (no entry, or only a weight, steps or a meal) is `{ kind: "none" }`: "as usual" would claim something nobody measured.
 * Nothing is stored.
 */
export function readinessHistory(
  rows: WellnessRow[],
  today: string,
  days: number,
  loadDays: readonly { date: string; durationS: number }[] = [],
  extraLoad: readonly LoadActivity[] = [],
): ReadinessHistoryDay[] {
  const out: ReadinessHistoryDay[] = [];
  const count = Math.max(0, Math.floor(days));
  for (let i = count - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const row = rows.find((r) => r.day === day);
    if (!row || measuredSignals(row) === 0) {
      out.push({ day, view: { kind: "none" } });
      continue;
    }
    const upTo = rows.filter((r) => r.day <= day);
    // The Today card reads `EXTRA_LOAD_DAYS` of strength sessions; more history here could give the same day another verdict.
    const extraFrom = addDays(day, 1 - EXTRA_LOAD_DAYS);
    const extra = extraLoad.filter((a) => a.date >= extraFrom && a.date <= day);
    out.push({ day, view: readinessView(upTo, day, runLoadStatus(loadDays, day, extra)) });
  }
  return out;
}

/** TrendDay (hours, rhr, hrv) -> the row shape the readiness functions expect. Shared by web and phone. */
export function trendDaysToWellnessRows(days: readonly TrendDay[]): WellnessRow[] {
  return days.map((d) => ({
    day: d.day,
    resting_hr: d.rhr ?? null,
    hrv_ms: d.hrv ?? null,
    sleep_minutes: typeof d.sleepHours === "number" ? Math.round(d.sleepHours * 60) : null,
    weight_kg: d.weightKg ?? null,
    steps: d.steps ?? null,
  }));
}
