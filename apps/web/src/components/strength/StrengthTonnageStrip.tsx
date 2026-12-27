"use client";

import { formatDecimal } from "@wydolni/core/calculators";
import { strengthVolumeWeeks, type StrengthVolumeWeek } from "@wydolni/core/strength-volume";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayLabel, shortDate } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { strengthRepo } from "./data";

const STRIP_WEEKS = 6;

async function load(today: string): Promise<StrengthVolumeWeek[]> {
  const repo = strengthRepo();
  const programs = await repo.listPrograms();
  const loaded = await Promise.all(programs.map((p) => repo.load(p.id)));
  return strengthVolumeWeeks(loaded.flatMap((l) => l?.sessions ?? []), today, STRIP_WEEKS).weeks;
}

/** `version` (the athlete screen's load time) reloads the strip after every logged set.
 * "Tonaż tygodniowo" (#2225): the last 6 weeks in tonnes (0,1 t), newest marked in progress; hidden with no training. */
export function StrengthTonnageStrip({ version }: { version: number | null }) {
  const { data } = useLocalData(load, String(version));
  if (data === null || data.every((w) => w.sets === null)) return null;
  const last = data.length - 1;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("strength.tonnage.title")}</SectionTitle>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {data.map((w, i) => {
          const value = w.sets === null ? null : formatDecimal((w.tonnageKg ?? 0) / 1000, 1);
          const date = dayLabel(w.weekStart);
          const label =
            value === null ? t("strength.tonnage.weekNone", { date }) : t(i === last ? "strength.tonnage.weekTipCurrent" : "strength.tonnage.weekTip", { date, value });
          return (
            <li key={w.weekStart} aria-label={label} className="flex min-h-11 flex-col rounded-lg border border-line px-2 py-1.5">
              <span aria-hidden="true" className="text-lg font-semibold text-ink">{value === null ? "—" : t("strength.tonnage.unit", { value })}</span>
              <span aria-hidden="true" className="text-sm text-muted">{shortDate(w.weekStart)}{i === last ? ` · ${t("strength.tonnage.inProgress")}` : ""}</span>
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">{t("strength.tonnage.note")}</p>
    </Card>
  );
}
