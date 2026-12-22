"use client";

import { useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatPace } from "@wydolni/core/time";
import { readHrReportLimits } from "@wydolni/core/zones";
import { isCoachVersion, readPaceZones, type ZonesRow } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { dayMonth } from "./format";
import { Badge, SectionTitle } from "./ui";

const fullDate = (day: string) => `${dayMonth(day)} ${day.slice(0, 4)}`;

/** Wyniki zapisane w wersji, jednym wierszem (bez wyliczonych stref). */
export function zoneResults(row: ZonesRow): string {
  const pace = readPaceZones(row.pace_zones);
  const limits = readHrReportLimits(row.hr_zones);
  return [
    pace.t10k ? `T10K ${formatPace(pace.t10k)}` : null,
    row.hr_max ? `HRmax ${row.hr_max}` : null,
    row.lthr ? `LTHR ${row.lthr}` : null,
    row.lt1_hr && row.lt2_hr ? `LT1/LT2 ${row.lt1_hr}/${row.lt2_hr}` : row.lt1_hr ? `LT1 ${row.lt1_hr}` : row.lt2_hr ? `LT2 ${row.lt2_hr}` : null,
    row.lt2_pace_s_per_km ? t("coachZones.lt2Pace", { pace: formatPace(row.lt2_pace_s_per_km) }) : null,
    limits ? t("plan.profile.report.history", { limits: limits.join("/") }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Historia wersji stref, wspólna dla profilu sportowca i karty podopiecznego. Wersja dodana przez trenera ma etykietę
 * i dzień dodania; `onRemove` (tylko u sportowca) pozwala ją usunąć po potwierdzeniu.
 */
export function ZoneHistory({ history, current, onRemove }: { history: ZonesRow[]; current: ZonesRow | null; onRemove?: (id: string) => Promise<void> }) {
  const [removing, setRemoving] = useState<ZonesRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<"removed" | "removeError" | null>(null);

  async function remove(row: ZonesRow) {
    setRemoving(null);
    setNote(null);
    setBusy(true);
    try {
      await onRemove?.(row.id);
      setNote("removed");
    } catch {
      setNote("removeError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("plan.profile.history")}</SectionTitle>
      {onRemove ? (
        <ConfirmDialog
          open={removing !== null}
          message={removing ? t("coachZones.history.confirm", { date: fullDate(removing.valid_from) }) : ""}
          onConfirm={() => removing && void remove(removing)}
          onCancel={() => setRemoving(null)}
        />
      ) : null}
      {note === "removeError" ? (
        <p role="alert" className="text-md text-bad">
          {t("coachZones.history.removeError")}
        </p>
      ) : null}
      <p role="status" className={note === "removed" ? "text-md text-ok" : "sr-only"}>
        {note === "removed" ? t("coachZones.history.removed") : ""}
      </p>
      {history.length === 0 ? (
        <EmptyState icon="clock" text={t("plan.profile.historyEmpty")} />
      ) : (
        <ul className="flex flex-col">
          {history.map((row) => {
            const byCoach = isCoachVersion(row);
            const date = fullDate(row.valid_from);
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-3 last:border-0">
                <span className="font-numeric font-semibold text-ink">{date}</span>
                <Badge>{t(`plan.profile.source.${row.source}` as MessageKey)}</Badge>
                {byCoach ? <Badge tone="accent">{t("coachZones.history.fromCoach")}</Badge> : null}
                {current?.id === row.id ? <Badge tone="ok">{t("plan.profile.current")}</Badge> : null}
                <span className="font-numeric text-md text-muted">{zoneResults(row)}</span>
                {byCoach ? (
                  <span className="flex basis-full flex-wrap items-center justify-between gap-3">
                    <span className="text-sm text-muted">{t("coachZones.history.added", { date: fullDate(warsawLocalDate(row.created_at)) })}</span>
                    {onRemove ? (
                      <Button variant="ghost" size="sm" disabled={busy} aria-label={t("coachZones.history.removeLabel", { date })} onClick={() => setRemoving(row)}>
                        {t("coachZones.history.remove")}
                      </Button>
                    ) : null}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
