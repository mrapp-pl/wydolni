// Whole-plate weight mode: the user weighs the full plate once, code splits the total across recognised items.
// Pure functions, whole grams, the parts always add up to the total ("the model proposes, code computes").

const toGrams = (n: number): number => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

/** Largest-remainder rounding of `weights` scaled to `total` whole grams; falls back to an even split when all weights are 0. */
function distribute(total: number, weights: readonly number[]): number[] {
  const n = weights.length;
  if (n === 0 || total <= 0) return weights.map(() => 0);
  const clean = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0));
  const sum = clean.reduce((a, b) => a + b, 0);
  const shares = sum > 0 ? clean.map((w) => (w / sum) * total) : clean.map(() => total / n);
  const floors = shares.map((s) => Math.floor(s));
  let left = total - floors.reduce((a, b) => a + b, 0);
  const order = shares
    .map((s, i) => ({ i, frac: s - Math.floor(s) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i] = (floors[i] ?? 0) + 1;
    left -= 1;
  }
  return floors;
}

/**
 * Splits the weighed plate total (g) across items by the model's proportions (any positive scale, e.g. estimated grams).
 * Result: whole grams that sum exactly to the rounded total; one item gets everything; no items → []; invalid total → zeros.
 */
export function splitPlateWeight(totalGrams: number, proportions: readonly number[]): number[] {
  return distribute(toGrams(totalGrams), proportions);
}

export type PlateAdjustMode = "rebalance" | "fixedTotal";

/**
 * The user changes one item's grams. `rebalance` keeps the other items as they are (the total follows the change);
 * `fixedTotal` keeps the plate total and re-splits the remaining grams across the other items in their current proportions
 * (the new value is capped at the total, so the others never go negative).
 */
export function adjustPlateItem(
  grams: readonly number[],
  index: number,
  newGrams: number,
  mode: PlateAdjustMode,
): number[] {
  if (index < 0 || index >= grams.length) return grams.map(toGrams);
  const current = grams.map(toGrams);
  if (mode === "rebalance") return current.map((g, i) => (i === index ? toGrams(newGrams) : g));
  const total = current.reduce((a, b) => a + b, 0);
  const next = Math.min(toGrams(newGrams), total);
  const otherIdx = current.map((_, i) => i).filter((i) => i !== index);
  if (otherIdx.length === 0) return [total]; // nothing to re-split: the single item keeps the whole plate
  const parts = distribute(
    total - next,
    otherIdx.map((i) => current[i] ?? 0),
  );
  const out = current.slice();
  out[index] = next;
  otherIdx.forEach((i, k) => {
    out[i] = parts[k] ?? 0;
  });
  return out;
}
