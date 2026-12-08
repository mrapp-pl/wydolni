"use client";

import { useEffect, useMemo, useState } from "react";
import { timeInHrBands, weekEffortShare, type WeekEffortShare } from "@wydolni/core/activity-analysis";
import { athleteZones } from "@wydolni/core/athlete";
import { isRunLike } from "@wydolni/core/activity-model";
import { startOfWeek } from "@wydolni/core/calendar";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { athleteInputFromZones, type ProfileRepo } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

/**
 * „Wysiłek w tym tygodniu”: udział czasu w strefie spokojnej oraz w progu i mocno, z tętna treningów bieżącego tygodnia
 * (`weekEffortShare` z core). Pomija wiersze Stravy i treningi bez tętna; ukryta przy mniej niż 2 treningach z tętnem
 * albo bez stref w profilu. Sam opis, bez celu i bez zaleceń.
 */
export function WeekEffortCard({
  repo,
  profile,
  rows,
  today,
}: {
  repo: Pick<ActivitiesRepo, "getStream">;
  profile: Pick<ProfileRepo, "current">;
  rows: readonly ActivityRow[];
  today: string;
}) {
  const [week, setWeek] = useState<WeekEffortShare | null>(null);

  const mine = useMemo(() => {
    const start = startOfWeek(today);
    return rows.filter((a) => a.source !== "strava" && isRunLike(a.sport) && a.local_date >= start && a.local_date <= today);
  }, [rows, today]);

  useEffect(() => {
    if (mine.length < 2) return;
    let alive = true;
    void (async () => {
      try {
        const zonesRow = await profile.current(today);
        const set = athleteZones(zonesRow ? (athleteInputFromZones(zonesRow) ?? {}) : {}).hr;
        const streams = await Promise.all(mine.map((a) => repo.getStream(a.id)));
        const result = weekEffortShare(streams.map((s) => (s ? timeInHrBands(s.samples, set) : null)));
        if (alive) setWeek(result);
      } catch {
        if (alive) setWeek(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [repo, profile, mine, today]);

  if (mine.length < 2 || !week) return null;
  const values = { easy: Math.round(week.easyShare * 100), hard: Math.round(week.hardShare * 100) };
  return (
    <Card className="flex flex-col gap-2" aria-labelledby="week-effort-title">
      <div id="week-effort-title">
        <SectionTitle>{t("journal.weekEffort.title")}</SectionTitle>
      </div>
      <p className="max-w-prose text-md text-ink">{t(`journal.weekEffort.${week.kind}`, values)}</p>
      <p className="max-w-prose text-sm text-muted">
        {t("journal.weekEffort.basis", { count: week.activities })} {t("journal.weekEffort.note")}
      </p>
    </Card>
  );
}
