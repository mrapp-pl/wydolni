"use client";

import { buildICalendar, type ICalEvent } from "@wydolni/core/ical";
import { userRaceToIcsEvent } from "@wydolni/core/race-ics";
import type { PlanDayRow } from "@wydolni/data/plan";
import { planDayEvent } from "@wydolni/data/plan-ics";
import { raceIcsInput, type RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { downloadBlob, safeFileName } from "../../lib/download";

/**
 * Start → wydarzenie: z godziną (Europe/Warsaw) i orientacyjną długością dla dystansu, bez godziny — całodniowe.
 * Zapisana dawniej prognoza czasu nie trafia do kalendarza.
 */
export function raceEvent(race: RaceRow): ICalEvent {
  return userRaceToIcsEvent({ ...raceIcsInput(race), prediction: null, predictedTimeS: null }, { goal: (time) => t("races.ical.descriptionGoal", { time }), prediction: (range) => t("races.ical.descriptionPrediction", { range }) });
}

/** Generuje plik .ics w przeglądarce i pobiera go. Zwraca liczbę wpisów; przy zerze nie pobiera pustego pliku. */
export function downloadCalendar(races: readonly RaceRow[], days: readonly PlanDayRow[] = [], fileBase = "wydolni-starty", calendarName: string = t("races.ical.calendarName")): number {
  const events = [...races.map(raceEvent), ...days.map(planDayEvent).filter((e): e is ICalEvent => e !== null)];
  if (events.length === 0) return 0;
  const ics = buildICalendar(events, { now: new Date(), name: calendarName });
  downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${safeFileName(fileBase, "wydolni")}.ics`);
  return events.length;
}
