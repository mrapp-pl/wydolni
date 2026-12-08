import { useEffect, useMemo, useState } from "react";
import { timeInHrBands, weekEffortShare, type WeekEffortShare } from "@wydolni/core/activity-analysis";
import { athleteZones } from "@wydolni/core/athlete";
import { isRunLike } from "@wydolni/core/activity-model";
import { startOfWeek } from "@wydolni/core/calendar";
import { createActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { athleteInputFromZones, createProfileRepo } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";

const activitiesRepo = createActivitiesRepo(store);
const profileRepo = createProfileRepo(store);

/**
 * "Effort this week": share of time in the easy zone vs threshold and hard, from the heart-rate streams of this week's
 * workouts (`weekEffortShare` in core, same as the web card). Skips Strava rows and workouts without HR; hidden with
 * fewer than 2 workouts with HR. Description only: no target, no advice.
 */
export function WeekEffortCard({ rows, today }: { rows: readonly ActivityRow[]; today: string }) {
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
        const zonesRow = await profileRepo.current(today);
        const set = athleteZones(zonesRow ? (athleteInputFromZones(zonesRow) ?? {}) : {}).hr;
        const streams = await Promise.all(mine.map((a) => activitiesRepo.getStream(a.id)));
        const result = weekEffortShare(streams.map((s) => (s ? timeInHrBands(s.samples, set) : null)));
        if (alive) setWeek(result);
      } catch {
        if (alive) setWeek(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [mine, today]);

  if (mine.length < 2 || !week) return null;
  const values = { easy: Math.round(week.easyShare * 100), hard: Math.round(week.hardShare * 100) };
  return (
    <Card testID="week-effort">
      <AppText variant="title">{t("journal.weekEffort.title")}</AppText>
      <AppText>{t(`journal.weekEffort.${week.kind}`, values)}</AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.weekEffort.basis", { count: week.activities })} {t("journal.weekEffort.note")}
      </AppText>
    </Card>
  );
}
