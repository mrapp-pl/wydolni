// "Jutro: …" on Today in the evening (#2196): once today's run is done (or there was none), the question is what's next.
import { addDays } from "./calendar";

/** From this Warsaw hour Today looks ahead to tomorrow. */
export const EVENING_HOUR = 18;

export interface PreviewPlanDay {
  day: string; // YYYY-MM-DD
  status: "planned" | "done" | "changed" | "skipped";
}

export type TomorrowPreview<T> = { kind: "session"; day: string; sessions: T[] } | { kind: "rest"; day: string };

/**
 * Tomorrow's plan for the evening line, or null when it should not show: before `EVENING_HOUR` (Warsaw hour from
 * `warsawHour`), while a session of today is still planned, with no plan, or after the plan's last day.
 * A skipped day tomorrow reads as a rest day; `days` should cover today and at least the next few days.
 */
export function tomorrowPreview<T extends PreviewPlanDay>(days: readonly T[], today: string, hour: number | null): TomorrowPreview<T> | null {
  if (hour === null || hour < EVENING_HOUR) return null;
  if (days.some((d) => d.day === today && d.status === "planned")) return null;
  const tomorrow = addDays(today, 1);
  const sessions = days.filter((d) => d.day === tomorrow && d.status !== "skipped");
  if (sessions.length > 0) return { kind: "session", day: tomorrow, sessions };
  return days.some((d) => d.day > tomorrow) ? { kind: "rest", day: tomorrow } : null;
}
