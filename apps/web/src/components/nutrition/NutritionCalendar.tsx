"use client";

import Link from "next/link";
import { useState } from "react";
import { addMonths, startOfMonth } from "@wydolni/core/calendar";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { PanelPage } from "@/components/panel/PanelPage";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { useMonthData } from "./calendar-model";
import { fmt } from "./format";
import { useRepos } from "./model";
import { useToday } from "./ui";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const STATUS_STYLE = {
  onTarget: "bg-ok-soft text-ink",
  under: "bg-warn-soft text-ink",
  over: "bg-bad-soft text-ink",
} as const;

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, 1)));
}

function cellLabel(c: NutritionCalendarCell): string {
  const date = new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${c.date}T00:00:00Z`));
  if (!c.logged) return `${date}. ${t("nutrition.calendar.notLogged")}`;
  const parts = [date, t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })];
  if (c.targetKcal !== null) parts.push(t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) }));
  if (c.status) parts.push(t(`nutrition.calendar.status.${c.status}`));
  if (c.trained) parts.push(t("nutrition.calendar.trained"));
  return parts.join(". ");
}

/** Month view of the nutrition log: eaten kcal vs the day target, training marker, tap a day to open its log. */
export function NutritionCalendar() {
  const today = useToday();
  const [picked, setPicked] = useState<string | null>(null);
  const month = picked ?? (today ? startOfMonth(today) : null);
  const repos = useRepos();
  const { states } = useConsents();
  const data = useMonthData(repos, month, states ? states.health_data.granted : null);

  const nav = "inline-flex min-h-9 min-w-9 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line pointer-coarse:min-h-11 pointer-coarse:min-w-11";
  const action = month ? (
    <nav aria-label={t("nutrition.calendar.monthNav")} className="flex items-center gap-1.5">
      <button type="button" className={nav} onClick={() => setPicked(addMonths(month, -1))} aria-label={t("nutrition.calendar.prev")}>
        <Icon name="chevronRight" size={18} className="rotate-180" />
      </button>
      <span className="min-w-32 text-center text-sm font-semibold text-ink first-letter:uppercase">{monthLabel(month)}</span>
      <button type="button" className={nav} onClick={() => setPicked(addMonths(month, 1))} aria-label={t("nutrition.calendar.next")}>
        <Icon name="chevronRight" size={18} />
      </button>
    </nav>
  ) : null;

  return (
    <PanelPage title={t("nutrition.calendar.title")} action={action} back={{ href: "/app/zywienie", label: t("panel.nutrition.title") }}>
      <ConsentGate purpose="nutrition_data">
        <Card>
          {!data ? (
            <p className="text-sm text-muted" role="status">
              {t("common.loading")}
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted" role="status">
                {data.summary.loggedDays === 0
                  ? t("nutrition.calendar.empty")
                  : t("nutrition.calendar.summary", {
                      logged: String(data.summary.loggedDays),
                      onTarget: String(data.summary.onTargetDays),
                      average: fmt(data.summary.averageKcal ?? 0, 0),
                    })}
              </p>
              <div role="grid" aria-label={monthLabel(data.month)} className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((d) => (
                  <div key={d} role="columnheader" className="text-center text-xs font-semibold text-muted">
                    {t(`nutrition.calendar.weekday.${d}`)}
                  </div>
                ))}
                {data.weeks.flat().map((c) => (
                  <Link
                    key={c.date}
                    role="gridcell"
                    href={`/app/zywienie?day=${c.date}`}
                    aria-label={cellLabel(c)}
                    aria-current={c.date === today ? "date" : undefined}
                    className={[
                      "flex min-h-14 flex-col items-center justify-between rounded-lg p-1 text-xs hover:outline hover:outline-1 hover:outline-line-strong pointer-coarse:min-h-14",
                      c.status ? STATUS_STYLE[c.status] : "bg-lane text-ink",
                      c.inMonth ? "" : "opacity-40",
                      c.date === today ? "outline outline-2 outline-accent" : "",
                    ].join(" ")}
                  >
                    <span className="font-semibold">{Number(c.date.slice(8))}</span>
                    <span aria-hidden="true" className="tabular-nums">
                      {c.logged ? fmt(c.eatenKcal, 0) : ""}
                    </span>
                    <span aria-hidden="true" className="h-3 leading-none text-move">
                      {c.trained ? "●" : ""}
                    </span>
                  </Link>
                ))}
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <li>{t("nutrition.calendar.legend.onTarget")}</li>
                <li>{t("nutrition.calendar.legend.under")}</li>
                <li>{t("nutrition.calendar.legend.over")}</li>
                <li>{t("nutrition.calendar.legend.trained")}</li>
              </ul>
            </div>
          )}
        </Card>
      </ConsentGate>
    </PanelPage>
  );
}
