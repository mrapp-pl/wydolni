// Sleep balance: logged sleep over the last 7 days against the user's own usual, as one neutral number.
// Only logged nights count (an unlogged night is skipped, never treated as 0 h). Descriptive, never advice.

import { addDays } from "./calendar";
import { round1 } from "./round";
import { SLEEP_CONSISTENCY, type SleepDay } from "./sleep-consistency";

export interface SleepBalance {
  /** logged nights in the window */
  nights: number;
  /** summed logged hours in the window */
  totalHours: number;
  /** hours per night used as "usual": the explicit target, or the 28-day median before the window */
  targetHours: number;
  /** true when `targetHours` came from the caller instead of the user's own history */
  fromTarget: boolean;
  /** total minus `nights` x target (negative = less than usual) */
  balanceHours: number;
  /** each logged night minus the target, oldest first */
  perNight: { day: string; diffHours: number }[];
}

const median = (v: readonly number[]): number => {
  const s = [...v].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

const valid = (h: unknown): h is number =>
  typeof h === "number" && Number.isFinite(h) && h >= SLEEP_CONSISTENCY.minHours && h <= SLEEP_CONSISTENCY.maxHours;

/**
 * 7 days ending `today`. Needs at least 4 logged nights in the window, and either a valid `targetHours` or at least
 * 5 logged nights in the 28 days before the window (otherwise null).
 */
export function sleepBalance(days: readonly SleepDay[], today: string, targetHours?: number): SleepBalance | null {
  const C = SLEEP_CONSISTENCY;
  const byDay = new Map<string, number>();
  for (const d of days) if (valid(d.sleepHours)) byDay.set(d.day, d.sleepHours);
  const from = addDays(today, -(C.windowDays - 1));
  const baseFrom = addDays(from, -C.baselineDays);
  const win: { day: string; h: number }[] = [];
  const base: number[] = [];
  for (const [day, h] of byDay) {
    if (day > today) continue;
    if (day >= from) win.push({ day, h });
    else if (day >= baseFrom) base.push(h);
  }
  if (win.length < C.minNights) return null;
  const explicit = valid(targetHours);
  if (!explicit && base.length < C.minBaselineNights) return null;
  const target = explicit ? targetHours : median(base);
  win.sort((a, b) => (a.day < b.day ? -1 : 1));
  const total = win.reduce((s, n) => s + n.h, 0);
  return {
    nights: win.length,
    totalHours: round1(total),
    targetHours: round1(target),
    fromTarget: explicit,
    // From the target as shown (rounded), so the balance agrees with the per-night gaps next to it (#2209).
    balanceHours: round1(total - win.length * round1(target)),
    perNight: win.map((n) => ({ day: n.day, diffHours: round1(n.h - round1(target)) })),
  };
}

export interface SleepNightBar {
  day: string;
  diffHours: number;
  /** bar height as a fraction of the half-height, -1…1 (negative = shorter than usual); scale is at least ±1 h so tiny gaps stay tiny */
  ratio: number;
}

/** Per-night bars for a strip next to the balance line: gaps against the user's own usual, no judgement. */
export function sleepNightBars(balance: Pick<SleepBalance, "perNight">): SleepNightBar[] {
  const scale = Math.max(1, ...balance.perNight.map((n) => Math.abs(n.diffHours)));
  return balance.perNight.map((n) => ({ day: n.day, diffHours: n.diffHours, ratio: Math.round((n.diffHours / scale) * 100) / 100 + 0 }));
}

export interface SleepStripSlot {
  day: string;
  /** null = night not logged: a gap in the strip, never 0 h */
  diffHours: number | null;
  /** bar height as a fraction of the half-height, -1…1; null for a gap */
  ratio: number | null;
}

/** One slot per calendar day of the window ending `today` (oldest first); unlogged nights are gaps, not zero. */
export function sleepStripSlots(balance: Pick<SleepBalance, "perNight">, today: string): SleepStripSlot[] {
  const byDay = new Map(sleepNightBars(balance).map((b) => [b.day, b]));
  const days = Array.from({ length: SLEEP_CONSISTENCY.windowDays }, (_, i) => addDays(today, i - (SLEEP_CONSISTENCY.windowDays - 1)));
  return days.map((day) => {
    const bar = byDay.get(day);
    return { day, diffHours: bar?.diffHours ?? null, ratio: bar?.ratio ?? null };
  });
}
