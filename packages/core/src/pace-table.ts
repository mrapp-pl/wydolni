// Strony „tabela tempa” (/tabela-tempa/<dystans>): tempo (min/km) → czas mety na 5 km, 10 km, półmaratonie i maratonie.
// Liczy wyłącznie kod (solvePaceTimeDistance); tekst strony tylko to wyświetla.

import { KM_PER_MILE, solvePaceTimeDistance } from "./calculators";
import { DISTANCE_KM } from "./paces";
import { formatDuration, formatPace } from "./time";
import { round1, round2 } from "./round";

export interface PaceTableDistance {
  /** segment adresu: /tabela-tempa/<slug> */
  slug: string;
  distanceKm: number;
  /** najszybsze i najwolniejsze tempo w tabeli (s/km) */
  fromPaceSec: number;
  toPaceSec: number;
}

/** Krok tabeli: co 5 s/km. */
export const PACE_TABLE_STEP_SEC = 5;

const mmss = (m: number, s = 0) => m * 60 + s;

export const PACE_TABLE_DISTANCES: readonly PaceTableDistance[] = [
  { slug: "5-km", distanceKm: DISTANCE_KM["5k"], fromPaceSec: mmss(3, 30), toPaceSec: mmss(8) },
  { slug: "10-km", distanceKm: DISTANCE_KM["10k"], fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "15-km", distanceKm: 15, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "20-km", distanceKm: 20, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "polmaraton", distanceKm: DISTANCE_KM.hm, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "30-km", distanceKm: 30, fromPaceSec: mmss(4, 15), toPaceSec: mmss(8) },
  { slug: "maraton", distanceKm: DISTANCE_KM.marathon, fromPaceSec: mmss(4, 15), toPaceSec: mmss(8) },
  { slug: "3-km", distanceKm: 3, fromPaceSec: mmss(3), toPaceSec: mmss(8) },
  { slug: "1500-m", distanceKm: 1.5, fromPaceSec: mmss(3), toPaceSec: mmss(8) },
  { slug: "mila", distanceKm: KM_PER_MILE, fromPaceSec: mmss(3), toPaceSec: mmss(8) },
];

export const paceTableBySlug = (slug: string): PaceTableDistance | undefined =>
  PACE_TABLE_DISTANCES.find((d) => d.slug === slug);

export interface PaceTableRow {
  paceSecPerKm: number;
  /** „5:30” */
  pace: string;
  timeSeconds: number;
  /** „1:56:07” */
  time: string;
  /** prędkość w km/h, jedno miejsce po przecinku (liczba) */
  speedKmh: number;
}

/** Wiersze od najszybszego do najwolniejszego tempa; pusta lista dla nieznanego zakresu. */
export function paceTableRows(def: PaceTableDistance): PaceTableRow[] {
  const rows: PaceTableRow[] = [];
  for (let pace = def.fromPaceSec; pace <= def.toPaceSec; pace += PACE_TABLE_STEP_SEC) {
    const r = solvePaceTimeDistance({ solveFor: "time", distanceKm: def.distanceKm, paceSecPerKm: pace });
    if (!r) return [];
    rows.push({
      paceSecPerKm: pace,
      pace: formatPace(pace),
      timeSeconds: r.timeSeconds,
      time: formatDuration(r.timeSeconds),
      speedKmh: round1(r.speedKmh),
    });
  }
  return rows;
}

/** Odcinki treningowe (m) pokazywane w „Czasach odcinków”. */
export const INTERVAL_DISTANCES_M = [100, 200, 300, 400, 600, 800, 1000, 1200, 1600, 2000, 3000] as const;

export interface IntervalTime {
  distanceM: number;
  /** czas odcinka w sekundach (niezaokrąglony; do wyświetlenia przez formatDuration) */
  seconds: number;
}

/** Czas każdego popularnego odcinka przy stałym tempie (s/km). Pusta lista dla tempa spoza (0; 1800] s/km. */
export function intervalTimes(paceSPerKm: number): IntervalTime[] {
  if (!Number.isFinite(paceSPerKm) || paceSPerKm <= 0 || paceSPerKm > 1800) return [];
  return INTERVAL_DISTANCES_M.map((distanceM) => ({ distanceM, seconds: (paceSPerKm * distanceM) / 1000 }));
}

