// Ciężka siłownia dzień przed akcentem biegowym (#2102): częsta, łatwa do uniknięcia kolizja w tygodniu.
// Czyste funkcje: dzień sesji siłowej z zapisu serii, „ciężka” = dość serii zrobionych blisko odmowy (RIR),
// akcent biegowy = wspólna definicja `isLongOrHardSession`. Wynik idzie do obserwacji tygodnia (sugestia, nie diagnoza).

import { warsawLocalDate } from "./activity-model";
import { addDays } from "./calendar";
import { dayRange } from "./local-day";
import { isLongOrHardSession } from "./recovery-meal";

export const STRENGTH_KEY_RUN_RULES = {
  /** zrobionych serii roboczych blisko odmowy w jednym dniu, od których sesja jest „ciężka” */
  heavyMinSets: 8,
  /** seria robocza blisko odmowy: zapisany RIR ≤ tej wartości (brak RIR = nie wiemy, nie liczymy) */
  heavyMaxRir: 2,
  /** dni wstecz (z dzisiejszym) sprawdzane pod kątem kolizji */
  windowDays: 7,
  /** kolizji w oknie, od których pokazujemy obserwację (jedna to przypadek) */
  minClashes: 2,
} as const;

export interface StrengthSetLike {
  done: boolean;
  rir: number | null;
}

/** Czy zestaw zrobionych serii jednego dnia to ciężka sesja. Serie bez RIR nie liczą się do „ciężkich”. */
export function isHeavyStrengthSession(sets: readonly StrengthSetLike[]): boolean {
  const R = STRENGTH_KEY_RUN_RULES;
  const hard = sets.filter((s) => s.done && typeof s.rir === "number" && Number.isFinite(s.rir) && s.rir >= 0 && s.rir <= R.heavyMaxRir);
  return hard.length >= R.heavyMinSets;
}

export interface StrengthLogLike {
  /** chwila zapisu (ISO) — dzień liczony lokalnie w Europe/Warsaw */
  loggedAt: string;
  sets: readonly StrengthSetLike[];
  /** RIR z planu: seria odhaczona „jak w planie” ma `rir: null` i znaczy właśnie ten RIR */
  plannedRir?: number | null;
}

export interface StrengthDay {
  date: string;
  heavy: boolean;
}

/**
 * Dni z zapisem siłowni (lokalnie) i czy były ciężkie — serie z wszystkich ćwiczeń dnia razem.
 * Seria bez własnego RIR (odhaczona „jak w planie”) bierze RIR z planu; bez RIR w planie i w serii nie jest „ciężka”.
 */
export function strengthDaysFromLogs(logs: readonly StrengthLogLike[]): StrengthDay[] {
  const byDay = new Map<string, StrengthSetLike[]>();
  for (const log of logs) {
    if (!log.sets.some((s) => s.done)) continue;
    const day = warsawLocalDate(log.loggedAt);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const sets = log.sets.map((s) => (s.rir === null && typeof log.plannedRir === "number" ? { ...s, rir: log.plannedRir } : s));
    byDay.set(day, [...(byDay.get(day) ?? []), ...sets]);
  }
  return [...byDay.entries()]
    .map(([date, sets]) => ({ date, heavy: isHeavyStrengthSession(sets) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface KeyRunCandidate {
  date: string;
  durationMin: number;
  distanceKm?: number | null;
  rpe?: number | null;
}

/**
 * Ile razy w ostatnich `windowDays` dniach (kończąc na `today`) ciężka siłownia wypadła dzień przed akcentem biegowym.
 * Liczy się dzień biegu w oknie; siłownia tego samego dnia albo dzień po biegu się nie liczy.
 */
export function strengthBeforeKeyRun(
  strengthDays: readonly StrengthDay[],
  runs: readonly KeyRunCandidate[],
  today: string,
  windowDays: number = STRENGTH_KEY_RUN_RULES.windowDays,
): number {
  const window = new Set(dayRange(today, windowDays));
  const heavy = new Set(strengthDays.filter((d) => d.heavy).map((d) => d.date));
  const keyRunDays = new Set(
    runs
      .filter((r) => window.has(r.date) && isLongOrHardSession({ startMin: 0, durationMin: r.durationMin, distanceKm: r.distanceKm, rpe: r.rpe }))
      .map((r) => r.date),
  );
  let clashes = 0;
  for (const day of keyRunDays) if (heavy.has(addDays(day, -1))) clashes++;
  return clashes;
}

export interface PlannedItemLike {
  prescription: { optional: boolean };
}

/**
 * Czy zaplanowana sesja jest ciężka: te same progi co dla zapisu (≥ 8 serii z planowanym RIR ≤ 2), liczone z planu
 * (`plannedSets`, strona = osobna seria jak w zapisie). Ćwiczenia „tylko jeśli starczy czasu” się nie liczą.
 */
export function isHeavyPlannedSession<T extends PlannedItemLike>(items: readonly T[], plannedSetsOf: (item: T) => readonly { rir: number | null }[]): boolean {
  const sets = items.filter((i) => !i.prescription.optional).flatMap((i) => plannedSetsOf(i).map((s) => ({ done: true, rir: s.rir })));
  return isHeavyStrengthSession(sets);
}

/**
 * Podpowiedź przy dzisiejszym treningu siłowym (#2115): gotowość „spokojniej” albo „odpoczynek” i ciężka sesja w planie.
 * Werdykt już wymaga kilku sygnałów (readiness.ts), więc tu nie ma pojedynczego sygnału. Plan się nie zmienia.
 */
export function strengthReadinessHint(verdict: "easy" | "normal" | "rest" | null | undefined, heavyPlanned: boolean): "easier" | null {
  return heavyPlanned && (verdict === "easy" || verdict === "rest") ? "easier" : null;
}
