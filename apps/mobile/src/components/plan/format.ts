import { isoWeekday } from "@wydolni/core/calendar";
import { getUnit, unitPaces } from "@wydolni/core/catalog";
import type { PaceZone } from "@wydolni/core/paces";
import { planPacesText } from "@wydolni/core/plan-paces";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { approxDuration, parseDuration } from "@wydolni/core/time";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";

// Te same formaty co w apps/web/src/components/plan/format.ts (teksty z i18n, liczby z core).

export const weekdayShort = (date: string) => t(`plan.weekdayShort.d${isoWeekday(date)}` as MessageKey);
export const weekdayLong = (date: string) => t(`plan.weekday.d${isoWeekday(date)}` as MessageKey);
export const dayMonth = (date: string) => `${Number(date.slice(8, 10))} ${t(`plan.monthGenitive.m${Number(date.slice(5, 7))}` as MessageKey)}`;
export const dayLabel = (date: string) => `${weekdayShort(date)} ${dayMonth(date)}`;
/** "2–8 listopada", or both months when the span crosses them. */
export const daySpan = (from: string, to: string) =>
  from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8, 10))}–${dayMonth(to)}` : `${dayMonth(from)} – ${dayMonth(to)}`;

/** „32 min” / „1 h 36 min” (approxDuration w core, co do minuty). */
export function durationLabel(seconds: number): string {
  const d = approxDuration(seconds, 1);
  if (!d) return "";
  if (d.hours === 0) return t("plan.week.minutes", { min: d.minutes });
  return d.minutes === 0 ? t("plan.week.hours", { h: d.hours }) : t("plan.week.hoursMinutes", { h: d.hours, min: d.minutes });
}

/** Liczba z przecinkiem albo kropką; null dla pustego/niepoprawnego (jedna implementacja w core). */
export { parseDecimal } from "@wydolni/core/calculators";

export const parseIntOrNull = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : null);

export function parseTime(text: string): number | null {
  const v = text.trim();
  if (!v.includes(":")) return null;
  const s = parseDuration(v);
  return s !== null && s > 0 ? s : null;
}

/** Paces of a plan day: the ones saved with the day (level-based plan), otherwise counted from the profile. */
export const dayPaceText = (intensity: string | null | undefined, code: string | null | undefined, t10k: number | null): string | null =>
  planPacesText(intensity) ?? unitPaceText(code, t10k);

export function unitPaceText(code: string | null | undefined, t10k: number | null): string | null {
  if (!code || t10k === null) return null;
  const unit = getUnit(code);
  if (!unit || unit.paceZones.length === 0) return null;
  return (Object.entries(unitPaces(unit, t10k)) as [PaceZone, { fast: number; slow: number }][])
    .map(([zone, range]) => `${zone} ${formatPaceRange(range)}`)
    .join(" · ");
}
