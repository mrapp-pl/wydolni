// Strength volume over 8 weeks (#2176): done sets and tonnage (kg × reps) per week from the athlete's logs, and one
// neutral comparison of the last 3 weeks with the first 3. Pure; numbers come from `doneVolume` (strength.ts).
// Bodyweight and distance exercises add sets but no tonnage (doneVolume counts tonnage only with a known load).
// Sets are counted per set number, so a set done on both sides ("8+8") is one set.

import { warsawLocalDate } from "./activity-model";
import { addDays, startOfWeek } from "./calendar";
import { doneVolume, type StrengthSession } from "./strength";
import type { SessionItem } from "./strength-session";

export const STRENGTH_VOLUME_RULES = {
  weeks: 8,
  /** weeks compared at each end of the window */
  compareWeeks: 3,
  /** weeks with training needed in each compared group before a change is stated */
  minWeeksPerGroup: 2,
} as const;

export interface StrengthVolumeWeek {
  /** Monday of the week */
  weekStart: string;
  /** null = no strength training recorded that week */
  sets: number | null;
  tonnageKg: number | null;
}

export interface StrengthVolumeTrend {
  weeks: StrengthVolumeWeek[];
  /** whole-percent change of the weekly average (last 3 weeks vs first 3), null with thin data or a zero base */
  setsChangePct: number | null;
  tonnageChangePct: number | null;
  /** weekly averages of the last compared weeks (for the sentence) */
  recentSets: number | null;
  recentTonnageKg: number | null;
}

/**
 * The day a session counts on: the local day of its earliest log, else its planned date; null when neither exists.
 * (A session done a day late counts when it was done.)
 */
export function strengthSessionDate(session: Pick<StrengthSession, "plannedOn">, items: readonly SessionItem[]): string | null {
  const logged = items
    .map((i) => i.log?.loggedAt ?? null)
    .filter((at): at is string => at !== null && Number.isFinite(Date.parse(at)))
    .map((at) => warsawLocalDate(at))
    .sort();
  return logged[0] ?? session.plannedOn;
}

/** Done sets and tonnage per week for the `weeks` weeks ending with the week of `today`, oldest first. */
export function strengthVolumeWeeks(
  sessions: readonly { session: StrengthSession; items: readonly SessionItem[] }[],
  today: string,
  weeks: number = STRENGTH_VOLUME_RULES.weeks,
): StrengthVolumeTrend {
  const R = STRENGTH_VOLUME_RULES;
  const lastMonday = startOfWeek(today);
  const mondays = Array.from({ length: weeks }, (_, i) => addDays(lastMonday, (i - weeks + 1) * 7));
  const byWeek = new Map<string, { sets: number; tonnageKg: number }>();
  for (const { session, items } of sessions) {
    const day = strengthSessionDate(session, items);
    if (day === null || day > today) continue;
    const monday = startOfWeek(day);
    if (monday < mondays[0]! || monday > lastMonday) continue;
    const logs = items.flatMap((i) => (i.log && i.log.status !== "skipped" ? [i.log] : []));
    // A set done on both sides ("8+8") is one set to the athlete; tonnage still counts both sides (doneVolume).
    const sets = logs.reduce((n, l) => n + new Set(l.sets.filter((s) => s.done).map((s) => s.setNo)).size, 0);
    if (sets === 0) continue;
    const v = doneVolume(items.map((i) => i.prescription), logs);
    const cur = byWeek.get(monday) ?? { sets: 0, tonnageKg: 0 };
    byWeek.set(monday, { sets: cur.sets + sets, tonnageKg: cur.tonnageKg + v.tonnageKg });
  }
  const list: StrengthVolumeWeek[] = mondays.map((m) => {
    const v = byWeek.get(m);
    return { weekStart: m, sets: v ? v.sets : null, tonnageKg: v ? Math.round(v.tonnageKg) : null };
  });
  const group = (from: number) => list.slice(from, from + R.compareWeeks).filter((w) => w.sets !== null);
  const first = group(0);
  const last = group(Math.max(0, weeks - R.compareWeeks));
  const enough = weeks >= R.compareWeeks * 2 && first.length >= R.minWeeksPerGroup && last.length >= R.minWeeksPerGroup;
  const avg = (ws: StrengthVolumeWeek[], pick: (w: StrengthVolumeWeek) => number) => ws.reduce((s, w) => s + pick(w), 0) / ws.length;
  const change = (pick: (w: StrengthVolumeWeek) => number) => {
    if (!enough) return null;
    const base = avg(first, pick);
    return base > 0 ? Math.round(((avg(last, pick) - base) / base) * 100) : null;
  };
  return {
    weeks: list,
    setsChangePct: change((w) => w.sets ?? 0),
    tonnageChangePct: change((w) => w.tonnageKg ?? 0),
    recentSets: last.length > 0 ? Math.round(avg(last, (w) => w.sets ?? 0)) : null,
    recentTonnageKg: last.length > 0 ? Math.round(avg(last, (w) => w.tonnageKg ?? 0)) : null,
  };
}
