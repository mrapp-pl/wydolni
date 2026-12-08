"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addMonths, formatDayLabel, formatMonthLabel, startOfMonth, weekRangeLabels } from "@wydolni/core/calendar";
import { addDays } from "@wydolni/core/local-day";
import { type CalendarGridKey, type NutritionCalendarCell, type RaceWeekCarbs, calendarGridMove, calendarWeekOf, calendarWeekSummary, kcalBarFraction } from "@wydolni/core/nutrition-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { PanelPage } from "@/components/panel/PanelPage";
import { Card } from "@/components/ui/Card";
import { DaySheet } from "@/components/ui/DaySheet";
import { Icon } from "@/components/ui/Icon";
import { SegmentedRadio } from "@/components/ui/SegmentedRadio";
import { Loading } from "@/components/plan/ui";
import { useMonthData } from "./calendar-model";
import { fmt } from "./format";
import { useRepos } from "./model";
import { useSwipeStep } from "@/lib/use-swipe-step";
import { useToday } from "./ui";
import { CatchUpStrip } from "./CatchUpStrip";
import { CalendarEmptyAction } from "./CalendarEmptyAction";
import { WeekRampTag } from "./WeekRampTag";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const STATUS_STYLE = {
  onTarget: "bg-ok-soft text-ink",
  under: "bg-warn-soft text-ink",
  over: "bg-bad-soft text-ink",
} as const;

/** Shape that repeats the status colour in a month cell (colour is never the only signal); the words live in the cell label. */
export const STATUS_MARK = { onTarget: "✓", under: "↓", over: "↑" } as const;

/** Mark of a logged, closed day; none for an open (today) or unlogged day, so unlogged days never read as a miss. */
export function statusMark(c: Pick<NutritionCalendarCell, "logged" | "open" | "status">): string {
  return c.logged && !c.open && c.status ? STATUS_MARK[c.status] : "";
}

function weekLabel(week: NutritionCalendarCell[] | null): string {
  const range = weekRangeLabels(week);
  return range ? t("nutrition.calendar.weekRange", range) : "";
}

/** Races of the day as words: "start: name, 10 km"; a race that is not planned any more says its status instead of hiding. */
/** "Race week: carbs first" sentence of a day (guidance only): when the race is and the day's carbohydrate range in grams. */
export function raceWeekCarbsLine(r: RaceWeekCarbs): string {
  return t(r.daysBefore === 1 ? "nutrition.calendar.raceWeekCarbs.tomorrow" : "nutrition.calendar.raceWeekCarbs.inDays", { name: r.raceName, days: String(r.daysBefore), min: fmt(r.carbsRangeG.min, 0), max: fmt(r.carbsRangeG.max, 0) });
}

export function raceLines(c: NutritionCalendarCell): string[] {
  return c.races.map((r) => {
    const base = r.distanceM !== null ? t("nutrition.calendar.race", { name: r.name, km: fmt(r.distanceM / 1000, 1) }) : t("nutrition.calendar.raceNoKm", { name: r.name });
    return r.status === "planned" ? base : `${base} (${t(`nutrition.calendar.raceStatus.${r.status}`)})`;
  });
}

/** One spoken label per cell: date, kcal vs target, status, training (done / planned / missed), weight and sleep marks. */
export function cellLabel(c: NutritionCalendarCell, health: boolean): string {
  const date = formatDayLabel(c.date, "weekdayDate");
  const training = c.training ? t(`nutrition.calendar.training.${c.training}`) : null;
  const marks = health ? [c.weightKg !== null ? t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }) : t("nutrition.calendar.weightNotLogged"), t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged")] : [];
  const races = raceLines(c);
  if (!c.logged) return [date, t("nutrition.calendar.notLogged"), ...(training ? [training] : []), ...(c.raceWeekCarbs ? [raceWeekCarbsLine(c.raceWeekCarbs)] : []), ...races, ...marks].join(". ");
  const parts = [date, t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })];
  if (c.targetKcal !== null) parts.push(t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) }));
  if (c.open) parts.push(t("nutrition.calendar.status.open"));
  else if (c.status) parts.push(t(`nutrition.calendar.status.${c.status}`));
  if (c.completeness === "partial") parts.push(t("nutrition.calendar.partial"));
  if (training) parts.push(training);
  else if (c.trained) parts.push(t("nutrition.calendar.trained"));
  if (c.keyDayCarbs) parts.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (c.raceWeekCarbs) parts.push(raceWeekCarbsLine(c.raceWeekCarbs));
  parts.push(...races, ...marks);
  return parts.join(". ");
}

