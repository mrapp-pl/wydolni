"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { addMonths, formatDayLabel, formatMonthLabel, linkedDay, startOfMonth, weekRangeLabels } from "@wydolni/core/calendar";
import { type CalendarTextEnv, cellLabel as sharedCellLabel, raceLines, trainingParts } from "@wydolni/core/calendar-text";
import { addDays } from "@wydolni/core/local-day";
import { type CalendarGridKey, type NutritionCalendarCell, calendarGridMove, calendarWeekOf, calendarWeekSummary } from "@wydolni/core/nutrition-calendar";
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
import { Icon } from "@/components/ui/Icon";
import { useMonthData } from "./calendar-model";
import { fmt } from "./format";
import { useRepos } from "./model";
import { useSwipeStep } from "@/lib/use-swipe-step";
import { neighbourDay } from "@wydolni/core/calendar-nav";
import { useToday } from "./ui";
import { CatchUpStrip } from "./CatchUpStrip";
import { CalendarDay } from "./CalendarDay";
import { BodyDots, FoodRingMark, SessionMark, SessionMarks } from "./DayMarks";
import { CalendarEmptyAction } from "./CalendarEmptyAction";
import { WeekRampTag } from "./WeekRampTag";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function weekLabel(week: NutritionCalendarCell[] | null): string {
  const range = weekRangeLabels(week);
  return range ? t("nutrition.calendar.weekRange", range) : "";
}

const textEnv: CalendarTextEnv = { t: (key, params) => t(key as MessageKey, params), fmt };
/** One spoken label per cell (shared with the phone via core). */
export const cellLabel = (c: NutritionCalendarCell, health: boolean): string => sharedCellLabel(textEnv, c, health);

/** Planned session of the day: "Bieg progowy · 10 km"; empty when the plan names none. */
function plannedText(c: NutritionCalendarCell): string {
  return [c.plannedTitle, c.plannedDistanceM !== null ? t("nutrition.calendar.plannedKm", { value: fmt(c.plannedDistanceM / 1000, 1) }) : null].filter((x) => x !== null).join(" · ");
}

/** Lines of a week row: the planned session, or the kinds of training when it has no title, and the races. */
function rowLines(c: NutritionCalendarCell): string[] {
  return [plannedText(c) || trainingParts(textEnv, c).join(", "), ...raceLines(textEnv, c)].filter(Boolean);
}

/** Spoken label of a week row: the cell label and the planned session, which the row shows as text. */
function rowLabel(c: NutritionCalendarCell, health: boolean): string {
  const plan = plannedText(c);
  return [cellLabel(c, health), ...(plan ? [t("nutrition.calendar.plannedSession", { title: plan })] : [])].join(". ");
}

/** Today is marked with an inset ring so the keyboard focus outline (same accent colour) stays distinguishable. */
const TODAY_MARK = "ring-2 ring-inset ring-accent";

function dayTitle(date: string): string {
  return formatDayLabel(date, "weekdayDate");
}

