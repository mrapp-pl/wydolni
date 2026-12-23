"use client";

import { useEffect, useState } from "react";
import { activityClimbPerKm, climbVsUsual } from "@wydolni/core/climb";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { t } from "@wydolni/ui-tokens/i18n";

/**
 * The one line under "Przewyższenie" on the run detail: climb per km (#2218) and, only when the run was clearly hillier
 * or flatter than the user's runs of similar length, their usual value (#2227). Undefined without height data.
 */
export function useClimbHint(repo: Pick<ActivitiesRepo, "list">, activity: ActivityRow | null): string | undefined {
  const [usual, setUsual] = useState<{ id: string; usualPerKm: number } | null>(null);
  const perKm = activity ? activityClimbPerKm(activity) : null;

  useEffect(() => {
    if (!activity || activityClimbPerKm(activity) === null) return;
    let alive = true;
    repo.list().then(
      (rows) => {
        const result = climbVsUsual(activity, rows);
        if (alive) setUsual(result ? { id: activity.id, usualPerKm: result.usualPerKm } : null);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [repo, activity]);

  if (!activity || perKm === null) return undefined;
  return usual?.id === activity.id ? t("journal.stat.climbVsUsual", { m: perKm, usual: usual.usualPerKm }) : t("journal.stat.climbPerKm", { m: perKm });
}
