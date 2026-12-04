import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { buildICalendar } from "@wydolni/core/ical";
import { userRaceToIcsEvent } from "@wydolni/core/race-ics";
import { raceIcsInput, type RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";

export type RaceIcsShareResult = { kind: "shared" } | { kind: "unavailable" } | { kind: "error" };

/** Plik .ics jednego startu (te same pola i opis co na stronie web). */
export function raceIcsText(race: RaceRow, now: Date): string {
  const event = userRaceToIcsEvent(raceIcsInput(race), { goal: (time) => t("races.ical.descriptionGoal", { time }), prediction: (range) => t("races.ical.descriptionPrediction", { range }) });
  return buildICalendar([event], { now, name: race.name });
}

/**
 * Start jako plik .ics w katalogu cache i systemowy arkusz udostępniania (kalendarz, Pliki, e-mail).
 * Nazwa pliku nie zawiera nazwy startu, więc nie wymaga sanityzacji; kolejny eksport nadpisuje poprzedni.
 */
export async function shareRaceIcs(race: RaceRow): Promise<RaceIcsShareResult> {
  try {
    if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
    const file = new File(Paths.cache, "wydolni-start.ics");
    file.create({ overwrite: true });
    await file.write(raceIcsText(race, new Date()));
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/calendar",
      UTI: "public.calendar-event",
      dialogTitle: t("races.ical.shareTitle"),
    });
    return { kind: "shared" };
  } catch {
    return { kind: "error" };
  }
}
