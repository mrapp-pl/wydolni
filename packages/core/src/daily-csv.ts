// One combined daily CSV: nutrition, water, weight, sleep, resting HR, HRV, steps, training and strength sessions joined by local day.
// Pure, no I/O. The caller passes the signed-in user's own rows; a day without data in a column is an empty cell, never 0.
// Polish Excel: ";" separator, decimal comma, UTF-8 BOM (same conventions as activity-csv and wellness-csv).

import { addDays, isIsoDate } from "./calendar";
import { type CsvActivity } from "./activity-csv";
import { type MealValues, mealTotals } from "./meals";
import { round1 } from "./round";
import { type StrengthDay } from "./strength-daily";
import { formatDuration } from "./time";
import { type WellnessRow } from "./wellness";

export const DAILY_CSV_HEADER = [
  "data",
  "kcal",
  "białko (g)",
  "węglowodany (g)",
  "tłuszcz (g)",
  "woda (ml)",
  "waga (kg)",
  "sen (h:mm)",
  "tętno spoczynkowe",
  "HRV (ms)",
  "kroki",
  "treningi (liczba)",
  "dystans (km)",
  "czas treningu",
  "siłownia: sesje",
  "siłownia: serie",
  "siłownia: tonaż (kg)",
] as const;

/** Safety cap so a bad range cannot produce millions of rows (about 27 years). */
export const DAILY_CSV_MAX_DAYS = 10000;

export interface DailyCsvMeal extends MealValues {
  day: string;
}

export interface DailyCsvInput {
  /** inclusive local days, YYYY-MM-DD */
  from: string;
  to: string;
  meals?: readonly DailyCsvMeal[];
  water?: readonly { day: string; ml: number }[];
  wellness?: readonly WellnessRow[];
  activities?: readonly CsvActivity[];
  /** the user's own strength log per day (`strengthDays`); new columns are appended, earlier ones keep their order */
  strength?: readonly StrengthDay[];
}

const finite = (v: number | null | undefined): v is number => v !== null && v !== undefined && Number.isFinite(v);

function decimal(value: number | null | undefined, digits: number): string {
  return finite(value) ? value.toFixed(digits).replace(".", ",") : "";
}

function sleepHm(minutes: number | null | undefined): string {
  if (!finite(minutes) || minutes < 0) return "";
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function groupBy<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const k = key(row);
    const list = map.get(k);
    if (list) list.push(row);
    else map.set(k, [row]);
  }
  return map;
}

/** All local days from..to inclusive, or [] for an invalid or oversized range. */
function daysInRange(from: string, to: string): string[] {
  if (!isIsoDate(from) || !isIsoDate(to) || from > to) return [];
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    days.push(d);
    if (days.length > DAILY_CSV_MAX_DAYS) return [];
  }
  return days;
}

/**
 * One row per local day in the range (empty days are skipped), oldest first. Missing data is an empty cell.
 * Strava-sourced activities are excluded (cache rule). Returns the header only when nothing falls in the range.
 */
export function dailyExportCsv(input: DailyCsvInput): string {
  const days = daysInRange(input.from, input.to);
  const meals = groupBy(input.meals ?? [], (m) => m.day);
  const water = groupBy(input.water ?? [], (w) => w.day);
  const wellness = groupBy(input.wellness ?? [], (w) => w.day);
  const activities = groupBy((input.activities ?? []).filter((a) => a.source !== "strava"), (a) => a.local_date);

  const strength = groupBy(input.strength ?? [], (d) => d.day);

  const lines: string[] = [DAILY_CSV_HEADER.join(";")];
  for (const day of days) {
    const dayMeals = (meals.get(day) ?? []).filter((m) => [m.kcal, m.protein_g, m.carbs_g, m.fat_g].some(finite));
    const totals = dayMeals.length > 0 ? mealTotals(dayMeals.slice()) : null;
    const ml = (water.get(day) ?? []).reduce((sum, w) => sum + (finite(w.ml) && w.ml > 0 ? w.ml : 0), 0);
    // several wellness rows for one day should not happen; the last one wins
    const w = (wellness.get(day) ?? []).at(-1);
    const acts = activities.get(day) ?? [];
    const meters = acts.reduce((sum, a) => sum + (finite(a.distance_m) && a.distance_m > 0 ? a.distance_m : 0), 0);
    const seconds = acts.reduce((sum, a) => sum + (finite(a.duration_s) && a.duration_s > 0 ? a.duration_s : 0), 0);

    const gym = strength.get(day) ?? [];
    const gymSets = gym.reduce((sum, d) => sum + d.sets, 0);
    const gymSessions = gym.reduce((sum, d) => sum + d.sessions, 0);
    const gymKg = gym.reduce((sum, d) => sum + d.tonnageKg, 0);

    const cells = [
      totals ? decimal(Math.round(totals.kcal), 0) : "",
      totals ? decimal(round1(totals.proteinG), 1) : "",
      totals ? decimal(round1(totals.carbsG), 1) : "",
      totals ? decimal(round1(totals.fatG), 1) : "",
      ml > 0 ? decimal(Math.round(ml), 0) : "",
      decimal(w?.weight_kg, 2),
      sleepHm(w?.sleep_minutes),
      decimal(w?.resting_hr, 0),
      decimal(w?.hrv_ms, 0),
      decimal(w?.steps, 0),
      acts.length > 0 ? String(acts.length) : "",
      meters > 0 ? decimal(meters / 1000, 2) : "",
      seconds > 0 ? formatDuration(seconds) : "",
      gymSets > 0 ? String(gymSessions) : "",
      gymSets > 0 ? String(gymSets) : "",
      gymSets > 0 && gymKg > 0 ? decimal(gymKg, 0) : "",
    ];
    if (cells.every((c) => c === "")) continue;
    lines.push([day, ...cells].join(";"));
  }
  return `﻿${lines.join("\r\n")}\r\n`;
}

/** True when the CSV has at least one data row (header + BOM only → false). */
export const dailyCsvHasRows = (csv: string): boolean => csv.split("\r\n").length > 2;
