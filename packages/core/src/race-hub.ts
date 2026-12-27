// „Mój start”: zestawienie wokół jednego startu — blok treningowy z planu, aktywność z dnia startu
// z dziennika (dopasowanie) i jej splity porównane z planem tempa.

import { addDays, daysBetween } from "./calendar";
import type { Split } from "./activity-analysis";
import { type CourseProfile, type CourseSegment, courseSegments, profileFromPoints, scaleProfile } from "./course";
import { type FuelPlan, type FuelProduct, defaultAidStations, fuelPlan } from "./fueling";
import type { CalibrationEntry, TimeRange } from "./predict";
import { raceDayPlan, type RaceDayItem } from "./race-day";
import { type PacingPlan, type PacingRow, type RaceBasis, type RacePredictionResult, pacingPlan, racePrediction } from "./race-plan";
import { round1 } from "./round";

export interface ActivityCandidate {
  id: string;
  local_date: string;
  sport: string;
  distance_m: number | null;
  duration_s: number | null;
}

const RUN_SPORTS = new Set(["run", "trail_run", "treadmill"]);

/** Tolerancja dystansu aktywności względem dystansu startu (zegarek mierzy zwykle 1–3% więcej). */
export const MATCH_DISTANCE_TOLERANCE = 0.15;

/**
 * Aktywność z dnia startu: bieg o dystansie najbliższym dystansowi startu (±15%).
 * Rozgrzewka i schłodzenie zapisane osobno nie zostaną wybrane — są za krótkie.
 */
export function matchRaceActivity<T extends ActivityCandidate>(activities: readonly T[], raceDate: string, distanceKm: number): T | null {
  const target = distanceKm * 1000;
  let best: T | null = null;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const a of activities) {
    if (a.local_date !== raceDate || !RUN_SPORTS.has(a.sport) || !a.distance_m) continue;
    const diff = Math.abs(a.distance_m - target) / target;
    if (diff <= MATCH_DISTANCE_TOLERANCE && diff < bestDiff) {
      best = a;
      bestDiff = diff;
    }
  }
  return best;
}

export interface SplitVsPlan {
  km: number;
  actualPace: number;
  plannedPace: number | null;
  /** różnica tempa (s/km): dodatnia = wolniej od planu */
  deltaPace: number | null;
  actualCumulativeS: number;
  plannedCumulativeS: number | null;
  /** strata/zysk narastająco względem planu (s) */
  deltaCumulativeS: number | null;
  avgHr: number | null;
}

/** Splity km po km z dziennika obok planu tempa (ten sam numer km). */
export function splitsVsPlan(actual: readonly Split[], plan: readonly PacingRow[] | null): SplitVsPlan[] {
  let cumulative = 0;
  let distance = 0;
  return actual.map((s, i) => {
    cumulative += s.durationS;
    distance += s.distanceM;
    const row = plan?.[i];
    const plannedPace = row ? row.paceSecPerKm : null;
    return {
      km: Math.round(distance / 100) / 10,
      actualPace: s.paceSPerKm,
      plannedPace,
      deltaPace: plannedPace === null ? null : s.paceSPerKm - plannedPace,
      actualCumulativeS: cumulative,
      plannedCumulativeS: row ? row.cumulativeS : null,
      deltaCumulativeS: row ? cumulative - row.cumulativeS : null,
      avgHr: s.avgHr,
    };
  });
}

/** Gdzie realnie stracono czas: odcinki wolniejsze od planu o ≥ `minLossS` (malejąco). */
export function biggestLosses(rows: readonly SplitVsPlan[], minLossS = 5): SplitVsPlan[] {
  return rows.filter((r) => r.deltaPace !== null && r.deltaPace >= minLossS).sort((a, b) => b.deltaPace! - a.deltaPace!);
}

export interface BlockDay {
  day: string;
  /** status dnia planu (plan_days.status) */
  status: "planned" | "done" | "changed" | "skipped";
  planned_distance_m: number | null;
  race_id: string | null;
}

export interface RaceBlockSummary {
  from: string;
  to: string;
  weeks: number;
  days: number;
  plannedKm: number;
  /** dni, które już minęły, oznaczone jako zrobione lub zmienione albo z biegiem w dzienniku */
  doneDays: number;
  pastDays: number;
  /** wykonane km z dziennika w okresie bloku */
  executedKm: number;
  /** najbliższe dni planu od dziś (bez startu) */
  next: BlockDay[];
}

