"use client";

import { useMemo } from "react";
import { isRunLike } from "@wydolni/core/activity-model";
import { weekConsistency } from "@wydolni/core/week-recap";
import type { ActivityRow } from "@wydolni/data/activities";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

/**
 * „Regularność”: serie tygodni z co najmniej jednym biegiem (`weekConsistency` z core), liczone lokalnie z dziennika.
 * Bez wierszy Stravy; ukryta, dopóki od pierwszego biegu nie minęły 2 tygodnie. Opis zawsze neutralny.
 */
export function ConsistencyCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
  const c = useMemo(
    () =>
      weekConsistency(
        rows.filter((a) => a.source !== "strava" && isRunLike(a.sport)).map((a) => a.local_date),
        today,
      ),
    [rows, today],
  );
  if (!c.enough) return null;
  return (
    <Card className="flex flex-col gap-3" aria-labelledby="consistency-title">
      <div className="flex flex-col gap-1">
        <div id="consistency-title">
          <SectionTitle>{t("journal.consistency.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-sm text-muted">{t("journal.consistency.lead")}</p>
      </div>
      <dl className="grid grid-cols-3 gap-x-3">
        <Stat label={t("journal.consistency.current")} value={tp("journal.consistency.weeks", c.current)} />
        <Stat label={t("journal.consistency.longest")} value={tp("journal.consistency.weeks", c.longest)} />
        <Stat label={t("journal.consistency.last12")} value={t("journal.consistency.last12Value", { count: c.last12 })} />
      </dl>
      <p className="text-sm text-muted">{c.missedLastWeek ? t("journal.consistency.missed") : c.current > 0 ? t("journal.consistency.running") : null}</p>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-numeric text-md font-semibold text-ink">{value}</dd>
    </div>
  );
}
