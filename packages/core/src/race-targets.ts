// Strony „półmaraton / maraton pod cel” (/tempo/<slug>): zamknięta lista celów i ich tabele międzyczasów.
// Liczy wyłącznie kod (paceBand + helpery z time.ts); tekst strony tylko to wyświetla.

import { KM_PER_MILE, paceBand } from "./calculators";
import { DISTANCE_KM } from "./paces";
import { formatDuration, formatPace, paceFrom } from "./time";
import { round1 } from "./round";

export type RaceTargetDistance = "3k" | "4k" | "5k" | "6k" | "7k" | "8k" | "10k" | "12k" | "15k" | "20k" | "25k" | "30k" | "50k" | "100k" | "10mi" | "hm" | "marathon";

/** Dystanse stron celów w km; 15 i 20 km nie mają wpisu w `DISTANCE_KM` (inne kalkulatory ich nie używają). */
const TARGET_DISTANCE_KM: Record<RaceTargetDistance, number> = {
  ...DISTANCE_KM,
  "3k": 3,
  "4k": 4,
  "6k": 6,
  "7k": 7,
  "8k": 8,
  "12k": 12,
  "15k": 15,
  "20k": 20,
  "25k": 25,
  "30k": 30,
  "50k": 50,
  "100k": 100,
  "10mi": 10 * KM_PER_MILE,
};

/** Distances whose pages show split times every kilometre (the rest: every 5 km). */
const KM_STEP_DISTANCES: readonly RaceTargetDistance[] = ["3k", "4k", "5k", "6k", "7k", "8k", "10k", "12k"];

/** Ultra distances: split times every 10 km (the 5 km step would give 20 rows at 100 km). */
const ULTRA_STEP_DISTANCES: readonly RaceTargetDistance[] = ["50k", "100k"];
export const RACE_TARGET_ULTRA_STEP_KM = 10;

export interface RaceTarget {
  /** segment adresu: /tempo/<slug> */
  slug: string;
  distance: RaceTargetDistance;
  distanceKm: number;
  /** odstęp między międzyczasami: 1 km na 5 i 10 km, 5 km na półmaratonie i maratonie */
  stepKm: number;
  targetSeconds: number;
  /** cel do wyświetlenia, np. „2:00:00” */
  label: string;
}

/** Odstęp międzyczasów na półmaratonie i maratonie. */
export const RACE_TARGET_STEP_KM = 5;

const hms = (h: number, m: number) => h * 3600 + m * 60;