/** Odcinki (m) w tabeli „Czasy odcinków” na stronie okrążeń bieżni. */
export const TRACK_SPLIT_DISTANCES_M = [200, 400, 800, 1000, 1600] as const;
export const TRACK_SPLIT_PACE_RANGE_SEC = { min: 210, max: 390, step: 15 } as const;

export interface TrackSplitRow {
  /** tempo w s/km (całkowite, bez ułamków) */
  paceSecPerKm: number;
  /** czasy w sekundach pełnych dla TRACK_SPLIT_DISTANCES_M, w tej samej kolejności */
  splitSeconds: number[];
}

/**
 * Tabela: tempo 3:30–6:30 min/km co 15 s → czas 200/400/800/1000/1600 m.
 * Czasy zaokrąglamy do pełnej sekundy tutaj (raz), żeby widok nigdy nie pokazał „1:60”.
 */
export function trackSplitsTable(): TrackSplitRow[] {
  const { min, max, step } = TRACK_SPLIT_PACE_RANGE_SEC;
  const rows: TrackSplitRow[] = [];
  for (let pace = min; pace <= max; pace += step) {
    rows.push({ paceSecPerKm: pace, splitSeconds: TRACK_SPLIT_DISTANCES_M.map((m) => Math.round((pace * m) / 1000)) });
  }
  return rows;
}

// --- „Ile kilometrów przebiegnę w X minut” (/tabela-tempa/ile-km-w-<X>-minut) ---------------------

/** Czasy biegu (min), dla których są strony „ile km w X minut”. */
export const DISTANCE_IN_TIME_MINUTES = [20, 30, 40, 45, 50, 60, 90] as const;
/** Tempa w tabeli: 4:00–8:00 min/km co 15 s. */
export const DISTANCE_IN_TIME_PACE_RANGE_SEC = { min: 240, max: 480, step: 15 } as const;

export const distanceInTimeSlug = (minutes: number): string => `ile-km-w-${minutes}-minut`;

export interface DistanceInTimeRow {
  paceSecPerKm: number;
  /** „6:00” */
  pace: string;
  /** dystans w km, zaokrąglony do 0,01 (do wyświetlenia przez formatDistance) */
  distanceKm: number;
}

/** Ile km przy stałym tempie w `minutes` minut, dla każdego tempa z zakresu. Pusta lista dla czasu ≤ 0 lub nieskończonego. */
export function distanceInTimeRows(minutes: number): DistanceInTimeRow[] {
  if (!Number.isFinite(minutes) || minutes <= 0) return [];
  const { min, max, step } = DISTANCE_IN_TIME_PACE_RANGE_SEC;
  const rows: DistanceInTimeRow[] = [];
  for (let pace = min; pace <= max; pace += step) {
    rows.push({ paceSecPerKm: pace, pace: formatPace(pace), distanceKm: round2((minutes * 60) / pace) });
  }
  return rows;
}

// --- Tempo marszu (/tabela-tempa/tempo-marszu): min/km → km/h i czasy marszu ---------------------

/** Zakres tabeli marszu: 8:00–20:00 min/km co 30 s. */
export const WALKING_PACE_RANGE_SEC = { min: 480, max: 1200, step: 30 } as const;
/** Domyślna długość kroku podczas marszu [m]. */
export const WALKING_STEP_M_DEFAULT = 0.7;

export interface WalkingPaceRow {
  paceSecPerKm: number;
  /** „12:00” */
  pace: string;
  /** km/h, jedno miejsce po przecinku */
  speedKmh: number;
  time5k: string;
  time10k: string;
  /** czas na 10 000 kroków przy zadanej długości kroku */
  time10kSteps: string;
}

/** Wiersze tabeli marszu; pusta lista przy niepoprawnej długości kroku (poza 0,3–1,2 m). */
export function walkingPaceTable(stepM: number = WALKING_STEP_M_DEFAULT): WalkingPaceRow[] {
  if (!Number.isFinite(stepM) || stepM < 0.3 || stepM > 1.2) return [];
  const { min, max, step } = WALKING_PACE_RANGE_SEC;
  const stepsKm = (10_000 * stepM) / 1000;
  const rows: WalkingPaceRow[] = [];
  for (let pace = min; pace <= max; pace += step) {
    rows.push({
      paceSecPerKm: pace,
      pace: formatPace(pace),
      speedKmh: round1(3600 / pace),
      time5k: formatDuration(pace * 5),
      time10k: formatDuration(pace * 10),
      time10kSteps: formatDuration(pace * stepsKm),
    });
  }
  return rows;
}
