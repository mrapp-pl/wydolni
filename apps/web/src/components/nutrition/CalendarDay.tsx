"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { type CalendarTextEnv, raceLines, raceWeekCarbsLine } from "@wydolni/core/calendar-text";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { trainingKindOf } from "@wydolni/core/week-time";
import { planDayDone } from "@wydolni/data/calendar-training";
import { type PlanDayRow, planDayLine } from "@wydolni/data/plan";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { activityTitle, durationText, kmText } from "@/components/journal/format";
import { addWorkoutHref } from "@/components/journal/links";
import { CoachNote } from "@/components/plan/CoachNote";
import { Loading } from "@/components/plan/ui";
import { StrengthDayLinks } from "@/components/strength/StrengthDayLinks";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useCalendarDay } from "./calendar-model";
import { SessionMark } from "./DayMarks";
import { fmt } from "./format";
import type { Repos } from "./model";
import { WeightSleepForm } from "./WeightSleepForm";

const textEnv: CalendarTextEnv = { t: (key, params) => t(key as MessageKey, params), fmt };

/** "Sen: 7,2 h, zwykle 6,8 h" for each wellness value of the day that has enough history; neutral wording only. */
export function usualLines(c: Pick<NutritionCalendarCell, "usual">): string[] {
  return (c.usual ?? [])
    .filter((u) => u.value !== undefined && u.usual !== undefined)
    .map((u) => {
      const digits = u.key === "sleep" || u.key === "weight" ? 1 : 0;
      return t(`nutrition.calendar.usual.${u.key}`, { value: fmt(u.value!, digits), usual: fmt(u.usual!, digits) });
    });
}

/**
 * Weight and sleep in words; a value that has a "usual" next to it is said once, in that line. The value itself always
 * comes from `body`: the cell is from the month's last read, which can be older than a save made in the sheet.
 */
export function bodyLines(c: Pick<NutritionCalendarCell, "usual">, body: { weightKg: number | null; sleepMinutes: number | null }): string[] {
  const now = { weight: body.weightKg, sleep: body.sleepMinutes === null ? null : body.sleepMinutes / 60 };
  const usual = (c.usual ?? []).flatMap((u) => {
    if (u.key !== "weight" && u.key !== "sleep") return [u];
    const value = now[u.key];
    return value === null ? [] : [{ ...u, value }];
  });
  const covered = new Set(usual.filter((u) => u.usual !== undefined).map((u) => u.key));
  const lines: string[] = [];
  if (body.weightKg !== null && !covered.has("weight")) lines.push(t("nutrition.calendar.day.weight", { value: fmt(body.weightKg, 1) }));
  if (body.sleepMinutes !== null && !covered.has("sleep")) {
    const m = Math.round(body.sleepMinutes);
    lines.push(t("nutrition.calendar.day.sleep", { h: String(Math.floor(m / 60)), m: String(m % 60) }));
  }
  return [...lines, ...usualLines({ usual })];
}

const ROW = "flex min-h-11 items-center gap-3 rounded-lg border border-line px-3 py-2 text-sm text-ink hover:border-line-strong focus-visible:outline-2 focus-visible:outline-accent";

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <h3 className="text-md font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

function PlannedSession({ row, raceName }: { row: PlanDayRow; raceName?: string }) {
  return (
    <li className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink">
        <SessionMark kind="run" done={planDayDone(row.status)} />
        <span className="font-semibold">{planDayLine(row, raceName)}</span>
        {row.status !== "planned" ? <Badge size="xs">{t(`plan.status.${row.status}`)}</Badge> : null}
      </p>
      {row.athlete_note ? <p className="text-sm text-muted">{row.athlete_note}</p> : null}
      {row.coach_note ? <CoachNote text={row.coach_note} /> : null}
    </li>
  );
}

