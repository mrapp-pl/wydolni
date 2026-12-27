// „Próba generalna” (#1265): czy cel czasowy na maraton mieści się w widełkach z ostatnich długich biegów.
// Czysta funkcja na własnych aktywnościach użytkownika (bez Stravy, bez tętna, bez AI). Wynik to przedział,
// nigdy jedna liczba, i nie jest oceną zdrowia ani „gotowości” — tylko porównaniem celu z prognozą (Riegel + Daniels–Gilbert).

import type { ActivitySport } from "./activity-model";
import { daysBetween, isIsoDate } from "./calendar";
import { type TimeRange, predictRace } from "./predict";
import { DISTANCE_KM } from "./paces";

/** Okno: ostatnie 6 tygodni. */
export const LONG_RUN_WINDOW_DAYS = 42;
/** Długi bieg: co najmniej 25 km albo 2 godziny ruchu. */
export const LONG_RUN_MIN_KM = 25;
export const LONG_RUN_MIN_S = 7200;
/** Bieg z długimi przerwami (czas całkowity > czas ruchu o więcej niż 15 %) nie nadaje się do prognozy. */
export const LONG_RUN_MAX_PAUSE_RATIO = 0.15;
/** Trening jest spokojniejszy niż start: dolną krawędź widełek skracamy o ok. 3 % (założenie orientacyjne). */
export const LONG_RUN_RACE_ALLOWANCE = 0.03;
/** Cel szybszy od dolnej krawędzi o mniej niż 5 % = „ambitnie”; więcej = „poza zasięgiem”. */
export const LONG_RUN_AMBITIOUS_MARGIN = 0.05;
/** Rozsądne tempo długiego biegu (s/km); poza tym zakresem wpis jest uznawany za błędny. */
const PACE_SANITY = { min: 150, max: 720 } as const;

export interface LongRunInput {
  /** dzień RRRR-MM-DD */
  date: string;
  distanceKm: number;
  /** czas ruchu, s */
  durationS: number;
  /** czas całkowity od startu do końca, s (gdy znany) */
  elapsedS?: number | null;
  sport?: ActivitySport;
  /** źródło danych; wiersze `strava` są pomijane (dane ze Stravy nie wchodzą do obliczeń) */
  source?: string | null;
  /** przewyższenie (m), gdy znane — dla porównania trasy z treningiem (#2222) */
  elevationGainM?: number | null;
}

export type LongRunStatus = "no_data" | "fits" | "ambitious" | "out_of_reach";

export interface LongRunReadiness {
  status: LongRunStatus;
  /** widełki czasu maratonu (s); null bez danych */
  range: TimeRange | null;
  /** bieg, z którego policzono widełki */
  basis: { date: string; distanceKm: number; durationS: number } | null;
  /** ile długich biegów z okna nadawało się do prognozy */
  usedCount: number;
  /** ile długich biegów pominięto z powodu długich przerw */
  skippedPaused: number;
  /** podpowiedź celu B (s, zaokrąglona w górę do 5 min), gdy cel A jest ambitny albo poza zasięgiem */
  suggestedGoalB: number | null;
}

const EMPTY: LongRunReadiness = { status: "no_data", range: null, basis: null, usedCount: 0, skippedPaused: 0, suggestedGoalB: null };

const isQualifying = (r: LongRunInput) => r.distanceKm >= LONG_RUN_MIN_KM || r.durationS >= LONG_RUN_MIN_S;

/** Widełki czasu maratonu z najlepszego długiego biegu ostatnich 6 tygodni i ocena celu A. Zły cel albo data → null. */
export function longRunReadiness(runs: readonly LongRunInput[], goalSeconds: number, today: string): LongRunReadiness | null {
  if (!Number.isFinite(goalSeconds) || goalSeconds <= 0 || !isIsoDate(today)) return null;

  let skippedPaused = 0;
  const usable: { run: LongRunInput; range: TimeRange }[] = [];
  for (const run of runs) {
    if (!isIsoDate(run.date) || run.source === "strava") continue;
    if (run.sport && run.sport !== "run" && run.sport !== "trail_run" && run.sport !== "treadmill") continue;
    const age = daysBetween(run.date, today);
    if (age < 0 || age >= LONG_RUN_WINDOW_DAYS) continue;
    if (!(run.distanceKm > 0) || !(run.durationS > 0) || !isQualifying(run)) continue;
    const pace = run.durationS / run.distanceKm;
    if (pace < PACE_SANITY.min || pace > PACE_SANITY.max) continue;
    if (run.elapsedS && run.elapsedS > run.durationS * (1 + LONG_RUN_MAX_PAUSE_RATIO)) {
      skippedPaused++;
      continue;
    }
    const p = predictRace(run.durationS, run.distanceKm, DISTANCE_KM.marathon);
    if (p) usable.push({ run, range: p.range });
  }
  if (usable.length === 0) return { ...EMPTY, skippedPaused };

  // Najlepszy dowód formy = najszybsza prognoza spośród długich biegów.
  const best = usable.reduce((a, b) => (b.range.slow < a.range.slow ? b : a));
  const range: TimeRange = { fast: Math.round(best.range.fast * (1 - LONG_RUN_RACE_ALLOWANCE)), slow: Math.round(best.range.slow) };
  const status: LongRunStatus =
    goalSeconds >= range.fast ? "fits" : goalSeconds >= range.fast * (1 - LONG_RUN_AMBITIOUS_MARGIN) ? "ambitious" : "out_of_reach";
  return {
    status,
    range,
    basis: { date: best.run.date, distanceKm: best.run.distanceKm, durationS: best.run.durationS },
    usedCount: usable.length,
    skippedPaused,
    suggestedGoalB: status === "fits" ? null : Math.ceil(range.fast / 300) * 300,
  };
}
