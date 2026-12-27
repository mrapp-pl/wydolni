// „Po starcie”: porównanie przebiegu startu z planem tempa — połówki, punkt załamania, odchylenie co 5 km.
// Czyste funkcje z @wydolni/core; teksty z szablonów (bez AI). Wiersze ze Stravy są odrzucane (licencja).

import type { Split } from "./activity-analysis";
import { courseCorrection, type CalibrationEntry } from "./predict";
import type { PacingPlan } from "./race-plan";
import { formatDuration, formatPace } from "./time";
import { round2 } from "./round";

/** Połówki różniące się o mniej niż tyle (% pierwszej połowy) uznajemy za równe. */
export const EVEN_HALVES_PCT = 1;
/** Km wolniejszy od mediany o więcej niż tyle % (i tak do mety) = punkt załamania. */
export const BREAKPOINT_SLOWDOWN_PCT = 8;
/** Najmniejsza liczba pełnych km od załamania do mety. */
export const BREAKPOINT_MIN_KM = 2;
/** Rozbieżność dystansu aktywności i planu (%), powyżej której to nie ten start. */
export const MAX_DISTANCE_MISMATCH_PCT = 3;

export interface ReviewCheckpoint {
  km: number;
  actualS: number;
  plannedS: number;
  /** + = wolniej niż plan */
  deviationS: number;
}

/** Co widać w samym przebiegu, bez planu: połówki i punkt załamania. */
export interface RaceFacts {
  /** 1. i 2. połowa dystansu, s */
  halves: { firstS: number; secondS: number; diffS: number; kind: "negative" | "even" | "positive" };
  /** pierwszy km załamania (numer splitu) albo null */
  breakpointKm: number | null;
  actualS: number;
  /** 1–2 zdania po polsku (w `RaceReview` 2–3, z planem) */
  summary: string[];
}

export interface RaceReview extends RaceFacts {
  checkpoints: ReviewCheckpoint[];
  /** gotowe wejście do `calibratePredictions` */
  calibrationEntry: CalibrationEntry;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Punkty (dystans m, czas s narastająco) z splitów: [0,0] i koniec każdego splitu. */
function cumulativeFromSplits(splits: readonly Split[]): { m: number; s: number }[] {
  const pts = [{ m: 0, s: 0 }];
  for (const sp of splits) {
    const prev = pts[pts.length - 1]!;
    pts.push({ m: prev.m + sp.distanceM, s: prev.s + sp.durationS });
  }
  return pts;
}

function interpolateAt(points: readonly { m: number; s: number }[], m: number): number {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    if (m <= b.m + 1e-9) return b.m === a.m ? b.s : a.s + ((b.s - a.s) * (m - a.m)) / (b.m - a.m);
  }
  return points[points.length - 1]!.s;
}

/** Czy to przebieg tego startu: są poprawne splity spoza Stravy, a dystans różni się od `distanceKm` o najwyżej 3%. */
function usableSplits(splits: readonly Split[], distanceKm: number, source: string | null | undefined): boolean {
  if (source === "strava" || splits.length === 0 || !(distanceKm > 0)) return false;
  if (splits.some((s) => !(s.distanceM > 0) || !(s.durationS > 0))) return false;
  const totalKm = splits.reduce((sum, s) => sum + s.distanceM, 0) / 1000;
  return Math.abs(totalKm - distanceKm) / distanceKm <= MAX_DISTANCE_MISMATCH_PCT / 100;
}

/**
 * Same fakty z przebiegu startu — dla startu bez czasu docelowego, gdy nie ma planu do porównania.
 * null w tych samych przypadkach co `raceReview` (Strava, brak splitów, inny dystans).
 */
