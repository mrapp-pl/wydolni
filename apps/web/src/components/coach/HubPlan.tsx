"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { formatKm } from "@wydolni/core/plan-week";
import type { KeyValueStore } from "@wydolni/data";
import { COACH_NOTE_MAX_LENGTH, setCoachNote } from "@wydolni/data/coach-athletes";
import { createPlanRepo, planDayHeadline, type ExecutedDay, type PlanDayRow } from "@wydolni/data/plan";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextAreaField } from "@/components/journal/controls";
import { CoachNote } from "@/components/plan/CoachNote";
import { DayStatusBadge } from "@/components/plan/PlanDayCard";
import { dayLabel } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useSave } from "@/components/ui/useSave";

type Loaded = { today: string; days: PlanDayRow[]; executed: ExecutedDay[] };

/** "Plan": the athlete's running plan days (a week back, three ahead) with both notes; the coach writes only theirs. */
export function HubPlan({ client, store, athleteId, canWrite }: { client: WydolniClient; store: KeyValueStore; athleteId: string; canWrite: boolean }) {
  const repo = useMemo(() => createPlanRepo(store), [store]);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const today = todayLocal();
    const from = addDays(today, -7);
    const to = addDays(today, 21);
    Promise.all([repo.listRange(from, to), repo.executed(from, to)]).then(
      ([days, executed]) => {
        if (alive) setData({ today, days, executed });
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, tick]);

  if (!data) {
    return (
      <Loading
        text={t("coachHub.hub.loading")}
        error={error}
        onRetry={() => {
          setError(false);
          setTick((n) => n + 1);
        }}
      />
    );
  }
  const done = new Map(data.executed.map((e) => [e.date, e.distanceKm]));
  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle size="lg" note={t("coachHub.plan.note")}>{t("coachHub.plan.title")}</SectionTitle>
      {canWrite ? null : <p className="text-sm text-muted">{t("coachHub.plan.readOnly")}</p>}
      {data.days.length === 0 ? (
        <EmptyState icon="plan" text={t("coachHub.plan.empty")} />
      ) : (
        <ol className="flex flex-col divide-y divide-line">
          {data.days.map((row) => (
            <li key={row.id} className="py-3 first:pt-0 last:pb-0">
              <PlanDayItem
                row={row}
                today={data.today}
                executedKm={done.get(row.day) ?? null}
                canWrite={canWrite}
                onSave={async (note) => {
                  const res = await setCoachNote(client, athleteId, row.id, note);
                  if (!res.ok) throw new Error(res.reason);
                  setData((d) => (d ? { ...d, days: d.days.map((x) => (x.id === row.id ? { ...x, coach_note: res.data } : x)) } : d));
                }}
              />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function PlanDayItem({
  row,
  today,
  executedKm,
  canWrite,
  onSave,
}: {
  row: PlanDayRow;
  today: string;
  executedKm: number | null;
  canWrite: boolean;
  onSave: (note: string) => Promise<void>;
}) {
  const head = planDayHeadline(row);
  const [note, setNote] = useState(row.coach_note ?? "");
  const [saved, setSaved] = useState(false);
  const save = useSave();
  const headingId = useId();
  const dirty = note.trim() !== (row.coach_note ?? "");
  return (
    <article aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={["text-sm", row.day === today ? "font-semibold text-accent" : "text-muted"].join(" ")}>{dayLabel(row.day)}</span>
        {head.catalog ? <Badge size="xs" className="font-semibold">{head.catalog.code}</Badge> : null}
        <h3 id={headingId} className="text-md font-semibold text-ink">
          {head.text}
          {head.km !== null ? ` · ${formatKm(head.km)} km` : ""}
        </h3>
        <DayStatusBadge status={row.status} />
      </div>
      {executedKm !== null ? <p className="text-sm text-ok">{t("coachHub.plan.executed", { km: formatKm(executedKm) })}</p> : null}
      {row.athlete_note ? (
        <p className="text-sm text-ink">
          <span className="font-semibold">{t("coachHub.plan.athleteNote")}: </span>
          {row.athlete_note}
        </p>
      ) : null}
      {canWrite ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(false);
            void save.run(() => onSave(note)).then((ok) => setSaved(ok));
          }}
        >
          <TextAreaField
            label={t("coachHub.plan.coachNoteLabel")}
            value={note}
            rows={2}
            maxLength={COACH_NOTE_MAX_LENGTH}
            onChange={(event) => {
              setNote(event.currentTarget.value);
              setSaved(false);
            }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" variant="secondary" disabled={!dirty || save.busy}>
              {t("coachHub.plan.save")}
            </Button>
            {save.error ? (
              <p role="alert" className="text-sm text-bad">{t("coachHub.plan.saveError")}</p>
            ) : (
              <p className="text-sm text-muted" aria-live="polite">{saved ? t("coachHub.plan.saved") : t("coachHub.plan.coachNoteHint")}</p>
            )}
          </div>
        </form>
      ) : row.coach_note ? (
        <CoachNote text={row.coach_note} />
      ) : null}
    </article>
  );
}
