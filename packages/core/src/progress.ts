/** Where a value stands against a target, for rings and bars. Pure; the UI only draws it. */
export interface Progress {
  /** Filled share, clamped to 0–1. */
  fraction: number;
  /** How far past the target (0 when not over). */
  over: number;
  state: "none" | "under" | "met" | "over";
}

/**
 * "met" is within ±`tolerance` of the target (default 5 %), so a bar never flips between "under" and "over" on
 * rounding noise. No target (0, negative, NaN) or a non-finite value → "none": the caller shows the bare number.
 */
export function progressOf(value: number, target: number, tolerance = 0.05): Progress {
  if (!Number.isFinite(value) || !Number.isFinite(target) || target <= 0) return { fraction: 0, over: 0, state: "none" };
  const ratio = Math.max(0, value) / target;
  const fraction = Math.min(1, ratio);
  if (Math.abs(ratio - 1) <= tolerance) return { fraction, over: 0, state: "met" };
  return ratio > 1 ? { fraction, over: ratio - 1, state: "over" } : { fraction, over: 0, state: "under" };
}

/**
 * An estimate as one number or a range: bounds are ordered and rounded to whole units; a range narrower than
 * `minSpread` (relative to its middle) collapses to its middle, e.g. 500–505 → 503.
 */
export function rangeParts(low: number, high: number, minSpread = 0.03): { text: [string] | [string, string]; single: boolean } {
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  const mid = (lo + hi) / 2;
  const fmt = (n: number) => String(Math.round(n));
  if (mid === 0 || (hi - lo) / Math.abs(mid) < minSpread) return { text: [fmt(mid)], single: true };
  return { text: [fmt(lo), fmt(hi)], single: false };
}

/**
 * One step of a portion control (grams): moves by `step` (default 10 g) and snaps to the step grid, so a value
 * typed as 137 g goes to 140 g (up) or 130 g (down) instead of 147/127. Clamped to `[min, max]`; non-finite input → `min`.
 */
export function stepPortion(grams: number, direction: 1 | -1, opts: { step?: number; min?: number; max?: number } = {}): number {
  const { step = 10, min = 0, max = 2000 } = opts;
  if (!Number.isFinite(grams)) return min;
  const next = direction === 1 ? (Math.floor(grams / step) + 1) * step : (Math.ceil(grams / step) - 1) * step;
  return Math.min(max, Math.max(min, next));
}
