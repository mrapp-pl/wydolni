"use client";

import { useEffect, useState } from "react";
import { timeInHrBands } from "@wydolni/core/activity-analysis";
import { isRunLike } from "@wydolni/core/activity-model";
import { athleteZones } from "@wydolni/core/athlete";
import { addDays } from "@wydolni/core/calendar";
import { weeklyEasyShare } from "@wydolni/core/week-easy-share";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { athleteInputFromZones, createProfileRepo } from "@wydolni/data/profile";
import { getStore } from "@/lib/data";

/**
 * Udział spokojnego biegania w tygodniach tabeli 8 tygodni (#2171): biegi z dziennika (bez wierszy Stravy), tętno ze
 * strumieni i strefy z profilu, liczy core (`weeklyEasyShare`). null do czasu wczytania albo przy błędzie (kolumny nie ma).
 */
export function useWeeklyEasyShare(weekStarts: readonly string[], today: string): (number | null)[] | null {
  const key = weekStarts.join(",");
  const [pcts, setPcts] = useState<(number | null)[] | null>(null);
  useEffect(() => {
    const starts = key === "" ? [] : key.split(",");
    if (starts.length === 0) return;
    let alive = true;
    void (async () => {
      try {
        const store = getStore();
        const repo = createActivitiesRepo(store);
        const from = starts[0]!;
        const to = addDays(starts[starts.length - 1]!, 6);
        const runs = (await repo.list()).filter((a) => a.source !== "strava" && isRunLike(a.sport) && a.local_date >= from && a.local_date <= to);
        const zonesRow = await createProfileRepo(store).current(today);
        const set = athleteZones(zonesRow ? (athleteInputFromZones(zonesRow) ?? {}) : {}).hr;
        const streams = await Promise.all(runs.map((a) => repo.getStream(a.id)));
        const result = weeklyEasyShare(
          starts,
          runs.map((a, i) => {
            const s = streams[i];
            return { date: a.local_date, zones: s ? timeInHrBands(s.samples, set) : null };
          }),
        );
        if (alive) setPcts(result);
      } catch {
        if (alive) setPcts(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [key, today]);
  return pcts;
}
