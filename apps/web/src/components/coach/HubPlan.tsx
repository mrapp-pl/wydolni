"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { addDays, daysBetween, todayLocal } from "@wydolni/core/calendar";
import { coachEditLock } from "@wydolni/core/workout-form";
import { setCoachNote, type AthleteStore } from "@wydolni/data/coach-athletes";
import { addCoachPlanDay, coachWorkoutPatch, removeCoachPlanDay, updateCoachPlanDay } from "@wydolni/data/coach-plan";
import { createPlanRepo, planDayLine, type ExecutedDay, type PlanDayRow } from "@wydolni/data/plan";
import { createProfileRepo } from "@wydolni/data/profile";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t } from "@wydolni/ui-tokens/i18n";
import { DayForm, workoutAthlete, type DayFormOutcome, type DayFormValue } from "@/components/plan/DayForm";
import { loadAthlete, type Athlete } from "@/components/plan/data";
import { dayLabel, dayMonth, durationLabel } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { HubPlanDay, lockInput } from "./HubPlanDay";

const DAYS_BACK = 7;
const DAYS_AHEAD = 21;
const MORE_DAYS = 28;

interface Loaded {
  today: string;
  days: PlanDayRow[];
  executed: ExecutedDay[];
  /** The ATHLETE's level, result and zones: paces and limits are never counted from the coach's own profile. */
  athlete: Athlete;
}

/** Result of the last action, shown (and focused) at the day it concerns, or above the list when the day is gone. */
interface Message {
  tone: "ok" | "warn" | "bad";
  text: string;
  at: string | null;
}

function ActionMessage({ message }: { message: Message }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), [message]);
  return (
    <div ref={box} tabIndex={-1} className="rounded-control">
      <Notice tone={message.tone} announce={false}>
        <p>{message.text}</p>
      </Notice>
    </div>
  );
}

const what = (row: PlanDayRow) => t("coachHub.plan.what", { day: dayLabel(row.day), workout: planDayLine(row) });

/**
 * "Plan": the athlete's running plan (a week back, three ahead, more on request) with both notes. With `plan_write` the
 * coach adds, edits, moves and deletes planned workouts. Every write is refused when the athlete changed the day
 * meanwhile (`coach-plan.ts`); then the fresh plan is loaded and the coach decides again.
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
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [ahead, setAhead] = useState(DAYS_AHEAD);
  /** Id of the edited day, "new" for the add form, null = no form. */
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const top = useRef<HTMLDivElement>(null);

  const read = useCallback(async (): Promise<Loaded> => {
    const today = todayLocal();
    const [days, executed, athlete] = await Promise.all([plan.all(), plan.executed(addDays(today, -DAYS_BACK), today), loadAthlete(today, profile)]);
    return { today, days, executed, athlete };
  }, [plan, profile]);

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
  const from = addDays(today, -DAYS_BACK);
  const to = addDays(today, ahead);
  const visible = data.days.filter((d) => (d.day >= from && d.day <= to) || d.id === editing);
  const done = new Map(data.executed.map((e) => [e.date, e.distanceKm]));

  function finish(next: Message) {
    setEditing(null);
    setMessage(next);
  }

  async function saveWorkout(row: PlanDayRow | null, value: DayFormValue): Promise<DayFormOutcome> {
    const patch = coachWorkoutPatch(value, row, data!.days, workoutAthlete(athlete), durationLabel);
    if (!patch) throw new Error("unreadable amount");
    const res = row ? await updateCoachPlanDay(client, athleteId, row, patch) : await addCoachPlanDay(client, athleteId, patch);
    if (!res.ok && res.reason === "failed") throw new Error(res.reason);
    const fresh = await reload();
    if (res.ok) {
      const saved = fresh?.days.find((d) => d.id === res.id);
      if (value.day > to) setAhead(Math.max(ahead, daysBetween(today, value.day)));
      const key = row === null ? "added" : value.day !== row.day ? "moved" : "updated";
      finish({ tone: "ok", text: t(`coachHub.plan.done.${key}`, { what: saved ? what(saved) : dayLabel(value.day) }), at: res.id });
      return "saved";
    }
    if (!fresh) throw new Error(res.reason);
    const current = row ? fresh.days.find((d) => d.id === row.id) : undefined;
    if (!current) finish({ tone: "warn", text: t("coachHub.plan.done.gone"), at: null });
    else if (coachEditLock(lockInput(current))) finish({ tone: "warn", text: t("coachHub.plan.done.locked"), at: current.id });
    else return "changed";
    return "saved";
  }

  async function removeWorkout(row: PlanDayRow): Promise<void> {
    const res = await removeCoachPlanDay(client, athleteId, row);
    if (!res.ok && res.reason === "failed") return finish({ tone: "bad", text: t("coachHub.plan.done.removeError"), at: row.id });
    const fresh = await reload();
    if (res.ok) return finish({ tone: "ok", text: t("coachHub.plan.done.removed", { what: what(row) }), at: null });
    const current = fresh?.days.find((d) => d.id === row.id);
    if (fresh && !current) return finish({ tone: "warn", text: t("coachHub.plan.done.gone"), at: null });
    finish({ tone: "warn", text: t("coachHub.plan.done.changedRemove"), at: row.id });
  }

  const messageAtDay = message !== null && visible.some((d) => d.id === message.at);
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
      {message && !messageAtDay ? <ActionMessage message={message} /> : null}
      {!canEdit ? null : editing === "new" ? (
        <DayForm
          isNew
          initial={{ day: today }}
          coach={{ today, athlete, zonesShared }}
          onCancel={() => {
            setEditing(null);
            top.current?.focus();
          }}
          onSave={(value) => saveWorkout(null, value)}
        />
      ) : (
        <Button className="self-start" onClick={() => { setMessage(null); setEditing("new"); }}>
          <Icon name="plus" size={18} />
          {t("coachHub.plan.add")}
        </Button>
      )}
      {visible.length === 0 ? (
        <EmptyState icon="plan" text={t("coachHub.plan.empty")} />
      ) : (
        <ol className="flex flex-col divide-y divide-line">
          {visible.map((row) => (
            <li key={row.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              {message && message.at === row.id ? <ActionMessage message={message} /> : null}
              <HubPlanDay
                row={row}
                what={what(row)}
                today={today}
                athlete={athlete}
                zonesShared={zonesShared}
                executedKm={done.get(row.day) ?? null}
                canNote={canNote}
                canEdit={canEdit}
                editing={editing === row.id}
                onEdit={(on) => {
                  setMessage(null);
                  setEditing(on ? row.id : null);
                }}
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
          ))}
        </ol>
      )}
      <Button variant="secondary" className="self-start" onClick={() => setAhead((n) => n + MORE_DAYS)}>
        {t("coachHub.plan.later")}
      </Button>
    </Card>
  );
}
