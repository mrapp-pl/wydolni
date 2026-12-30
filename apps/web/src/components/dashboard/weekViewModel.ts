"use client";

import { useEffect, useState } from "react";
import { weekView, type WeekView } from "@wydolni/core/week-view";
import { weekDates } from "@wydolni/core/calendar";
import { trainedDates } from "@wydolni/data/calendar-training";
import { catalogCodeFromId, planDayKm, planDayName } from "@wydolni/data/plan";
import { createRacesRepo } from "@wydolni/data/races";
import { strengthCalendarDays } from "@wydolni/data/strength-calendar";
import { useConsents } from "@/components/legal/useConsents";
import { useRepos } from "@/components/nutrition/model";
import { isRaceDay } from "@/components/plan/PlanDayCard";
import { repos as planRepos, useLocalData } from "@/components/plan/data";
import { useStrengthOn } from "@/lib/coaching";
import { getStore } from "@/lib/data";

/** Only this week's plan, runs and finished trainings; the rest of the dashboard (goals, races, half a year of history) is not needed here. */
async function loadWeek(today: string, detailed: boolean) {
  const week = weekDates(today);
  const { plan } = planRepos();
  const [days, executed, trained, races, strength] = await Promise.all([
    plan.listRange(week[0]!, week[6]!),
    plan.executed(week[0]!, week[6]!),
    trainedDates(getStore(), week[0]!, week[6]!),
    detailed ? createRacesRepo(getStore()).list() : [],
    // A failed strength read must not hide the running week.
    detailed ? strengthCalendarDays(getStore(), week[0]!, week[6]!).catch(() => []) : [],
  ]);
  return { days, executed, trainedDates: trained, strength, races: races.filter((r) => r.race_date >= week[0]! && r.race_date <= week[6]!) };
}

/**
 * The current week (Monday to Sunday) as core `weekView` rows; shared by the week screen and the compact strip.
 * `detailed` (the week screen) also names each day's sessions, races and strength; the strip reads nothing extra.
 */
export function useWeekViewModel({ detailed = false }: { detailed?: boolean } = {}): { view: WeekView | null; today: string | null; error: boolean; reload: () => void } {
  const { data, today, error, reload } = useLocalData((d) => loadWeek(d, detailed), String(detailed));
  const { states } = useConsents();
  const repos = useRepos();
  const strengthOn = useStrengthOn();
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
  const planned = data.days.filter((d) => d.status !== "skipped");
  const raceName = (id: string | null) => data.races.find((r) => r.id === id)?.name;
  const sessions = !detailed ? [] : [
    // A race the plan does not know about still belongs to its day. Listed first, so the day's "plan … km" line stays
    // under the run it belongs to.
    ...data.races
      .filter((r) => r.status === "planned" && !data.days.some((d) => d.race_id === r.id))
      .map((r) => ({ date: r.race_date, name: r.name, code: null, race: true })),
    ...planned.map((d) => ({
      date: d.day,
      name: (isRaceDay(d) ? raceName(d.race_id) : undefined) ?? planDayName(d, raceName(d.race_id)),
      code: catalogCodeFromId(d.catalog_unit_id),
      race: isRaceDay(d),
    })),
  ];
  const view = weekView({
    date: today,
    today,
    planned: planned.map((d) => ({ date: d.day, km: planDayKm(d) })),
    sessions,
    strength: strengthOn ? data.strength.map((s) => ({ date: s.day, label: s.label, done: s.done })) : [],
    done: data.executed.map((e) => ({ date: e.date, km: e.distanceKm })),
    trainedDates: data.trainedDates,
    loggedDates: wantMeals ? loggedDates : [],
  });
  return { view, today, error, reload };
}