export function raceFacts(input: { splits: readonly Split[]; distanceKm: number; source?: string | null }): RaceFacts | null {
  const { splits } = input;
  if (!usableSplits(splits, input.distanceKm, input.source)) return null;

  const pts = cumulativeFromSplits(splits);
  const { m: totalM, s: actualS } = pts[pts.length - 1]!;

  // połówki
  const firstS = interpolateAt(pts, totalM / 2);
  const secondS = actualS - firstS;
  const diffS = secondS - firstS;
  const kind = Math.abs(diffS) <= (firstS * EVEN_HALVES_PCT) / 100 ? "even" : diffS < 0 ? "negative" : "positive";

  // punkt załamania: pierwszy pełny km > 8% wolniejszy od mediany i tak do mety
  const full = splits.filter((s) => !s.partial);
  let breakpointKm: number | null = null;
  if (full.length >= BREAKPOINT_MIN_KM + 1) {
    const limit = median(full.map((s) => s.paceSPerKm)) * (1 + BREAKPOINT_SLOWDOWN_PCT / 100);
    for (let i = 0; i <= full.length - BREAKPOINT_MIN_KM; i++) {
      if (full.slice(i).every((s) => s.paceSPerKm > limit)) {
        breakpointKm = full[i]!.index;
        break;
      }
    }
  }

  const summary: string[] = [];
  if (kind === "even") summary.push(`Połówki wyszły prawie równo (różnica ${formatDuration(Math.abs(diffS))}).`);
  else if (kind === "negative") summary.push(`Druga połowa była szybsza o ${formatDuration(Math.abs(diffS))} — negatywny split.`);
  else summary.push(`Druga połowa była wolniejsza o ${formatDuration(diffS)} od pierwszej.`);
  if (breakpointKm !== null) {
    summary.push(`Tempo załamało się od ${breakpointKm}. km — następnym razem spróbuj zacząć nieco spokojniej.`);
  }
  return { halves: { firstS, secondS, diffS, kind }, breakpointKm, actualS, summary };
}

/**
 * Raport po starcie. `splits` — splity z `activity-analysis` (km po km), `plan` — plan tempa z `pacingPlan`.
 * `profile` (przewyższenie trasy) koryguje plan bez profilu o koszt terenu rozłożony równo na dystans.
 * null: aktywność ze Stravy (`source === "strava"`), brak splitów, zły plan albo dystans różny od planu o > 3%.
 */
export function raceReview(input: {
  splits: readonly Split[];
  plan: PacingPlan;
  source?: string | null;
  profile?: { elevationGainM: number; elevationLossM?: number };
}): RaceReview | null {
  const { splits, plan } = input;
  const planKm = plan.rows.reduce((sum, r) => sum + r.segmentKm, 0);
  const facts = raceFacts({ splits, distanceKm: planKm, source: input.source });
  if (!facts) return null;
  const { actualS, breakpointKm } = facts;
  const pts = cumulativeFromSplits(splits);
  const totalM = pts[pts.length - 1]!.m;

  // odchylenie od planu co 5 km (plan bez profilu + korekta terenu proporcjonalnie do dystansu)
  const planPts = [{ m: 0, s: 0 }, ...plan.rows.map((r, i, all) => {
    const m = all.slice(0, i + 1).reduce((sum, x) => sum + x.segmentKm, 0) * 1000;
    return { m, s: r.cumulativeS };
  })];
  const courseS =
    input.profile && !plan.byEffort && plan.paceSecPerKm > 0
      ? courseCorrection({ ...input.profile, paceSecPerKm: plan.paceSecPerKm })
      : 0;
  const plannedAt = (m: number) => interpolateAt(planPts, m) + (courseS * m) / (planKm * 1000);
  const markers: number[] = [];
  for (let km = 5; km < totalM / 1000 - 0.5; km += 5) markers.push(km);
  markers.push(totalM / 1000);
  const checkpoints = markers.map((km) => {
    const a = interpolateAt(pts, km * 1000);
    const p = plannedAt(km * 1000);
    return { km: round2(km), actualS: a, plannedS: p, deviationS: a - p };
  });
  const finalDev = checkpoints[checkpoints.length - 1]!.deviationS;

  // opis: fakty z przebiegu + odniesienie do planu
  const summary = [...facts.summary];
  if (breakpointKm === null && Math.abs(finalDev) <= 1) {
    summary.push(`Meta zgodnie z planem (tempo planu: ${formatPace(plan.paceSecPerKm)}/km).`);
  }
  if (Math.abs(finalDev) > 1) {
    summary.push(`Na mecie ${formatDuration(Math.abs(finalDev))} ${finalDev > 0 ? "wolniej" : "szybciej"} niż w planie.`);
  }

  return {
    ...facts,
    checkpoints,
    summary: summary.slice(0, 3),
    calibrationEntry: { predicted: { fast: plan.targetS, slow: plan.targetS }, actualSeconds: actualS },
  };
}
