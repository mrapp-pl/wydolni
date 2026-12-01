// Formatowanie dziennika do wyświetlenia: liczby i czas z @wydolni/core, słowa z i18n (pl-journal).
// Ten sam plik żyje w apps/mobile/src/components/journal/format.ts — zmieniaj oba.

import { dateParts, formatDecimal, formatKm } from "@wydolni/core/activity-format";
import { warsawLocalTime } from "@wydolni/core/activity-model";
import { formatDuration, formatPace, paceFrom } from "@wydolni/core/time";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

const key = (k: string) => k as MessageKey;

/** „pon 2 lis” */
export function shortDate(localDate: string): string {
  const p = dateParts(localDate);
  if (!p) return localDate;
  return t("journal.dateShort", {
    weekday: t(key(`journal.days.d${p.weekday}`)),
    day: p.day,
    month: t(key(`journal.months.m${p.month}`)),
  });
}

/** „pon 2 lis 2026, 07:30” */
export function longDate(localDate: string, startedAt: string): string {
  const p = dateParts(localDate);
  if (!p) return localDate;
  return t("journal.dateLong", {
    weekday: t(key(`journal.days.d${p.weekday}`)),
    day: p.day,
    month: t(key(`journal.months.m${p.month}`)),
    year: p.year,
    time: warsawLocalTime(startedAt),
  });
}

/** „27 paź – 2 lis” */
export function weekLabel(weekStart: string, weekEnd: string): string {
  const day = (d: string) => {
    const p = dateParts(d);
    return p ? `${p.day} ${t(key(`journal.months.m${p.month}`))}` : d;
  };
  return t("journal.week.label", { from: day(weekStart), to: day(weekEnd) });
}

export function sportLabel(sport: string): string {
  return t(key(`journal.sport.${sport}`));
}

export function activityTitle(a: { title: string | null; sport: string }): string {
  return a.title?.trim() || sportLabel(a.sport);
}

export function kmText(distanceM: number | null): string | null {
  return distanceM === null ? null : formatKm(distanceM);
}

export function durationText(seconds: number | null): string | null {
  return seconds === null ? null : formatDuration(seconds);
}

/** Tempo „4:52” z czasu i dystansu albo null. */
export function paceText(durationS: number | null, distanceM: number | null): string | null {
  if (durationS === null || distanceM === null) return null;
  const pace = paceFrom(durationS, distanceM / 1000);
  return pace === null ? null : formatPace(pace);
}

export { formatPace, formatDuration, formatKm, formatDecimal };
