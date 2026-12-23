// Eating window (#2145): average time of the first and the last meal of the day over a week — a neutral fact for the
// weekly nutrition card, no advice. Times are Europe/Warsaw (the shared helpers in activity-model.ts). A meal eaten
// after midnight but logged for the previous day counts on that day (e.g. 0:30 → 24:30 of the logged day).

import { warsawDateTimeToIso, warsawLocalDate, warsawLocalTime } from "./activity-model";
import { daysBetween } from "./calendar";
import { isOpenDay } from "./local-day";

export const EATING_WINDOW_RULES = {
  /** days (each with at least `minMealsPerDay` timed meals) needed before the line is shown */
  minDays: 4,
  minMealsPerDay: 2,
  /** averages are rounded to this many minutes */
  roundToMin: 5,
} as const;

export interface EatingWindowDay {
  /** the day the meals were logged for, YYYY-MM-DD */
  date: string;
  /** `created_at` (when the meal was saved) is used only when no eating time was set and it falls on the meal's day */
  meals: readonly { eaten_at: string | null; created_at?: string | null }[];
}

export interface EatingWindow {
  /** average first meal, minutes after the day's local midnight (rounded to 5 min) */
  firstAvgMin: number;
  /** average last meal, minutes after the day's local midnight; can pass 1440 for meals after midnight */
  lastAvgMin: number;
  /** days that counted */
  days: number;
  /** true when some times are the moment the meal was saved (no eating time set) — the UI says so */
  fromSaveTime: boolean;
}

/** Minutes after local midnight of `date` for a meal time; null when the time is missing, invalid or more than a day off. */
export function mealMinutesOnDay(date: string, eatenAt: string | null): number | null {
  if (eatenAt === null || !Number.isFinite(Date.parse(eatenAt))) return null;
  const match = /^(\d{2}):(\d{2})$/.exec(warsawLocalTime(eatenAt));
  if (!match) return null;
  const offsetDays = daysBetween(date, warsawLocalDate(eatenAt));
  if (offsetDays < 0 || offsetDays > 1) return null;
  return offsetDays * 1440 + Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Time of one meal on its day: the eating time when set, else the save time when the meal was saved that same day
 * (a meal back-filled on a later day has no usable time). `saved` tells which one was used.
 */
export function mealTimeOnDay(date: string, meal: { eaten_at: string | null; created_at?: string | null }): { minutes: number; saved: boolean } | null {
  const eaten = mealMinutesOnDay(date, meal.eaten_at);
  if (eaten !== null) return { minutes: eaten, saved: false };
  const at = meal.created_at ?? null;
  if (at === null || !Number.isFinite(Date.parse(at)) || warsawLocalDate(at) !== date) return null;
  const minutes = mealMinutesOnDay(date, at);
  return minutes === null ? null : { minutes, saved: true };
}

/**
 * Average first and last meal over finished days (today is still open) that have at least two timed meals; null with
 * fewer than `minDays` such days. Rounded to `roundToMin` minutes; format with `formatClockMinutes` (never "7:60").
 */
export function eatingWindow(days: readonly EatingWindowDay[], today: string): EatingWindow | null {
  const R = EATING_WINDOW_RULES;
  const firsts: number[] = [];
  const lasts: number[] = [];
  let fromSaveTime = false;
  for (const d of days) {
    if (isOpenDay(d.date, today) || d.date > today) continue;
    const times = d.meals.map((m) => mealTimeOnDay(d.date, m)).filter((m): m is { minutes: number; saved: boolean } => m !== null);
    const minutes = times.map((x) => x.minutes);
    if (minutes.length >= R.minMealsPerDay && times.some((x) => x.saved)) fromSaveTime = true;
    if (minutes.length < R.minMealsPerDay) continue;
    firsts.push(Math.min(...minutes));
    lasts.push(Math.max(...minutes));
  }
  if (firsts.length < R.minDays) return null;
  const avg = (v: number[]) => Math.round(v.reduce((s, x) => s + x, 0) / v.length / R.roundToMin) * R.roundToMin;
  return { firstAvgMin: avg(firsts), lastAvgMin: avg(lasts), days: firsts.length, fromSaveTime };
}

// Meal time field (#2199): the optional "HH:MM" the user types in the add/edit meal forms, stored as `eaten_at`.

/** `HH:MM` 00:00–23:59 (also quick typing: "7.30", "730"), or empty (no time). The form boundary check; the stored value comes from `mealTimeToIso`. */
export function parseMealTime(text: string): { ok: true; time: string | null } | { ok: false } {
  const trimmed = text.trim();
  if (trimmed === "") return { ok: true, time: null };
  const match = /^(\d{1,2})[:.]?(\d{2})$/.exec(trimmed);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return { ok: false };
  return { ok: true, time: `${match[1]!.padStart(2, "0")}:${match[2]}` };
}

/** The instant for "HH:MM" on `day` in Europe/Warsaw (DST-safe), as ISO UTC; null for an empty or invalid time. */
export function mealTimeToIso(day: string, text: string): string | null {
  const parsed = parseMealTime(text);
  if (!parsed.ok || parsed.time === null) return null;
  return warsawDateTimeToIso(day, parsed.time);
}

/** "HH:MM" for the edit form: the eating time when it falls on `day` itself; "" when missing or after midnight. */
export function mealTimeInputOf(day: string, eatenAt: string | null): string {
  if (eatenAt === null || !Number.isFinite(Date.parse(eatenAt)) || warsawLocalDate(eatenAt) !== day) return "";
  return warsawLocalTime(eatenAt);
}

/** Prefill of the add form: the current Warsaw time when logging for today, empty for any other day. */
export function defaultMealTimeInput(day: string, now: Date): string {
  const iso = now.toISOString();
  return warsawLocalDate(iso) === day ? warsawLocalTime(iso) : "";
}
