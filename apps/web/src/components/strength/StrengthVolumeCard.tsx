"use client";

import { formatInt } from "@wydolni/core/calculators";
import { strengthVolumeWeeks, type StrengthVolumeTrend } from "@wydolni/core/strength-volume";
import { t } from "@wydolni/ui-tokens/i18n";
import { Columns, type ColumnDatum } from "@/components/dashboard/charts";
import { HiddenTable } from "@/components/dashboard/WeekCard";
import { useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { strengthRepo } from "./data";

async function load(today: string): Promise<StrengthVolumeTrend> {
  const repo = strengthRepo();
  const programs = await repo.listPrograms();
  const loaded = await Promise.all(programs.map((p) => repo.load(p.id)));
  return strengthVolumeWeeks(loaded.flatMap((l) => l?.sessions ?? []), today);
}

function changeLine(what: string, pct: number | null): string | null {
  if (pct === null) return null;
  if (pct === 0) return t("strength.volume.same", { what });
  return t(pct > 0 ? "strength.volume.up" : "strength.volume.down", { what, pct: Math.abs(pct) });
}

/** "Objętość — 8 tygodni" (#2176): done sets and tonnage per week from own logs (rule in @wydolni/core/strength-volume). */
export function StrengthVolumeCard() {
  const { data, today } = useLocalData(load);
  if (data === null || today === null) return null;
  const any = data.weeks.some((w) => w.sets !== null);
  const columns: ColumnDatum[] = data.weeks.map((w) => ({
    key: w.weekStart,
    label: w.weekStart.slice(8, 10) + "." + w.weekStart.slice(5, 7),
    value: w.tonnageKg ?? (w.sets !== null ? 0 : null),
    current: w === data.weeks[data.weeks.length - 1],
    tip:
      w.sets !== null
        ? t("strength.volume.weekTip", { date: dayLabel(w.weekStart), sets: w.sets, tonnage: formatInt(w.tonnageKg ?? 0) })
        : t("strength.volume.weekNone", { date: dayLabel(w.weekStart) }),
  }));
  const lines = [
    data.recentSets !== null && data.recentTonnageKg !== null
      ? t("strength.volume.recent", { sets: data.recentSets, tonnage: formatInt(data.recentTonnageKg) })
      : null,
    changeLine(t("strength.volume.sets"), data.setsChangePct),
    changeLine(t("strength.volume.tonnageWord"), data.tonnageChangePct),
  ].filter((l): l is string => l !== null);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("strength.volume.title")}</SectionTitle>
      {any ? (
        <>
          <Columns domain="move" columns={columns} height={100} />
          <HiddenTable
            caption={t("strength.volume.title")}
            head={[t("strength.volume.colWeek"), t("strength.volume.sets"), t("strength.volume.tonnage")]}
            rows={data.weeks.map((w) => [dayLabel(w.weekStart), w.sets !== null ? String(w.sets) : "—", w.tonnageKg !== null ? formatInt(w.tonnageKg) : "—"])}
          />
          <ul className="flex flex-col gap-1 text-md text-ink">
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          {data.setsChangePct === null ? <p className="text-sm text-muted">{t("strength.volume.thin")}</p> : null}
          <p className="text-sm text-muted">{t("strength.volume.note")}</p>
        </>
      ) : (
        <p className="text-md text-muted">{t("strength.volume.none")}</p>
      )}
    </Card>
  );
}
