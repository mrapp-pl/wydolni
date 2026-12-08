// Side-by-side comparison of two logged activities. Pure: works on already computed splits (see `splits`),
// never invents numbers and never calls AI. Only the distance both runs share is compared.

import type { Split } from "./activity-analysis";

export interface CompareSide {
  id: string;
  distanceM: number | null;
  durationS: number | null;
  avgHr: number | null;
  /** per-km splits from `splits(samples)`; may be empty (manual entries) */
  splits: readonly Split[];
}

export interface SplitDiff {
  /** 1-based km */
  km: number;
  paceA: number;
  paceB: number;
  /** A minus B [s/km]; negative = A faster */
  paceDiffSPerKm: number;
  hrA: number | null;
  hrB: number | null;
  /** A minus B [bpm]; null when either is missing */
  hrDiff: number | null;
}

export interface ActivityComparison {
  /** number of full km compared (the shorter run's full km) */
  commonKm: number;
  rows: SplitDiff[];
  /** average pace over the common km, s/km (whole seconds) */
  paceA: number;
  paceB: number;
  /** A minus B [s/km], whole seconds; negative = A faster */
  paceDiffSPerKm: number;
  /** average HR over the common km (null when a run has no HR there) */
  hrA: number | null;
  hrB: number | null;
  /** A minus B [bpm], whole numbers; null when either side has no HR */
  hrDiff: number | null;
}

export type CompareError = "same" | "no-splits" | "no-common-distance";

export type CompareResult = { ok: true; comparison: ActivityComparison } | { ok: false; error: CompareError };

const fullSplits = (s: CompareSide) => s.splits.filter((x) => !x.partial && x.distanceM > 0 && x.durationS > 0);

function weightedHr(list: readonly Split[]): number | null {
  let sum = 0;
  let weight = 0;
  for (const s of list) {
    if (s.avgHr === null) continue;
    sum += s.avgHr * s.durationS;
    weight += s.durationS;
  }
  return weight > 0 ? sum / weight : null;
}

/** Compares the first common full kilometres of two different activities. */
export function compareActivities(a: CompareSide, b: CompareSide): CompareResult {
  if (a.id === b.id) return { ok: false, error: "same" };
  const sa = fullSplits(a);
  const sb = fullSplits(b);
  if (sa.length === 0 || sb.length === 0) return { ok: false, error: "no-splits" };
  const n = Math.min(sa.length, sb.length);
  if (n < 1) return { ok: false, error: "no-common-distance" };
  const ca = sa.slice(0, n);
  const cb = sb.slice(0, n);
  const rows: SplitDiff[] = ca.map((x, i) => {
    const y = cb[i]!;
    const hrA = x.avgHr === null ? null : Math.round(x.avgHr);
    const hrB = y.avgHr === null ? null : Math.round(y.avgHr);
    return {
      km: i + 1,
      paceA: Math.round(x.paceSPerKm),
      paceB: Math.round(y.paceSPerKm),
      paceDiffSPerKm: Math.round(x.paceSPerKm) - Math.round(y.paceSPerKm),
      hrA,
      hrB,
      hrDiff: hrA === null || hrB === null ? null : hrA - hrB,
    };
  });
  const avgPace = (l: readonly Split[]) => Math.round(l.reduce((t, s) => t + s.durationS, 0) / (l.reduce((t, s) => t + s.distanceM, 0) / 1000));
  const paceA = avgPace(ca);
  const paceB = avgPace(cb);
  const hA = weightedHr(ca);
  const hB = weightedHr(cb);
  const hrA = hA === null ? null : Math.round(hA);
  const hrB = hB === null ? null : Math.round(hB);
  return {
    ok: true,
    comparison: {
      commonKm: n,
      rows,
      paceA,
      paceB,
      paceDiffSPerKm: paceA - paceB,
      hrA,
      hrB,
      hrDiff: hrA === null || hrB === null ? null : hrA - hrB,
    },
  };
}

/** Candidates sorted by how close their distance is to the reference run (closest first; no distance last). */
export function sortBySimilarity<T extends { id: string; distance_m: number | null }>(reference: { id: string; distance_m: number | null }, candidates: readonly T[]): T[] {
  const ref = reference.distance_m;
  const key = (c: T) => (ref === null || c.distance_m === null || ref <= 0 ? Infinity : Math.abs(c.distance_m - ref) / ref);
  return candidates.filter((c) => c.id !== reference.id).map((c, i) => ({ c, i, k: key(c) })).sort((x, y) => x.k - y.k || x.i - y.i).map((x) => x.c);
}
