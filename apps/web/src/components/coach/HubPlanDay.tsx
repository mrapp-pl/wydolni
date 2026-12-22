"use client";

import { useId, useRef, useState } from "react";
import { dayHrLimit, formatKm } from "@wydolni/core/plan-week";
import { coachEditLock, coachRemoveLock, type CoachPlanDay } from "@wydolni/core/workout-form";
import { COACH_NOTE_MAX_LENGTH } from "@wydolni/data/coach-athletes";
import { coachWorkoutOf } from "@wydolni/data/coach-plan";
import { catalogCodeFromId, planDayHeadline, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextAreaField } from "@/components/journal/controls";
import { CoachNote } from "@/components/plan/CoachNote";
import type { Athlete } from "@/components/plan/data";
import { DayForm, type DayFormOutcome, type DayFormValue } from "@/components/plan/DayForm";
import { dayLabel, unitPaceText } from "@/components/plan/format";
import { DayStatusBadge } from "@/components/plan/PlanDayCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useSave } from "@/components/ui/useSave";

export const lockInput = (row: PlanDayRow, ran = false): CoachPlanDay => ({ status: row.status, race: row.race_id !== null, athleteNote: row.athlete_note, ran });

/** One day of the athlete's plan in the coach's hub: the workout (or its form), both notes, edit and delete. */
export function HubPlanDay({
  row,
  what,
  today,
  athlete,
  zonesShared,
  executedKm,
  canNote,
  canEdit,
  editing,
  onEdit,
  onSaveWorkout,
  onRemove,
  onSaveNote,
}: {
  row: PlanDayRow;
  /** "wt. 22 grudnia, 10 km · Bieg spokojny" — names the day in button labels and the delete question. */
  what: string;
  today: string;
  athlete: Athlete;
  zonesShared: boolean;
  executedKm: number | null;
  canNote: boolean;
  canEdit: boolean;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSaveWorkout: (value: DayFormValue) => Promise<DayFormOutcome>;
  onRemove: () => Promise<void>;
  onSaveNote: (note: string) => Promise<void>;
}) {
  const head = planDayHeadline(row);
  const code = catalogCodeFromId(row.catalog_unit_id);
  const race = row.race_id !== null;
  const paces = race ? null : unitPaceText(code, athlete.zones.t10k);
  const hr = row.hr_limit ?? (race ? null : dayHrLimit(code, athlete.zones.hr?.zones));
  const [confirming, setConfirming] = useState(false);
  const removing = useSave();
  const headingId = useId();
  const lock = lockInput(row, executedKm !== null && row.day < today);
  const editable = canEdit && coachEditLock(lock) === null;
  const removeLock = coachRemoveLock(lock);
  const article = useRef<HTMLElement>(null);

  return (
    <article ref={article} tabIndex={-1} aria-labelledby={headingId} className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={["text-sm", row.day === today ? "font-semibold text-accent" : "text-muted"].join(" ")}>{dayLabel(row.day)}</span>
        {head.catalog ? <Badge size="xs" className="font-semibold">{head.catalog.code}</Badge> : null}
        <h3 id={headingId} className="text-md font-semibold text-ink">
          {head.text}
          {head.km !== null ? ` · ${formatKm(head.km)} km` : ""}
        </h3>
        <DayStatusBadge status={row.status} />
      </div>
      {editing && editable ? (
        <DayForm
          initial={coachWorkoutOf(row)}
          noUnit={code ? undefined : head.text}
          coach={{ today, athlete, zonesShared }}
          currentText={what}
          onCancel={() => {
            onEdit(false);
            article.current?.focus(); // the form is gone: keyboard and screen reader stay at this day
          }}
          onSave={onSaveWorkout}
        />
      ) : (
        <>
          {head.catalog?.name ? <p className="text-sm text-muted">{head.catalog.name}</p> : null}
          {paces || hr ? (
            <p className="font-numeric text-sm text-ink">{[paces, hr ? t("plan.day.hrLimit", { bpm: hr }) : null].filter(Boolean).join(" · ")}</p>
          ) : null}
          {row.description ? (
            <details className="text-sm text-muted">
              <summary className="w-fit cursor-pointer py-1 font-medium pointer-coarse:py-3">{t("coachHub.plan.description")}</summary>
              <p className="max-w-prose whitespace-pre-line pt-1">{row.description}</p>
            </details>
          ) : null}
          {editable ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" aria-label={t("coachHub.plan.editLabel", { what })} onClick={() => onEdit(true)}>
                {t("coachHub.plan.edit")}
              </Button>
              {removeLock === null ? (
                <Button variant="danger" size="sm" aria-label={t("coachHub.plan.removeLabel", { what })} disabled={removing.busy} onClick={() => setConfirming(true)}>
                  {t("coachHub.plan.remove")}
                </Button>
              ) : null}
            </div>
          ) : null}
          {editable && removeLock === "note" ? <p className="text-sm text-muted">{t("coachHub.plan.removeLock")}</p> : null}
        </>
      )}
      {executedKm !== null ? <p className="text-sm text-ok">{t("coachHub.plan.executed", { km: formatKm(executedKm) })}</p> : null}
      {row.athlete_note ? (
        <p className="text-sm text-ink">
          <span className="font-semibold">{t("coachHub.plan.athleteNote")}: </span>
          {row.athlete_note}
        </p>
      ) : null}
      {canNote ? <CoachNoteForm saved={row.coach_note ?? ""} onSave={onSaveNote} /> : row.coach_note ? <CoachNote text={row.coach_note} /> : null}
      <ConfirmDialog
        open={confirming}
        message={t("coachHub.plan.removeConfirm", { what })}
        confirmLabel={t("coachHub.plan.removeConfirmLabel")}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void removing.run(onRemove);
        }}
      />
    </article>
  );
}

function CoachNoteForm({ saved, onSave }: { saved: string; onSave: (note: string) => Promise<void> }) {
  const [note, setNote] = useState(saved);
  const [done, setDone] = useState(false);
  const save = useSave();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        setDone(false);
        void save.run(() => onSave(note)).then((ok) => setDone(ok));
      }}
    >
      <TextAreaField
        label={t("coachHub.plan.coachNoteLabel")}
        value={note}
        rows={2}
        maxLength={COACH_NOTE_MAX_LENGTH}
        onChange={(event) => {
          setNote(event.currentTarget.value);
          setDone(false);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" variant="secondary" disabled={note.trim() === saved || save.busy}>
          {t("coachHub.plan.save")}
        </Button>
        {save.error ? (
          <p role="alert" className="text-sm text-bad">{t("coachHub.plan.saveError")}</p>
        ) : (
          <p className="text-sm text-muted" aria-live="polite">{done ? t("coachHub.plan.saved") : t("coachHub.plan.coachNoteHint")}</p>
        )}
      </div>
    </form>
  );
}