const TARGET_DEFS: { slug: string; distance: RaceTargetDistance; targetSeconds: number }[] = [
  { slug: "polmaraton-2-00", distance: "hm", targetSeconds: hms(2, 0) },
  { slug: "polmaraton-1-50", distance: "hm", targetSeconds: hms(1, 50) },
  { slug: "maraton-4-00", distance: "marathon", targetSeconds: hms(4, 0) },
  { slug: "maraton-3-30", distance: "marathon", targetSeconds: hms(3, 30) },
  { slug: "polmaraton-1-45", distance: "hm", targetSeconds: hms(1, 45) },
  { slug: "polmaraton-2-15", distance: "hm", targetSeconds: hms(2, 15) },
  { slug: "maraton-3-45", distance: "marathon", targetSeconds: hms(3, 45) },
  { slug: "maraton-4-30", distance: "marathon", targetSeconds: hms(4, 30) },
  { slug: "polmaraton-1-40", distance: "hm", targetSeconds: hms(1, 40) },
  { slug: "polmaraton-1-35", distance: "hm", targetSeconds: hms(1, 35) },
  { slug: "polmaraton-1-30", distance: "hm", targetSeconds: hms(1, 30) },
  { slug: "maraton-3-15", distance: "marathon", targetSeconds: hms(3, 15) },
  { slug: "maraton-3-00", distance: "marathon", targetSeconds: hms(3, 0) },
  { slug: "maraton-5-00", distance: "marathon", targetSeconds: hms(5, 0) },
  { slug: "5-km-30-min", distance: "5k", targetSeconds: hms(0, 30) },
  { slug: "5-km-28-min", distance: "5k", targetSeconds: hms(0, 28) },
  { slug: "5-km-35-min", distance: "5k", targetSeconds: hms(0, 35) },
  { slug: "10-km-55-min", distance: "10k", targetSeconds: hms(0, 55) },
  { slug: "10-km-60-min", distance: "10k", targetSeconds: hms(1, 0) },
  { slug: "5-km-25-min", distance: "5k", targetSeconds: hms(0, 25) },
  { slug: "5-km-20-min", distance: "5k", targetSeconds: hms(0, 20) },
  { slug: "10-km-50-min", distance: "10k", targetSeconds: hms(0, 50) },
  { slug: "10-km-45-min", distance: "10k", targetSeconds: hms(0, 45) },
  { slug: "10-km-65-min", distance: "10k", targetSeconds: hms(1, 5) },
  { slug: "10-km-40-min", distance: "10k", targetSeconds: hms(0, 40) },
  { slug: "10-km-70-min", distance: "10k", targetSeconds: hms(1, 10) },
  { slug: "5-km-40-min", distance: "5k", targetSeconds: hms(0, 40) },
  { slug: "5-km-45-min", distance: "5k", targetSeconds: hms(0, 45) },
  { slug: "5-km-22-min", distance: "5k", targetSeconds: hms(0, 22) },
  { slug: "10-km-75-min", distance: "10k", targetSeconds: hms(1, 15) },
  { slug: "polmaraton-1-55", distance: "hm", targetSeconds: hms(1, 55) },
  { slug: "polmaraton-2-05", distance: "hm", targetSeconds: hms(2, 5) },
  { slug: "maraton-3-20", distance: "marathon", targetSeconds: hms(3, 20) },
  { slug: "maraton-4-15", distance: "marathon", targetSeconds: hms(4, 15) },
  { slug: "maraton-3-10", distance: "marathon", targetSeconds: hms(3, 10) },
  { slug: "maraton-3-25", distance: "marathon", targetSeconds: hms(3, 25) },
  { slug: "maraton-3-40", distance: "marathon", targetSeconds: hms(3, 40) },
  { slug: "polmaraton-1-25", distance: "hm", targetSeconds: hms(1, 25) },
  { slug: "polmaraton-2-10", distance: "hm", targetSeconds: hms(2, 10) },
  { slug: "polmaraton-2-30", distance: "hm", targetSeconds: hms(2, 30) },
  { slug: "5-km-24-min", distance: "5k", targetSeconds: hms(0, 24) },
  { slug: "5-km-27-min", distance: "5k", targetSeconds: hms(0, 27) },
  { slug: "10-km-48-min", distance: "10k", targetSeconds: hms(0, 48) },
  { slug: "10-km-58-min", distance: "10k", targetSeconds: hms(0, 58) },
  { slug: "polmaraton-1-20", distance: "hm", targetSeconds: hms(1, 20) },
  { slug: "15-km-75-min", distance: "15k", targetSeconds: hms(1, 15) },
  { slug: "15-km-80-min", distance: "15k", targetSeconds: hms(1, 20) },
  { slug: "15-km-90-min", distance: "15k", targetSeconds: hms(1, 30) },
  { slug: "20-km-100-min", distance: "20k", targetSeconds: hms(1, 40) },
  { slug: "20-km-110-min", distance: "20k", targetSeconds: hms(1, 50) },
  { slug: "20-km-120-min", distance: "20k", targetSeconds: hms(2, 0) },
  { slug: "4-km-20-min", distance: "4k", targetSeconds: hms(0, 20) },
  { slug: "4-km-24-min", distance: "4k", targetSeconds: hms(0, 24) },
  { slug: "4-km-28-min", distance: "4k", targetSeconds: hms(0, 28) },
  { slug: "6-km-30-min", distance: "6k", targetSeconds: hms(0, 30) },
  { slug: "6-km-36-min", distance: "6k", targetSeconds: hms(0, 36) },
  { slug: "6-km-42-min", distance: "6k", targetSeconds: hms(0, 42) },
  { slug: "7-km-35-min", distance: "7k", targetSeconds: hms(0, 35) },
  { slug: "7-km-42-min", distance: "7k", targetSeconds: hms(0, 42) },
  { slug: "7-km-49-min", distance: "7k", targetSeconds: hms(0, 49) },
  { slug: "8-km-40-min", distance: "8k", targetSeconds: hms(0, 40) },
  { slug: "8-km-48-min", distance: "8k", targetSeconds: hms(0, 48) },
  { slug: "8-km-56-min", distance: "8k", targetSeconds: hms(0, 56) },
  { slug: "12-km-60-min", distance: "12k", targetSeconds: hms(1, 0) },
  { slug: "12-km-72-min", distance: "12k", targetSeconds: hms(1, 12) },
  { slug: "12-km-84-min", distance: "12k", targetSeconds: hms(1, 24) },
  { slug: "25-km-125-min", distance: "25k", targetSeconds: hms(2, 5) },
  { slug: "25-km-150-min", distance: "25k", targetSeconds: hms(2, 30) },
  { slug: "25-km-175-min", distance: "25k", targetSeconds: hms(2, 55) },
  { slug: "10-mil-80-min", distance: "10mi", targetSeconds: hms(1, 20) },
  { slug: "10-mil-100-min", distance: "10mi", targetSeconds: hms(1, 40) },
  { slug: "10-mil-120-min", distance: "10mi", targetSeconds: hms(2, 0) },
  { slug: "5-km-18-min", distance: "5k", targetSeconds: hms(0, 18) },
  { slug: "5-km-26-min", distance: "5k", targetSeconds: hms(0, 26) },
  { slug: "5-km-32-min", distance: "5k", targetSeconds: hms(0, 32) },
  { slug: "10-km-35-min", distance: "10k", targetSeconds: hms(0, 35) },
  { slug: "10-km-42-min", distance: "10k", targetSeconds: hms(0, 42) },
  { slug: "10-km-52-min", distance: "10k", targetSeconds: hms(0, 52) },
  { slug: "polmaraton-1-42", distance: "hm", targetSeconds: hms(1, 42) },
  { slug: "polmaraton-1-47", distance: "hm", targetSeconds: hms(1, 47) },
  { slug: "polmaraton-2-20", distance: "hm", targetSeconds: hms(2, 20) },
  { slug: "maraton-3-35", distance: "marathon", targetSeconds: hms(3, 35) },
  { slug: "maraton-3-50", distance: "marathon", targetSeconds: hms(3, 50) },
  { slug: "maraton-4-10", distance: "marathon", targetSeconds: hms(4, 10) },
  { slug: "maraton-4-45", distance: "marathon", targetSeconds: hms(4, 45) },
  { slug: "maraton-5-30", distance: "marathon", targetSeconds: hms(5, 30) },
  { slug: "maraton-6-00", distance: "marathon", targetSeconds: hms(6, 0) },
  { slug: "maraton-2-45", distance: "marathon", targetSeconds: hms(2, 45) },
  { slug: "polmaraton-1-15", distance: "hm", targetSeconds: hms(1, 15) },
  { slug: "polmaraton-2-45", distance: "hm", targetSeconds: hms(2, 45) },
  { slug: "10-km-80-min", distance: "10k", targetSeconds: hms(1, 20) },
  { slug: "10-km-38-min", distance: "10k", targetSeconds: hms(0, 38) },
  { slug: "5-km-19-min", distance: "5k", targetSeconds: hms(0, 19) },
  { slug: "5-km-50-min", distance: "5k", targetSeconds: hms(0, 50) },
  { slug: "3-km-15-min", distance: "3k", targetSeconds: hms(0, 15) },
  { slug: "3-km-18-min", distance: "3k", targetSeconds: hms(0, 18) },
  { slug: "3-km-21-min", distance: "3k", targetSeconds: hms(0, 21) },
  { slug: "30-km-150-min", distance: "30k", targetSeconds: hms(2, 30) },
  { slug: "30-km-180-min", distance: "30k", targetSeconds: hms(3, 0) },
  { slug: "30-km-210-min", distance: "30k", targetSeconds: hms(3, 30) },
  { slug: "5-km-21-min", distance: "5k", targetSeconds: hms(0, 21) },
  { slug: "5-km-23-min", distance: "5k", targetSeconds: hms(0, 23) },
  { slug: "5-km-29-min", distance: "5k", targetSeconds: hms(0, 29) },
  { slug: "5-km-33-min", distance: "5k", targetSeconds: hms(0, 33) },
  { slug: "5-km-34-min", distance: "5k", targetSeconds: hms(0, 34) },
  { slug: "10-km-30-min", distance: "10k", targetSeconds: hms(0, 30) },
  { slug: "10-km-31-min", distance: "10k", targetSeconds: hms(0, 31) },
  { slug: "10-km-32-min", distance: "10k", targetSeconds: hms(0, 32) },
  { slug: "10-km-33-min", distance: "10k", targetSeconds: hms(0, 33) },
  { slug: "10-km-34-min", distance: "10k", targetSeconds: hms(0, 34) },
  { slug: "10-km-36-min", distance: "10k", targetSeconds: hms(0, 36) },
  { slug: "10-km-37-min", distance: "10k", targetSeconds: hms(0, 37) },
  { slug: "10-km-39-min", distance: "10k", targetSeconds: hms(0, 39) },
  { slug: "5-km-31-min", distance: "5k", targetSeconds: hms(0, 31) },
  { slug: "5-km-36-min", distance: "5k", targetSeconds: hms(0, 36) },
  { slug: "5-km-37-min", distance: "5k", targetSeconds: hms(0, 37) },
  { slug: "5-km-38-min", distance: "5k", targetSeconds: hms(0, 38) },
  { slug: "5-km-42-min", distance: "5k", targetSeconds: hms(0, 42) },
  { slug: "10-km-53-min", distance: "10k", targetSeconds: hms(0, 53) },
  { slug: "10-km-54-min", distance: "10k", targetSeconds: hms(0, 54) },
  { slug: "10-km-56-min", distance: "10k", targetSeconds: hms(0, 56) },
  { slug: "10-km-57-min", distance: "10k", targetSeconds: hms(0, 57) },
  { slug: "10-km-59-min", distance: "10k", targetSeconds: hms(0, 59) },
  { slug: "10-km-41-min", distance: "10k", targetSeconds: hms(0, 41) },
  { slug: "10-km-43-min", distance: "10k", targetSeconds: hms(0, 43) },
  { slug: "10-km-44-min", distance: "10k", targetSeconds: hms(0, 44) },
  { slug: "10-km-46-min", distance: "10k", targetSeconds: hms(0, 46) },
  { slug: "10-km-47-min", distance: "10k", targetSeconds: hms(0, 47) },
  { slug: "10-km-49-min", distance: "10k", targetSeconds: hms(0, 49) },
  { slug: "polmaraton-1-27", distance: "hm", targetSeconds: hms(1, 27) },
  { slug: "polmaraton-1-32", distance: "hm", targetSeconds: hms(1, 32) },
  { slug: "polmaraton-1-37", distance: "hm", targetSeconds: hms(1, 37) },
  { slug: "polmaraton-1-57", distance: "hm", targetSeconds: hms(1, 57) },
  { slug: "polmaraton-2-25", distance: "hm", targetSeconds: hms(2, 25) },
  { slug: "polmaraton-2-35", distance: "hm", targetSeconds: hms(2, 35) },
  { slug: "polmaraton-2-40", distance: "hm", targetSeconds: hms(2, 40) },
  { slug: "maraton-3-05", distance: "marathon", targetSeconds: hms(3, 5) },
  { slug: "maraton-3-55", distance: "marathon", targetSeconds: hms(3, 55) },
  { slug: "maraton-4-05", distance: "marathon", targetSeconds: hms(4, 5) },
  { slug: "maraton-4-20", distance: "marathon", targetSeconds: hms(4, 20) },
  { slug: "maraton-4-25", distance: "marathon", targetSeconds: hms(4, 25) },
  { slug: "maraton-4-35", distance: "marathon", targetSeconds: hms(4, 35) },
  { slug: "maraton-4-40", distance: "marathon", targetSeconds: hms(4, 40) },
  { slug: "maraton-4-50", distance: "marathon", targetSeconds: hms(4, 50) },
  { slug: "50-km-5-h", distance: "50k", targetSeconds: hms(5, 0) },
  { slug: "50-km-6-h", distance: "50k", targetSeconds: hms(6, 0) },
  { slug: "50-km-7-h", distance: "50k", targetSeconds: hms(7, 0) },
  { slug: "100-km-10-h", distance: "100k", targetSeconds: hms(10, 0) },
  { slug: "100-km-12-h", distance: "100k", targetSeconds: hms(12, 0) },
  { slug: "100-km-14-h", distance: "100k", targetSeconds: hms(14, 0) },
  { slug: "100-km-16-h", distance: "100k", targetSeconds: hms(16, 0) },
  { slug: "100-km-24-h", distance: "100k", targetSeconds: hms(24, 0) },
];

