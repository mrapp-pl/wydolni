// Which wellness inputs behind the readiness verdict are missing or stale (#1777). Pure and descriptive: it tells the
// user why the advice may feel generic and which single entry would help most. No health advice, nothing is stored.

import { daysBetween } from "./calendar";
import type { WellnessRow } from "./wellness";

export type ReadinessInputKey = "sleep" | "rhr" | "hrv";

/** Most useful first: sleep is the quickest to log, then resting HR, then HRV. */
export const READINESS_INPUT_ORDER: readonly ReadinessInputKey[] = ["sleep", "rhr", "hrv"];

/** An input last logged more than this many days before `today` counts as stale. */
export const READINESS_INPUT_MAX_AGE_DAYS = 3;

export interface ReadinessInputStatus {
  key: ReadinessInputKey;
  state: "fresh" | "stale" | "missing";
  /** days since the latest entry; absent when missing */
  ageDays?: number;
}

export interface ReadinessInputsCheck {
  inputs: ReadinessInputStatus[];
  /** single most useful input to add; null when all are fresh */
  suggest: ReadinessInputKey | null;
  /** true when no input is fresh (the line should say so instead of naming one input) */
  allMissing: boolean;
}

const has = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

const FIELD: Record<ReadinessInputKey, (r: WellnessRow) => number | null | undefined> = {
  sleep: (r) => r.sleep_minutes,
  rhr: (r) => r.resting_hr,
  hrv: (r) => r.hrv_ms,
};

export function readinessInputsCheck(rows: readonly WellnessRow[], today: string): ReadinessInputsCheck {
  const inputs = READINESS_INPUT_ORDER.map((key): ReadinessInputStatus => {
    let latest: string | undefined;
    for (const r of rows) {
      if (r.day > today || !has(FIELD[key](r))) continue;
      if (latest === undefined || r.day > latest) latest = r.day;
    }
    if (latest === undefined) return { key, state: "missing" };
    const ageDays = daysBetween(latest, today);
    return { key, state: ageDays > READINESS_INPUT_MAX_AGE_DAYS ? "stale" : "fresh", ageDays };
  });
  const firstNotFresh = inputs.find((i) => i.state !== "fresh");
  return {
    inputs,
    suggest: firstNotFresh ? firstNotFresh.key : null,
    allMissing: inputs.every((i) => i.state === "missing"),
  };
}
