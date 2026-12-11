// Klasyfikacja wierszy importu (Apple Health / Health Connect / pliki) względem już zapisanych biegów:
// nowy, duplikat albo konflikt. Czysta logika — nic nie zapisuje; zapis dopiero po potwierdzeniu użytkownika.
// Progi te same co w `findLikelyDuplicates` (start w 5 min, dystans w 3 %), żeby podgląd i lista duplikatów mówiły to samo.
import { LIKELY_DUPLICATE_DISTANCE_RATIO, LIKELY_DUPLICATE_START_S } from "./activity-duplicates";
import { warsawLocalDate } from "./activity-model";
import { type ImportedWorkout } from "./health-import";

export interface KnownRun {
  id: string;
  startedAt: string;
  /** metry; null/undefined = nieznany */
  distanceM?: number | null;
}

export type ImportRowStatus = "new" | "duplicate" | "conflict";

export interface ClassifiedImportRow {
  externalId: string;
  status: ImportRowStatus;
  /** Id istniejącego biegu, z którym wiersz się pokrywa (duplikat lub konflikt). */
  matchId?: string;
}

export interface ImportClassification {
  rows: ClassifiedImportRow[];
  counts: Record<ImportRowStatus, number>;
  /** Jedno zdanie do podglądu przed zapisem (po polsku, bez porad). */
  summary: string;
}

const plural = (n: number, one: string, few: string, many: string): string => {
  const m10 = n % 10, m100 = n % 100;
  if (n === 1) return one;
  return m10 >= 2 && m10 <= 4 && !(m100 >= 12 && m100 <= 14) ? few : many;
};

/**
 * Duplikat: start w ciągu 5 min tego samego dnia (Europe/Warsaw) i dystans różny o mniej niż 3 %.
 * Konflikt: start w ciągu 5 min, ale dystans inny albo nieznany po którejś stronie (nie wiemy, czy to ten sam bieg).
 * Inaczej nowy. Przy kilku trafieniach wygrywa najbliższy start. Wiersze dopasowujące się tylko do siebie nawzajem
 * (dwa pliki tego samego treningu) nie są tu sprawdzane — to zadanie `findLikelyDuplicates`.
 */
export function classifyImportedWorkouts(
  incoming: readonly ImportedWorkout[],
  known: readonly KnownRun[],
): ImportClassification {
  const knownMs = known
    .map((k) => ({ k, ms: Date.parse(k.startedAt) }))
    .filter((x) => Number.isFinite(x.ms));
  const rows: ClassifiedImportRow[] = incoming.map((w) => {
    const ms = Date.parse(w.startIso);
    let best: { k: KnownRun; dt: number } | null = null;
    if (Number.isFinite(ms)) {
      for (const x of knownMs) {
        const dt = Math.abs(x.ms - ms) / 1000;
        if (dt > LIKELY_DUPLICATE_START_S) continue;
        if (warsawLocalDate(x.k.startedAt) !== w.day) continue;
        if (!best || dt < best.dt || (dt === best.dt && x.k.id < best.k.id)) best = { k: x.k, dt };
      }
    }
    if (!best) return { externalId: w.externalId, status: "new" as const };
    const da = w.distanceM, db = best.k.distanceM;
    const same =
      da != null && db != null && da > 0 && db > 0 &&
      Math.abs(da - db) / Math.max(da, db) < LIKELY_DUPLICATE_DISTANCE_RATIO;
    return { externalId: w.externalId, status: same ? ("duplicate" as const) : ("conflict" as const), matchId: best.k.id };
  });

  const counts: Record<ImportRowStatus, number> = { new: 0, duplicate: 0, conflict: 0 };
  for (const r of rows) counts[r.status]++;
  return { rows, counts, summary: summarizeImportClassification(counts) };
}

export function summarizeImportClassification(counts: Readonly<Record<ImportRowStatus, number>>): string {
  const total = counts.new + counts.duplicate + counts.conflict;
  if (total === 0) return "W pliku nie ma treningów do zaimportowania.";
  const parts = [`${counts.new} ${plural(counts.new, "nowy", "nowe", "nowych")}`];
  parts.push(`${counts.duplicate} ${plural(counts.duplicate, "duplikat", "duplikaty", "duplikatów")}`);
  parts.push(`${counts.conflict} ${plural(counts.conflict, "do sprawdzenia", "do sprawdzenia", "do sprawdzenia")}`);
  return `Znaleziono ${total} ${plural(total, "trening", "treningi", "treningów")}: ${parts.join(", ")}. Nic nie zapisujemy, dopóki nie potwierdzisz.`;
}

/** Wiersze do zapisu po potwierdzeniu: tylko nowe; duplikaty pomijamy, konflikty dopiero po wyborze użytkownika. */
export function importableExternalIds(c: ImportClassification, resolvedConflicts: ReadonlySet<string> = new Set()): string[] {
  return c.rows.filter((r) => r.status === "new" || (r.status === "conflict" && resolvedConflicts.has(r.externalId))).map((r) => r.externalId);
}