export const RACE_TARGETS: readonly RaceTarget[] = TARGET_DEFS.map((d) => ({
  ...d,
  distanceKm: TARGET_DISTANCE_KM[d.distance],
  stepKm: KM_STEP_DISTANCES.includes(d.distance) ? 1 : ULTRA_STEP_DISTANCES.includes(d.distance) ? RACE_TARGET_ULTRA_STEP_KM : RACE_TARGET_STEP_KM,
  label: formatDuration(d.targetSeconds),
}));

export const raceTargetBySlug = (slug: string): RaceTarget | undefined => RACE_TARGETS.find((r) => r.slug === slug);

/** Negative split w wariancie: druga połowa o 2% szybsza od pierwszej średniej (jak w kalkulatorze opaski). */
export const RACE_TARGET_NEGATIVE_PERCENT = 2;

export interface RaceTargetRow {
  distanceKm: number;
  /** „5 km”, na końcu „Meta” rozstrzyga strona (isFinish) */
  isFinish: boolean;
  elapsed: string;
  pace: string;
  elapsedSeconds: number;
}

export interface RaceTargetPlan {
  target: RaceTarget;
  /** średnie tempo, „5:41” */
  averagePace: string;
  averagePaceSeconds: number;
  even: RaceTargetRow[];
  negative: RaceTargetRow[];
}

