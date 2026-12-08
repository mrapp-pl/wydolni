"use client";

import { useEffect, useState } from "react";
import { addDays } from "@wydolni/core/calendar";
import { YESTERDAY_NUDGE_DISMISS_KEY, yesterdayNudge } from "@wydolni/core/yesterday-nudge";
import { t } from "@wydolni/ui-tokens/i18n";
import type { Repos } from "@/components/nutrition/model";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(YESTERDAY_NUDGE_DISMISS_KEY);
  } catch {
    return null;
  }
}

/**
 * One neutral, dismissible line when yesterday has no food entries but the user has been logging lately.
 * Dismissal is remembered per date in the browser only (no new data stored).
 */
export function YesterdayNudgeCard({ repos, today }: { repos: Repos; today: string }) {
  const [loggedDays, setLoggedDays] = useState<string[] | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(readDismissed);

  useEffect(() => {
    let alive = true;
    repos.nutrition
      .mealsBetween(addDays(today, -7), addDays(today, -1))
      .then((meals) => {
        if (alive) setLoggedDays(meals.map((m) => m.day));
      })
      .catch(() => {
        if (alive) setLoggedDays(null);
      });
    return () => {
      alive = false;
    };
  }, [repos, today]);

  if (!loggedDays) return null;
  const nudge = yesterdayNudge({ today, loggedDays, dismissedDate: dismissed });
  if (!nudge.show) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(YESTERDAY_NUDGE_DISMISS_KEY, nudge.date);
    } catch {
      // storage unavailable: hide for this visit only
    }
    setDismissed(nudge.date);
  }

  return (
    <Card className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-md text-ink">{t("dashboard.yesterdayNudge.text")}</p>
      <div className="flex items-center gap-2">
        <ButtonLink href={`/app/zywienie?day=${nudge.date}`} variant="secondary" size="sm" className="min-h-11">
          {t("dashboard.yesterdayNudge.open")}
        </ButtonLink>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={dismiss}>
          {t("dashboard.yesterdayNudge.dismiss")}
        </Button>
      </div>
    </Card>
  );
}