/** Week and month of the user's days: food against the target, training, weight and sleep; a day opens in the day sheet. */
export function NutritionCalendar() {
  const today = useToday();
  // Quick jump (PanelJump) opens a day through `?dzien=YYYY-MM-DD`; read once on arrival (the page wraps this in <Suspense>).
  const startDay = linkedDay(useSearchParams().get("dzien"));
  const [pickedDay, setPickedDay] = useState<string | null>(startDay);
  const [view, setView] = useState<"week" | "month">("week");
  const [sheetDay, setSheetDay] = useState<string | null>(startDay);
  const focus = pickedDay ?? today;
  const gridRef = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const month = focus ? startOfMonth(focus) : null;
  const repos = useRepos();
  const { states } = useConsents();
  const health = states?.health_data.granted === true;
  const { data, error, retry, reload } = useMonthData(repos, month, states ? states.health_data.granted : null, today);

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
          : shown.averageKcal === null
            ? t(visibleWeek ? "nutrition.calendar.weekSummaryToday" : "nutrition.calendar.summaryToday")
            : t(visibleWeek ? "nutrition.calendar.weekSummary" : "nutrition.calendar.summary", {
              logged: String(shown.loggedDays),
              onTarget: String(shown.onTargetDays),
              average: fmt(shown.averageKcal, 0),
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
  /** Also moves the calendar to the day, so a day from another week or month (catch-up strip) really opens. */
  const openDay = (date: string) => {
    setPickedDay(date);
    setSheetDay(date);
  };
  /** Previous/next day in the open sheet; the calendar follows so a day from the next week or month loads. */
  const stepSheetDay = (dir: -1 | 1) => {
    if (sheetDay) openDay(neighbourDay(sheetDay, dir));
  };
  const sheetCell = data && sheetDay ? (data.weeks.flat().find((c) => c.date === sheetDay) ?? null) : null;

  return (
    <PanelPage title={t("nutrition.calendar.title")} action={action} back={{ href: "/app/zywienie", label: t("panel.nutrition.title") }}>
      <ConsentGate purpose="nutrition_data">
        <Card>
          {!data ? (
            <Loading text={t("common.loading")} error={error} onRetry={retry} skeleton="calendar" />
          ) : (
            <div ref={gridRef} className="flex flex-col gap-3" {...swipe}>
              <p className="text-sm text-muted" role="status">
                {statusLine}
              </p>
              {today ? <CatchUpStrip repos={repos} today={today} health={health} onOpenDay={openDay} /> : null}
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
                        data-date={c.date}
                        onClick={() => openDay(c.date)}
                        aria-label={rowLabel(c, health)}
                        aria-current={c.date === today ? "date" : undefined}
                        className={[
                          "flex min-h-14 w-full items-center gap-3 rounded-lg bg-lane px-3 py-2 text-left text-sm text-ink hover:outline hover:outline-1 hover:outline-line-strong focus-visible:outline-2 focus-visible:outline-accent",
                          c.date === today ? TODAY_MARK : "",
                        ].join(" ")}
                      >
                        <FoodRingMark cell={c} size={40}>
                          <span className="font-numeric font-semibold">{Number(c.date.slice(8))}</span>
                        </FoodRingMark>
                        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                          <span className="font-semibold first-letter:uppercase">{formatDayLabel(c.date, { weekday: "long" })}</span>
                          {rowLines(c).map((line, i) => (
                            <span key={line} className="flex items-center gap-1.5 text-muted">
                              {i === 0 ? <SessionMarks cell={c} /> : null}
                              <span className="min-w-0">{line}</span>
                            </span>
                          ))}
                        </span>
                        <span className="flex shrink-0 flex-col items-end font-numeric">
                          {c.logged ? <span className="font-semibold">{t("nutrition.kcal", { value: fmt(c.eatenKcal, 0) })}</span> : null}
                          {c.logged && c.targetKcal !== null ? <span className="text-xs text-muted">{t("nutrition.calendar.ofDayTarget", { value: fmt(c.targetKcal, 0) })}</span> : null}
                          {health && (c.weightKg !== null || c.sleepLogged) ? (
                            <span className="flex items-center gap-1 text-xs text-muted">
                              {c.weightKg !== null ? t("nutrition.calendar.kg", { value: fmt(c.weightKg, 1) }) : null}
                              {c.sleepLogged ? <Icon name="moon" size={13} /> : null}
                            </span>
                          ) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div role="grid" aria-label={formatMonthLabel(data.month)} className="flex flex-col gap-1">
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
                          onClick={() => openDay(c.date)}
                          aria-label={cellLabel(c, health)}
                          aria-current={c.date === today ? "date" : undefined}
                          className={[
                            "flex min-h-16 min-w-0 flex-col items-center justify-between gap-0.5 rounded-lg bg-lane px-0.5 py-1 text-xs text-ink hover:outline hover:outline-1 hover:outline-line-strong focus-visible:outline-2 focus-visible:outline-accent",
                            c.inMonth ? "" : "opacity-40",
                            c.date === today ? TODAY_MARK : "",
                          ].join(" ")}
                        >
                          <FoodRingMark cell={c} size={32}>
                            <span className="font-numeric font-semibold">{Number(c.date.slice(8))}</span>
                          </FoodRingMark>
                          <SessionMarks cell={c} />
                          {health ? <BodyDots cell={c} /> : null}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                <li>{t("nutrition.calendar.marks.ring")}</li>
                <li className="flex items-center gap-1.5">
                  <SessionMark kind="run" done />
                  <SessionMark kind="strength" done />
                  {t("nutrition.calendar.marks.done")}
                </li>
                <li className="flex items-center gap-1.5">
                  <SessionMark kind="run" done={false} />
                  {t("nutrition.calendar.marks.planned")}
                </li>
                {view === "month" && health ? <li>{t("nutrition.calendar.marks.body")}</li> : null}
                {data.weeks.flat().some((c) => c.races.length > 0) ? <li>⚑ {t("nutrition.calendar.marks.race")}</li> : null}
              </ul>
            </div>
          )}
        </Card>
      </ConsentGate>
      {/* The same consent as the calendar behind it: a link with a day must not open the sheet over a closed gate. */}
      <ConsentGate purpose="nutrition_data" fallback={null}>
        <DaySheet open={sheetDay !== null} onClose={closeSheet} onStep={stepSheetDay} stepLabels={{ prev: t("nutrition.calendar.prevDay"), next: t("nutrition.calendar.nextDay") }} title={sheetDay ? dayTitle(sheetDay) : ""} closeLabel={t("nutrition.calendar.closeDay")}>
          {sheetCell ? <CalendarDay key={sheetCell.date} cell={sheetCell} repos={repos} health={health} today={today} onChanged={reload} /> : null}
        </DaySheet>
      </ConsentGate>
    </PanelPage>
  );
}