/** Status mark: filled = logged, outline only = not logged (never a "0"). The words live in the cell label and the day sheet. */
function Dot({ filled }: { filled: boolean }) {
  return <span className={["inline-block size-1.5 rounded-pill border border-ink", filled ? "bg-ink" : "bg-transparent"].join(" ")} />;
}
/** Today is marked with an inset ring so the keyboard focus outline (same accent colour) stays distinguishable. */
const TODAY_MARK = "ring-2 ring-inset ring-accent";

const TRAINING_MARK = { done: "●", planned: "○", missed: "✕" } as const;

function dayTitle(date: string): string {
  return formatDayLabel(date, "weekdayDate");
}

/** Text lines of one day (also the day sheet content); every state has a word, not only a colour or shape. */
function dayLines(c: NutritionCalendarCell, health: boolean): string[] {
  const lines: string[] = [];
  if (c.logged) {
    lines.push(t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) }) + (c.targetKcal !== null ? ` · ${t("nutrition.calendar.ofTarget", { value: fmt(c.targetKcal, 0) })}` : ""));
    if (c.open) lines.push(t("nutrition.calendar.status.open"));
    else if (c.status) lines.push(t(`nutrition.calendar.status.${c.status}`));
    if (c.completeness === "partial") lines.push(t("nutrition.calendar.partial"));
  } else lines.push(t("nutrition.calendar.notLogged"));
  if (c.training) lines.push(t(`nutrition.calendar.training.${c.training}`));
  const plan = [c.plannedTitle, c.plannedDistanceM !== null ? t("nutrition.calendar.plannedKm", { value: fmt(c.plannedDistanceM / 1000, 1) }) : null].filter((x): x is string => x !== null);
  if (plan.length > 0) lines.push(t("nutrition.calendar.plannedSession", { title: plan.join(" · ") }));
  if (c.keyDayCarbs) lines.push(t(`nutrition.calendar.keyDay.${c.keyDayCarbs}`));
  if (c.raceWeekCarbs) lines.push(raceWeekCarbsLine(c.raceWeekCarbs));
  lines.push(...raceLines(c));
  if (c.weightKg !== null) lines.push(t("nutrition.calendar.weight", { value: fmt(c.weightKg, 1) }));
  else if (health) lines.push(t("nutrition.calendar.weightNotLogged"));
  if (health) lines.push(t(c.sleepLogged ? "nutrition.calendar.sleepLogged" : "nutrition.calendar.sleepNotLogged"));
  return lines;
}

/** "Sleep: 7,2 h, usually 6,8 h" for each wellness value of the day that has enough history; neutral wording only. */
export function usualLines(c: NutritionCalendarCell): string[] {
  return (c.usual ?? []).filter((u) => u.value !== undefined && u.usual !== undefined).map((u) => t(`nutrition.calendar.usual.${u.key}`, { value: fmt(u.value!, u.key === "sleep" || u.key === "weight" ? 1 : 0), usual: fmt(u.usual!, u.key === "sleep" || u.key === "weight" ? 1 : 0) }));
}

