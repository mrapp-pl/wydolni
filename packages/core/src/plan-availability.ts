// „Plan B na tydzień”: gdy w tym tygodniu masz czas tylko na 1, 2 albo 3 treningi, zostawiamy
// najważniejsze jednostki tygodnia i niczego nie nadrabiamy (żadnych dodatkowych kilometrów).
//
// Zasady:
// - start (kind = "race") zostaje zawsze i liczy się do limitu;
// - ważność: akcent (quality) > długi bieg > pozostałe biegi; wśród równych — więcej kilometrów;
// - nigdy dwóch „trudnych” jednostek (akcent albo długi bieg) w kolejne dni, jeśli da się tego uniknąć;
// - jednostki nieznane w katalogu (np. marszobieg) traktujemy jak spokojny bieg.

import { getUnit } from "./catalog";
import { daysBetween } from "./calendar";
import type { StoredPlanDay } from "./plan-week";

export type AvailableSessions = 1 | 2 | 3;

export interface WeekAvailabilityResult {
  /** dni, które zostają (w kolejności dat) */
  kept: StoredPlanDay[];
  /** dni pominięte w tym tygodniu (bez nadrabiania) */
  dropped: StoredPlanDay[];
}

function isHardDay(d: StoredPlanDay): boolean {
  if (d.kind === "race") return true;
  const unit = d.unit ? getUnit(d.unit) : undefined;
  return Boolean(unit?.quality || unit?.long);
}

function weight(d: StoredPlanDay): number {
  if (d.kind === "race") return 3;
  const unit = d.unit ? getUnit(d.unit) : undefined;
  if (unit?.quality) return 2;
  if (unit?.long) return 1;
  return 0;
}

/**
 * Wybiera, które dni tygodnia zostają przy `availableSessions` treningach.
 * Zwraca wszystkie, gdy tydzień ma tyle dni lub mniej. Nie zmienia dni ani nie dodaje nowych.
 */
export function weekWithAvailableSessions(
  week: StoredPlanDay[],
  availableSessions: AvailableSessions,
): WeekAvailabilityResult {
  const sorted = [...week].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length <= availableSessions) return { kept: sorted, dropped: [] };

  const ranked = [...sorted].sort(
    (a, b) => weight(b) - weight(a) || b.distanceKm - a.distanceKm || a.date.localeCompare(b.date),
  );
  // starty zawsze zostają, nawet ponad limit
  const kept: StoredPlanDay[] = ranked.filter((d) => d.kind === "race");
  const touchesHard = (d: StoredPlanDay) =>
    isHardDay(d) && kept.some((k) => isHardDay(k) && Math.abs(daysBetween(k.date, d.date)) === 1);

  for (const pass of [0, 1]) {
    for (const d of ranked) {
      if (kept.length >= availableSessions) break;
      if (kept.includes(d)) continue;
      if (pass === 0 && touchesHard(d)) continue;
      kept.push(d);
    }
  }
  const keptSet = new Set(kept);
  return {
    kept: sorted.filter((d) => keptSet.has(d)),
    dropped: sorted.filter((d) => !keptSet.has(d)),
  };
}
