"use client";

import { buildICalendar, type ICalEvent } from "@wydolni/core/ical";
import { formatKm } from "@wydolni/core/plan-week";
import { userRaceToIcsEvent } from "@wydolni/core/race-ics";
import { catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { raceIcsInput, type RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { downloadBlob, safeFileName } from "../../lib/download";

/** Start → wydarzenie: z godziną (Europe/Warsaw) i długością z prognozy, bez godziny — całodniowe. */
export function raceEvent(race: RaceRow): ICalEvent {
  return userRaceToIcsEvent(raceIcsInput(race), { goal: (time) => t("races.ical.descriptionGoal", { time }), prediction: (range) => t("races.ical.descriptionPrediction", { range }) });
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
