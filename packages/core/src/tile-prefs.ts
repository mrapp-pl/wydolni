// Które kafle celów na „Dziś” użytkownik chce widzieć — czysta logika, preferencja trzymana tylko na urządzeniu.
// Kafle planu (tydzień, start) zostają zawsze: to one niosą decyzję dnia. Domyślnie nic nie jest ukryte.

/** Klucze kafli, które wolno ukryć (kolejność = kolejność na liście w profilu). */
export const HIDEABLE_TILES = ["streak", "kcal", "weight", "sleep", "steps"] as const;
export type HideableTile = (typeof HIDEABLE_TILES)[number];

const isHideable = (value: unknown): value is HideableTile => typeof value === "string" && (HIDEABLE_TILES as readonly string[]).includes(value);

/** Czyści dane z zewnątrz (localStorage): tylko znane, ukrywalne klucze, bez powtórzeń, w stałej kolejności. Śmieci = nic nie ukryte. */
export function normalizeHiddenTiles(value: unknown): HideableTile[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter(isHideable));
  return HIDEABLE_TILES.filter((k) => picked.has(k));
}

/** Odczyt z surowego tekstu zapisanego w pamięci urządzenia; uszkodzony JSON albo brak wpisu = domyślnie (nic nie ukryte). */
export function parseHiddenTiles(raw: string | null | undefined): HideableTile[] {
  if (!raw) return [];
  try {
    return normalizeHiddenTiles(JSON.parse(raw));
  } catch {
    return [];
  }
}

/** Przełącza jeden kafel; zwraca nową listę w stałej kolejności. */
export function setTileHidden(current: readonly HideableTile[], key: HideableTile, hidden: boolean): HideableTile[] {
  const picked = new Set(current);
  if (hidden) picked.add(key);
  else picked.delete(key);
  return HIDEABLE_TILES.filter((k) => picked.has(k));
}

/** Zostawia kafle, których użytkownik nie ukrył. Nieznane klucze w preferencji są ignorowane; kafli spoza listy ukrywalnych nie da się ukryć. */
export function applyTilePrefs<T extends { key: string }>(tiles: readonly T[], hidden: readonly string[]): T[] {
  const off = new Set(normalizeHiddenTiles([...hidden]));
  return tiles.filter((tile) => !off.has(tile.key as HideableTile));
}
