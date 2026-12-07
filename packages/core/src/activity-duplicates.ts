// Likely-duplicate detection for already known activities (e.g. the same run from a watch file and an Apple Health
// export). Pure and conservative: it only *suggests* pairs; nothing is removed without an explicit user choice.
import { warsawLocalDate } from "./activity-model";

export interface DuplicateCandidate {
  id: string;
  startedAt: string;
  /** metres; null/undefined = unknown */
  distanceM?: number | null;
}

export interface DuplicatePair {
  a: DuplicateCandidate;
  b: DuplicateCandidate;
}

/** Starts closer than this (seconds) can be the same workout recorded by two sources. */
export const LIKELY_DUPLICATE_START_S = 5 * 60;
/** Relative distance difference below which two near-simultaneous workouts look like one. */
export const LIKELY_DUPLICATE_DISTANCE_RATIO = 0.03;

/**
 * Pairs whose starts are within 5 min and whose distances differ by under 3 %. Missing or zero distance never
 * matches (we cannot tell); a pair on different Europe/Warsaw days is never flagged. Each activity appears in at
 * most one pair (the closest start wins), so the user is never asked about the same run twice.
 */
export function findLikelyDuplicates(activities: readonly DuplicateCandidate[]): DuplicatePair[] {
  const items = activities
    .map((x) => ({ x, ms: Date.parse(x.startedAt) }))
    .filter((i) => Number.isFinite(i.ms) && i.x.distanceM != null && i.x.distanceM > 0)
    .sort((p, q) => p.ms - q.ms || p.x.id.localeCompare(q.x.id));

  const candidates: { i: number; j: number; dt: number }[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const dt = (items[j]!.ms - items[i]!.ms) / 1000;
      if (dt > LIKELY_DUPLICATE_START_S) break;
      const da = items[i]!.x.distanceM!;
      const db = items[j]!.x.distanceM!;
      if (Math.abs(da - db) / Math.max(da, db) >= LIKELY_DUPLICATE_DISTANCE_RATIO) continue;
      if (warsawLocalDate(items[i]!.x.startedAt) !== warsawLocalDate(items[j]!.x.startedAt)) continue;
      candidates.push({ i, j, dt });
    }
  }

  const used = new Set<number>();
  const pairs: DuplicatePair[] = [];
  for (const c of candidates.sort((p, q) => p.dt - q.dt || p.i - q.i)) {
    if (used.has(c.i) || used.has(c.j)) continue;
    used.add(c.i);
    used.add(c.j);
    pairs.push({ a: items[c.i]!.x, b: items[c.j]!.x });
  }
  return pairs.sort((p, q) => Date.parse(p.a.startedAt) - Date.parse(q.a.startedAt));
}

/** Resolution of one pair: both kept until the user decides (the default), or one of the two dropped. */
export type DuplicateChoice = "keep-both" | "keep-a" | "keep-b";

/**
 * Ids to leave out of weekly load and distance totals. Only pairs with an explicit `keep-a`/`keep-b` choice
 * exclude anything; unresolved pairs keep both.
 */
export function idsExcludedByChoices(pairs: readonly DuplicatePair[], choices: Readonly<Record<string, DuplicateChoice>>): Set<string> {
  const out = new Set<string>();
  for (const p of pairs) {
    const choice = choices[duplicatePairKey(p)] ?? "keep-both";
    if (choice === "keep-a") out.add(p.b.id);
    else if (choice === "keep-b") out.add(p.a.id);
  }
  return out;
}

export const duplicatePairKey = (p: DuplicatePair): string => `${p.a.id}|${p.b.id}`;
