// One neutral line on the phone activity detail: this run's efficiency (speed per heartbeat) vs the user's recent runs
// of similar distance (`efficiencyVsRecent` in core, same rules and strings as the web card). Hidden without heart rate,
// for Strava rows and with too few comparable runs. Description only, no advice.

import { useEffect, useState } from "react";
import { efficiencyVsRecent, type EfficiencyVsRecent } from "@wydolni/core/efficiency-factor";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { efficiencyRunOf } from "@wydolni/data/efficiency-run";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { formatDecimal } from "./format";

export function EfficiencyLineCard({ repo, activity }: { repo: Pick<ActivitiesRepo, "list">; activity: ActivityRow }) {
  const [result, setResult] = useState<EfficiencyVsRecent | null>(null);

  useEffect(() => {
    const current = efficiencyRunOf(activity);
    if (!current) return;
    let alive = true;
    void repo
      .list()
      .then((rows) => {
        if (!alive) return;
        const recent = rows.filter((r) => r.id !== activity.id).flatMap((r) => efficiencyRunOf(r) ?? []);
        setResult(efficiencyVsRecent(current, recent));
      })
      .catch(() => {
        // No card on a read error: the rest of the screen stays usable.
      });
    return () => {
      alive = false;
    };
  }, [repo, activity]);

  if (!result || !efficiencyRunOf(activity)) return null;
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("journal.efficiency.title")}
      </AppText>
      <AppText>{t(`journal.efficiency.${result.kind}`, { pct: formatPct(result.changePercent) })}</AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.efficiency.basis", { count: result.n })}
      </AppText>
    </Card>
  );
}

const formatPct = (v: number) => formatDecimal(Math.abs(v), 1);
