// Weekly training load next to average intake and weight-trend change (last 8 ISO weeks, Mon–Sun).
// Descriptive only: no causal wording, no judgement. Weeks with thin logging are flagged, never zero-filled.
// Load = running minutes (run totals carry no RPE here); the current week is partial and flagged as such.

import { addDays, startOfWeek } from "./calendar";
import { weightTrendSeries, type EnergyDay } from "./adaptive-tdee";
import { round1 } from "./round";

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
  /** average logged intake in kcal; null with fewer than `minKcalDays` logged days */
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
    const kcal = days.filter((d) => d.day >= weekStart && d.day <= weekEnd && num(d.intakeKcal) && d.intakeKcal > 0).map((d) => d.intakeKcal as number);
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

// ---------- CSV (issue #2178) ----------

export const WEEK_TABLE_CSV_HEADER = [
  "tydzień od",
  "bieganie (km)",
  "bieganie (min)",
  "śr. kcal",
  "dni z zapisanym jedzeniem",
  "trend wagi (kg)",
  "tydzień niepełny",
] as const;

const decimal = (v: number | null, digits: number): string => (num(v) ? v.toFixed(digits).replace(".", ",") : "");
const signedDecimal = (v: number | null): string => (num(v) ? `${v > 0 ? "+" : ""}${v.toFixed(1).replace(".", ",")}` : "");

/**
 * The 8-week table as CSV for a spreadsheet: same rows and numbers as on Trends, oldest first. Polish Excel
 * conventions (";" separator, decimal comma, UTF-8 BOM). Missing values are empty cells, never 0; a partial week
 * (thin intake logging or the current week) says "tak".
 */
export function weekTableCsv(rows: readonly WeekLoadRow[]): string {
  const lines: string[] = [WEEK_TABLE_CSV_HEADER.join(";")];
  for (const r of [...rows].sort((a, b) => a.weekStart.localeCompare(b.weekStart))) {
    lines.push(
      [
        r.weekStart,
        decimal(r.runKm, 1),
        num(r.runMinutes) ? String(Math.round(r.runMinutes)) : "",
        decimal(r.avgKcal, 0),
        String(r.kcalDays),
        signedDecimal(r.weightTrendDeltaKg),
        r.partial ? "tak" : "",
      ].join(";"),
    );
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** File name: `wydolni-8-tygodni-<today>.csv`. */
export const weekTableCsvName = (today: string): string => `wydolni-8-tygodni-${today}.csv`;
