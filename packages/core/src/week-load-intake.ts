// Weekly training load next to average intake and weight-trend change (last 8 ISO weeks, Mon–Sun).
// Descriptive only: no causal wording, no judgement. Weeks with thin logging are flagged, never zero-filled.
// Load = running minutes (run totals carry no RPE here); the current week is partial and flagged as such.

import { addDays, startOfWeek } from "./calendar";
import { weightTrendSeries, type EnergyDay } from "./adaptive-tdee";
import { isOpenDay } from "./local-day";
import { round1 } from "./round";
import type { StrengthWeekCount } from "./strength-weeks";

export const WEEK_LOAD_INTAKE = {
  weeks: 8,
  /** logged-intake days needed in a week to show its average */
  minKcalDays: 3,
  /** a week with fewer logged intake days than this is marked as partly logged */
  fullKcalDays: 6,
} as const;

export interface RunTotal {
  /** local date YYYY-MM-DD */
  date: string;
  distanceKm: number;
  durationS: number;
}

export interface WeekLoadRow {
  /** Monday of the week, YYYY-MM-DD */
  weekStart: string;
  runKm: number;
  runMinutes: number;
  /** average logged intake in kcal without today (still being logged); null with fewer than `minKcalDays` logged days */
  avgKcal: number | null;
  kcalDays: number;
  /** weight trend at week end minus at previous week end, kg (1 decimal); null without trend points on both sides */
  weightTrendDeltaKg: number | null;
  /** true when intake is logged on fewer than `fullKcalDays` days (or the week is not over) */
  partial: boolean;
  /** the week that contains `today` (not over yet) */
  current: boolean;
}

const num = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** Last 8 weeks oldest → newest, ending with the week of `today`. Empty when there is no run, intake or weight at all. */
export function weekLoadVsIntake(days: readonly EnergyDay[], runs: readonly RunTotal[], today: string): WeekLoadRow[] {
  const C = WEEK_LOAD_INTAKE;
  const thisWeek = startOfWeek(today);
  const first = addDays(thisWeek, -7 * (C.weeks - 1));
  const trend = weightTrendSeries([...days]);
  const trendAt = (end: string): number | null => {
    let v: number | null = null;
    for (const p of trend) {
      if (p.day > end) break;
      if (num(p.trendKg)) v = p.trendKg;
    }
    return v;
  };
  const rows: WeekLoadRow[] = [];
  for (let i = 0; i < C.weeks; i++) {
    const weekStart = addDays(first, 7 * i);
    const weekEnd = addDays(weekStart, 6);
    const current = weekStart === thisWeek;
    const kcal = days.filter((d) => d.day >= weekStart && d.day <= weekEnd && !isOpenDay(d.day, today) && num(d.intakeKcal) && d.intakeKcal > 0).map((d) => d.intakeKcal as number);
    const inWeek = runs.filter((r) => r.date >= weekStart && r.date <= weekEnd && num(r.distanceKm) && r.distanceKm >= 0);
    const seconds = inWeek.reduce((s, r) => s + (num(r.durationS) ? r.durationS : 0), 0);
    const end = trendAt(weekEnd > today ? today : weekEnd);
    const prev = trendAt(addDays(weekStart, -1));
    rows.push({
      weekStart,
      runKm: round1(inWeek.reduce((s, r) => s + r.distanceKm, 0)),
      runMinutes: Math.round(seconds / 60),
      avgKcal: kcal.length >= C.minKcalDays ? Math.round(kcal.reduce((a, b) => a + b, 0) / kcal.length) : null,
      kcalDays: kcal.length,
      weightTrendDeltaKg: end !== null && prev !== null ? round1(end - prev) + 0 : null,
      partial: current || kcal.length < C.fullKcalDays,
      current,
    });
  }
  const any = rows.some((r) => r.runKm > 0 || r.kcalDays > 0 || r.weightTrendDeltaKg !== null);
  return any ? rows : [];
}

