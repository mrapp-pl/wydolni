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

// --- Kopia zapasowa „Moich startów” (plik JSON) -------------------------------------------------

/** Największy plik kopii, jaki przyjmujemy (znaki); lista 50 id mieści się w ułamku tego. */
export const SHORTLIST_FILE_MAX_CHARS = 20_000;
const FILE_APP = "wydolni";
const FILE_KIND = "my-races";
const FILE_VERSION = 1;

/** Tekst pliku kopii: wersjonowany JSON zawierający wyłącznie id zapisanych startów. */
export function shortlistToFile(ids: readonly string[]): string {
  return JSON.stringify({ app: FILE_APP, kind: FILE_KIND, version: FILE_VERSION, races: parseShortlist(serializeShortlist(ids)) }, null, 2);
}

export type ShortlistImport =
  | { ok: true; ids: string[]; added: number }
  | { ok: false; reason: "too-large" | "invalid" | "empty" };

/**
 * Wczytanie pliku kopii i scalenie z bieżącą listą (po id, bez powtórzeń, maks. `SHORTLIST_MAX`; bieżące na początku).
 * Zły, zbyt duży albo pusty plik → błąd i brak zmian (wywołujący nie zapisuje nic).
 */
export function shortlistFromFile(text: string, current: readonly string[]): ShortlistImport {
  if (text.length > SHORTLIST_FILE_MAX_CHARS) return { ok: false, reason: "too-large" };
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, reason: "invalid" };
  const file = value as Record<string, unknown>;
  if (file.app !== FILE_APP || file.kind !== FILE_KIND || file.version !== FILE_VERSION || !Array.isArray(file.races)) {
    return { ok: false, reason: "invalid" };
  }
  const incoming = parseShortlist(JSON.stringify(file.races));
  if (incoming.length === 0) return { ok: false, reason: "empty" };
  const merged = [...current];
  let added = 0;
  for (const id of incoming) {
    if (merged.length >= SHORTLIST_MAX) break;
    if (!merged.includes(id)) {
      merged.push(id);
      added += 1;
    }
  }
  return { ok: true, ids: merged, added };
}
