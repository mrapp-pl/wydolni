// Sleep balance: logged sleep over the last 7 days against the user's own usual, as one neutral number.
// Only logged nights count (an unlogged night is skipped, never treated as 0 h). Descriptive, never advice.

import { addDays } from "./calendar";
import { round1 } from "./round";
import { isLongDay, isQualityDay, type AdaptDay } from "./plan-adapt";
import type { ReadinessVerdict } from "./readiness";
import { mean } from "./stats";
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

export interface SleepShort {
  /** average sleep of the recent nights, hours (one decimal) */
  avgHours: number;
  /** the user's own usual, hours (one decimal) */
  usualHours: number;
  /** how far below the usual, minutes */
  diffMin: number;
}

export interface SleepBelowUsualRules {
  /** recent window ending on `today` (wake-up days) and the logged nights needed in it */
  days: number;
  minNights: number;
  /** logged nights needed in the 28 days before the window */
  minBaselineNights: number;
  /** the recent average must be at least this many minutes below the usual */
  shortMin: number;
}

/** Average of the recent nights against the user's own average of the 28 days before them; null with thin data or no clear drop. */
export function sleepBelowUsual(nights: readonly { day: string; sleepHours?: number | null }[], today: string, rules: SleepBelowUsualRules): SleepShort | null {
  const from = addDays(today, -(rules.days - 1));
  const baseFrom = addDays(from, -28);
  const hours = (a: string, b: string) =>
    nights.flatMap((n) => (n.day >= a && n.day <= b && typeof n.sleepHours === "number" && Number.isFinite(n.sleepHours) && n.sleepHours > 0 ? [n.sleepHours] : []));
  const recent = hours(from, today);
  const base = hours(baseFrom, addDays(from, -1));
  if (recent.length < rules.minNights || base.length < rules.minBaselineNights) return null;
  const diffMin = Math.round((mean(base) - mean(recent)) * 60);
  if (diffMin < rules.shortMin) return null;
  return { avgHours: round1(mean(recent)), usualHours: round1(mean(base)), diffMin };
}

/** Short sleep before a hard session: last night this many hours under the user's own median (inclusive), over the nights before it. */
export const SHORT_SLEEP_BEFORE_HARD = { diffHours: 1.5, windowNights: 14, minNights: 7 } as const;

export interface ShortSleepBeforeHard {
  /** last night, hours (one decimal) */
  sleptHours: number;
  /** the user's own median of the nights before, hours (one decimal) */
  usualHours: number;
}

/**
 * One calm hint for a planned quality or long run today when last night (wake-up day `today`) was clearly shorter than the
 * user's own median of the 14 nights before it. `null` with thin data (< 7 logged nights), no sleep logged for last night,
 * an easy or missing session, or a smaller gap. A single signal: never a "rest" verdict, only a hint. It speaks only next
 * to a "normal" verdict: "easy" and "rest" already carry their own, stronger advice (one advice per card, `todayAdvice`).
 * The caller passes no session once today's run is logged.
 */
export function shortSleepBeforeHard(
  session: Pick<AdaptDay, "kind" | "unit"> | null | undefined,
  nights: readonly SleepDay[],
  today: string,
  verdict: ReadinessVerdict,
): ShortSleepBeforeHard | null {
  if (verdict !== "normal") return null;
  if (!session || !(isQualityDay(session) || isLongDay(session))) return null;
  const C = SHORT_SLEEP_BEFORE_HARD;
  const ok = (n: SleepDay): n is SleepDay & { sleepHours: number } => typeof n.sleepHours === "number" && Number.isFinite(n.sleepHours) && n.sleepHours > 0;
  const last = nights.find((n) => n.day === today && ok(n));
  if (!last || !ok(last)) return null;
  const from = addDays(today, -C.windowNights);
  const before = nights.filter((n): n is SleepDay & { sleepHours: number } => ok(n) && n.day >= from && n.day < today).map((n) => n.sleepHours);
  if (before.length < C.minNights) return null;
  const usual = median(before);
  // compare in minutes so that exactly 1.5 h under counts and float noise does not
  if (Math.round((usual - last.sleepHours) * 60) < C.diffHours * 60) return null;
  return { sleptHours: round1(last.sleepHours), usualHours: round1(usual) };
}
