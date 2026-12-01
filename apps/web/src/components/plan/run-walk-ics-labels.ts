import type { RunWalkIcsInput } from "@wydolni/core/run-walk-ics";
import type { MessageKey, Params } from "@wydolni/ui-tokens/i18n";

/** Teksty wydarzeń kalendarza dla planu marszobiegu — wspólne dla strony planu i panelu w aplikacji. */
export function runWalkIcsLabels(t: (key: MessageKey, params?: Params) => string): RunWalkIcsInput["labels"] {
  return {
    summary: (week, weeks) => t("plans.zero5k.ics.eventSummary", { week, weeks }),
    description: (i) =>
      (i.walkMin > 0
        ? t("plans.zero5k.ics.eventRunWalk", { reps: i.reps, run: i.runMin, walk: i.walkMin, total: i.totalRunMin, duration: i.durationMin })
        : t("plans.zero5k.ics.eventContinuous", { run: i.runMin, duration: i.durationMin })) +
      (i.final ? t("plans.zero5k.ics.eventFinal") : "") +
      t("plans.zero5k.ics.eventNote"),
    calendarName: t("plans.zero5k.ics.calendarName"),
  };
}
