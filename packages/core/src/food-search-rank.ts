// Food search (#2164): foods the user logs often come first among equally good text matches. Pure and deterministic;
// the usage counts come from the user's own meals (no network). A frequent food never jumps above a better match.

import { normalizeSearchText } from "./search-text";

/** Window and threshold for "often logged" (the "Często" label). */
export const FREQUENT_FOOD = { days: 60, minUses: 3 } as const;

/** Text-match tier of a result: 0 exact name, 1 name starts with the query, 2 a word starts with it, 3 anything else. */
export function matchTier(food: { name: string; brand?: string | null }, query: string): number {
  const q = normalizeSearchText(query);
  const name = normalizeSearchText(food.name);
  if (q === "") return 3;
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  if (name.split(" ").some((w) => w.startsWith(q))) return 2;
  return 3;
}

/**
 * Results ordered by text-match tier, then by how often the user logged them (`usage`: food id → count), then by the
 * incoming order. With no usage for any result the incoming order is returned unchanged.
 */
export function rankFoodResults<T extends { id: string; name: string; brand?: string | null }>(
  results: readonly T[],
  usage: ReadonlyMap<string, number>,
  query: string,
): T[] {
  const uses = (f: T) => usage.get(f.id) ?? 0;
  if (!results.some((f) => uses(f) > 0)) return [...results];
  return results
    .map((food, index) => ({ food, index, tier: matchTier(food, query), uses: uses(food) }))
    .sort((a, b) => a.tier - b.tier || b.uses - a.uses || a.index - b.index)
    .map((r) => r.food);
}

/** True when the food was logged at least `FREQUENT_FOOD.minUses` times in the window (shows the "Często" label). */
export function isFrequentFood(id: string, usage: ReadonlyMap<string, number>): boolean {
  return (usage.get(id) ?? 0) >= FREQUENT_FOOD.minUses;
}

/** Usage counts (food id → number of logged meals) from meals within the window ending on `day`. */
export function foodUsageCounts(meals: readonly { day: string; food_id: string | null }[], from: string, day: string): Map<string, number> {
  const out = new Map<string, number>();
  for (const m of meals) {
    if (!m.food_id || m.day < from || m.day > day) continue;
    out.set(m.food_id, (out.get(m.food_id) ?? 0) + 1);
  }
  return out;
}
