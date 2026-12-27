"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { addDays, daysBetween, startOfWeek, todayLocal } from "@wydolni/core/calendar";
import { coachPlanWeeks, copyWeekForward, nextFreeDay, runsOfSessions, sessionCopyDay, type CoachPlanWeek } from "@wydolni/core/coach-plan-week";
import { formatKm } from "@wydolni/core/plan-week";
import { coachEditLock } from "@wydolni/core/workout-form";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { setCoachNote, type AthleteStore } from "@wydolni/data/coach-athletes";
import {
  addCoachPlanDay,
  addCoachPlanDays,
  coachCopyFields,
  coachPlanCopies,
  coachWorkoutOf,
  coachWorkoutPatch,
  removeCoachPlanDay,
  updateCoachPlanDay,
} from "@wydolni/data/coach-plan";
import { catalogCodeFromId, createPlanRepo, planDayKm, planDayLine, RUN_SPORTS, type ExecutedDay, type PlanDayRow } from "@wydolni/data/plan";
import { createProfileRepo } from "@wydolni/data/profile";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { DayForm, workoutAthlete, type DayFormOutcome, type DayFormValue } from "@/components/plan/DayForm";
import { loadAthlete, type Athlete } from "@/components/plan/data";
import { dayLabel, dayMonth, daySpan, durationLabel } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Disclosure } from "@/components/ui/Disclosure";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useSave } from "@/components/ui/useSave";
import { HubPlanDay, lockInput } from "./HubPlanDay";
import { coachActivityHref } from "./HubActivities";

const DAYS_BACK = 7;
const DAYS_AHEAD = 21;
const MORE_DAYS = 28;

interface Loaded {
  today: string;
  days: PlanDayRow[];
  executed: ExecutedDay[];
  /** What was run for each session, by its id, and the run where the coach reads how it went and answers. */
  runs: ReturnType<typeof runsOfSessions>;
  /** The ATHLETE's level, result and zones: paces and limits are never counted from the coach's own profile. */
  athlete: Athlete;
}

/** A plan row with what the week view counts from it. */
interface WeekDay {
  id: string;
  day: string;
  km: number;
  race: boolean;
  athleteNote: string | null;
  row: PlanDayRow;
}
const weekDay = (row: PlanDayRow): WeekDay => ({ id: row.id, day: row.day, km: planDayKm(row), race: row.race_id !== null, athleteNote: row.athlete_note, row });

/** Result of the last action, shown at the day or week it concerns, or above the list when that is gone. */
interface Message {
  tone: "ok" | "warn" | "bad";
  text: string;
  /** Id of a day, or the Monday of a week. */
  at: string | null;
  /** Said without moving the focus: the coach is already typing the next session. */
  quiet?: boolean;
  undo?: () => Promise<void>;
}

/** The add form: remounted (`n`) with fresh values for every next session. */
interface Adding {
  n: number;
  initial: Partial<DayFormValue>;
  /** The copied session: what the form does not show (its title, paces, km of work) comes from it. */
  source?: PlanDayRow;
}

function ActionMessage({ message }: { message: Message }) {
  const box = useRef<HTMLDivElement>(null);
  const undo = useSave();
  useEffect(() => {
    if (!message.quiet) box.current?.focus();
  }, [message]);
  return (
    <div ref={box} tabIndex={-1} className="rounded-control">
      <Notice tone={message.tone} announce={false}>
        <p>{message.text}</p>
        {message.undo ? (
          <Button variant="secondary" size="sm" className="self-start" disabled={undo.busy} onClick={() => void undo.run(message.undo!)}>
            {t("coachHub.plan.undo")}
          </Button>
        ) : null}
      </Notice>
    </div>
  );
}

const what = (row: PlanDayRow) => t("coachHub.plan.what", { day: dayLabel(row.day), workout: planDayLine(row) });
const spanOf = (monday: string) => daySpan(monday, addDays(monday, 6));

/**
 * "Plan": the athlete's running plan week by week (the previous one, this one and three ahead, more on request) with
 * both notes. With `plan_write` the coach adds sessions one after another, copies a session or a whole week, edits,
 * moves and deletes planned workouts. Every write is refused when the athlete changed the day meanwhile
 * (`coach-plan.ts`); then the fresh plan is loaded and the coach decides again.
 */
