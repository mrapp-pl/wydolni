import { buildICalendar, type ICalEvent } from "@wydolni/core/ical";
import { formatKm } from "@wydolni/core/plan-week";
import { catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "./plan";

/** Plan day → all-day event (race days are race events; skipped sessions are left out). */
export function planDayEvent(day: PlanDayRow): ICalEvent | null {
  if (day.race_id !== null || day.status === "skipped") return null;
  // "P4 5×2 km · 15 km": catalog code and session text, plus the day's km when the text does not contain them
  const code = catalogCodeFromId(day.catalog_unit_id);
  const label = code ? `${code} ${day.title?.trim() || planDayHeadline(day).text}` : planDayHeadline(day).text;
  const km = planDayKm(day);
  const kmText = `${formatKm(km)} km`;
  const text = km > 0 && !label.includes(kmText) ? `${label} · ${kmText}` : label;
  if (!text.trim()) return null;
  return { uid: `plan-${day.id}`, summary: text, date: day.day, description: day.description };
}

/**
 * Plan days between `from` and `to` (inclusive, YYYY-MM-DD) as a calendar file; `null` when nothing is planned.
 * `extra` = other events of the same range (e.g. dated strength sessions, `strengthIcsEvents`), added after the plan days.
 */
export function planRangeToIcs(
  days: readonly PlanDayRow[],
  range: { from: string; to: string },
  calendarName: string,
  now: Date,
  extra: readonly ICalEvent[] = [],
): { ics: string; eventCount: number } | null {
  const events = days
    .filter((d) => d.day >= range.from && d.day <= range.to)
    .map(planDayEvent)
    .filter((e): e is ICalEvent => e !== null)
    .concat(extra.filter((e) => e.date >= range.from && e.date <= range.to))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (events.length === 0) return null;
  return { ics: buildICalendar(events, { now, name: calendarName }), eventCount: events.length };
}