/** Domyślne okno bloku wstecz od startu (tygodnie) — dla dni, które już minęły. */
export const RACE_BLOCK_WEEKS = 16;

/**
 * Najwcześniejszy dzień bloku pod start: `maxWeeks` tygodni przed startem, ale nigdy później niż dziś —
 * generator układa blok od najbliższego poniedziałku do startu (np. 20 tyg. pod półmaraton), więc
 * przyszłe dni planu zawsze należą do bloku, a ucinamy tylko przeszłość.
 */
export function raceBlockStart(raceDate: string, today: string, maxWeeks = RACE_BLOCK_WEEKS): string {
  const earliest = addDays(raceDate, -7 * maxWeeks);
  return today < earliest ? today : earliest;
}

/**
 * Blok pod start: dni planu od poprzedniego startu A/B (albo `raceBlockStart`) do dnia przed startem.
 * Null, gdy w tym okresie nie ma planu.
 */
export function raceBlockSummary(input: {
  raceDate: string;
  today: string;
  days: readonly BlockDay[];
  /** biegi z dziennika zsumowane po dniu; liczą się tylko te z okresu bloku */
  executed?: readonly { date: string; distanceKm: number }[];
  previousRaceDate?: string | null;
  maxWeeks?: number;
}): RaceBlockSummary | null {
  const earliest = raceBlockStart(input.raceDate, input.today, input.maxWeeks);
  const from = input.previousRaceDate && input.previousRaceDate > earliest ? addDays(input.previousRaceDate, 1) : earliest;
  const to = addDays(input.raceDate, -1);
  const days = input.days.filter((d) => d.day >= from && d.day <= to).sort((a, b) => a.day.localeCompare(b.day));
  if (days.length === 0) return null;
  const first = days[0]!.day;
  const past = days.filter((d) => d.day < input.today);
  const executed = (input.executed ?? []).filter((e) => e.date >= first && e.date <= to);
  const logged = new Set(executed.map((e) => e.date));
  return {
    from: first,
    to,
    weeks: Math.ceil((daysBetween(first, input.raceDate) + 1) / 7),
    days: days.length,
    plannedKm: Math.round(days.reduce((s, d) => s + (d.planned_distance_m ?? 0), 0) / 100) / 10,
    doneDays: past.filter((d) => d.status === "done" || d.status === "changed" || logged.has(d.day)).length,
    pastDays: past.length,
    executedKm: round1(executed.reduce((s, e) => s + e.distanceKm, 0)),
    next: days.filter((d) => d.day >= input.today && d.race_id === null).slice(0, 3),
  };
}

// --- strategia startu: prognoza → plan tempa → fueling → plan dnia ------------------------------

export interface RaceFuelChoice {
  productIds: readonly string[];
  carbsPerHourG?: number;
  caffeine?: boolean;
  caffeineMgPerKg?: number;
  coffeeMg?: number;
  aidStationsKm?: readonly number[];
}

export interface RaceStrategyInput {
  distanceKm: number;
  /** wynik bazowy z profilu (null = brak prognozy z profilu) */
  basis: RaceBasis | null;
  history?: CalibrationEntry[];
  /** przewyższenie wpisane ręcznie (gdy nie ma profilu trasy) */
  elevationGainM?: number;
  /** profil trasy zapisany przy starcie ([m, m]) */
  coursePoints?: readonly unknown[] | null;
  goalS?: number | null;
  /** prognoza zapisana przed startem — po starcie pokazujemy ją (to ją kalibrujemy) */
  storedPrediction?: TimeRange | null;
  finished?: boolean;
  hrmax?: number | null;
  startTime?: string | null;
  fuel?: RaceFuelChoice | null;
  /** wszystkie dostępne produkty (domyślne + własne) */
  products: readonly FuelProduct[];
  weightKg?: number | null;
}

export interface RaceStrategy {
  prediction: RacePredictionResult | null;
  /** przedział, który pokazujemy (bieżący przed startem, zapisany po starcie) */
  range: TimeRange | null;
  /** czas, na który liczymy plan tempa: środek przedziału, bez prognozy — cel */
  targetS: number | null;
  profile: CourseProfile | null;
  segments: CourseSegment[] | null;
  pacing: PacingPlan | null;
  aidStationsKm: number[];
  products: FuelProduct[];
  fuel: FuelPlan | null;
  day: RaceDayItem[] | null;
}