export interface WeekLoadLine {
  weekStart: string;
  runKm: number;
  runMinutes: number;
  avgKcal: number;
  kcalDays: number;
}

/**
 * One-line summary of the last finished week (Mon–Sun) for small screens. Descriptive only.
 * Null unless that week has both running and enough logged intake days (same rule as the table: no empty placeholder).
 */
export function weekLoadIntakeLine(rows: readonly WeekLoadRow[]): WeekLoadLine | null {
  const last = [...rows].reverse().find((r) => !r.current);
  if (!last || last.avgKcal === null || last.runMinutes <= 0) return null;
  return { weekStart: last.weekStart, runKm: last.runKm, runMinutes: last.runMinutes, avgKcal: last.avgKcal, kcalDays: last.kcalDays };
}

// ---------- CSV of the table (#2178) ----------

/**
 * Rows for the downloaded table. Runs from Strava never go to a file (same rule as the other exports), so when the
 * period has any, the weeks are counted again without them; otherwise these are the rows shown on the screen.
 */
export function weekLoadExportRows(
  shown: readonly WeekLoadRow[],
  days: readonly EnergyDay[],
  runs: readonly (RunTotal & { source?: string | null })[],
  today: string,
): WeekLoadRow[] {
  const from = shown[0]?.weekStart;
  if (from === undefined || !runs.some((r) => r.source === "strava" && r.date >= from)) return [...shown];
  return weekLoadVsIntake(days, runs.filter((r) => r.source !== "strava"), today);
}

export const WEEK_TABLE_CSV_HEADER = [
  "tydzień od",
  "bieganie (km)",
  "bieganie (min)",
  "śr. kcal",
  "dni z zapisanym jedzeniem",
  "zmiana trendu wagi (kg)",
  "tydzień niepełny",
] as const;
/** Appended only with the strength module on, like the column on the screen. */
export const WEEK_TABLE_CSV_STRENGTH_HEADER = ["siłownia: zrobione", "siłownia: zaplanowane"] as const;

const csvNumber = (v: number | null, digits: number): string => (num(v) ? v.toFixed(digits).replace(".", ",") : "");

/**
 * The 8-week table as CSV: the rows and numbers from Trends, oldest first. Polish Excel conventions (";" separator,
 * decimal comma, UTF-8 BOM). A missing value is an empty cell, never 0; a partial week says "tak". `strength` follows
 * the order of the table's weeks (`strengthWeeksTable` from the same first Monday). `columns` = the module columns of
 * the screen (`weekLoadColumns`): a hidden one is not in the file, and without nutrition only the current week is partial.
 */
export function weekTableCsv(
  rows: readonly WeekLoadRow[],
  strength: readonly (StrengthWeekCount | null)[] | null = null,
  { running, nutrition }: { running: boolean; nutrition: boolean } = { running: true, nutrition: true },
): string {
  const [week, km, min, kcal, kcalDays, weight, partial] = WEEK_TABLE_CSV_HEADER;
  const header = [week, ...(running ? [km, min] : []), ...(nutrition ? [kcal, kcalDays] : []), weight, partial, ...(strength ? WEEK_TABLE_CSV_STRENGTH_HEADER : [])];
  const lines: string[] = [header.join(";")];
  rows.forEach((r, i) => {
    const gym = strength?.[i] ?? null;
    lines.push(
      [
        r.weekStart,
        ...(running ? [csvNumber(r.runKm, 1), csvNumber(r.runMinutes, 0)] : []),
        ...(nutrition ? [csvNumber(r.avgKcal, 0), String(r.kcalDays)] : []),
        csvNumber(r.weightTrendDeltaKg, 1),
        (nutrition ? r.partial : r.current) ? "tak" : "",
        ...(strength ? [gym ? String(gym.done) : "", gym ? String(gym.planned) : ""] : []),
      ].join(";"),
    );
  });
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export const weekTableCsvName = (today: string): string => `wydolni-8-tygodni-${today}.csv`;
