"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { addMonths, formatDayLabel, formatMonthLabel, startOfMonth, weekRangeLabels } from "@wydolni/core/calendar";
import { type CalendarTextEnv, cellLabel as sharedCellLabel, dayLines as sharedDayLines } from "@wydolni/core/calendar-text";
import { addDays } from "@wydolni/core/local-day";
import { type CalendarGridKey, type NutritionCalendarCell, calendarGridMove, calendarWeekOf, calendarWeekSummary, kcalBarFraction, statusMark } from "@wydolni/core/nutrition-calendar";
import { type MessageKey, t } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { PanelPage } from "@/components/panel/PanelPage";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { DaySheet } from "@/components/ui/DaySheet";
import { StepButton } from "@/components/ui/StepButton";
import { SegmentedRadio } from "@/components/ui/SegmentedRadio";
import { Loading } from "@/components/plan/ui";
import { StrengthDayLinks } from "@/components/strength/StrengthDayLinks";
import { useMonthData } from "./calendar-model";
import { QuickWellnessForm } from "./QuickWellnessForm";
import { fmt } from "./format";
import { useRepos } from "./model";
import { useSwipeStep } from "@/lib/use-swipe-step";
import { useToday } from "./ui";
import { CatchUpStrip } from "./CatchUpStrip";
import { DayStatusStrip } from "./DayStatusStrip";
import { CalendarEmptyAction } from "./CalendarEmptyAction";
import { WeekRampTag } from "./WeekRampTag";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

const STATUS_STYLE = {
  onTarget: "bg-ok-soft text-ink",
  under: "bg-warn-soft text-ink",
  over: "bg-bad-soft text-ink",
} as const;

function weekLabel(week: NutritionCalendarCell[] | null): string {
  const range = weekRangeLabels(week);
  return range ? t("nutrition.calendar.weekRange", range) : "";
}

const textEnv: CalendarTextEnv = { t: (key, params) => t(key as MessageKey, params), fmt };
/** One spoken label per cell (shared with the phone via core). */
export const cellLabel = (c: NutritionCalendarCell, health: boolean): string => sharedCellLabel(textEnv, c, health);
const dayLines = (c: NutritionCalendarCell, health: boolean): string[] => sharedDayLines(textEnv, c, health);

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

/** "Sleep: 7,2 h, usually 6,8 h" for each wellness value of the day that has enough history; neutral wording only. */
export function usualLines(c: NutritionCalendarCell): string[] {
  return (c.usual ?? []).filter((u) => u.value !== undefined && u.usual !== undefined).map((u) => t(`nutrition.calendar.usual.${u.key}`, { value: fmt(u.value!, u.key === "sleep" || u.key === "weight" ? 1 : 0), usual: fmt(u.usual!, u.key === "sleep" || u.key === "weight" ? 1 : 0) }));
}

/** Month view of the nutrition log: eaten kcal vs the day target, training marker, tap a day to open its log. */
export function NutritionCalendar() {
  const today = useToday();
  // Quick jump (PanelJump) opens a day through `?dzien=YYYY-MM-DD`; read once on arrival (the page wraps this in <Suspense>).
  const jumpDay = useSearchParams().get("dzien");
  const startDay = jumpDay && /^\d{4}-\d{2}-\d{2}$/.test(jumpDay) ? jumpDay : null;
  const [pickedDay, setPickedDay] = useState<string | null>(startDay);
  const [view, setView] = useState<"week" | "month">("week");
  const [sheetDay, setSheetDay] = useState<string | null>(startDay);
  const focus = pickedDay ?? today;
  const gridRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const month = focus ? startOfMonth(focus) : null;
  const repos = useRepos();
  const { states } = useConsents();
  const [reloadKey, setReloadKey] = useState(0);
  const health = states?.health_data.granted === true;
  const { data, error, retry } = useMonthData(repos, month, states ? states.health_data.granted : null, today, reloadKey);

  const step = (dir: -1 | 1) => {
    if (!focus) return;
    setPickedDay(view === "week" ? addDays(focus, dir * 7) : addMonths(startOfMonth(focus), dir));
  };
  const swipe = useSwipeStep(step);
  const label = !focus ? "" : view === "month" ? formatMonthLabel(startOfMonth(focus)) : weekLabel(data ? calendarWeekOf(data, focus) : null);
  const action = focus ? (
    <nav aria-label={view === "week" ? t("nutrition.calendar.weekNav") : t("nutrition.calendar.monthNav")} className="flex items-center gap-1.5">
      <StepButton direction="prev" onClick={() => step(-1)} aria-label={view === "week" ? t("nutrition.calendar.prevWeek") : t("nutrition.calendar.prev")} />
      <span className="min-w-32 text-center text-sm font-semibold text-ink first-letter:uppercase">{label}</span>
      <StepButton direction="next" onClick={() => step(1)} aria-label={view === "week" ? t("nutrition.calendar.nextWeek") : t("nutrition.calendar.next")} />
      {today && focus !== today ? (
        <Button variant="secondary" size="sm" onClick={() => setPickedDay(null)}>
          {t("nutrition.calendar.today")}
        </Button>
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
            <DayStatusStrip cell={sheetCell} health={health} />
            <ul className="flex flex-col gap-1 text-sm text-ink">
              {[...dayLines(sheetCell, health), ...(health ? usualLines(sheetCell) : [])].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {health ? <QuickWellnessForm key={sheetCell.date} repos={repos} day={sheetCell.date} onSaved={() => setReloadKey((k) => k + 1)} /> : null}
            <StrengthDayLinks day={sheetCell.date} />
            <Link href={`/app/zywienie?day=${sheetCell.date}`} className="inline-flex min-h-11 items-center justify-center rounded-pill bg-ink px-4 text-sm font-semibold text-bg">
              {t("nutrition.calendar.openDay")}
            </Link>
          </div>
        ) : null}
      </DaySheet>
    </PanelPage>
  );
}
