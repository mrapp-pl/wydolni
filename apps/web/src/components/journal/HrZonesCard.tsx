"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { timeInHrBands } from "@wydolni/core/activity-analysis";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { hrBands } from "@wydolni/core/zones";
import { athleteInputFromZones, type ProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { formatDuration } from "./format";

/**
 * „Czas w strefach tętna”: cztery rozłączne przedziały (spokojnie, umiarkowanie, próg, mocno) z profilu użytkownika.
 * Bez karty, gdy trening nie ma tętna (`samples` bez `hr`). Bez stref w profilu — podpowiedź z linkiem do ich ustawienia.
 * Informacja treningowa, nie ocena zdrowia. Zakresy zawsze zapisane liczbami, nie tylko kolorem.
 */
export function HrZonesCard({ samples, profile }: { samples: readonly ActivitySample[] | undefined; profile: Pick<ProfileRepo, "current"> }) {
  const [row, setRow] = useState<ZonesRow | null | undefined>(undefined);
  const hasHr = useMemo(() => samples?.some((s) => s.hr !== undefined) === true, [samples]);

  useEffect(() => {
    if (!hasHr) return;
    let alive = true;
    void profile.current(todayLocal()).then(
      (r) => alive && setRow(r),
      () => alive && setRow(null),
    );
    return () => {
      alive = false;
    };
  }, [profile, hasHr]);

  const view = useMemo(() => {
    if (!hasHr || !samples || row === undefined) return null;
    const set = athleteZones(row ? (athleteInputFromZones(row) ?? {}) : {}).hr;
    const bands = hrBands(set);
    const time = timeInHrBands(samples, set);
    return bands && time && time.totalS > 0 ? { bands, time, fromReport: Boolean(set?.report) } : "noZones";
  }, [hasHr, samples, row]);

  if (!view) return null;
  if (view === "noZones") {
    return (
      <Card className="flex flex-col gap-2">
        <SectionTitle size="lg">{t("journal.hrZones.title")}</SectionTitle>
        <p className="max-w-prose text-md text-ink">{t("journal.hrZones.noZones")}</p>
        <Link href="/app/profil" className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-md font-semibold text-accent underline-offset-2 hover:underline">
          {t("journal.hrZones.setup")}
        </Link>
      </Card>
    );
  }
  const { bands, time, fromReport } = view;
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle size="lg" note={t("journal.hrZones.note")}>
        {t("journal.hrZones.title")}
      </SectionTitle>
      <table className="w-full font-numeric text-md">
        <caption className="sr-only">{t("journal.hrZones.title")}</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-muted">
            <th scope="col" className="py-2 font-medium">{t("journal.hrZones.band")}</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.hrZones.time")}</th>
            <th scope="col" className="py-2 pl-3 text-right font-medium">{t("journal.hrZones.share")}</th>
          </tr>
        </thead>
        <tbody>
          {bands.map((b, i) => {
            const z = time.zones[i]!;
            const range =
              b.min === null ? t("journal.hrZones.upTo", { max: b.max ?? "" }) : b.max === null ? t("journal.hrZones.from", { min: b.min }) : `${b.min}–${b.max}`;
            return (
              <tr key={b.code} className="border-b border-line last:border-0">
                <th scope="row" className="py-2 text-left font-normal text-ink">
                  {t(`journal.hrZones.${b.code}` as MessageKey)} <span className="text-sm text-muted">({range} {t("journal.hrZones.bpm")})</span>
                </th>
                <td className="py-2 pl-3 text-right text-ink">{formatDuration(z.seconds)}</td>
                <td className="py-2 pl-3 text-right text-ink">{Math.round(z.share * 100)}%</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {fromReport ? <p className="max-w-prose text-sm text-muted">{t("plan.profile.report.bandsNote")}</p> : null}
    </Card>
  );
}
