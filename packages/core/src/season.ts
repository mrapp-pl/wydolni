// Plan sezonu A/B/C (#661): kilka startów w jednym kalendarzu. Start A = pełny taper (80/60/40%) i dwa lżejsze
// tygodnie po nim; B = mini-taper (tydzień startu 70%, tydzień przed 90%) i jeden lżejszy tydzień po; C = „trening
// w tle” (tydzień startu 90%). Gdy tygodnie nakładają się, obowiązuje łagodniejszy (mniejszy) mnożnik.
// Czysta logika, bez AI i danych osobowych: zwraca mnożniki objętości tygodnia i kod powodu dla zdania „zmieniliśmy X, bo Y”.

import { addDays, daysBetween, isIsoDate, startOfWeek } from "./calendar";
import { TAPER_SHARES } from "./taper";

export type RacePriority = "A" | "B" | "C";

export interface SeasonRace {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  priority: RacePriority;
}

export type SeasonReason = "taperA" | "raceWeekA" | "recoveryA" | "taperB" | "raceWeekB" | "recoveryB" | "raceWeekC";

export interface SeasonWeek {
  /** poniedziałek tygodnia, YYYY-MM-DD */
  weekStart: string;
  /** mnożnik objętości planowej tego tygodnia (1 = bez zmian) */
  factor: number;
  reason: SeasonReason;
  /** start, który spowodował zmianę */
  raceId: string;
}

export interface SeasonWarning {
  code: "closeA";
  raceIds: [string, string];
}

/** Minimalny odstęp (w tygodniach) między dwoma startami A; krótszy dostaje ostrzeżenie. */
export const MIN_WEEKS_BETWEEN_A = 8;

interface Step {
  offsetWeeks: number;
  factor: number;
  reason: SeasonReason;
}

// offsetWeeks: ujemne = przed tygodniem startu, 0 = tydzień startu, dodatnie = po starcie
const STEPS: Record<RacePriority, readonly Step[]> = {
  A: [
    { offsetWeeks: -2, factor: TAPER_SHARES[0], reason: "taperA" },
    { offsetWeeks: -1, factor: TAPER_SHARES[1], reason: "taperA" },
    { offsetWeeks: 0, factor: TAPER_SHARES[2], reason: "raceWeekA" },
    { offsetWeeks: 1, factor: 0.5, reason: "recoveryA" },
    { offsetWeeks: 2, factor: 0.75, reason: "recoveryA" },
  ],
  B: [
    { offsetWeeks: -1, factor: 0.9, reason: "taperB" },
    { offsetWeeks: 0, factor: 0.7, reason: "raceWeekB" },
    { offsetWeeks: 1, factor: 0.8, reason: "recoveryB" },
  ],
  C: [{ offsetWeeks: 0, factor: 0.9, reason: "raceWeekC" }],
};

/** Tygodnie z korektą objętości wynikającą ze startów (tylko tygodnie z mnożnikiem < 1), od najwcześniejszego. */
export function seasonLoad(races: readonly SeasonRace[]): SeasonWeek[] {
  const byWeek = new Map<string, SeasonWeek>();
  for (const race of races) {
    if (!isIsoDate(race.date)) continue;
    const raceWeek = startOfWeek(race.date);
    for (const step of STEPS[race.priority]) {
      const weekStart = addDays(raceWeek, step.offsetWeeks * 7);
      const current = byWeek.get(weekStart);
      if (!current || step.factor < current.factor) byWeek.set(weekStart, { weekStart, factor: step.factor, reason: step.reason, raceId: race.id });
    }
  }
  return [...byWeek.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart));
}

/** Ostrzeżenia: dwa starty A bliżej niż `MIN_WEEKS_BETWEEN_A` tygodni (kolejne pary po dacie). */
export function seasonWarnings(races: readonly SeasonRace[]): SeasonWarning[] {
  const a = races.filter((r) => r.priority === "A").sort((x, y) => x.date.localeCompare(y.date));
  const out: SeasonWarning[] = [];
  for (let i = 1; i < a.length; i++) {
    const prev = a[i - 1]!;
    const next = a[i]!;
    if (daysBetween(prev.date, next.date) < MIN_WEEKS_BETWEEN_A * 7) out.push({ code: "closeA", raceIds: [prev.id, next.id] });
  }
  return out;
}

export interface SeasonCardData {
  weeks: SeasonWeek[];
  warnings: SeasonWarning[];
}

/**
 * Dane karty „Plan sezonu” (web i telefon): tygodnie z korektą od poniedziałku bieżącego tygodnia oraz ostrzeżenia.
 * `null`, gdy kartę trzeba ukryć: mniej niż dwa przyszłe starty albo nic do pokazania.
 */
export function seasonCardData(races: readonly SeasonRace[], today: string): SeasonCardData | null {
  if (races.length < 2) return null;
  const monday = startOfWeek(today);
  const weeks = seasonLoad(races).filter((w) => w.weekStart >= monday);
  const warnings = seasonWarnings(races);
  if (weeks.length === 0 && warnings.length === 0) return null;
  return { weeks, warnings };
}