export function HubPlan({
  client,
  store,
  athleteId,
  canNote,
  canEdit,
  zonesShared,
}: {
  client: WydolniClient;
  store: AthleteStore;
  athleteId: string;
  canNote: boolean;
  canEdit: boolean;
  zonesShared: boolean;
}) {
  const plan = useMemo(() => createPlanRepo(store), [store]);
  const profile = useMemo(() => createProfileRepo(store), [store]);
  const activities = useMemo(() => createActivitiesRepo(store), [store]);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [ahead, setAhead] = useState(DAYS_AHEAD);
  /** Id of the edited day. */
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState<Adding | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const copying = useSave();
  /** Something typed in the open form and not saved yet; `leaving` = what waits for the coach's answer about it. */
  const dirty = useRef(false);
  const onDirty = useCallback((on: boolean) => {
    dirty.current = on;
  }, []);
  const [leaving, setLeaving] = useState<{ go: () => void } | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const read = useCallback(async (): Promise<Loaded> => {
    const today = todayLocal();
    const from = startOfWeek(addDays(today, -DAYS_BACK));
    const [days, executed, athlete, done] = await Promise.all([plan.all(), plan.executed(from, today), loadAthlete(today, profile), activities.list()]);
    const runs = runsOfSessions(
      days.filter((d) => d.day >= from),
      done.filter((a) => a.local_date >= from && RUN_SPORTS.has(a.sport)).map((a) => ({ id: a.id, day: a.local_date, km: (a.distance_m ?? 0) / 1000, sessionId: a.plan_day_id })),
    );
    return { today, days, executed, athlete, runs };
  }, [plan, profile, activities]);

  /** Fresh plan from the server; null when it could not be read (the last version stays on the screen). */
  const reload = useCallback(async (): Promise<Loaded | null> => {
    store.refresh("plan_days");
    try {
      const loaded = await read();
      setData(loaded);
      setError(false);
      return loaded;
    } catch {
      setError(true);
      return null;
    }
  }, [read, store]);

  useEffect(() => {
    let alive = true;
    read().then(
      (loaded) => {
        if (alive) setData(loaded);
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [read]);

  if (!data) return <Loading text={t("coachHub.hub.loading")} error={error} onRetry={() => { setError(false); void reload(); }} />;

  const { today, athlete } = data;
  const from = startOfWeek(addDays(today, -DAYS_BACK));
  const thisWeek = startOfWeek(today);
  const to = addDays(startOfWeek(addDays(today, ahead)), 6);
  const days = data.days.map(weekDay);
  const weeks = coachPlanWeeks(days, { from, to, today });
  const freeDays = (date: string) => coachPlanWeeks(days, { from: date, to: date, today })[0]?.freeDays ?? [];
  const coach = { today, athlete, zonesShared, freeDays };

  function show(day: string) {
    if (day > to) setAhead(Math.max(ahead, daysBetween(today, day)));
  }

  /** Opens something in place of the open form; typed data are dropped only after a question. */
  function leaveForm(go: () => void) {
    if (dirty.current) setLeaving({ go });
    else go();
  }

  function openAdd(day: string, source?: PlanDayRow) {
    setEditing(null);
    setMessage(null);
    show(day);
    setAdding((old) => ({ n: (old?.n ?? 0) + 1, source, initial: { ...(source ? coachWorkoutOf(source) : {}), day } }));
  }

  async function saveWorkout(row: PlanDayRow | null, value: DayFormValue, another = false): Promise<DayFormOutcome> {
    const source = row === null ? adding?.source : undefined;
    const patch = source
      ? coachCopyFields(value, source, data!.days, workoutAthlete(athlete), durationLabel)
      : coachWorkoutPatch(value, row, data!.days, workoutAthlete(athlete), durationLabel);
    if (!patch) throw new Error("unreadable amount");
    const res = row ? await updateCoachPlanDay(client, athleteId, row, patch) : await addCoachPlanDay(client, athleteId, patch);
    if (!res.ok && res.reason === "failed") throw new Error(res.reason);
    const fresh = await reload();
    if (res.ok) {
      const saved = fresh?.days.find((d) => d.id === res.id);
      show(value.day);
      const key = row === null ? "added" : value.day !== row.day ? "moved" : "updated";
      setEditing(null);
      const next = another ? nextFreeDay([...(fresh?.days ?? data!.days), value], value.day, today) : null;
      setMessage({ tone: "ok", text: t(`coachHub.plan.done.${key}`, { what: saved ? what(saved) : dayLabel(value.day) }), at: res.id, quiet: next !== null });
      if (next !== null) {
        show(next);
        setAdding((old) => ({ n: (old?.n ?? 0) + 1, initial: { day: next, workout: { unit: "E1", kind: value.workout.kind, amount: "" } } }));
      } else if (row === null) setAdding(null);
      return "saved";
    }
    if (!fresh) throw new Error(res.reason);
    if (row === null) setAdding(null);
    const closeWith = (next: Message) => {
      setEditing(null);
      setMessage(next);
    };
    const current = row ? fresh.days.find((d) => d.id === row.id) : undefined;
    if (!current) closeWith({ tone: "warn", text: t("coachHub.plan.done.gone"), at: null });
    else if (coachEditLock(lockInput(current))) closeWith({ tone: "warn", text: t("coachHub.plan.done.locked"), at: current.id });
    else return "changed";
    return "saved";
  }

  async function removeWorkout(row: PlanDayRow): Promise<void> {
    const res = await removeCoachPlanDay(client, athleteId, row);
    if (!res.ok && res.reason === "failed") return setMessage({ tone: "bad", text: t("coachHub.plan.done.removeError"), at: row.id });
    const fresh = await reload();
    if (res.ok) return setMessage({ tone: "ok", text: t("coachHub.plan.done.removed", { what: what(row) }), at: null });
    const current = fresh?.days.find((d) => d.id === row.id);
    if (fresh && !current) return setMessage({ tone: "warn", text: t("coachHub.plan.done.gone"), at: null });
    setMessage({ tone: "warn", text: t("coachHub.plan.done.changedRemove"), at: row.id });
  }

  /** Copies the week with this Monday to the next one, in one write, against the plan as it is on the server now. */
  async function copyWeek(monday: string): Promise<void> {
    const target = addDays(monday, 7);
    const failed = () => setMessage({ tone: "bad", text: t("coachHub.plan.done.weekError"), at: monday });
    const now = await reload();
    if (!now) return failed();
    const { copies, skipped } = copyWeekForward(now.days.map(weekDay), monday, today);
    const res = await addCoachPlanDays(client, athleteId, coachPlanCopies(copies.map((c) => ({ source: c.source.row, day: c.day })), now.days));
    if (!res.ok) {
      // The answer may be lost after the write: the plan on the screen has to show what is really there.
      await reload();
      return failed();
    }
    const fresh = await reload();
    show(target);
    const added = fresh?.days.filter((d) => res.ids.includes(d.id)) ?? [];
    setMessage({
      tone: "ok",
      text: [tp("coachHub.plan.done.weekCopied", res.ids.length, { week: spanOf(target) }), skipped > 0 ? tp("coachHub.plan.done.weekSkipped", skipped) : null].filter(Boolean).join(" "),
      at: target,
      undo:
        added.length > 0
          ? async () => {
              const gone = await Promise.all(added.map((d) => removeCoachPlanDay(client, athleteId, d)));
              await reload();
              const all = gone.every((r) => r.ok);
              setMessage({ tone: all ? "ok" : "warn", text: t(all ? "coachHub.plan.done.undone" : "coachHub.plan.done.undoPartial"), at: target });
            }
          : undefined,
    });
  }

  const addForm = adding ? (
    <DayForm
      key={adding.n}
      isNew
      initial={adding.initial}
      noUnit={adding.source && !catalogCodeFromId(adding.source.catalog_unit_id) ? (adding.source.title ?? undefined) : undefined}
      coach={coach}
      row={adding.source}
      onCancel={() => {
        setAdding(null);
        top.current?.focus();
      }}
      onSave={(value, another) => saveWorkout(null, value, another)}
      onDirty={onDirty}
    />
  ) : null;

  function dayItem({ row }: WeekDay): ReactNode {
    const run = data!.runs.get(row.id);
    return (
      <li key={row.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
        {message && message.at === row.id ? <ActionMessage message={message} /> : null}
        <HubPlanDay
          row={row}
          what={what(row)}
          coach={coach}
          executedKm={run?.km ?? null}
          runHref={run ? coachActivityHref(athleteId, run.runId) : null}
          canNote={canNote}
          canEdit={canEdit}
          editing={editing === row.id}
          onEdit={(on) => {
            const go = () => {
              setMessage(null);
              setAdding(null);
              setEditing(on ? row.id : null);
            };
            if (on) leaveForm(go);
            else go();
          }}
          onDirty={onDirty}
          onCopy={() => leaveForm(() => openAdd(sessionCopyDay(data!.days, row.day, today), row))}
          onSaveWorkout={(value) => saveWorkout(row, value)}
          onRemove={() => removeWorkout(row)}
          onSaveNote={async (note) => {
            const res = await setCoachNote(client, athleteId, row.id, note);
            if (!res.ok) throw new Error(res.reason);
            // The note is a new version of the row: later edits must start from it.
            await reload();
          }}
        />
      </li>
    );
  }

  /** Stands by the week's dates, where the coach decides about the whole week; null when there is nothing to copy. */
  function copyButton(week: CoachPlanWeek<WeekDay>): ReactNode {
    if (!canEdit || copyWeekForward(days, week.start, today).copies.length === 0) return null;
    return (
      <Button variant="ghost" size="sm" className="-ml-3 self-start wide:ml-0" disabled={copying.busy} aria-label={t("coachHub.plan.week.copyLabel", { week: spanOf(week.start) })} onClick={() => void copying.run(() => copyWeek(week.start))}>
        {t("coachHub.plan.week.copy")}
      </Button>
    );
  }

  function weekBody(week: CoachPlanWeek<WeekDay>): ReactNode {
    const span = spanOf(week.start);
    // A full week still takes a second session on one of its days.
    const firstDay = week.freeDays[0] ?? (week.start > today ? week.start : today);
    const formHere = adding !== null && startOfWeek(adding.initial.day ?? today) === week.start;
    const canAdd = canEdit && week.end >= today && !formHere;
    return (
      <>
        {message && message.at === week.start ? <ActionMessage message={message} /> : null}
        {week.days.length > 0 ? (
          <ol className="flex flex-col divide-y divide-line">{week.days.map(dayItem)}</ol>
        ) : (
          <p className="text-sm text-muted">{t("coachHub.plan.week.empty")}</p>
        )}
        {formHere ? addForm : null}
        {canAdd ? (
          <Button variant={week.start === thisWeek ? "primary" : "secondary"} size="sm" className="self-start" aria-label={t("coachHub.plan.addLabel", { week: span })} onClick={() => leaveForm(() => openAdd(firstDay))}>
            <Icon name="plus" size={16} />
            {t("coachHub.plan.add")}
          </Button>
        ) : null}
      </>
    );
  }

  const shownAt = message !== null && (weeks.some((w) => w.start === message.at) || weeks.some((w) => w.days.some((d) => d.id === message.at)));
  return (
    <Card className="flex flex-col gap-4">
      <div ref={top} tabIndex={-1}>
        <SectionTitle size="lg" note={t("coachHub.plan.note", { to: dayMonth(to) })}>{t("coachHub.plan.title")}</SectionTitle>
      </div>
      {canEdit ? <p className="max-w-prose text-sm text-muted">{t("coachHub.plan.editNote")}</p> : null}
      {canEdit || canNote ? null : <p className="text-sm text-muted">{t("coachHub.plan.readOnly")}</p>}
      {error ? (
        <Notice tone="bad">
          <p>{t("coachHub.plan.reloadError")}</p>
          <Button variant="secondary" size="sm" className="self-start" onClick={() => void reload()}>{t("coachHub.hub.retry")}</Button>
        </Notice>
      ) : null}
      <p role="status" className="sr-only">{message?.quiet ? message.text : ""}</p>
      {message && !shownAt ? <ActionMessage message={message} /> : null}
      {!canEdit && weeks.every((w) => w.days.length === 0) ? (
        <EmptyState icon="plan" text={t("coachHub.plan.empty")} />
      ) : (
        weeks.map((week) => {
          const span = spanOf(week.start);
          const ran = data.executed.filter((e) => e.date >= week.start && e.date <= week.end);
          const planned = formatKm(week.plannedKm);
          const ranKm = formatKm(ran.reduce((sum, e) => sum + e.distanceKm, 0));
          // Sessions planned by time have no km: then only what was run is said, or nothing.
          const summary =
            week.plannedKm > 0
              ? ran.length > 0
                ? t("coachHub.plan.week.done", { done: ranKm, km: planned })
                : t("coachHub.plan.week.planned", { km: planned })
              : ran.length > 0
                ? t("coachHub.plan.week.ran", { done: ranKm })
                : null;
          if (week.end < today) {
            if (week.days.length === 0) return null;
            return (
              // Last week is looked back at, not planned: closed, unless the athlete wrote something there.
              <Disclosure key={week.start} summary={[span, summary].filter(Boolean).join(" · ")} defaultOpen={week.days.some((d) => d.athleteNote !== null)}>
                <div className="flex flex-col gap-3">
                  {weekBody(week)}
                  {copyButton(week)}
                </div>
              </Disclosure>
            );
          }
          return (
            <section key={week.start} aria-labelledby={`week-${week.start}`} className="flex flex-col gap-3 border-t border-line pt-4">
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <h3 id={`week-${week.start}`} className="flex flex-wrap items-baseline gap-x-2 text-md font-semibold text-ink">
                  {week.start === thisWeek ? `${t("coachHub.plan.week.current")}, ${span}` : span}
                  {summary ? <span className="font-numeric text-sm font-normal text-muted">{summary}</span> : null}
                </h3>
                {copyButton(week)}
              </div>
              {weekBody(week)}
            </section>
          );
        })
      )}
      <Button variant="secondary" className="self-start" onClick={() => setAhead((n) => n + MORE_DAYS)}>
        {t("coachHub.plan.later")}
      </Button>
      <ConfirmDialog
        open={leaving !== null}
        message={t("coachHub.plan.discardConfirm")}
        confirmLabel={t("coachHub.plan.discardAction")}
        onCancel={() => setLeaving(null)}
        onConfirm={() => {
          setLeaving(null);
          leaving?.go();
        }}
      />
    </Card>
  );
}
