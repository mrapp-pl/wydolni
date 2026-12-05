// Strony „tabela tempa” (/tabela-tempa/<dystans>): tempo (min/km) → czas mety na 5 km, 10 km, półmaratonie i maratonie.
// Liczy wyłącznie kod (solvePaceTimeDistance); tekst strony tylko to wyświetla.

import { KM_PER_MILE, formatDecimal, formatDistance, paceInUnit, paceToPerKm, solvePaceTimeDistance, speedPaceTable } from "./calculators";
import { DISTANCE_KM } from "./paces";
import { formatDuration, formatPace } from "./time";
import { round1, round2 } from "./round";
import { RACE_TARGETS, type RaceTarget } from "./race-targets";

export interface PaceTableDistance {
  /** segment adresu: /tabela-tempa/<slug> */
  slug: string;
  distanceKm: number;
  /** najszybsze i najwolniejsze tempo w tabeli (s/km) */
  fromPaceSec: number;
  toPaceSec: number;
  /** Ultra distances only: checkpoint spacing for the split table (km) and a short label for link previews. */
  ultra?: { stepKm: number; label: string };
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
  { slug: "2-km", distanceKm: 2, fromPaceSec: mmss(3), toPaceSec: mmss(8) },
  { slug: "9-km", distanceKm: 9, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "14-km", distanceKm: 14, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "16-km", distanceKm: 16, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "35-km", distanceKm: 35, fromPaceSec: mmss(4, 15), toPaceSec: mmss(8) },
  { slug: "8-km", distanceKm: 8, fromPaceSec: mmss(3, 30), toPaceSec: mmss(8) },
  { slug: "12-km", distanceKm: 12, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "25-km", distanceKm: 25, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "10-mil", distanceKm: 10 * KM_PER_MILE, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "11-km", distanceKm: 11, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "13-km", distanceKm: 13, fromPaceSec: mmss(3, 45), toPaceSec: mmss(8) },
  { slug: "17-km", distanceKm: 17, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "18-km", distanceKm: 18, fromPaceSec: mmss(4), toPaceSec: mmss(8) },
  { slug: "40-km", distanceKm: 40, fromPaceSec: mmss(4, 15), toPaceSec: mmss(8) },
  { slug: "50-km", distanceKm: 50, fromPaceSec: mmss(5, 30), toPaceSec: mmss(12), ultra: { stepKm: 10, label: "50 km" } },
  { slug: "100-km", distanceKm: 100, fromPaceSec: mmss(5, 30), toPaceSec: mmss(12), ultra: { stepKm: 10, label: "100 km" } },
  { slug: "50-mil", distanceKm: 50 * KM_PER_MILE, fromPaceSec: mmss(5, 30), toPaceSec: mmss(12), ultra: { stepKm: 10 * KM_PER_MILE, label: "50 mil" } },
];

/** Reference paces (s/km) shown as columns in the ultra split table. */
export const ULTRA_SPLIT_PACES_SEC = [mmss(6), mmss(7), mmss(8), mmss(9), mmss(10), mmss(12)] as const;

export interface UltraSplitRow {
  /** distance at the checkpoint in km (the last row is the finish) */
  distanceKm: number;
  isFinish: boolean;
  /** elapsed time at the checkpoint for each pace in `ULTRA_SPLIT_PACES_SEC`, in the same order ("1:00:00") */
  times: string[];
}

/** Elapsed time at every 10 km (or 10 mi) checkpoint and at the finish for constant paces; empty for non-ultra tables. */
export function ultraSplitRows(def: PaceTableDistance, paces: readonly number[] = ULTRA_SPLIT_PACES_SEC): UltraSplitRow[] {
  if (!def.ultra || !(def.ultra.stepKm > 0) || paces.some((p) => !(p > 0) || !Number.isFinite(p))) return [];
  const rows: UltraSplitRow[] = [];
  const count = Math.floor(def.distanceKm / def.ultra.stepKm + 1e-9);
  for (let i = 1; i <= count; i++) {
    const km = i * def.ultra.stepKm;
    if (def.distanceKm - km < 1e-6) continue; // the finish row covers it
    rows.push({ distanceKm: km, isFinish: false, times: paces.map((p) => formatDuration(p * km)) });
  }
  rows.push({ distanceKm: def.distanceKm, isFinish: true, times: paces.map((p) => formatDuration(p * def.distanceKm)) });
  return rows;
}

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
export const TRACK_PACE_TABLE_DISTANCES_M = [200, 400, 800, 1000, 1600] as const;
export const TRACK_SPLIT_PACE_RANGE_SEC = { min: 210, max: 390, step: 15 } as const;

