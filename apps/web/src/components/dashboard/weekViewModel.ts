"use client";

import { useEffect, useState } from "react";
import { weekView, type WeekView } from "@wydolni/core/week-view";
import { planDayKm } from "@wydolni/data/plan";
import { useConsents } from "@/components/legal/useConsents";
import { useRepos } from "@/components/nutrition/model";
import { useLocalData } from "@/components/plan/data";
import { loadDashboard } from "./model";

/** The current week (Monday to Sunday) as core `weekView` rows; shared by the week screen and the compact strip. */
export function useWeekViewModel(): { view: WeekView | null; today: string | null; error: boolean; reload: () => void } {
  const { data, today, error, reload } = useLocalData(loadDashboard);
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
  if (!data || !today) return { view: null, today: today ?? null, error, reload };
  const view = weekView({
    date: today,
    today,
    planned: data.days.filter((d) => d.status !== "skipped").map((d) => ({ date: d.day, km: planDayKm(d) })),
    done: data.executed.map((e) => ({ date: e.date, km: e.distanceKm })),
    trainedDates: data.trainedDates,
    loggedDates: wantMeals ? loggedDates : [],
  });
  return { view, today, error, reload };
}
