"use client";

import { useRef, useState } from "react";
import { useMarkPlanSeen } from "@/lib/coach-news";
import { usePinnedFlag } from "./usePinnedFlag";
import { addDays, addMonths, linkedDay, monthGrid, startOfWeek, weekDates } from "@wydolni/core/calendar";
import { getUnit } from "@wydolni/core/catalog";
import { plannedMoveChange, plannedMoveOptions } from "@wydolni/core/week-missed";
import { weekWithAvailableSessions } from "@wydolni/core/plan-availability";
import { formatKm, isFittedDay, parseWorkKm, planWeekViolations, weekNumbers, type StoredPlanDay } from "@wydolni/core/plan-week";
import { trainedDates } from "@wydolni/data/calendar-training";
import { catalogCodeFromId, isFromCoach, phaseFromDb, planDayHeadline, planDayKm, planDayLine, workoutFormFields, type ExecutedDay, type PlanDayRow } from "@wydolni/data/plan";
import type { RaceRow } from "@wydolni/data/races";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import type { BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { downloadCalendar } from "@/components/race/ical";
import { getStore } from "@/lib/data";
import { Icon } from "@/components/ui/Icon";
import { applyChanges, toAdaptDay } from "./adapt";
import { ArrowButton } from "./ArrowButton";
import { choiceToSessions, loadSessionsChoice, saveSessionsChoice, type SessionsChoice } from "./availability";
import { type Athlete, loadAthlete, repos, useLocalData } from "./data";
import { dayButtonDetails, dayLabel, dayMonth, durationLabel, minutesShort, monthTitle, totalMinutes, shortDate, weekDayTone, weekdayLong, weekdayShort } from "./format";
import { GeneratorPanel } from "./GeneratorPanel";
import { useSearchParams } from "next/navigation";
import { FeelingPanel } from "./AdaptPanel";
import { MissedCard } from "./MissedCard";
import { AvailablePanel } from "./AvailablePanel";
import { PausePanel } from "./PausePanel";
import { Disclosure } from "@/components/ui/Disclosure";
import { WeekEmpty } from "./WeekEmpty";
import { RunWalkPanel } from "./RunWalkPanel";
import { PrintWeek } from "./PrintWeek";
import { WeekIcsExport } from "./WeekIcsExport";
import { WeekWorkoutsExport } from "./WeekWorkoutsExport";
import { PlanSummaryCard } from "./PlanSummaryCard";
import { DayForm, workoutAthlete } from "./DayForm";
import { isRaceDay, PlanDayCard, statusTone } from "./PlanDayCard";
import { Badge, Loading, Segmented } from "./ui";
import { useDayDrag } from "./useDayDrag";

type View = "week" | "month";

interface PlanData {
  athlete: Athlete;
  races: RaceRow[];
  days: PlanDayRow[];
  executed: ExecutedDay[];
  /** dates in view with any finished training, also without running (as in the food calendar) */
  trainedDates: string[];
  from: string;
  to: string;
  /** Any plan day at all, not only in the loaded range (#1207 review). */
  hasAnyPlan: boolean;
}

export function toStored(row: PlanDayRow): StoredPlanDay {
  return {
    date: row.day,
    unit: catalogCodeFromId(row.catalog_unit_id),
    distanceKm: planDayKm(row),
    work: parseWorkKm(row.intensity),
    kind: isRaceDay(row) ? "race" : "run",
    phase: phaseFromDb(row.phase),
    fitted: isFittedDay(row.intensity),
  };
}

/** Ilość dnia w siatce: km, a gdy plan nie ma dystansu — czas (marszobieg). `short` = telefon (bez „km”). */
function amount(row: PlanDayRow, short: boolean): string {
  const km = planDayKm(row);
  if (km === 0 && row.planned_duration_s) return short ? minutesShort(row.planned_duration_s) : durationLabel(row.planned_duration_s);
  return short ? formatKm(km, 0) : `${formatKm(km)} km`;
}

export function PlanView() {
  const [view, setView] = useState<View>("week");
  // The calendar day sheet links here with `?dzien=YYYY-MM-DD`: that week opens with that day selected.
  const startDay = linkedDay(useSearchParams().get("dzien"));
  const [anchor, setAnchor] = useState<string | null>(startDay);
  // Day the week view opens on: from the link, or the one picked in the month view.
  const [openDay, setOpenDay] = useState<string | null>(startDay);

  const { data, today, error, reload } = useLocalData(async (day): Promise<PlanData> => {
    const a = anchor ?? day;
    const dates = view === "week" ? weekDates(a) : monthGrid(a).flat();
    const from = dates[0]!;
    const to = dates.at(-1)!;
    const r = repos();
    const [athlete, races, days, executed, trained] = await Promise.all([
      loadAthlete(day),
      r.races.list(),
      r.plan.listRange(addDays(from, -7), addDays(to, 1)), // the day after: a hard session there is next to the last day
      r.plan.executed(from, to),
      trainedDates(getStore(), from, to),
    ]);
    // The whole plan is read only when nothing is in view, to tell "no plan yet" from "nothing this week".
    const hasAnyPlan = days.length > 0 || (await r.plan.all()).length > 0;
    return { athlete, races, days, executed, trainedDates: trained, from, to, hasAnyPlan };
  }, `${view}:${anchor ?? ""}`);

  useMarkPlanSeen();
  const [exportNote, setExportNote] = useState<string | null>(null);
  // Tools first only for someone without any plan; decided once per visit so the panels never jump (#1207 review).
  const toolsFirst = usePinnedFlag(data ? !data.hasAnyPlan : null);
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />;

  async function exportPlan() {
    const days = (await repos().plan.all()).filter((d) => d.day >= today!);
    const count = downloadCalendar([], days, "wydolni-plan", t("races.ical.planCalendarName"));
    setExportNote(count > 0 ? tp("races.ical.done", count) : t("races.ical.planEmpty"));
  }
  const current = anchor ?? today;

  const move = (dir: -1 | 1) => setAnchor(view === "week" ? addDays(startOfWeek(current), dir * 7) : addMonths(current, dir));

  // Plan-building tools (new block, start over) and the whole-plan calendar export. With a plan they sit under the week,
  // which is what this screen is opened for (#1207); without any plan they come first (`toolsFirst`, pinned per visit).
  const planTools = (
    <div className="flex flex-col gap-3">
      <GeneratorPanel
        athlete={data.athlete}
        races={data.races}
        today={today}
        onSaved={(start) => {
          setView("week");
          setAnchor(start);
          reload();
        }}
      />
      <RunWalkPanel
        today={today}
        onSaved={(start) => {
          setView("week");
          setAnchor(start);
          reload();
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => void exportPlan()}>
          {t("races.ical.planExport")}
        </Button>
        {exportNote ? (
          <p role="status" className="text-sm text-muted">
            {exportNote}
          </p>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      {toolsFirst ? planTools : null}
      <div className="flex flex-col gap-3">
        <Disclosure summary={t("plan.adapt.menu")}>
          <div className="flex flex-col gap-3">
            <FeelingPanel
              today={today}
              onApplied={() => {
                setView("week");
                setAnchor(null);
                reload();
              }}
            />
            <AvailablePanel
              today={today}
              onApplied={() => {
                setView("week");
                setAnchor(null);
                reload();
              }}
            />
            <PausePanel
              today={today}
              onApplied={() => {
                setView("week");
                setAnchor(null);
                reload();
              }}
            />
          </div>
        </Disclosure>
        <PlanSummaryCard today={today} />
        <MissedCard today={today} onApplied={reload} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <ArrowButton aria-label={view === "week" ? t("plan.view.prevWeek") : t("plan.view.prevMonth")} onClick={() => move(-1)}>
            ‹
          </ArrowButton>
          <Button variant="secondary" size="sm" onClick={() => setAnchor(null)}>
            {t("plan.view.today")}
          </Button>
          <ArrowButton aria-label={view === "week" ? t("plan.view.nextWeek") : t("plan.view.nextMonth")} onClick={() => move(1)}>
            ›
          </ArrowButton>
          <h2 className="px-1 text-md font-semibold text-ink" aria-live="polite">
            {view === "week"
              ? t("plan.week.range", { from: dayMonth(data.from), to: dayMonth(data.to) })
              : monthTitle(addDays(data.from, 7))}
          </h2>
        </div>
        <Segmented
          label={t("plan.view.label")}
          value={view}
          options={[
            { value: "week", label: t("plan.view.week") },
            { value: "month", label: t("plan.view.month") },
          ]}
          onChange={(v) => setView(v)}
        />
      </div>

      {view === "week" ? (
        <>
          <WeekView data={data} today={today} startDay={openDay} onChanged={reload} />
          <div className="flex print:hidden">
            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              {t("plan.week.print")}
            </Button>
          </div>
          <WeekIcsExport rows={data.days} from={data.from} to={data.to} />
          <WeekWorkoutsExport rows={data.days.filter((d) => d.day >= data.from && d.day <= data.to)} athlete={data.athlete} />
          <PrintWeek from={data.from} to={data.to} rows={data.days.filter((d) => d.day >= data.from && d.day <= data.to)} t10k={data.athlete.zones.t10k} raceNames={Object.fromEntries(data.races.map((r) => [r.id, r.name]))} />
        </>
      ) : (
        <MonthView
          data={data}
          today={today}
          month={addDays(data.from, 7).slice(0, 7)}
          onPick={(date) => {
            setOpenDay(date);
            setView("week");
            setAnchor(date);
          }}
        />
      )}

      {toolsFirst ? null : planTools}
    </>
  );
}

// --- tydzień --------------------------------------------------------------------------------

/** Plakietka jednostki w komórce dnia: akcent pełnym kolorem ruchu, długi bieg jaśniej, start tuszem, reszta neutralnie. */
function unitBadgeTone(row: PlanDayRow): BadgeTone {
  if (isRaceDay(row)) return "ink";
  const code = catalogCodeFromId(row.catalog_unit_id);
  const unit = code ? getUnit(code) : undefined;
  if (unit?.long) return "moveTint";
  if (unit?.quality) return "moveStrong";
  return "outline";
}

/**
 * Tydzień jako siatka 7 dni (na telefonie wąski pasek dni): w komórce jednostka, km i stan, a pełne szczegóły
 * i akcje wybranego dnia są pod siatką. Dzięki temu cały tydzień widać naraz, bez przewijania listy.
 */
function WeekView({ data, today, startDay, onChanged }: { data: PlanData; today: string; startDay: string | null; onChanged: () => void }) {
  const [adding, setAdding] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(startDay);
  const [moved, setMoved] = useState<{ id: string; from: string; to: string; text: string } | null>(null);
  const [moveError, setMoveError] = useState(false);
  /** Day a session was dropped on that cannot take it. */
  const [blocked, setBlocked] = useState<string | null>(null);
  const [undone, setUndone] = useState(false);
  const [choice, setChoice] = useState<SessionsChoice>(loadSessionsChoice); // WeekView renderuje się dopiero po wczytaniu danych (tylko w przeglądarce)
  const dates = weekDates(data.from);
  const inWeek = data.days.filter((d) => d.day >= data.from && d.day <= data.to);
  const prevWeek = data.days.filter((d) => d.day < data.from);
  const active = (rows: PlanDayRow[]) => rows.filter((d) => d.status !== "skipped").map(toStored);
  const violations = planWeekViolations(active(inWeek), active(prevWeek), data.athlete.level);
  const numbers = weekNumbers(
    inWeek.map((d) => ({ ...toStored(d), distanceKm: planDayKm(d), status: d.status })),
    data.executed.map((e) => ({ date: e.date, distanceKm: e.distanceKm })),
  );
  // Plan liczony w czasie (np. marszobieg bez dystansu) — wtedy „Plan” pokazuje minuty zamiast 0 km.
  const plannedS = inWeek.filter((d) => d.status !== "skipped").reduce((s, d) => s + (d.planned_distance_m ? 0 : (d.planned_duration_s ?? 0)), 0);
  const phases = [...new Set(inWeek.map((d) => phaseFromDb(d.phase)).filter((p) => p !== null))];
  const raceName = (id: string | null) => data.races.find((r) => r.id === id)?.name;
  const sessions = choiceToSessions(choice);
  const planB = sessions ? weekWithAvailableSessions(active(inWeek), sessions) : null;
  const droppedDates = new Set(planB?.dropped.map((d) => d.date));
  const daysList = (days: { date: string }[]) => days.map((d) => `${weekdayShort(d.date).replace(".", "")} ${dayMonth(d.date)}`).join(", ");

  // Wybrany dzień: kliknięty, a domyślnie dziś (jeśli jest w tym tygodniu) albo pierwszy dzień z treningiem.
  const selected =
    picked && dates.includes(picked) ? picked : dates.includes(today) ? today : (dates.find((d) => inWeek.some((r) => r.day === d)) ?? dates[0]!);
  const selectedRows = inWeek.filter((d) => d.day === selected);
  const selectedExecuted = data.executed.find((e) => e.date === selected);

  // "Move to another day": free days of today's week for a planned session; changes reuse the existing apply path.
  const doneDates = data.executed.filter((e) => e.distanceKm > 0 || e.durationS > 0).map((e) => e.date);
  const adaptDays = data.days.map(toAdaptDay);
  const targetsOf = (row: PlanDayRow) => plannedMoveOptions(adaptDays, { id: row.id, today, doneDates });
  /**
   * The session a drag from this day moves: the first planned one that has a free day to go to. Never a race, and never a
   * coach's session, which one slip must not move; the day card moves it on purpose.
   */
  const movableOn = (date: string) => inWeek.find((r) => r.day === date && !isRaceDay(r) && !isFromCoach(r) && targetsOf(r).length > 0);
  const daysRef = useRef<HTMLOListElement>(null);
  const saving = useRef(false);
  async function moveSession(row: PlanDayRow, toDate: string) {
    if (saving.current) return; // one move at a time: a second one would start from a row that is just being saved
    const change = plannedMoveChange(row.id, row.day, toDate, targetsOf(row));
    setMoveError(false);
    setUndone(false);
    setMoved(null);
    setBlocked(change ? null : toDate);
    if (!change) return;
    saving.current = true;
    try {
      await applyChanges([change], data.days);
      setMoved({ id: row.id, from: row.day, to: toDate, text: t("plan.adapt.moved", { day: dayLabel(toDate) }) });
      // The session leaves the open day together with the button that was pressed: follow it, with the focus too.
      setPicked(toDate);
      daysRef.current?.querySelector<HTMLElement>(`[data-drag-day="${toDate}"]`)?.focus();
    } catch {
      setMoveError(true); // the day may have changed meanwhile (e.g. a coach moved it): show the current plan
    } finally {
      saving.current = false;
      onChanged();
    }
  }
  const { drag, onPointerDown } = useDayDrag({
    canDrag: (date) => movableOn(date) !== undefined,
    onDrop: (from, to) => {
      const row = movableOn(from);
      if (row) void moveSession(row, to);
    },
  });
  const dragged = drag ? movableOn(drag.from) : undefined;
  const dropDays = new Set(dragged ? targetsOf(dragged).map((o) => o.date) : []);
  async function undoMove() {
    try {
      // Undo only the athlete's own move: when a coach has moved the day since, it is not on `to` any more.
      // Read again, because another week may be on screen by now.
      const row = moved ? await repos().plan.days.get(moved.id) : null;
      if (moved && row?.day === moved.to) {
        await repos().plan.update(row.id, { day: moved.from }, row);
        setUndone(true);
      } else {
        setMoveError(true);
      }
    } catch {
      setMoveError(true);
    }
    setMoved(null);
    onChanged();
  }

  return (
    <>
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-md font-semibold text-ink">{t("plan.week.numbers")}</h3>
          {phases.map((p) => (
            <Badge key={p} tone={p === "R" ? "ok" : p === "S" ? "accent" : p === "T" ? "warn" : "neutral"}>
              {t(`plan.phase.${p}` as MessageKey)}
            </Badge>
          ))}
          {phases.length === 1 && phases[0] === "R" ? <span className="text-sm text-muted">{t("plan.week.recovery")}</span> : null}
        </div>
        {/* Pięć liczb w jednym wierszu od 400 px; na węższym ekranie trzy kolumny, żeby żadna wartość nie była ucięta. */}
        <dl className="grid grid-cols-3 gap-x-2 gap-y-2 min-[400px]:grid-cols-5">
          {[
            [t("plan.week.plannedKm"), numbers.plannedKm === 0 && plannedS > 0 ? t("plan.week.minutes", { min: totalMinutes(plannedS) }) : `${formatKm(numbers.plannedKm)} km`],
            [t("plan.week.doneKm"), `${formatKm(numbers.doneKm)} km`],
            [t("plan.week.sessions"), t("plan.week.sessionsValue", { done: numbers.doneSessions, total: numbers.sessions })],
            [t("plan.week.quality"), String(numbers.quality)],
            [t("plan.week.long"), numbers.longKm > 0 ? `${formatKm(numbers.longKm)} km` : "—"],
          ].map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col">
              <dt className="text-xs font-medium text-muted">{label}</dt>
              <dd className="text-md font-semibold text-ink sm:text-xl">{value}</dd>
            </div>
          ))}
        </dl>
        {inWeek.length > 0 ? (
          <div className="flex flex-col gap-2">
            <Segmented
              label={t("plan.week.available.label")}
              value={choice}
              options={[
                { value: "all", label: t("plan.week.available.all") },
                { value: "1", label: "1" },
                { value: "2", label: "2" },
                { value: "3", label: "3" },
              ]}
              onChange={(v) => {
                setChoice(v);
                saveSessionsChoice(v);
              }}
            />
            {planB ? (
              <div role="status" className="flex flex-col gap-1 text-sm text-ink">
                <p>{t("plan.week.available.note")}</p>
                {planB.dropped.length > 0 ? (
                  <>
                    <p>{t("plan.week.available.kept", { days: daysList(planB.kept) })}</p>
                    <p className="text-muted">{t("plan.week.available.dropped", { days: daysList(planB.dropped) })}</p>
                  </>
                ) : (
                  <p className="text-muted">{t("plan.week.available.full")}</p>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
        {inWeek.length > 0 ? (
          violations.length > 0 ? (
            <details className="group rounded-control bg-warn-soft">
              <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 px-3 text-sm font-semibold text-ink pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                <Icon name="alert" size={18} className="shrink-0 text-warn" />
                <span className="flex-1">{t("plan.week.violationsCount", { count: violations.length })}</span>
                <Icon name="chevronRight" size={16} className="text-muted transition-transform group-open:rotate-90" />
              </summary>
              <ul className="flex list-disc flex-col gap-1 px-3 pb-3 pl-9 text-sm text-ink">
                {violations.map((v, i) => (
                  <li key={i}>{v.message}</li>
                ))}
              </ul>
            </details>
          ) : (
            <p className="flex items-center gap-2 text-sm text-ink">
              <Icon name="check" size={18} className="shrink-0 text-ok" />
              {t("plan.week.ok")}
            </p>
          )
        ) : (
          <WeekEmpty />
        )}
      </Card>

      {/* Karta `flush`: siatka dochodzi do krawędzi, a odstęp ma dopiero panel wybranego dnia. */}
      <Card flush className="flex flex-col">
        <ol ref={daysRef} onPointerDown={onPointerDown} className="grid grid-cols-7 divide-x divide-line border-b border-line" aria-label={t("plan.week.pick")}>
          {dates.map((date) => {
            const rows = inWeek.filter((d) => d.day === date);
            const executed = data.executed.find((e) => e.date === date);
            const isToday = date === today;
            const isSelected = date === selected;
            const trained = rows.length === 0 && !executed && data.trainedDates.includes(date);
            const details = dayButtonDetails({
              date,
              rows: rows.map((r) => `${isRaceDay(r) ? t("plan.day.race") : (catalogCodeFromId(r.catalog_unit_id) ?? r.title ?? "")} ${formatKm(planDayKm(r))} km, ${t(`plan.status.${r.status}`)}`),
              extras: [
                ...(executed ? [t("plan.day.executed", { km: formatKm(executed.distanceKm) })] : []),
                ...(droppedDates.has(date) ? [t("plan.week.available.skippedMark")] : []),
              ],
            });
            return (
              <li key={date} className="min-w-0" aria-current={isToday ? "date" : undefined}>
                <button
                  type="button"
                  data-drag-day={date}
                  onClick={() => {
                    setPicked(date);
                    setAdding(null);
                    setBlocked(null);
                  }}
                  aria-pressed={isSelected}
                  className={[
                    "relative flex h-full min-h-24 w-full min-w-0 select-none flex-col items-center gap-1.5 px-0.5 py-2 text-center transition-colors [-webkit-touch-callout:none] wide:min-h-32 wide:items-start wide:px-3 wide:py-3 wide:text-left",
                    drag ? "cursor-grabbing" : movableOn(date) ? "pointer-fine:cursor-grab" : "",
                    dropDays.has(date)
                      ? drag?.over === date
                        ? "bg-accent-soft outline-2 -outline-offset-2 outline-accent"
                        : "outline-2 -outline-offset-2 outline-dashed outline-accent"
                      : isSelected ? "bg-lane shadow-[inset_0_-3px_0_var(--ink)]" : "hover:bg-zebra",
                  ].join(" ")}
                >
                  <span className="flex flex-col items-center gap-0 wide:flex-row wide:items-baseline wide:gap-1.5">
                    <span className={["text-xs font-semibold wide:text-sm", weekDayTone(isToday, isSelected, "text-ink")].join(" ")}>
                      {weekdayShort(date).replace(".", "")}
                    </span>
                    {" "}
                    <span className={["font-numeric text-xs wide:text-sm", isToday ? "font-semibold" : "", weekDayTone(isToday, isSelected, "text-muted")].join(" ")}>
                      <span className="wide:hidden">{Number(date.slice(8))}</span>
                      <span className="hidden wide:inline">{shortDate(date)}</span>
                    </span>
                  </span>
                  {" "}
                  {rows.map((row) => {
                    const skipped = row.status === "skipped" || droppedDates.has(row.day);
                    const head = planDayHeadline(row, raceName(row.race_id));
                    return (
                      <span key={row.id} className="flex max-w-full min-w-0 flex-col items-center gap-0.5 wide:items-start">
                        <span className="flex max-w-full items-center gap-1.5">
                          <Badge size="xs" tone={unitBadgeTone(row)} className="font-semibold">
                            {isRaceDay(row) ? t("plan.day.race") : (catalogCodeFromId(row.catalog_unit_id) ?? (row.planned_distance_m ? "–" : "MB"))}
                          </Badge>
                          <span className={["hidden font-numeric text-sm font-semibold text-ink wide:inline", skipped ? "line-through" : ""].join(" ")}>
                            {amount(row, false)}
                          </span>
                        </span>
                        {" "}
                        <span className={["font-numeric text-xs text-ink wide:hidden", skipped ? "line-through" : ""].join(" ")}>{amount(row, true)}</span>
                        <span className="hidden max-w-full text-xs text-muted wide:line-clamp-2">{head.catalog?.name ?? head.text}</span>
                      </span>
                    );
                  })}
                  {rows.length === 0 && !executed && !trained ? <span className="text-xs text-muted">{t("plan.week.rest")}</span> : null}
                  {executed || trained || rows.some((r) => r.status === "done" || r.status === "changed") ? (
                    <span className={["mt-auto flex items-center gap-0.5 text-xs font-semibold", isSelected ? "text-ink" : "text-ok"].join(" ")}>
                      <Icon name="check" size={14} strokeWidth={2.5} />
                      {trained ? (
                        <span className="max-wide:sr-only">{t("plan.week.trained")}</span>
                      ) : (
                        <span className="hidden font-numeric wide:inline">{executed ? `${formatKm(executed.distanceKm)} km` : t("plan.status.done")}</span>
                      )}
                    </span>
                  ) : null}
                  <span className="sr-only">{details}</span>
                </button>
              </li>
            );
          })}
        </ol>
        {drag && dragged ? (
          <div aria-hidden="true" style={{ left: drag.x, top: drag.y }} className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-[130%] rounded-pill bg-ink px-3 py-1.5 text-sm font-semibold whitespace-nowrap text-bg">
            {planDayLine(dragged, raceName(dragged.race_id))}
          </div>
        ) : null}

        <div className="flex flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-md font-semibold text-ink">
              {weekdayLong(selected)}, {dayMonth(selected)}
              {selected === today ? <span className="font-medium text-accent"> · {t("plan.view.today").toLowerCase()}</span> : null}
            </h3>
            {adding !== selected ? (
              <Button variant="ghost" size="sm" onClick={() => setAdding(selected)}>
                <Icon name="plus" size={16} />
                {t("plan.day.add")}
              </Button>
            ) : null}
          </div>
          {selectedRows.length === 0 && adding !== selected ? (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
              {selectedExecuted ? null : t(data.trainedDates.includes(selected) ? "plan.week.trained" : "plan.week.rest")}
              {selectedExecuted ? <span className="text-ok">{t("plan.day.executed", { km: formatKm(selectedExecuted.distanceKm) })}</span> : null}
            </p>
          ) : null}
          <div role="status" className="text-sm text-ok">
            {moved ? (
              <span className="flex flex-wrap items-center gap-2">
                {moved.text}
                <Button variant="ghost" size="sm" onClick={() => void undoMove()}>
                  {t("plan.adapt.movedUndo")}
                </Button>
              </span>
            ) : undone ? (
              t("plan.adapt.movedUndone")
            ) : blocked ? (
              <span className="text-ink">{t("plan.adapt.moveBlocked", { day: dayLabel(blocked) })}</span>
            ) : null}
          </div>
          {moveError ? (
            <p role="alert" className="text-sm text-warn">
              {t("plan.adapt.moveError")}
            </p>
          ) : null}
          {selectedRows.map((row, i) => (
            <PlanDayCard
              key={row.id}
              row={row}
              athlete={data.athlete}
              executedKm={i === 0 && selectedExecuted ? selectedExecuted.distanceKm : null}
              raceName={raceName(row.race_id)}
              onChanged={onChanged}
              doneVariant={selected === today ? "primary" : "secondary"}
              moveTargets={targetsOf(row)}
              onMove={(toDate) => void moveSession(row, toDate)}
            />
          ))}
          {adding === selected ? (
            <DayForm
              isNew
              onCancel={() => setAdding(null)}
              onSave={async ({ workout, note }) => {
                const phase = selectedRows[0]?.phase ?? null;
                const row = await repos().plan.add({ day: selected, position: selectedRows.length });
                await repos().plan.update(row.id, { ...workoutFormFields(workout, workoutAthlete(data.athlete), durationLabel), athlete_note: note || null, phase });
                setAdding(null);
                onChanged();
                return "saved";
              }}
            />
          ) : null}
        </div>
      </Card>
    </>
  );
}

// --- miesiąc -------------------------------------------------------------------------------

export function MonthView({ data, today, month, onPick }: { data: Pick<PlanData, "days" | "executed">; today: string; month: string; onPick: (date: string) => void }) {
  const weeks = monthGrid(`${month}-01`);
  return (
    <Card className="p-2 sm:p-4">
      <table aria-label={monthTitle(`${month}-01`)} className="w-full table-fixed border-collapse">
        <thead>
          <tr>
            {weeks[0]!.map((d) => (
              <th key={d} scope="col" className="pb-2 text-center text-sm font-medium text-muted">
                {weekdayShort(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week[0]}>
              {week.map((date) => {
                const rows = data.days.filter((d) => d.day === date);
                const done = data.executed.find((e) => e.date === date);
                const outside = date.slice(0, 7) !== month;
                const km = rows.reduce((s, r) => s + planDayKm(r), 0);
                // Read after the visible text, not instead of it (WCAG 2.5.3), as in the week strip.
                const details = [
                  "",
                  dayMonth(date),
                  ...rows.map((r) => `${catalogCodeFromId(r.catalog_unit_id) ?? r.title ?? ""} ${formatKm(planDayKm(r))} km, ${t(`plan.status.${r.status}`)}`),
                ].join("; ");
                return (
                  <td key={date} className="h-20 border border-line p-0 align-top sm:h-24">
                    <button
                      type="button"
                      onClick={() => onPick(date)}
                      aria-current={date === today ? "date" : undefined}
                      className={[
                        "relative flex h-full min-h-10 pointer-coarse:min-h-11 w-full flex-col items-start gap-1 p-1 text-left hover:bg-zebra sm:p-2",
                        date === today ? "bg-accent-soft" : "",
                        outside ? "bg-lane" : "",
                      ].join(" ")}
                    >
                      <span className="font-numeric text-sm text-muted">{Number(date.slice(8))}</span>
                      {rows.map((r) => {
                        const code = catalogCodeFromId(r.catalog_unit_id);
                        const unit = code ? getUnit(code) : undefined;
                        return (
                          <Badge
                            key={r.id}
                            tone={isRaceDay(r) ? "accent" : r.status !== "planned" ? statusTone(r.status) : unit?.quality ? "warn" : "neutral"}
                            className="max-w-full overflow-hidden px-1 text-ellipsis"
                          >
                            {isRaceDay(r) ? t("plan.day.race") : code}
                          </Badge>
                        );
                      })}
                      {km > 0 ? <span className="hidden font-numeric text-sm text-ink sm:inline">{formatKm(km)} km</span> : null}
                      {done ? <span className="hidden font-numeric text-sm text-ok sm:inline">✓ {formatKm(done.distanceKm)}</span> : null}
                      <span className="sr-only">{details}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export { WeekView };