export interface TrackSplitRow {
  /** tempo w s/km (całkowite, bez ułamków) */
  paceSecPerKm: number;
  /** czasy w sekundach pełnych dla TRACK_PACE_TABLE_DISTANCES_M, w tej samej kolejności */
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
    rows.push({ paceSecPerKm: pace, splitSeconds: TRACK_PACE_TABLE_DISTANCES_M.map((m) => Math.round((pace * m) / 1000)) });
  }
  return rows;
}

// --- „Ile kilometrów przebiegnę w X minut” (/tabela-tempa/ile-km-w-<X>-minut) ---------------------

/** Czasy biegu (min), dla których są strony „ile km w X minut”. */
export const DISTANCE_IN_TIME_MINUTES = [5, 6, 10, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 100, 105, 110, 120, 135, 150, 180, 240] as const;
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

// --- „Znajdź swoje tempo” w tabeli ----------------------------------------------------------------

/**
 * Indeks najbliższego tempa na rosnącej liście `paces` (s/km). Remis → wolniejsze nie wygrywa (bierzemy szybsze, niższy indeks).
 * `null` dla pustej listy, nieskończonego/niedodatniego `target` albo celu dalej niż pół kroku poza krańcami tabeli.
 */
export function nearestPaceIndex(paces: readonly number[], target: number): number | null {
  if (paces.length === 0 || !Number.isFinite(target) || target <= 0) return null;
  const first = paces[0] as number;
  const last = paces[paces.length - 1] as number;
  const halfStep = paces.length > 1 ? (last - first) / (paces.length - 1) / 2 : 0;
  if (target < first - halfStep || target > last + halfStep) return null;
  let best = 0;
  for (let i = 1; i < paces.length; i++) {
    if (Math.abs((paces[i] as number) - target) < Math.abs((paces[best] as number) - target)) best = i;
  }
  return best;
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

// --- Tabela min/km → min/milę (/tabela-tempa/min-km-na-min-mila) --------------------------------

export const MILE_PACE_TABLE_SLUG = "min-km-na-min-mila";
/** Tempa w tabeli: 3:00–9:00 min/km co 15 s. */
export const MILE_PACE_TABLE_RANGE_SEC = { min: 180, max: 540, step: 15 } as const;

export interface MilePaceRow {
  paceSecPerKm: number;
  /** „4:00” (min/km) */
  pacePerKm: string;
  /** „6:26” (min/milę) */
  pacePerMile: string;
  speedKmh: number;
  speedMph: number;
}

/** Tempo na kilometr → tempo na milę i prędkości w km/h oraz mph, dla zakresu `MILE_PACE_TABLE_RANGE_SEC`. */
export function milePaceRows(): MilePaceRow[] {
  const { min, max, step } = MILE_PACE_TABLE_RANGE_SEC;
  return speedPaceTable(min, max, step).map((r) => ({
    paceSecPerKm: r.paceSecPerKm,
    pacePerKm: formatPace(r.paceSecPerKm),
    pacePerMile: formatPace(paceInUnit(r.paceSecPerKm, "mi")),
    speedKmh: round1(r.kmh),
    speedMph: round1(r.kmh / KM_PER_MILE),
  }));
}

// --- Reverse table min/mile → min/km (/tabela-tempa/min-mila-na-min-km) -------------------------

export const MILE_PACE_REVERSE_SLUG = "min-mila-na-min-km";
/** Paces in the table: 5:00–15:00 min/mile in 15 s steps. */
export const MILE_PACE_REVERSE_RANGE_SEC = { min: 300, max: 900, step: 15 } as const;

export interface MilePaceReverseRow {
  paceSecPerMile: number;
  /** "8:00" (min/mile) */
  pacePerMile: string;
  /** "4:58" (min/km) */
  pacePerKm: string;
  speedKmh: number;
  time5k: string;
  time10k: string;
  timeHalf: string;
}

/** Mile pace → km pace, km/h and 5 km / 10 km / half-marathon times, for `MILE_PACE_REVERSE_RANGE_SEC`. */
export function milePaceReverseRows(): MilePaceReverseRow[] {
  const { min, max, step } = MILE_PACE_REVERSE_RANGE_SEC;
  const rows: MilePaceReverseRow[] = [];
  for (let sec = min; sec <= max; sec += step) {
    const perKm = paceToPerKm(sec, "mi");
    rows.push({
      paceSecPerMile: sec,
      pacePerMile: formatPace(sec),
      pacePerKm: formatPace(perKm),
      speedKmh: round1(3600 / perKm),
      time5k: formatDuration(perKm * DISTANCE_KM["5k"]),
      time10k: formatDuration(perKm * DISTANCE_KM["10k"]),
      timeHalf: formatDuration(perKm * DISTANCE_KM.hm),
    });
  }
  return rows;
}

// --- Plain-text copy of the tables (tab-separated, pastes into notes, chats and spreadsheets) ---

/** Header row plus data rows as TSV with `\n` line ends and no trailing newline. */
export function tableToTsv(headers: readonly string[], rows: readonly (readonly string[])[]): string {
  return [headers, ...rows].map((r) => r.join("\t")).join("\n");
}

/** `/tabela-tempa/<distance>`: pace, finish time, speed in km/h — same strings the page table shows. */
export function paceTableTsv(def: PaceTableDistance, headers: readonly [string, string, string]): string {
  return tableToTsv(headers, paceTableRows(def).map((r) => [r.pace, r.time, formatDecimal(r.speedKmh, 1)]));
}

/** `/tabela-tempa/ile-km-w-<n>-minut`: pace and distance covered in `minutes`. */
export function distanceInTimeTsv(minutes: number, headers: readonly [string, string]): string {
  return tableToTsv(headers, distanceInTimeRows(minutes).map((r) => [r.pace, formatDistance(r.distanceKm)]));
}

/** `/tabela-tempa/min-km-na-min-mila`: min/km, min/mile, km/h, mph. */
export function milePaceTsv(headers: readonly [string, string, string, string]): string {
  return tableToTsv(headers, milePaceRows().map((r) => [r.pacePerKm, r.pacePerMile, formatDecimal(r.speedKmh, 1), formatDecimal(r.speedMph, 1)]));
}


/** `/tabela-tempa/min-mila-na-min-km`: min/mile, min/km, km/h, 5 km, 10 km, half marathon. */
export function milePaceReverseTsv(headers: readonly [string, string, string, string, string, string]): string {
  return tableToTsv(headers, milePaceReverseRows().map((r) => [r.pacePerMile, r.pacePerKm, formatDecimal(r.speedKmh, 1), r.time5k, r.time10k, r.timeHalf]));
}

// --- Pace pages (/tabela-tempa/tempo-<m>-<ss>): one pace -> speed and finish times ---------------------

const PACE_PAGE_DEFS = [
  mmss(3, 30), mmss(3, 40), mmss(3, 45), mmss(3, 50), mmss(3, 55), mmss(4), mmss(4, 5), mmss(4, 10), mmss(4, 15), mmss(4, 20), mmss(4, 25), mmss(4, 30), mmss(4, 35), mmss(4, 40), mmss(4, 45), mmss(4, 50), mmss(4, 55), mmss(5), mmss(5, 5), mmss(5, 10), mmss(5, 15), mmss(5, 20), mmss(5, 25), mmss(5, 30), mmss(5, 35), mmss(5, 40), mmss(5, 45), mmss(5, 50), mmss(5, 55), mmss(6), mmss(6, 5), mmss(6, 10), mmss(6, 15), mmss(6, 20), mmss(6, 25), mmss(6, 30), mmss(6, 35), mmss(6, 40), mmss(6, 45), mmss(6, 50), mmss(7), mmss(7, 5), mmss(7, 10), mmss(7, 15), mmss(7, 20), mmss(7, 25), mmss(7, 30), mmss(7, 35), mmss(7, 40), mmss(7, 45), mmss(7, 50), mmss(8), mmss(8, 15), mmss(8, 30), mmss(8, 45), mmss(9), mmss(9, 30), mmss(10), mmss(11),
] as const;

/** Paces (s/km) that have their own page. */
export const PACE_PAGES: readonly number[] = PACE_PAGE_DEFS;

/** `/tabela-tempa/tempo-5-30` for 330 s/km. */
export const pacePageSlug = (paceSecPerKm: number): string =>
  `tempo-${Math.floor(paceSecPerKm / 60)}-${String(paceSecPerKm % 60).padStart(2, "0")}`;

/** Previous (faster) and next (slower) pace page around a pace; `null` at the ends of the list. */
export function adjacentPacePages(paceSecPerKm: number): { prev: number | null; next: number | null } {
  const i = PACE_PAGES.indexOf(paceSecPerKm);
  if (i < 0) return { prev: null, next: null };
  return { prev: PACE_PAGES[i - 1] ?? null, next: PACE_PAGES[i + 1] ?? null };
}

/** Pace (s/km) for a page slug, or `undefined` if the slug has no page. */
export const pacePageBySlug = (slug: string): number | undefined => PACE_PAGES.find((p) => pacePageSlug(p) === slug);

/** Distances shown on a pace page. */
export const PACE_PAGE_DISTANCES = [
  { key: "5k", km: DISTANCE_KM["5k"] },
  { key: "10k", km: DISTANCE_KM["10k"] },
  { key: "hm", km: DISTANCE_KM.hm },
  { key: "marathon", km: DISTANCE_KM.marathon },
] as const;

export interface PacePageTime {
  key: (typeof PACE_PAGE_DISTANCES)[number]["key"];
  distanceKm: number;
  timeSeconds: number;
  /** "50:00", "3:30:59" */
  time: string;
}

export interface PacePageData {
  paceSecPerKm: number;
  /** "5:30" */
  pace: string;
  /** km/h, one decimal (number) */
  speedKmh: number;
  times: PacePageTime[];
}

/** Speed and finish times at one constant pace. `null` for a non-finite or non-positive pace. */
export function pacePageData(paceSecPerKm: number): PacePageData | null {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) return null;
  const times: PacePageTime[] = [];
  let speedKmh = 0;
  for (const d of PACE_PAGE_DISTANCES) {
    const r = solvePaceTimeDistance({ solveFor: "time", distanceKm: d.km, paceSecPerKm });
    if (!r) return null;
    speedKmh = round1(r.speedKmh);
    times.push({ key: d.key, distanceKm: d.km, timeSeconds: r.timeSeconds, time: formatDuration(r.timeSeconds) });
  }
  return { paceSecPerKm, pace: formatPace(paceSecPerKm), speedKmh, times };
}

/** /tempo goals whose average pace is within `toleranceSec` of the pace (5 km to marathon only), at most `limit`, closest first. */
export function raceTargetsNearPace(paceSecPerKm: number, toleranceSec = 3, limit = 4): RaceTarget[] {
  const distances = new Set<string>(["5k", "10k", "hm", "marathon"]);
  return RACE_TARGETS.filter((t) => distances.has(t.distance))
    .map((t) => ({ t, diff: Math.abs(t.targetSeconds / t.distanceKm - paceSecPerKm) }))
    .filter((x) => x.diff <= toleranceSec)
    .sort((a, b) => a.diff - b.diff || a.t.slug.localeCompare(b.t.slug))
    .slice(0, limit)
    .map((x) => x.t);
}