function rows(target: RaceTarget, negativePercent: number): RaceTargetRow[] {
  const band = paceBand({
    distanceKm: target.distanceKm,
    timeSeconds: target.targetSeconds,
    stepKm: target.stepKm,
    negativePercent,
  });
  return band.map((r, i) => ({
    distanceKm: r.distanceKm,
    isFinish: i === band.length - 1,
    elapsedSeconds: r.elapsedSeconds,
    elapsed: formatDuration(r.elapsedSeconds),
    pace: formatPace(r.paceSecPerKm),
  }));
}

/** Tabele międzyczasów co 5 km: tempo równe i negative split. */
export function raceTargetPlan(target: RaceTarget): RaceTargetPlan {
  const averagePaceSeconds = target.targetSeconds / target.distanceKm;
  return {
    target,
    averagePace: formatPace(averagePaceSeconds),
    averagePaceSeconds,
    even: rows(target, 0),
    negative: rows(target, RACE_TARGET_NEGATIVE_PERCENT),
  };
}

/** Distances (km) for which FAQ answers can quote an even-pace split time. */
export const RACE_TARGET_FAQ_SPLIT_KM = [2, 4, 5, 8] as const;

export type RaceTargetFaqValues = Record<"pace" | "speed" | "tHalf" | `t${(typeof RACE_TARGET_FAQ_SPLIT_KM)[number]}`, string>;

