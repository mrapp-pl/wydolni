import { dayDotMonth } from "@wydolni/core/activity-format";
import { isoWeekday } from "@wydolni/core/calendar";
import { getUnit, unitPaces } from "@wydolni/core/catalog";
import type { PaceZone } from "@wydolni/core/paces";
import { planPacesText } from "@wydolni/core/plan-paces";
import { ANY_RACE_SLOWEST_PACE, raceTimeFor } from "@wydolni/core/plan-levels";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { approxDuration, parseDuration } from "@wydolni/core/time";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

const day = (date: string) => Number(date.slice(8, 10));
const month = (date: string) => Number(date.slice(5, 7));

export const weekdayShort = (date: string) => t(`plan.weekdayShort.d${isoWeekday(date)}` as MessageKey);
export const weekdayLong = (date: string) => t(`plan.weekday.d${isoWeekday(date)}` as MessageKey);

/** "2 listopada" */
export const dayMonth = (date: string) => `${day(date)} ${t(`plan.monthGenitive.m${month(date)}` as MessageKey)}`;

/** "pon. 2 listopada" */
/** Czas planu „32 min” / „1 h 36 min” — liczy core (approxDuration, co do minuty). */
export function durationLabel(seconds: number): string {
  const d = approxDuration(seconds, 1);
  if (!d) return "";
  if (d.hours === 0) return t("plan.week.minutes", { min: d.minutes });
  return d.minutes === 0 ? t("plan.week.hours", { h: d.hours }) : t("plan.week.hoursMinutes", { h: d.hours, min: d.minutes });
}

/** Pełne minuty z czasu planu (zaokrągla core). */
export function totalMinutes(seconds: number): number {
  const d = approxDuration(seconds, 1);
  return d ? d.hours * 60 + d.minutes : 0;
}

/** „32′” do wąskiej siatki dni. */
export const minutesShort = (seconds: number) => `${totalMinutes(seconds)}′`;

export const dayLabel = (date: string) => `${weekdayShort(date)} ${dayMonth(date)}`;

/** "28 grudnia – 3 stycznia" or, within one month, "14–20 grudnia" */
export const daySpan = (from: string, to: string) => (from.slice(0, 7) === to.slice(0, 7) ? `${day(from)}–${dayMonth(to)}` : `${dayMonth(from)} – ${dayMonth(to)}`);

/** "2.11" */
export const shortDate = dayDotMonth;

/** "listopad 2026" */
export const monthTitle = (date: string) => `${t(`plan.monthName.m${month(date)}` as MessageKey)} ${date.slice(0, 4)}`;

/** Liczba z przecinkiem albo kropką; null dla pustego/niepoprawnego (jedna implementacja w core). */
export { parseDecimal } from "@wydolni/core/calculators";

export function parseIntOrNull(text: string): number | null {
  const v = text.trim();
  return /^\d+$/.test(v) ? Number(v) : null;
}

/** Czas "mm:ss" / "g:mm:ss" (wymaga dwukropka, żeby „40” nie znaczyło 40 s). */
export function parseTime(text: string): number | null {
  const v = text.trim();
  if (!v.includes(":")) return null;
  const s = parseDuration(v);
  return s !== null && s > 0 ? s : null;
}

/**
 * Time of a race typed for its distance: "1:45" for a half marathon is 1 h 45 min, not 1 min 45 s. null = it cannot be
 * read or cannot be right for the distance. Without a distance it is only read.
 */
export function parseRaceTime(text: string, km: number | null): number | null {
  const s = parseTime(text);
  return km !== null && km > 0 ? raceTimeFor(km, s, ANY_RACE_SLOWEST_PACE) : s;
}

/** Tempa jednostki z T10K profilu: "Q 4:05–4:12 · R 3:35–3:43". */
export function unitPaceText(code: string | null | undefined, t10k: number | null): string | null {
  if (!code || t10k === null) return null;
  const unit = getUnit(code);
  if (!unit || unit.paceZones.length === 0) return null;
  const paces = unitPaces(unit, t10k);
  return (Object.entries(paces) as [PaceZone, { fast: number; slow: number }][])
    .map(([zone, range]) => `${zone} ${formatPaceRange(range)}`)
    .join(" · ");
}

/** Paces of a plan day: the ones saved with the day (level-based plan), otherwise counted from the profile. */
export const dayPaceText = (intensity: string | null | undefined, code: string | null | undefined, t10k: number | null): string | null =>
  planPacesText(intensity) ?? unitPaceText(code, t10k);

/**
 * Kolor etykiety dnia w siatce tygodnia. Akcent na tle zaznaczenia (`lane`) ma w ciemnym motywie 4,39:1 (< 4,5:1),
 * więc zaznaczony dzisiejszy dzień dostaje kolor tekstu; „dziś” zostaje w `aria-current` i podpisie pod siatką.
 */
export function weekDayTone(isToday: boolean, isSelected: boolean, rest: "text-ink" | "text-muted"): string {
  return isToday && !isSelected ? "text-accent" : rest;
}

/**
 * What a week-strip day button says after its visible text, for screen readers only. The button has no `aria-label`:
 * the visible text differs between a phone ("pon 7 E 5") and a wide screen ("pon 7.12 E 5 km …"), and a name built from
 * the content always contains it (WCAG 2.5.3 Label in Name), so voice control ("tap pon 7") works on both.
 */
export const dayButtonDetails = (input: { date: string; rows: string[]; extras: string[] }): string =>
  `; ${[`${weekdayLong(input.date)} ${dayMonth(input.date)}`, ...input.rows, ...input.extras].join("; ")}`;
