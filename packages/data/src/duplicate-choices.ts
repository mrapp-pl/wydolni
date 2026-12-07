// "Keep both" choices for likely duplicate runs (phone journal). The pairs are detected in core
// (`findLikelyDuplicates`, `duplicatePairKey`); this file only remembers which pair keys the user dismissed.

import type { KeyValueStore } from "./store";

export const DUPLICATE_KEPT_BOTH_KEY = "wydolni:dup-kept-both";

/** Pair keys the user chose to keep both of. A missing or damaged value means "none". */
export async function loadKeptBothPairs(store: Pick<KeyValueStore, "getItem">): Promise<ReadonlySet<string>> {
  try {
    const raw = await store.getItem(DUPLICATE_KEPT_BOTH_KEY);
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : []);
  } catch {
    return new Set();
  }
}

/** Remembers the pair so it is not offered again. A storage failure only means it is offered again next time. */
export async function rememberKeptBothPair(store: Pick<KeyValueStore, "getItem" | "setItem">, pairKey: string): Promise<void> {
  try {
    const kept = await loadKeptBothPairs(store);
    if (kept.has(pairKey)) return;
    await store.setItem(DUPLICATE_KEPT_BOTH_KEY, JSON.stringify([...kept, pairKey]));
  } catch {
    // not stored: the pair is shown again on the next visit
  }
}
