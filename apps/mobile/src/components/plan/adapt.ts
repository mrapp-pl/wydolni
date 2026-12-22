// Glue between the plan-adaptation rules in core (plan-adapt, plan-adherence) and the phone's plan rows:
// mapping, one-line description and saving. Mirrors apps/web/src/components/plan/adapt.ts (every change type).

import type { AdaptChange, AdaptDay } from "@wydolni/core/plan-adapt";
import { formatKm } from "@wydolni/core/plan-week";
import { adaptChangePatch, catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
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

/** One sentence per change, e.g. "wt. 8 grudnia: Easy run → 6 km, bo …" (same wording as the web panel). */
export function changeText(change: AdaptChange, row: PlanDayRow | undefined): string {
  const head = row ? planDayHeadline(row) : null;
  const what = row ? row.title?.trim() || head?.catalog?.name || head?.text || amount(planDayKm(row), row.planned_duration_s ?? 0) : "";
  const day = dayLabel(change.date);
  let text: string;
  switch (change.action) {
    case "ease":
      text = t("plan.adapt.action.ease", { day, what, to: t("plan.adapt.easeTo", { amount: amount(change.distanceKm, change.durationS) }) });
      break;
    case "shorten":
      text = t("plan.adapt.action.shorten", { day, what, to: t("plan.adapt.shortenTo", { amount: amount(change.distanceKm, change.durationS) }) });
      break;
    case "minimum":
      text = t("plan.adapt.action.minimum", { day, what });
      break;
    case "move":
      text = t("plan.adapt.action.move", { day, what, to: dayLabel(change.toDate) });
      break;
    default:
      text = t(`plan.adapt.action.${change.action}`, { day, what });
  }
  return t("plan.adapt.reasonLine", { change: text, because: t(`plan.adapt.because.${change.reason}`) });
}

/** The athlete's own note wins; otherwise a short note with the reason. */
function note(change: AdaptChange, row: PlanDayRow): string | null {
  if (row.athlete_note?.trim()) return row.athlete_note;
  return t(`plan.adapt.note.${change.reason}`, { date: dayLabel(change.date) }) || null;
}

/** Saves the changes (nothing for "keep"); returns how many days changed. A plan changed meanwhile (e.g. by a coach) rejects with RowChangedError. */
export async function applyChanges(changes: readonly AdaptChange[], rows: readonly PlanDayRow[]): Promise<number> {
  const byId = new Map(rows.map((r) => [r.id, r]));
  const items: { row: PlanDayRow; patch: NonNullable<ReturnType<typeof adaptChangePatch>> }[] = [];
  for (const change of changes) {
    const row = byId.get(change.id);
    if (!row || change.action === "keep") continue;
    const athlete_note = note(change, row);
    const patch = adaptChangePatch(change, row, { note: athlete_note, minimumTitle: t("plan.adapt.minimumTitle") });
    if (patch) items.push({ row, patch });
  }
  if (items.length > 0) await repos.plan.applyPatches(items);
  return items.length;
}