/** Profil trasy zapisany przy starcie, przeskalowany do dystansu oficjalnego (null bez profilu). */
export function raceCourse(coursePoints: readonly unknown[] | null | undefined, distanceKm: number): CourseProfile | null {
  const raw = coursePoints ? profileFromPoints(coursePoints) : null;
  return raw ? scaleProfile(raw, distanceKm) : null;
}

/**
 * Prognoza na start z korektą trasy: profil GPX ma pierwszeństwo przed ręcznym przewyższeniem.
 * Jedno miejsce dla listy startów, celów, eksportu i „Mój start” — wszędzie ta sama liczba.
 */
export function racePredictionFor(input: {
  basis: RaceBasis | null;
  distanceKm: number;
  history?: CalibrationEntry[];
  elevationGainM?: number;
  coursePoints?: readonly unknown[] | null;
  /** gdy profil jest już policzony (oszczędza drugie skalowanie) */
  profile?: CourseProfile | null;
}): RacePredictionResult | null {
  if (!input.basis) return null;
  const profile = input.profile !== undefined ? input.profile : raceCourse(input.coursePoints, input.distanceKm);
  return racePrediction({
    basis: input.basis,
    distanceKm: input.distanceKm,
    ...(input.history ? { history: input.history } : {}),
    ...(profile
      ? { elevationGainM: profile.gainM, elevationLossM: profile.lossM }
      : input.elevationGainM
        ? { elevationGainM: input.elevationGainM }
        : {}),
  });
}

/**
 * Wszystko, co „Mój start” liczy z danych startu, w jednym miejscu (web i mobile pokazują to samo):
 * profil trasy przeskalowany do dystansu oficjalnego, prognoza z korektą trasy (profil ma pierwszeństwo
 * przed ręcznym przewyższeniem), plan tempa na wysiłek, fueling na trasie i plan dnia startu.
 */
export function raceStrategy(input: RaceStrategyInput): RaceStrategy {
  const profile = raceCourse(input.coursePoints, input.distanceKm);
  const segments = profile ? courseSegments(profile) : null;
  const prediction = racePredictionFor({
    basis: input.basis,
    distanceKm: input.distanceKm,
    profile,
    ...(input.history ? { history: input.history } : {}),
    ...(input.elevationGainM ? { elevationGainM: input.elevationGainM } : {}),
  });
  const range = input.finished ? (input.storedPrediction ?? prediction?.range ?? null) : (prediction?.range ?? input.storedPrediction ?? null);
  const targetS = range ? (range.fast + range.slow) / 2 : input.goalS && input.goalS > 0 ? input.goalS : null;
  const pacing =
    targetS === null
      ? null
      : pacingPlan({
          distanceKm: input.distanceKm,
          targetS,
          ...(input.hrmax ? { hrmax: input.hrmax } : {}),
          ...(segments ? { segments } : {}),
        });
  const aidStationsKm = input.fuel?.aidStationsKm ? [...input.fuel.aidStationsKm] : defaultAidStations(input.distanceKm);
  const chosen = (input.fuel?.productIds ?? [])
    .map((id) => input.products.find((p) => p.id === id))
    .filter((p): p is FuelProduct => p !== undefined);
  const weight = input.weightKg && input.weightKg > 0 ? input.weightKg : undefined;
  const fuel =
    targetS === null
      ? null
      : fuelPlan({
          expectedS: targetS,
          distanceKm: input.distanceKm,
          products: chosen,
          ...(weight ? { weightKg: weight } : {}),
          ...(input.fuel?.carbsPerHourG !== undefined ? { carbsPerHourG: input.fuel.carbsPerHourG } : {}),
          caffeine: input.fuel?.caffeine ?? false,
          caffeineBeforeMg: input.fuel?.coffeeMg ?? 0,
          ...(input.fuel?.caffeineMgPerKg !== undefined ? { caffeineMgPerKg: input.fuel.caffeineMgPerKg } : {}),
          ...(pacing ? { pacing: pacing.rows } : {}),
          profile,
          aidStationsKm,
        });
  const day = input.startTime
    ? raceDayPlan({
        startTime: input.startTime,
        distanceKm: input.distanceKm,
        ...(targetS !== null ? { expectedS: targetS } : {}),
        ...(weight ? { weightKg: weight } : {}),
        coffeeCaffeineMg: input.fuel?.coffeeMg ?? 0,
      })
    : null;
  return { prediction, range, targetS, profile, segments, pacing, aidStationsKm, products: chosen, fuel, day };
}
