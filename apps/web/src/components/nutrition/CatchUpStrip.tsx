"use client";

import { useEffect, useState } from "react";
import { addDays, formatDayLabel } from "@wydolni/core/calendar";
import { CATCH_UP_DISMISS_KEY, GAPS_WINDOW_DAYS, type DayGap, gapsToFill } from "@wydolni/core/yesterday-nudge";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import type { Repos } from "./model";

function readDismissed(): string | null {
  try {
    return window.localStorage.getItem(CATCH_UP_DISMISS_KEY);
  } catch {
    return null;
  }
}

/**
 * Up to three of the last seven days that miss food, weight or sleep the user normally logs; each opens that day.
 * Reads only the user's own stored entries; dismissal is remembered per day in the browser only.
 * Weight and sleep are health data, so they are loaded only with the health-data consent.
 */
export function CatchUpStrip({ repos, today, health, onOpenDay }: { repos: Repos; today: string; health: boolean; onOpenDay: (date: string) => void }) {
  const [gaps, setGaps] = useState<DayGap[]>([]);
  const [dismissed, setDismissed] = useState<string | null>(readDismissed);

  useEffect(() => {
    let alive = true;
    const from = addDays(today, -GAPS_WINDOW_DAYS);
    const to = addDays(today, -1);
    Promise.all([repos.nutrition.mealsBetween(from, to), health ? repos.wellness.range(from, to) : Promise.resolve([])])
      .then(([meals, wellness]) => {
        if (!alive) return;
        setGaps(
          gapsToFill({
            today,
            dismissedOn: dismissed,
            logged: {
              nutrition: meals.map((m) => m.day),
              weight: wellness.filter((w) => w.weight_kg != null).map((w) => w.day),
              sleep: wellness.filter((w) => w.sleep_minutes != null).map((w) => w.day),
            },
          }),
        );
      })
      .catch(() => {
        if (alive) setGaps([]);
      });
    return () => {
      alive = false;
    };
  }, [repos, today, health, dismissed]);

  if (gaps.length === 0) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(CATCH_UP_DISMISS_KEY, today);
    } catch {
      // storage unavailable: hide for this visit only
    }
    setDismissed(today);
  }

  return (
    <section aria-label={t("nutrition.calendar.catchUp.title")} className="flex flex-col gap-2 rounded-lg bg-lane p-3">
      <p className="text-sm font-semibold text-ink">{t("nutrition.calendar.catchUp.label")}</p>
      <ul className="flex flex-wrap gap-2">
        {gaps.map((g) => (
          <li key={g.date}>
            <Button variant="secondary" size="sm" className="min-h-11" onClick={() => onOpenDay(g.date)}>
              {t("nutrition.calendar.catchUp.open", {
                day: formatDayLabel(g.date, "weekdayDateShort"),
                missing: g.missing.map((k) => t(`nutrition.calendar.catchUp.missing.${k}`)).join(", "),
              })}
            </Button>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={dismiss}>
          {t("nutrition.calendar.catchUp.dismiss")}
        </Button>
      </div>
    </section>
  );
}