/** Content of the calendar day sheet: training, food, weight and sleep of one day, each with the way to add or change it. */
export function CalendarDay({ cell, repos, health, food = true, today, onChanged }: { cell: NutritionCalendarCell; repos: Repos; health: boolean; food?: boolean; today: string | null; onChanged: () => void }) {
  const { data, error, reload, showBody } = useCalendarDay(repos, cell.date, health, food);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  // Closing the form brings its button back: the focus goes there once the button is on the page.
  const returnFocus = useRef(false);
  useEffect(() => {
    if (editing || !returnFocus.current) return;
    returnFocus.current = false;
    editRef.current?.focus();
  }, [editing]);
  if (!data) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="list" />;

  const past = today !== null && cell.date <= today;
  // A race that is also a plan row is said once, by that row.
  const races = data.plan.some((p) => p.race_id !== null) ? [] : raceLines(textEnv, cell);
  const nothingToTrain = data.plan.length === 0 && data.activities.length === 0 && races.length === 0 && !cell.sessions;
  const closeForm = () => {
    returnFocus.current = true;
    setEditing(false);
  };
  const lines = data.body ? bodyLines(cell, data.body) : [];
  const hasBody = data.body !== null && (data.body.weightKg !== null || data.body.sleepMinutes !== null);

  return (
    <div className="flex flex-col gap-4">
      <Part title={t("nutrition.calendar.day.training")}>
        {races.map((line) => (
          <p key={line} className="text-sm text-ink first-letter:uppercase">
            {line}
          </p>
        ))}
        {data.plan.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {data.plan.map((row) => (
              <PlannedSession key={row.id} row={row} raceName={cell.races[0]?.name} />
            ))}
          </ul>
        ) : null}
        {data.activities.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {data.activities.map((a) => {
              const km = kmText(a.distance_m);
              return (
                <li key={a.id}>
                  <Link href={`/app/dziennik/${a.id}`} className={ROW}>
                    <SessionMark kind={trainingKindOf(a.sport)} done />
                    <span className="min-w-0 flex-1 font-semibold">{activityTitle(a)}</span>
                    <span className="shrink-0 font-numeric text-muted">{[km ? t("nutrition.calendar.plannedKm", { value: km }) : null, durationText(a.duration_s)].filter(Boolean).join(" · ")}</span>
                    <Icon name="chevronRight" size={16} className="shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
        <StrengthDayLinks day={cell.date} />
        {nothingToTrain ? <p className="text-sm text-muted">{t("nutrition.calendar.day.noTraining")}</p> : null}
        <p className="flex flex-wrap gap-x-4">
          {data.plan.length > 0 || !past ? (
            <Link href={`/app/plan?dzien=${cell.date}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-2 hover:underline">
              {t("nutrition.calendar.day.openPlan")}
            </Link>
          ) : null}
          {past ? (
            <Link href={addWorkoutHref(cell.date)} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-2 hover:underline">
              {t("nutrition.calendar.day.addTraining")}
            </Link>
          ) : null}
        </p>
      </Part>

      {food ? (
      <Part title={t("nutrition.calendar.day.food")}>
        {data.meals ? (
          <div className="flex flex-col gap-1 text-sm text-ink">
            <p className="font-numeric">
              <span className="text-lg font-semibold">{t("nutrition.kcal", { value: fmt(cell.eatenKcal, 0) })}</span>
              {cell.targetKcal !== null ? <span className="text-muted"> {t("nutrition.calendar.ofDayTarget", { value: fmt(cell.targetKcal, 0) })}</span> : null}
            </p>
            <p className="font-numeric">{t("nutrition.macroLine", { protein: fmt(data.meals.proteinG, 0), carbs: fmt(data.meals.carbsG, 0), fat: fmt(data.meals.fatG, 0) })}</p>
            {cell.completeness === "partial" ? <p className="text-muted first-letter:uppercase">{t("nutrition.calendar.partial")}</p> : null}
            {cell.keyDayCarbs ? <p className="first-letter:uppercase">{t(`nutrition.calendar.keyDay.${cell.keyDayCarbs}`)}</p> : null}
          </div>
        ) : (
          <p className="text-sm text-muted">{t("nutrition.calendar.notLogged")}</p>
        )}
        {cell.raceWeekCarbs ? <p className="text-sm text-ink">{raceWeekCarbsLine(textEnv, cell.raceWeekCarbs)}</p> : null}
        <Link href={`/app/zywienie?day=${cell.date}`} className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ink px-4 text-sm font-semibold text-bg">
          {t("nutrition.calendar.openDay")}
        </Link>
      </Part>
      ) : null}

      {data.body && past ? (
        <Part title={t("nutrition.calendar.day.body")}>
          {editing ? (
            <WeightSleepForm
              repos={repos}
              day={cell.date}
              body={data.body}
              onCancel={closeForm}
              onSaved={(stored) => {
                showBody(stored);
                setSaved(true);
                closeForm();
                reload();
                onChanged();
              }}
            />
          ) : (
            <>
              {lines.length > 0 ? (
                <ul className="flex flex-col gap-1 text-sm text-ink">
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">{t("nutrition.calendar.day.noBody")}</p>
              )}
              <Button
                ref={editRef}
                variant="secondary"
                size="sm"
                className="min-h-11 self-start"
                onClick={() => {
                  setSaved(false);
                  setEditing(true);
                }}
              >
                {t(hasBody ? "nutrition.calendar.day.edit" : "nutrition.calendar.day.enter")}
              </Button>
            </>
          )}
          <p role="status" className="text-sm text-ok empty:hidden">
            {saved ? t("nutrition.saved") : ""}
          </p>
        </Part>
      ) : null}
    </div>
  );
}
