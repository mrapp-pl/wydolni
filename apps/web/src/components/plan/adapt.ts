// Klej między regułami adaptacji z core (plan-adapt) a wierszami planu: mapowanie, opis zmiany po polsku, zapis.

import type { AdaptChange, AdaptDay } from "@wydolni/core/plan-adapt";
import { formatKm } from "@wydolni/core/plan-week";
import { adaptChangePatch, catalogCodeFromId, planDayHeadline, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { repos } from "./data";
import { dayLabel, durationLabel } from "./format";
import { isRaceDay } from "./PlanDayCard";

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

const amount = (km: number, durationS: number) => (km > 0 ? `${formatKm(km)} km` : durationLabel(durationS));

/** Jedno zdanie: „wt. 17.11: 6×800 m → trucht regeneracyjny 7 km, bo przy zmęczeniu …”. */
export function changeText(change: AdaptChange, row: PlanDayRow | undefined): string {
  // Nazwa treningu: własny tytuł albo nazwa jednostki z katalogu, a gdy jej brak — ilość („8 km”, „32 min”).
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

/** Notatka przy dniu planu (tylko gdy użytkownik nie ma własnej). */
function note(change: AdaptChange, row: PlanDayRow): string | null {
  if (row.athlete_note?.trim()) return row.athlete_note;
  const text = t(`plan.adapt.note.${change.reason}`, { date: dayLabel(change.date) });
  return text || null;
}

/** Zapisuje zmiany w planie; zwraca liczbę zmienionych dni (bez „keep”). Plan zmieniony w międzyczasie (np. przez trenera) = RowChangedError. */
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
  if (items.length > 0) await repos().plan.applyPatches(items);
  return items.length;
}
