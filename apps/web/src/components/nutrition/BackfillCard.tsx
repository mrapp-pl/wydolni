"use client";

import { useEffect, useState } from "react";
import { addDays } from "@wydolni/core/calendar";
import { backfillDays, BACKFILL_WINDOW_DAYS } from "@wydolni/core/backfill";
import { RUN_SPORTS } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { dayLabel } from "./format";
import type { Repos } from "./model";
import { SectionTitle } from "./ui";

const DISMISS_KEY = "wydolni.backfill.dismissedOn";
const SHORT = { weekday: "long", day: "numeric", month: "numeric" } as const;

function dismissedToday(today: string): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === today;
  } catch {
    return false;
  }
}

type Props = { today: string; repos: Repos; onPick: (day: string) => void };

/** Up to 3 unlogged days from the last week (training days first); each opens that day. Dismissible until tomorrow. */
export function BackfillCard({ today, repos, onPick }: Props) {
  const [days, setDays] = useState<{ day: string; trained: boolean }[]>([]);
  const [hidden, setHidden] = useState(() => dismissedToday(today));

  useEffect(() => {
    let cancelled = false;
    const window7 = Array.from({ length: BACKFILL_WINDOW_DAYS }, (_, i) => addDays(today, -(i + 1)));
    void (async () => {
      const [meals, acts] = await Promise.all([
        // One read for the whole week: a read per day fetches the account's meals seven times.
        repos.nutrition.mealsBetween(addDays(today, -BACKFILL_WINDOW_DAYS), addDays(today, -1)),
        repos.nutrition.activitiesBetween(addDays(today, -BACKFILL_WINDOW_DAYS), addDays(today, -1)),
      ]);
      const loggedDays = window7.filter((d) => meals.some((m) => m.day === d));
      const trainedDays = (acts ?? []).filter((a) => RUN_SPORTS.has(a.sport)).map((a) => a.local_date);
      const picked = backfillDays({ loggedDays, trainedDays, today });
      if (!cancelled) setDays(picked.map((day) => ({ day, trained: trainedDays.includes(day) })));
    })().catch(() => {
      if (!cancelled) setDays([]);
    });
    return () => {
      cancelled = true;
    };
  }, [today, repos]);

  if (hidden || days.length === 0) return null;

  return (
    <Card className="flex flex-col gap-2" aria-labelledby="backfill-title">
      <SectionTitle id="backfill-title">{t("nutrition.backfill.title")}</SectionTitle>
      <p className="text-sm text-muted">{t("nutrition.backfill.hint")}</p>
      <ul className="flex flex-wrap gap-2">
        {days.map(({ day, trained }) => (
          <li key={day}>
            <button
              type="button"
              className="min-h-11 rounded-control border border-line px-3 text-sm text-ink hover:bg-line focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              onClick={() => onPick(day)}
            >
              {t(trained ? "nutrition.backfill.trained" : "nutrition.backfill.dayLine", { day: dayLabel(day, SHORT) })}
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="min-h-11 self-start text-sm text-muted underline"
        onClick={() => {
          try {
            window.localStorage.setItem(DISMISS_KEY, today);
          } catch {
            /* private mode: hide for this visit only */
          }
          setHidden(true);
        }}
      >
        {t("nutrition.backfill.dismiss")}
      </button>
    </Card>
  );
}
