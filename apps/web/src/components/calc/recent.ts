// "Recently used" calculators: ids only, kept in this browser (localStorage), never sent anywhere.
export const RECENT_KEY = "wydolni.calc.recent";
export const RECENT_MAX = 4;

/** Pure: move `id` to the front, drop duplicates and unknown ids, cap the length. */
export function pushRecent(current: readonly string[], id: string, known: ReadonlySet<string>): string[] {
  if (!known.has(id)) return current.filter((x) => known.has(x)).slice(0, RECENT_MAX);
  return [id, ...current.filter((x) => x !== id && known.has(x))].slice(0, RECENT_MAX);
}

export function parseRecent(raw: string | null, known: ReadonlySet<string>): string[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((x): x is string => typeof x === "string" && known.has(x)).slice(0, RECENT_MAX);
  } catch {
    return [];
  }
}
