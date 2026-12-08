import { warsawLocalTime } from "./activity-model";

/** How fresh a screen's data is, as a bucket the UI turns into a sentence (no strings in core). */
export type Freshness =
  | { kind: "now" }
  | { kind: "minutes"; count: number }
  | { kind: "hours"; count: number }
  | { kind: "earlier" };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Buckets the age of `updatedAt` (ms): < 1 min "now", then minutes, then hours up to a day, then "earlier". A clock in the past counts as "now". */
export function dataFreshness(updatedAt: number, now: number): Freshness {
  if (!Number.isFinite(updatedAt) || !Number.isFinite(now)) return { kind: "earlier" };
  const age = Math.max(0, now - updatedAt);
  if (age < MINUTE) return { kind: "now" };
  if (age < HOUR) return { kind: "minutes", count: Math.floor(age / MINUTE) };
  if (age < 24 * HOUR) return { kind: "hours", count: Math.floor(age / HOUR) };
  return { kind: "earlier" };
}

/** "HH:MM" in Europe/Warsaw for a moment in ms; null when the value is not a finite time (the UI then hides the line). */
export function updatedClock(updatedAt: number): string | null {
  if (!Number.isFinite(updatedAt)) return null;
  const d = new Date(updatedAt);
  if (!Number.isFinite(d.getTime())) return null;
  return warsawLocalTime(d.toISOString());
}
