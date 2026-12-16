import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import type { PlanDayRow } from "@wydolni/data/plan";
import { planRangeToIcs } from "@wydolni/data/plan-ics";
import { strengthIcsEvents } from "@wydolni/data/strength-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";

export type PlanIcsShareResult = { kind: "shared" } | { kind: "empty" } | { kind: "unavailable" } | { kind: "error" };

/**
 * The planned week (Mon–Sun) as an .ics file in the cache directory and the system share sheet.
 * Same events as the web plan export (with dated strength sessions when `strength` is on, #2097); the file name is
 * fixed, so a new export overwrites the previous one.
 */
export async function sharePlanWeekIcs(
  days: readonly PlanDayRow[],
  range: { from: string; to: string },
  options: { strength?: boolean } = {},
): Promise<PlanIcsShareResult> {
  try {
    const extra = options.strength
      ? await strengthIcsEvents(store, range, { summary: (label, count) => t("strength.calendar.icsSummary", { label, count }) })
      : [];
    const built = planRangeToIcs(days, range, t("races.ical.planCalendarName"), new Date(), extra);
    if (!built) return { kind: "empty" };
    if (!(await Sharing.isAvailableAsync())) return { kind: "unavailable" };
    const file = new File(Paths.cache, "wydolni-plan.ics");
    file.create({ overwrite: true });
    await file.write(built.ics);
    await Sharing.shareAsync(file.uri, { mimeType: "text/calendar", UTI: "public.calendar-event", dialogTitle: t("plan.week.ics.shareTitle") });
    return { kind: "shared" };
  } catch {
    return { kind: "error" };
  }
}
