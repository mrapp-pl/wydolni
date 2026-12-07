"use client";

// Calendar week header hint: "ramping fast" / "lighter" for the plan week in progress (rules in core `week-ramp-tag`).
// Reads only the user's own activities and plan rows; never changes the plan (the link opens the existing adapt flow).

import Link from "next/link";
import { useEffect, useState } from "react";
import { startOfWeek } from "@wydolni/core/calendar";
import { addDays } from "@wydolni/core/local-day";
import { weeklyLoadTotals } from "@wydolni/core/week-observations";
import { type WeekRampTag as Tag, plannedWeekLoad, upcomingWeekTag } from "@wydolni/core/week-ramp-tag";
import { catalogCodeFromId } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Repos } from "./model";

const LOOKBACK_WEEKS = 4;

async function loadTag(repos: Repos, weekStart: string): Promise<Tag | null> {
  const first = addDays(weekStart, -7 * LOOKBACK_WEEKS);
  const [activities, plan] = await Promise.all([
    repos.nutrition.activitiesBetween(first, addDays(weekStart, -1)),
    repos.nutrition.planDaysBetween(weekStart, addDays(weekStart, 6)),
  ]);
  if (!activities || !plan) return null;
  const finished = weeklyLoadTotals(
    activities.map((a) => ({ date: a.local_date, durationS: a.duration_s ?? 0, rpe: a.rpe, sport: a.sport })),
    first,
    LOOKBACK_WEEKS,
  );
  const planned = plannedWeekLoad(
    plan
      .filter((p) => p.status !== "skipped")
      .map((p) => ({ date: p.day, durationS: p.planned_duration_s, unitCode: catalogCodeFromId(p.catalog_unit_id), race: p.race_id !== null })),
  );
  return upcomingWeekTag(finished, planned);
}

/** Shown only for the current plan week (its history is the 4 finished weeks before it); silent on any failure. */
export function WeekRampTag({ repos, focus, today }: { repos: Repos; focus: string; today: string | null }) {
  const weekStart = startOfWeek(focus);
  const current = today !== null && weekStart === startOfWeek(today);
  const [state, setState] = useState<{ weekStart: string; tag: Tag | null } | null>(null);
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    void loadTag(repos, weekStart).then(
      (tag) => {
        if (!cancelled) setState({ weekStart, tag });
      },
      () => {
        if (!cancelled) setState({ weekStart, tag: null });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, weekStart, current]);
  if (!current || state?.weekStart !== weekStart || !state.tag) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg bg-lane px-3 py-2 text-sm text-ink" data-testid="week-ramp-tag">
      <span>{t(`nutrition.calendar.rampTag.${state.tag}`)}</span>
      <Link href="/app/plan" className="font-medium underline underline-offset-2">
        {t("nutrition.calendar.rampTag.link")}
      </Link>
    </p>
  );
}
