"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { dayHrLimit, formatKm } from "@wydolni/core/plan-week";
import { coachEditLock, coachRemoveLock, type CoachPlanDay } from "@wydolni/core/workout-form";
import { COACH_NOTE_MAX_LENGTH } from "@wydolni/data/coach-athletes";
import { coachWorkoutOf } from "@wydolni/data/coach-plan";
import { catalogCodeFromId, planDayHeadline, planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextAreaField } from "@/components/journal/controls";
import { CoachNote } from "@/components/plan/CoachNote";
import { DayOwnText } from "@/components/plan/DayOwnText";
import { DayForm, type CoachForm, type DayFormOutcome, type DayFormValue } from "@/components/plan/DayForm";
import { dayLabel, dayPaceText } from "@/components/plan/format";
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
  coach,
  executedKm,
  runHref = null,
  canNote,
  canEdit,
  editing,
  onEdit,
  onCopy,
  onDirty,
  onSaveWorkout,
  onRemove,
  onSaveNote,
}: {
  row: PlanDayRow;
  /** "wt. 22 grudnia, 10 km · Bieg spokojny" — names the day in button labels and the delete question. */
  what: string;
  coach: CoachForm;
  executedKm: number | null;
  /** The day's run from the journal, where the coach answers; null when there is none to open. */
  runHref?: string | null;
  canNote: boolean;
  canEdit: boolean;
  editing: boolean;
  onEdit: (on: boolean) => void;
  /** Opens the add form with this workout for another day. */
  onCopy: () => void;
  onDirty: (dirty: boolean) => void;
  onSaveWorkout: (value: DayFormValue) => Promise<DayFormOutcome>;
  onRemove: () => Promise<void>;
  onSaveNote: (note: string) => Promise<void>;
}) {
  const { today, athlete } = coach;
  const head = planDayHeadline(row);
  const code = catalogCodeFromId(row.catalog_unit_id);
  const race = row.race_id !== null;
  const paces = race ? null : dayPaceText(row.intensity, code, athlete.zones.t10k);
  const hr = row.hr_limit ?? (race ? null : dayHrLimit(code, athlete.zones.hr?.zones, row.intensity));
  const [confirming, setConfirming] = useState(false);
  const removing = useSave();
  const headingId = useId();
  const lock = lockInput(row, executedKm !== null && row.day < today);
  const editable = canEdit && coachEditLock(lock) === null;
  const removeLock = coachRemoveLock(lock);
  const article = useRef<HTMLElement>(null);

  const savedNote = row.coach_note ?? "";
  const [noteOpen, setNoteOpen] = useState(false);
  /** Text typed but not saved; null = none. Lives here, so it survives closing the field and working on other days. */
  const [draft, setDraft] = useState<string | null>(null);
  const [noteSaved, setNoteSaved] = useState(false);
  const noteButton = useRef<HTMLButtonElement>(null);
  const noteId = useId();
  const unsaved = draft !== null && draft.trim() !== savedNote;

  function closeNote(done: boolean) {
    setDraft(null);
    setNoteOpen(false);
    setNoteSaved(done);
    noteButton.current?.focus();
  }

  const showEdit = editable && !editing;
  /** One state per day: a run on a planned or finished day says "Wykonano 10 km" instead of the plan's own status. */
  const ran = executedKm !== null && (row.status === "planned" || row.status === "done");
  const canCopy = canEdit && !race && !editing;

  return (
    <article ref={article} tabIndex={-1} aria-labelledby={headingId} className="flex flex-col gap-1.5">
      {/* From the `wide` breakpoint the actions stand beside the text, so a week of the plan fits on one screen. */}
      <div className="flex flex-col gap-1.5 wide:flex-row wide:items-start wide:justify-between wide:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className={["text-sm", row.day === today ? "font-semibold text-accent" : "text-muted"].join(" ")}>{dayLabel(row.day)}</span>
            {head.catalog ? <Badge size="xs" className="font-semibold">{head.catalog.code}</Badge> : null}
            <h4 id={headingId} className="text-md font-semibold text-ink">
              {head.text}
              {head.km !== null ? ` · ${formatKm(head.km)} km` : ""}
            </h4>
            {ran ? <Badge tone="ok">{t("coachHub.plan.executed", { km: formatKm(executedKm) })}</Badge> : <DayStatusBadge status={row.status} />}
          </div>
          {editing && editable ? (
            <DayForm
              initial={coachWorkoutOf(row)}
              noUnit={code ? undefined : head.text}
              coach={coach}
              row={row}
              currentText={what}
              onCancel={() => {
                onEdit(false);
                article.current?.focus(); // the form is gone: keyboard and screen reader stay at this day
              }}
              onSave={onSaveWorkout}
              onDirty={onDirty}
            />
          ) : (
            <>
              {head.catalog?.name ? <p className="text-sm text-muted">{head.catalog.name}</p> : null}
              {paces || hr ? (
                <p className="font-numeric text-sm text-ink">{[paces, hr ? t("plan.day.hrLimit", { bpm: hr }) : null].filter(Boolean).join(" · ")}</p>
              ) : null}
              <DayOwnText row={row} />
              {row.description && planDayOwnText(row) === null ? (
                <details className="text-sm text-muted">
                  <summary className="w-fit cursor-pointer py-1 font-medium pointer-coarse:py-3">{t("coachHub.plan.description")}</summary>
                  <p className="max-w-prose whitespace-pre-line pt-1">{row.description}</p>
                </details>
              ) : null}
            </>
          )}
          {(executedKm !== null && !ran) || runHref ? (
            <p className="flex flex-wrap items-center gap-x-3 text-sm text-ok">
              {executedKm !== null && !ran ? t("coachHub.plan.executed", { km: formatKm(executedKm) }) : null}
              {runHref ? (
                <Link href={runHref} aria-label={t("coachHub.plan.openRunLabel", { what })} className="inline-flex min-h-9 items-center font-semibold text-ink underline underline-offset-2 pointer-coarse:min-h-11">
                  {t("coachHub.plan.openRun")}
                </Link>
              ) : null}
            </p>
          ) : null}
          {row.athlete_note ? (
            <p className="text-sm text-ink">
              <span className="font-semibold">{t("coachHub.plan.athleteNote")}: </span>
              {row.athlete_note}
            </p>
          ) : null}
          {row.coach_note && !noteOpen ? <CoachNote text={row.coach_note} /> : null}
        </div>
        {showEdit || canNote || canCopy ? (
          <div className="-mx-3 flex flex-wrap items-center wide:mx-0 wide:-mt-1 wide:shrink-0 wide:justify-end">
            {showEdit ? (
              <Button variant="ghost" size="sm" aria-label={t("coachHub.plan.editLabel", { what })} onClick={() => onEdit(true)}>
                {t("coachHub.plan.edit")}
              </Button>
            ) : null}
            {canNote ? (
              <Button
                ref={noteButton}
                variant="ghost"
                size="sm"
                aria-label={t("coachHub.plan.noteOpenLabel", { what })}
                aria-expanded={noteOpen}
                aria-controls={noteOpen ? noteId : undefined}
                onClick={() => {
                  setNoteSaved(false);
                  setNoteOpen((open) => !open);
                }}
              >
                {t("coachHub.plan.noteOpen")}
              </Button>
            ) : null}
            {canCopy ? (
              <Button variant="ghost" size="sm" aria-label={t("coachHub.plan.copyDayLabel", { what })} onClick={onCopy}>
                {t("coachHub.plan.copy")}
              </Button>
            ) : null}
            {showEdit && removeLock === null ? (
              <Button variant="danger" size="sm" aria-label={t("coachHub.plan.removeLabel", { what })} disabled={removing.busy} onClick={() => setConfirming(true)}>
                {t("coachHub.plan.remove")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      {canNote ? (
        <p role="status" className="text-sm text-muted">
          {noteSaved ? t("coachHub.plan.saved") : unsaved && !noteOpen ? t("coachHub.plan.noteDraft") : ""}
        </p>
      ) : null}
      {canNote && noteOpen ? (
        <CoachNoteForm
          id={noteId}
          value={draft ?? savedNote}
          saved={savedNote}
          onChange={setDraft}
          onCancel={() => closeNote(false)}
          onSave={async () => {
            await onSaveNote(draft ?? savedNote);
            closeNote(true);
          }}
        />
      ) : null}
      {showEdit && removeLock === "note" ? <p className="text-sm text-muted">{t("coachHub.plan.removeLock")}</p> : null}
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

/** The open note field; the day owns the text, so closing or opening something else never loses a draft. */
function CoachNoteForm({
  id,
  value,
  saved,
  onChange,
  onCancel,
  onSave,
}: {
  id: string;
  value: string;
  saved: string;
  onChange: (note: string) => void;
  onCancel: () => void;
  onSave: () => Promise<void>;
}) {
  const save = useSave();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const field = form.current?.querySelector("textarea");
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }, []);
  return (
    <form
      ref={form}
      id={id}
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save.run(onSave);
      }}
    >
      <TextAreaField
        label={t("coachHub.plan.coachNoteLabel")}
        value={value}
        rows={2}
        maxLength={COACH_NOTE_MAX_LENGTH}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
      <p id={`${id}-hint`} className="text-sm text-muted">{t("coachHub.plan.coachNoteHint")}</p>
      {save.error ? <p role="alert" className="text-sm text-bad">{t("coachHub.plan.saveError")}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" disabled={value.trim() === saved || save.busy}>
          {t("coachHub.plan.save")}
        </Button>
        <Button size="sm" variant="ghost" disabled={save.busy} onClick={onCancel}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
