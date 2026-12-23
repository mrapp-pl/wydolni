"use client";

import { useEffect, useState } from "react";
import { weekView, type WeekView } from "@wydolni/core/week-view";
import { weekDates } from "@wydolni/core/calendar";
import { planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { useConsents } from "@/components/legal/useConsents";
import { useRepos } from "@/components/nutrition/model";
import { repos as planRepos, useLocalData } from "@/components/plan/data";

/** Plan and done kilometres of the current week, day by day. */
export interface WeekRows {
  days: PlanDayRow[];
  executed: { date: string; distanceKm: number }[];
}

/** Only this week's plan and runs; the rest of the dashboard (goals, races, half a year of history) is not needed here. */
async function loadWeek(today: string): Promise<WeekRows> {
  const week = weekDates(today);
  const { plan } = planRepos();
  const [days, executed] = await Promise.all([plan.listRange(week[0]!, week[6]!), plan.executed(week[0]!, week[6]!)]);
  return { days, executed };
}

/**
 * The current week (Monday to Sunday) as core `weekView` rows; shared by the week screen and the compact strip.
 * `given` = rows the screen already has: nothing is read again.
 */
export function useWeekViewModel(given?: WeekRows): { view: WeekView | null; today: string | null; error: boolean; reload: () => void } {
  const { data, today, error, reload } = useLocalData((day) => (given ? Promise.resolve(given) : loadWeek(day)));
  const { states } = useConsents();
  const repos = useRepos();
  // Logged-meal marks come from the user's own meals and only with the nutrition consent; otherwise no marks.
  const [loggedDates, setLoggedDates] = useState<string[]>([]);
  const wantMeals = Boolean(today && states?.nutrition_data.granted);
  useEffect(() => {
    if (!wantMeals || !today) return;
    let active = true;
    repos.nutrition
      .copyLog(today)
      .then((entries) => active && setLoggedDates(entries.map((e) => e.day)))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [wantMeals, today, repos]);
  const rows = given ?? data;
  if (!rows || !today) return { view: null, today: today ?? null, error, reload };
  const view = weekView({
    date: today,
    today,
    planned: rows.days.filter((d) => d.status !== "skipped").map((d) => ({ date: d.day, km: planDayKm(d) })),
    done: rows.executed.map((e) => ({ date: e.date, km: e.distanceKm })),
    loggedDates: wantMeals ? loggedDates : [],
  });
  return { view, today, error, reload };
}
