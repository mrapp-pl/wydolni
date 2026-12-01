// „Moje stałe terminy” (#985): powtarzalne przypomnienia biegowe (np. wt i czw 18:00) jako plik .ics.
// Czysta funkcja, bez kont i zapisu; używa wspólnego generatora z ical.ts (RRULE co tydzień, strefa Europe/Warsaw).

import { addDays, isIsoDate, isoWeekday } from "./calendar";
import { type ICalEvent, buildICalendar } from "./ical";
import { parseClockTime } from "./race-day";

export interface WeeklySlot {
  /** dzień tygodnia ISO: 1 = poniedziałek … 7 = niedziela */
  weekday: number;
  /** godzina lokalna "HH:MM" */
  time: string;
  /** czas trwania w minutach (domyślnie 60) */
  durationMin?: number;
  /** krótki opis, np. „Spokojny bieg”; domyślnie „Bieg” */
  label?: string;
}

export const WEEKLY_SLOTS_MAX = 7;
export const WEEKLY_SLOTS_MIN_WEEKS = 1;
export const WEEKLY_SLOTS_MAX_WEEKS = 52;

export type WeeklySlotsIssue = "bad_date" | "no_slots" | "too_many" | "weekday" | "time" | "weeks" | "duplicate";

export type WeeklySlotsResult = { ok: true; ics: string; eventCount: number; firstDates: string[] } | { ok: false; issue: WeeklySlotsIssue };

/** Pierwszy dzień o danym dniu tygodnia, nie wcześniejszy niż `from`. */
function firstOnOrAfter(from: string, weekday: number): string {
  return addDays(from, (weekday - isoWeekday(from) + 7) % 7);
}

/**
 * Terminy tygodniowe → plik .ics. Każdy termin to jedno wydarzenie z regułą co tydzień przez `weeks` tygodni,
 * zaczynające od pierwszego pasującego dnia od `from`. UID stały (dzień + godzina): ponowny import zastępuje wpisy.
 */
export function weeklySlotsToIcs(slots: readonly WeeklySlot[], options: { from: string; weeks: number; note?: string }, now: Date): WeeklySlotsResult {
  if (!isIsoDate(options.from)) return { ok: false, issue: "bad_date" };
  if (slots.length === 0) return { ok: false, issue: "no_slots" };
  if (slots.length > WEEKLY_SLOTS_MAX) return { ok: false, issue: "too_many" };
  if (!Number.isInteger(options.weeks) || options.weeks < WEEKLY_SLOTS_MIN_WEEKS || options.weeks > WEEKLY_SLOTS_MAX_WEEKS) {
    return { ok: false, issue: "weeks" };
  }
  const note = options.note?.trim().slice(0, 200) || null;
  const seen = new Set<string>();
  const events: ICalEvent[] = [];
  for (const slot of slots) {
    if (!Number.isInteger(slot.weekday) || slot.weekday < 1 || slot.weekday > 7) return { ok: false, issue: "weekday" };
    const start = parseClockTime(slot.time);
    if (start === null || start >= 1440) return { ok: false, issue: "time" };
    const key = `${slot.weekday}-${start}`;
    if (seen.has(key)) return { ok: false, issue: "duplicate" };
    seen.add(key);
    const duration = slot.durationMin && slot.durationMin > 0 ? Math.min(Math.round(slot.durationMin), 600) : 60;
    events.push({
      uid: `slot-${slot.weekday}-${String(start).padStart(4, "0")}`,
      summary: slot.label?.trim() || "Bieg",
      date: firstOnOrAfter(options.from, slot.weekday),
      startTime: slot.time.trim(),
      durationMin: duration,
      description: note ? `Stały termin z Wydolni.\n${note}` : "Stały termin z Wydolni.",
      weeklyCount: options.weeks,
    });
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? "").localeCompare(b.startTime ?? ""));
  return { ok: true, ics: buildICalendar(events, { now, name: "Moje stałe terminy biegowe" }), eventCount: events.length, firstDates: events.map((e) => e.date) };
}
