"use client";

import { buildICalendar, type ICalEvent } from "@wydolni/core/ical";
import { formatKm, formatTimeRange } from "@wydolni/core/plan-week";
import { defaultRaceDurationMin } from "@wydolni/core/race-ics";
import { formatDuration } from "@wydolni/core/time";
import { catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { raceKm, readPacing, type RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { downloadBlob, safeFileName } from "../../lib/download";

/** Start → wydarzenie: z godziną (Europe/Warsaw) i długością z prognozy, bez godziny — całodniowe. */
export function raceEvent(race: RaceRow): ICalEvent {
  const pacing = readPacing(race.pacing_plan);
  const description = [
    race.goal_time_s ? t("races.ical.descriptionGoal", { time: formatDuration(race.goal_time_s) }) : null,
    pacing.prediction ? t("races.ical.descriptionPrediction", { range: formatTimeRange(pacing.prediction) }) : null,
    race.notes,
  ]
    .filter(Boolean)
    .join("\n");
  const durationMin = pacing.prediction ? Math.ceil(pacing.prediction.slow / 60) : race.predicted_time_s ? Math.ceil(race.predicted_time_s / 60) : defaultRaceDurationMin(raceKm(race));
  return {
    uid: `race-${race.id}`,
    summary: `${race.name} · ${formatKm(raceKm(race), 1)} km`,
    date: race.race_date,
    startTime: pacing.startTime ?? null,
    durationMin,
    description: description || null,
    location: race.location,
  };
}

/** Dzień planu → wydarzenie całodniowe (bez dni startu — te są wydarzeniami startów, bez pominiętych treningów). */
export function planDayEvent(day: PlanDayRow): ICalEvent | null {
  if (day.race_id !== null || day.status === "skipped") return null;
  // „P4 5×2 km · 15 km”: kod i rozpiska z planu, km dnia, gdy rozpiska ich nie zawiera
  const code = catalogCodeFromId(day.catalog_unit_id);
  const label = code ? `${code} ${day.title?.trim() || planDayHeadline(day).text}` : planDayHeadline(day).text;
  const km = planDayKm(day);
  const kmText = `${formatKm(km)} km`;
  const text = km > 0 && !label.includes(kmText) ? `${label} · ${kmText}` : label;
  if (!text.trim()) return null;
  return { uid: `plan-${day.id}`, summary: text, date: day.day, description: day.description };
}

/** Generuje plik .ics w przeglądarce i pobiera go. Zwraca liczbę wpisów; przy zerze nie pobiera pustego pliku. */
export function downloadCalendar(races: readonly RaceRow[], days: readonly PlanDayRow[] = [], fileBase = "wydolni-starty", calendarName: string = t("races.ical.calendarName")): number {
  const events = [...races.map(raceEvent), ...days.map(planDayEvent).filter((e): e is ICalEvent => e !== null)];
  if (events.length === 0) return 0;
  const ics = buildICalendar(events, { now: new Date(), name: calendarName });
  downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${safeFileName(fileBase, "wydolni")}.ics`);
  return events.length;
}
