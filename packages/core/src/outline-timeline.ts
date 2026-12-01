// Konspekt zajęć (#1271): oś czasu jednej jednostki — rozgrzewka, część główna z odcinków, schłodzenie.
// Czysta funkcja: sumy czasu i dystansu oraz godziny „co o której” (Europe/Warsaw, bez dat). Bez imion i danych osobowych.
// Czasy w sekundach (całkowitych), godziny przez `clockAt` z race-day.ts; wyświetlanie czasu — helpery z time.ts.

import { clockAt, parseClockTime } from "./race-day";

export const OUTLINE_MAX_BLOCKS = 10;
export const OUTLINE_LIMITS = {
  minutes: { min: 1, max: 180 },
  reps: { min: 1, max: 30 },
  distanceM: { min: 50, max: 10_000 },
  restS: { min: 0, max: 1800 },
  paceSPerKm: { min: 120, max: 900 },
} as const;

/** Rozgrzewka albo schłodzenie: czas w minutach; tempo (opcjonalne) pozwala policzyć dystans. */
export interface OutlineTimedBlock {
  kind: "warmup" | "cooldown";
  minutes: number;
  paceSPerKm?: number;
}

/** Część główna: powtórzenia odcinków z przerwą (przerwa po każdym odcinku poza ostatnim; jej dystans nie jest liczony). */
export interface OutlineMainBlock {
  kind: "main";
  reps: number;
  distanceM: number;
  paceSPerKm: number;
  restS: number;
}

export type OutlineBlock = OutlineTimedBlock | OutlineMainBlock;

export interface OutlineRow {
  kind: OutlineBlock["kind"];
  /** godzina rozpoczęcia i zakończenia "HH:MM" */
  start: string;
  end: string;
  /** przesunięcie dnia względem startu zajęć (0 = ten sam dzień, 1 = po północy) */
  startDayOffset: number;
  endDayOffset: number;
  durationS: number;
  /** km w bloku; null, gdy nie podano tempa */
  distanceKm: number | null;
}

export interface OutlineTimeline {
  rows: OutlineRow[];
  totalS: number;
  /** suma km z bloków, które mają dystans */
  totalKm: number;
  /** false, gdy któryś blok nie ma dystansu (suma jest wtedy dolną granicą) */
  distanceComplete: boolean;
  endTime: string;
  endDayOffset: number;
}

const inRange = (v: number, r: { min: number; max: number }) => Number.isFinite(v) && v >= r.min && v <= r.max;

function blockMetrics(block: OutlineBlock): { durationS: number; distanceKm: number | null } | null {
  if (block.kind === "main") {
    if (!Number.isInteger(block.reps) || !inRange(block.reps, OUTLINE_LIMITS.reps)) return null;
    if (!inRange(block.distanceM, OUTLINE_LIMITS.distanceM) || !inRange(block.paceSPerKm, OUTLINE_LIMITS.paceSPerKm)) return null;
    if (!inRange(block.restS, OUTLINE_LIMITS.restS)) return null;
    const repS = Math.round((block.distanceM / 1000) * block.paceSPerKm);
    return { durationS: block.reps * repS + (block.reps - 1) * Math.round(block.restS), distanceKm: (block.reps * block.distanceM) / 1000 };
  }
  if (block.kind !== "warmup" && block.kind !== "cooldown") return null;
  if (!Number.isInteger(block.minutes) || !inRange(block.minutes, OUTLINE_LIMITS.minutes)) return null;
  if (block.paceSPerKm === undefined) return { durationS: block.minutes * 60, distanceKm: null };
  if (!inRange(block.paceSPerKm, OUTLINE_LIMITS.paceSPerKm)) return null;
  return { durationS: block.minutes * 60, distanceKm: (block.minutes * 60) / block.paceSPerKm };
}

/** Oś czasu zajęć od godziny `startTime` ("HH:MM"). Wejście poza limitami (1–10 bloków) → null. */
export function outlineTimeline(blocks: readonly OutlineBlock[], startTime: string): OutlineTimeline | null {
  const start = parseClockTime(startTime);
  if (start === null || start >= 1440) return null;
  if (blocks.length < 1 || blocks.length > OUTLINE_MAX_BLOCKS) return null;
  const rows: OutlineRow[] = [];
  let elapsedS = 0;
  let totalKm = 0;
  let complete = true;
  for (const block of blocks) {
    const m = blockMetrics(block);
    if (!m) return null;
    const from = clockAt(start + elapsedS / 60);
    const to = clockAt(start + (elapsedS + m.durationS) / 60);
    rows.push({
      kind: block.kind,
      start: from.time,
      end: to.time,
      startDayOffset: from.dayOffset,
      endDayOffset: to.dayOffset,
      durationS: m.durationS,
      distanceKm: m.distanceKm,
    });
    elapsedS += m.durationS;
    if (m.distanceKm === null) complete = false;
    else totalKm += m.distanceKm;
  }
  const end = clockAt(start + elapsedS / 60);
  return { rows, totalS: elapsedS, totalKm, distanceComplete: complete, endTime: end.time, endDayOffset: end.dayOffset };
}
