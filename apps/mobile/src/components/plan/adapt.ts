// Glue between the plan-adaptation rules in core (plan-adapt, plan-adherence) and the phone's plan rows:
// mapping, one-line description and saving. Mirrors apps/web/src/components/plan/adapt.ts for the "shorten" action.

import type { AdaptChange, AdaptDay } from "@wydolni/core/plan-adapt";
import { formatKm } from "@wydolni/core/plan-week";
import { catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { repos } from "./data";
import { dayLabel } from "./format";
import { isRaceDay } from "./PlanDayItem";

export function toAdaptDay(row: PlanDayRow): AdaptDay {
  return {
    id: row.id,
    date: row.day,
    unit: catalogCodeFromId(row.catalog_unit_id),
    distanceKm: planDayKm(row),
    durationS: row.planned_duration_s ?? 0,
    kind: isRaceDay(row) ? "race" : "run",
    status: row.status,
  };
}

const minutes = (durationS: number) => `${Math.round(durationS / 60)} min`;
const amount = (km: number, durationS: number) => (km > 0 ? `${formatKm(km)} km` : minutes(durationS));

/** One sentence per shortened run, e.g. "wt. 8 grudnia: Easy run → 6 km, bo …". */
export function shortenText(change: Extract<AdaptChange, { action: "shorten" }>, row: PlanDayRow | undefined): string {
  const head = row ? planDayHeadline(row) : null;
  const what = row ? row.title?.trim() || head?.catalog?.name || head?.text || amount(planDayKm(row), row.planned_duration_s ?? 0) : "";
  const text = t("plan.adapt.action.shorten", { day: dayLabel(change.date), what, to: t("plan.adapt.shortenTo", { amount: amount(change.distanceKm, change.durationS) }) });
  return t("plan.adapt.reasonLine", { change: text, because: t(`plan.adapt.because.${change.reason}`) });
}

/** Saves "shorten" changes only (the only action `adaptNextWeek` produces); returns how many days changed. */
export async function applyShortenChanges(changes: readonly AdaptChange[], rows: readonly PlanDayRow[]): Promise<number> {
  const byId = new Map(rows.map((r) => [r.id, r]));
  let count = 0;
  for (const change of changes) {
    const row = byId.get(change.id);
    if (!row || change.action !== "shorten") continue;
    const athlete_note = row.athlete_note?.trim() ? row.athlete_note : t(`plan.adapt.note.${change.reason}`, { date: dayLabel(change.date) }) || null;
    await repos.plan.update(row.id, {
      title: null,
      planned_distance_m: change.distanceKm > 0 ? Math.round(change.distanceKm * 1000) : row.planned_distance_m,
      planned_duration_s: change.durationS > 0 ? change.durationS : row.planned_duration_s,
      intensity: null,
      athlete_note,
    });
    count += 1;
  }
  return count;
}
