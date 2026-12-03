// „Moje starty”: lista identyfikatorów startów z katalogu zapisana wyłącznie na urządzeniu (#598).
// Czyste funkcje: odczyt i zapis listy oraz wybór startów z katalogu. Bez danych osobowych — tylko publiczne id startów.

import type { CatalogRace } from "./race-catalog";

/** Najwięcej startów na liście (chroni przed rozrostem zapisu i zbyt długim plikiem .ics). */
export const SHORTLIST_MAX = 50;

const ID_PATTERN = /^[a-z0-9-]{1,80}$/;

/** Lista z zapisanego tekstu (JSON): tylko poprawne id, bez powtórzeń, maks. `SHORTLIST_MAX`. Zły tekst → pusta lista. */
export function parseShortlist(raw: string | null | undefined): string[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item === "string" && ID_PATTERN.test(item)) seen.add(item);
    if (seen.size >= SHORTLIST_MAX) break;
  }
  return [...seen];
}

export function serializeShortlist(ids: readonly string[]): string {
  return JSON.stringify(ids);
}

/** Dodaje start, gdy go nie ma, a usuwa, gdy jest. Zły id albo pełna lista (przy dodawaniu) → lista bez zmian. */
export function toggleShortlist(ids: readonly string[], id: string): string[] {
  if (!ID_PATTERN.test(id)) return [...ids];
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  if (ids.length >= SHORTLIST_MAX) return [...ids];
  return [...ids, id];
}

/** Starty z katalogu odpowiadające liście, od najbliższego terminu (przy tej samej dacie wg id). Nieznane id są pomijane. */
export function shortlistedRaces(races: readonly CatalogRace[], ids: readonly string[]): CatalogRace[] {
  const wanted = new Set(ids);
  return races.filter((r) => wanted.has(r.id)).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
