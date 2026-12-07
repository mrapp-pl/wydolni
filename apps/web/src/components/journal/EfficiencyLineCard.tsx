"use client";

import { useEffect, useState } from "react";
import { efficiencyVsRecent, type EfficiencyRun, type EfficiencyVsRecent } from "@wydolni/core/efficiency-factor";
import { isRunLike } from "@wydolni/core/activity-model";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

function toRun(a: ActivityRow): EfficiencyRun | null {
  if (a.source === "strava" || !isRunLike(a.sport)) return null;
  if (a.distance_m === null || a.duration_s === null || a.avg_hr === null) return null;
  return { date: a.local_date, distanceM: a.distance_m, durationS: a.duration_s, avgHeartRateBpm: a.avg_hr };
}

/**
 * One neutral line on the activity detail: this run's efficiency (speed per heartbeat) vs the user's recent runs of
 * similar distance (`efficiencyVsRecent` in core). Hidden without heart rate, for Strava rows and with too few
 * comparable runs. Description only, no advice.
 */
export function EfficiencyLineCard({ repo, activity }: { repo: Pick<ActivitiesRepo, "list">; activity: ActivityRow }) {
  const [result, setResult] = useState<EfficiencyVsRecent | null>(null);

  useEffect(() => {
    const current = toRun(activity);
    if (!current) return;
    let alive = true;
    repo.list().then(
      (rows) => {
        if (!alive) return;
        const recent = rows.filter((r) => r.id !== activity.id).flatMap((r) => toRun(r) ?? []);
        setResult(efficiencyVsRecent(current, recent));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [repo, activity]);

  if (!result || !toRun(activity)) return null;
  return (
    <Card className="flex flex-col gap-2" aria-labelledby="efficiency-title">
      <div id="efficiency-title">
        <SectionTitle>{t("journal.efficiency.title")}</SectionTitle>
      </div>
      <p className="max-w-prose text-md text-ink">{t(`journal.efficiency.${result.kind}`, { pct: Math.abs(result.changePercent).toLocaleString("pl-PL") })}</p>
      <p className="max-w-prose text-sm text-muted">{t("journal.efficiency.basis", { count: result.n })}</p>
    </Card>
  );
}
