// What the "form and fatigue" card says about its own numbers (web, phone, coach): how many sessions were counted from
// heart rate, a rating or a guess, which heart-rate values we assumed, and what is missing. Texts live in the UI.

import type { HrLoadInputs } from "./hr-load";
import { round1 } from "./round";
import type { LoadSeries, LoadSource } from "./training-load";

const SOURCES: readonly LoadSource[] = ["hr", "rpe", "guess"];
const VALUES = ["hrMax", "hrThreshold", "hrRest"] as const;
export type HrLoadValue = (typeof VALUES)[number];

export interface LoadBasis {
  /** sources with at least one session, in the order they are preferred */
  counts: { source: LoadSource; count: number }[];
  /** values we assumed (bpm); empty when no session was counted from heart rate */
  assumed: { key: HrLoadValue; bpm: number }[];
  /** why recorded heart rate is not used: no data, contradictory data or a failed read; null = nothing to say */
  problem: "missing" | "implausible" | "unavailable" | null;
  /** sessions with heart rate behind `problem` */
  waiting: number;
  /** ratings next to heart rate: converted by `factor`, on an unknown scale (rate a few sessions with heart rate), or nothing to say */
  ratings: { kind: "converted"; factor: number } | { kind: "unknown" } | null;
}

function ratingsNote({ sources, ratingScale }: Pick<LoadSeries, "sources" | "ratingScale">): LoadBasis["ratings"] {
  if (sources.rpe === 0) return null;
  if (ratingScale === null) return sources.hr > 0 ? { kind: "unknown" } : null;
  const factor = round1(ratingScale);
  return factor === 1 ? null : { kind: "converted", factor };
}

/** `inputs` null = the heart-rate data could not be read. */
export function loadBasis(series: Pick<LoadSeries, "sources" | "hrUnused" | "ratingScale">, inputs: HrLoadInputs | null): LoadBasis {
  const counts = SOURCES.map((source) => ({ source, count: series.sources[source] })).filter((c) => c.count > 0);
  if (inputs?.kind === "ready") {
    const { profile } = inputs;
    const assumed = series.sources.hr > 0 ? VALUES.filter((key) => profile.assumed[key]).map((key) => ({ key, bpm: profile[key] })) : [];
    return { counts, assumed, problem: null, waiting: 0, ratings: ratingsNote(series) };
  }
  return { counts, assumed: [], problem: series.hrUnused > 0 ? (inputs?.kind ?? "unavailable") : null, waiting: series.hrUnused, ratings: null };
}