/** Month view of the nutrition log: eaten kcal vs the day target, training marker, tap a day to open its log. */
export function NutritionCalendar() {
  const today = useToday();
  const [pickedDay, setPickedDay] = useState<string | null>(null);
  const [view, setView] = useState<"week" | "month">("week");
  const [sheetDay, setSheetDay] = useState<string | null>(null);
  const focus = pickedDay ?? today;
  const gridRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const month = focus ? startOfMonth(focus) : null;
  const repos = useRepos();
  const { states } = useConsents();
  const health = states?.health_data.granted === true;
  const { data, error, retry } = useMonthData(repos, month, states ? states.health_data.granted : null, today);

  const nav = "inline-flex min-h-9 min-w-9 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line pointer-coarse:min-h-11 pointer-coarse:min-w-11";
  const step = (dir: -1 | 1) => {
    if (!focus) return;
    setPickedDay(view === "week" ? addDays(focus, dir * 7) : addMonths(startOfMonth(focus), dir));
  };
  const swipe = useSwipeStep(step);
  const label = !focus ? "" : view === "month" ? formatMonthLabel(startOfMonth(focus)) : weekLabel(data ? calendarWeekOf(data, focus) : null);
  const action = focus ? (
    <nav aria-label={view === "week" ? t("nutrition.calendar.weekNav") : t("nutrition.calendar.monthNav")} className="flex items-center gap-1.5">
      <button type="button" className={nav} onClick={() => step(-1)} aria-label={view === "week" ? t("nutrition.calendar.prevWeek") : t("nutrition.calendar.prev")}>
        <Icon name="chevronRight" size={18} className="rotate-180" />
      </button>
      <span className="min-w-32 text-center text-sm font-semibold text-ink first-letter:uppercase">{label}</span>
      <button type="button" className={nav} onClick={() => step(1)} aria-label={view === "week" ? t("nutrition.calendar.nextWeek") : t("nutrition.calendar.next")}>
        <Icon name="chevronRight" size={18} />
      </button>
      {today && focus !== today ? (
        <button type="button" className="min-h-9 rounded-pill bg-lane px-3 text-sm font-medium text-ink hover:bg-line pointer-coarse:min-h-11" onClick={() => setPickedDay(null)}>
          {t("nutrition.calendar.today")}
        </button>
      ) : null}
    </nav>
  ) : null;
  const GRID_KEYS = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"];
  const onGridKey = (e: KeyboardEvent<HTMLElement>, date: string) => {
    if (!GRID_KEYS.includes(e.key)) return;
    e.preventDefault();
    const next = calendarGridMove(date, e.key as CalendarGridKey);
    pendingFocus.current = next;
    const target = gridRef.current?.querySelector<HTMLElement>(`[data-date="${next}"]`);
    if (target) {
      setPickedDay(next);
      target.focus();
      pendingFocus.current = null;
    } else setPickedDay(next); // other month: the grid reloads, then the effect below focuses the cell
  };
  useEffect(() => {
    const date = pendingFocus.current;
    if (!date || !data) return;
    const el = gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`);
    if (el) {
      el.focus();
      pendingFocus.current = null;
    }
  }, [data, view]);
  const visibleWeek = view === "week" && data && focus ? calendarWeekOf(data, focus) : null;
  const weekSummary = visibleWeek ? calendarWeekSummary(visibleWeek) : null;
  const shown = weekSummary ?? data?.summary ?? null;
  const statusLine = !shown
    ? ""
    : [
        shown.loggedDays === 0
          ? t(visibleWeek ? "nutrition.calendar.weekEmpty" : "nutrition.calendar.empty")
          : t(visibleWeek ? "nutrition.calendar.weekSummary" : "nutrition.calendar.summary", {
              logged: String(shown.loggedDays),
              onTarget: String(shown.onTargetDays),
              average: fmt(shown.averageKcal ?? 0, 0),
            }),
        shown.partialDays > 0 ? t("nutrition.calendar.partialNote", { count: String(shown.partialDays) }) : "",
        weekSummary && weekSummary.plannedSessions > 0 ? t("nutrition.calendar.weekSessions", { count: String(weekSummary.plannedSessions) }) : "",
        !weekSummary && data && data.summary.keyDays.total > 0 ? t("nutrition.calendar.keyDaysSummary", { met: String(data.summary.keyDays.met), total: String(data.summary.keyDays.total) }) : "",
      ]
        .filter(Boolean)
        .join(" ");
  /** The native dialog restores focus to its opener; do it explicitly too so the month cell never loses it. */
  const closeSheet = () => {
    const date = sheetDay;
    setSheetDay(null);
    if (date) requestAnimationFrame(() => gridRef.current?.querySelector<HTMLElement>(`[data-date="${date}"]`)?.focus());
  };
  const sheetCell = data && sheetDay ? (data.weeks.flat().find((c) => c.date === sheetDay) ?? null) : null;

  return (
    <PanelPage title={t("nutrition.calendar.title")} action={action} back={{ href: "/app/zywienie", label: t("panel.nutrition.title") }}>
      <ConsentGate purpose="nutrition_data">
        <Card>
          {!data ? (
            <Loading text={t("common.loading")} error={error} onRetry={retry} skeleton="calendar" />
          ) : (
            <div className="flex flex-col gap-3" {...swipe}>
              <p className="text-sm text-muted" role="status">
                {statusLine}
              </p>
              {today ? <CatchUpStrip repos={repos} today={today} health={health} onOpenDay={setSheetDay} /> : null}
              <CalendarEmptyAction empty={shown?.loggedDays === 0} />
              <SegmentedRadio
                label={t("nutrition.calendar.view.label")}
                hideLabel
                value={view}
                onChange={setView}
                options={[
                  { value: "week", label: t("nutrition.calendar.view.week") },
                  { value: "month", label: t("nutrition.calendar.view.month") },
                ]}
              />
              {view === "week" && focus ? <WeekRampTag repos={repos} focus={focus} today={today} /> : null}
              {view === "week" ? (
                <ul className="flex flex-col gap-1.5" aria-label={label}>
                  {(focus ? (calendarWeekOf(data, focus) ?? []) : []).map((c) => (
                    <li key={c.date}>
                      <button
                        type="button"
                        onClick={() => setSheetDay(c.date)}
                        aria-current={c.date === today ? "date" : undefined}
                        className={[
                          "flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm",
                          c.status ? STATUS_STYLE[c.status] : "bg-lane text-ink",
                          c.date === today ? TODAY_MARK : "",
                        ].join(" ")}
                      >
                        <span className="font-semibold first-letter:uppercase">{dayTitle(c.date)}</span>
                        <span className="flex flex-col items-end text-xs">
                          {dayLines(c, health).map((line) => (
                            <span key={line}>{line}</span>
                          ))}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div ref={gridRef} role="grid" aria-label={formatMonthLabel(data.month)} className="flex flex-col gap-1">
                  <div role="row" className="grid grid-cols-7 gap-1">
                    {WEEKDAYS.map((d) => (
                      <div key={d} role="columnheader" className="text-center text-xs font-semibold text-muted">
                        {t(`nutrition.calendar.weekday.${d}`)}
                      </div>
                    ))}
                  </div>
                  {data.weeks.map((week) => (
                    <div key={week[0]!.date} role="row" className="grid grid-cols-7 gap-1">
                      {week.map((c) => (
                        <button
                          type="button"
                          key={c.date}
                          role="gridcell"
                          data-date={c.date}
                          tabIndex={c.date === focus ? 0 : -1}
                          onKeyDown={(e) => onGridKey(e, c.date)}
                          onClick={() => {
                            setPickedDay(c.date);
                            setSheetDay(c.date);
                          }}
                          aria-label={cellLabel(c, health)}
                          aria-current={c.date === today ? "date" : undefined}
                          className={[
                            "flex min-h-14 min-w-11 flex-col items-center justify-between rounded-lg p-1 text-xs hover:outline hover:outline-1 hover:outline-line-strong focus-visible:outline-2 focus-visible:outline-accent pointer-coarse:min-h-14",
                            c.status ? STATUS_STYLE[c.status] : "bg-lane text-ink",
                            c.inMonth ? "" : "opacity-40",
                            c.date === today ? TODAY_MARK : "",
                          ].join(" ")}
                        >
                          <span className="font-semibold">{Number(c.date.slice(8))}</span>
                          <span aria-hidden="true" className="tabular-nums">
                            {c.logged ? `${statusMark(c)}${c.completeness === "partial" ? "~" : ""}${fmt(c.eatenKcal, 0)}` : ""}
                          </span>
                          <span aria-hidden="true" className="h-1 w-full overflow-hidden rounded-pill bg-line">
                            <span className="block h-full rounded-pill bg-ink" style={{ width: `${Math.round(kcalBarFraction(c) * 100)}%` }} />
                          </span>
                          <span aria-hidden="true" className="h-3 leading-none text-move">
                            {c.training ? TRAINING_MARK[c.training] : ""}
                            {c.races.length > 0 ? <span className={c.races.some((r) => r.status === "planned") ? "" : "opacity-50"}>⚑</span> : null}
                            {c.keyDayCarbs ? <span className="ml-0.5 text-xs font-semibold">{t(`nutrition.calendar.keyDayMark.${c.keyDayCarbs}`)}</span> : null}
                            {c.raceWeekCarbs ? <span className="ml-0.5 text-xs font-semibold">{t("nutrition.calendar.raceWeekCarbs.mark")}</span> : null}
                          </span>
                          {health ? (
                            <span aria-hidden="true" className="flex h-2 items-center gap-1">
                              <Dot filled={c.weightKg !== null} />
                              <Dot filled={c.sleepLogged} />
                            </span>
                          ) : null}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <li>{t("nutrition.calendar.legend.onTarget")}</li>
                <li>{t("nutrition.calendar.legend.under")}</li>
                <li>{t("nutrition.calendar.legend.over")}</li>
                <li>{t("nutrition.calendar.legend.open")}</li>
                <li>{t("nutrition.calendar.legend.partial")}</li>
                <li>{t("nutrition.calendar.legend.trained")}</li>
                <li>{t("nutrition.calendar.legend.race")}</li>
                {health ? <li>{t("nutrition.calendar.legend.marks")}</li> : null}
              </ul>
            </div>
          )}
        </Card>
      </ConsentGate>
      <DaySheet open={sheetCell !== null} onClose={closeSheet} title={sheetDay ? dayTitle(sheetDay) : ""} closeLabel={t("nutrition.calendar.closeDay")}>
        {sheetCell ? (
          <div className="flex flex-col gap-3">
            <ul className="flex flex-col gap-1 text-sm text-ink">
              {[...dayLines(sheetCell, health), ...(health ? usualLines(sheetCell) : [])].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <Link href={`/app/zywienie?day=${sheetCell.date}`} className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ink px-4 text-sm font-semibold text-bg">
              {t("nutrition.calendar.openDay")}
            </Link>
          </div>
        ) : null}
      </DaySheet>
    </PanelPage>
  );
}
