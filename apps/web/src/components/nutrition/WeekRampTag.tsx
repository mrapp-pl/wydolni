"use client";

// Calendar week header hint: "ramping fast" / "lighter" for the plan week in progress (rules in core `week-ramp-tag`).
// Reads only the user's own activities and plan rows; never changes the plan (the link opens the existing adapt flow).

import Link from "next/link";
import { useEffect, useState } from "react";
import { startOfWeek } from "@wydolni/core/calendar";
import { type WeekRampInfo, loadWeekRampInfo } from "@wydolni/data/week-ramp-load";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Repos } from "./model";

/** Shown only for the current plan week (its history is the 4 finished weeks before it); silent on any failure. */
export function WeekRampTag({ repos, focus, today }: { repos: Repos; focus: string; today: string | null }) {
  const weekStart = startOfWeek(focus);
  const current = today !== null && weekStart === startOfWeek(today);
  const [state, setState] = useState<{ weekStart: string; tag: WeekRampInfo | null } | null>(null);
  useEffect(() => {
    if (!current) return;
    let cancelled = false;
    void loadWeekRampInfo(repos.nutrition, weekStart).then(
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
      <span>{t(`nutrition.calendar.rampTag.${state.tag.tag}`)}</span>
      {state.tag.changePct !== null ? <span className="text-muted">{t("nutrition.calendar.rampTag.change", { sign: state.tag.changePct > 0 ? "+" : "−", pct: String(Math.abs(state.tag.changePct)) })}</span> : null}
      <Link href="/app/plan" className="font-medium underline underline-offset-2">
        {t("nutrition.calendar.rampTag.link")}
      </Link>
    </p>
  );
}