/**
 * Numbers quoted in the FAQ answers of /tempo/<slug>, all computed from the target:
 * average pace, speed in km/h (Polish decimal comma), even-pace time at 2/4/5/8 km and at half distance.
 */
export function raceTargetFaqValues(target: RaceTarget): RaceTargetFaqValues {
  const { averagePace, averagePaceSeconds } = raceTargetPlan(target);
  const at = (km: number) => formatDuration(Math.round(averagePaceSeconds * km));
  return {
    pace: averagePace,
    speed: round1(3600 / averagePaceSeconds).toFixed(1).replace(".", ","),
    t2: at(2),
    t4: at(4),
    t5: at(5),
    t8: at(8),
    tHalf: at(target.distanceKm / 2),
  };
}

// Hub /tempo: tabele „czas docelowy → średnie tempo i prędkość” dla czterech dystansów.

export interface TempoHubDistance {
  /** klucz tekstów strony: calc.tempoHub.distances.<key> */
  key: "marathon" | "hm" | "20k" | "15k" | "10k" | "5k";
  distanceKm: number;
  fromSeconds: number;
  toSeconds: number;
  stepSeconds: number;
}

const STEP_5_MIN = 5 * 60;

export const TEMPO_HUB_DISTANCES: readonly TempoHubDistance[] = [
  { key: "marathon", distanceKm: DISTANCE_KM.marathon, fromSeconds: hms(2, 45), toSeconds: hms(6, 0), stepSeconds: STEP_5_MIN },
  { key: "hm", distanceKm: DISTANCE_KM.hm, fromSeconds: hms(1, 15), toSeconds: hms(2, 45), stepSeconds: STEP_5_MIN },
  { key: "20k", distanceKm: 20, fromSeconds: hms(1, 40), toSeconds: hms(2, 0), stepSeconds: STEP_5_MIN },
  { key: "15k", distanceKm: 15, fromSeconds: hms(1, 15), toSeconds: hms(1, 30), stepSeconds: STEP_5_MIN },
  { key: "10k", distanceKm: DISTANCE_KM["10k"], fromSeconds: hms(0, 40), toSeconds: hms(1, 20), stepSeconds: STEP_5_MIN },
  { key: "5k", distanceKm: DISTANCE_KM["5k"], fromSeconds: hms(0, 20), toSeconds: hms(0, 50), stepSeconds: STEP_5_MIN },
];

export interface TempoHubRow {
  targetSeconds: number;
  /** „3:45:00” */
  time: string;
  /** „5:20” */
  pace: string;
  /** km/h z jednym miejscem po przecinku */
  speedKmh: number;
  /** adres /tempo/<slug>, gdy istnieje strona celu */
  slug: string | null;
}

/** Wiersze tabeli celów dla dystansu; slug tylko tam, gdzie istnieje strona w RACE_TARGETS. */
export function tempoHubRows(def: TempoHubDistance): TempoHubRow[] {
  const rows: TempoHubRow[] = [];
  for (let sec = def.fromSeconds; sec <= def.toSeconds; sec += def.stepSeconds) {
    const paceSec = paceFrom(sec, def.distanceKm);
    if (paceSec === null) return [];
    const page = RACE_TARGETS.find((r) => r.distanceKm === def.distanceKm && r.targetSeconds === sec);
    rows.push({
      targetSeconds: sec,
      time: formatDuration(sec),
      pace: formatPace(paceSec),
      speedKmh: round1(3600 / paceSec),
      slug: page?.slug ?? null,
    });
  }
  return rows;
}
