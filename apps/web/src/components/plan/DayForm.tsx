"use client";

import { useEffect, useRef, useState } from "react";
import { CATALOG, getUnit, UNIT_CATEGORIES, type UnitCategory } from "@wydolni/core/catalog";
import { dayHrLimit } from "@wydolni/core/plan-week";
import { COACH_DESCRIPTION_MAX_LENGTH, coachDayError, COACH_PLAN_MAX_DAYS_AHEAD, readWorkoutAmount, sameWorkout, WORKOUT_FORM_LIMITS, type WorkoutForm } from "@wydolni/core/workout-form";
import { addDays } from "@wydolni/core/calendar";
import type { WorkoutAthlete } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextAreaField } from "@/components/journal/controls";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import type { Athlete } from "./data";
import { unitPaceText } from "./format";
import { Segmented, Select } from "./ui";

const CATEGORY_ORDER: UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

/** Catalog unit picker; `noUnit` = name of a workout without a catalog unit (e.g. run-walk), kept as the first option. */
export function UnitSelect({ value, noUnit, onChange }: { value: string; noUnit?: string; onChange: (code: string) => void }) {
  return (
    <Select label={t("plan.day.unit")} value={value} onChange={(e) => onChange(e.target.value)}>
      {noUnit !== undefined ? <option value="">{noUnit}</option> : null}
      {CATEGORY_ORDER.map((cat) => (
        <optgroup key={cat} label={UNIT_CATEGORIES[cat].name}>
          {CATALOG.filter((u) => u.category === cat).map((u) => (
            <option key={u.code} value={u.code}>
              {u.code} — {u.name}
            </option>
          ))}
        </optgroup>
      ))}
    </Select>
  );
}

/** What core counts a workout from; `Athlete` comes from the plan's owner, never from the signed-in coach. */
export const workoutAthlete = (athlete: Athlete): WorkoutAthlete => ({
  level: athlete.level,
  t10k: athlete.zones.t10k,
  hrZones: athlete.zones.hr?.zones ?? null,
});

export interface DayFormValue {
  workout: WorkoutForm;
  /** The athlete's own note (athlete variant). */
  note: string;
  /** Date and own description (coach variant). */
  day: string;
  description: string;
}

/** `changed`: the day was changed by someone else since it was opened; nothing was saved, the form stays open. */
export type DayFormOutcome = "saved" | "changed";

const EMPTY: DayFormValue = { workout: { unit: "E1", kind: "km", amount: "" }, note: "", day: "", description: "" };

/**
 * The one editor of a plan day: catalog unit and distance or time. The athlete adds their own note; a coach (`coach`)
 * sets the date and a description instead and sees the paces of the ATHLETE for the chosen unit.
 */
export function DayForm({
  initial,
  isNew = false,
  noUnit,
  coach,
  currentText,
  onSave,
  onCancel,
}: {
  initial?: Partial<DayFormValue>;
  isNew?: boolean;
  /** Name of the edited workout when it has no catalog unit. */
  noUnit?: string;
  coach?: { today: string; athlete: Athlete; /** the athlete shares zones and results */ zonesShared: boolean };
  /** What the plan holds for this day now — shown after a `changed` outcome. */
  currentText?: string;
  onSave: (value: DayFormValue) => Promise<DayFormOutcome>;
  onCancel: () => void;
}) {
  // The first values stay the reference for "untouched", also when the day behind the form is reloaded.
  const [start] = useState<DayFormValue>({ ...EMPTY, ...initial });
  const [value, setValue] = useState(start);
  const [submitted, setSubmitted] = useState(false);
  const [changed, setChanged] = useState(false);
  const save = useSave();
  const form = useRef<HTMLFormElement>(null);
  // The button that opened the form is gone: move focus here, so keyboard and screen reader do not start from the top.
  useEffect(() => form.current?.focus(), []);
  const { workout } = value;
  const set = (patch: Partial<DayFormValue>) => setValue((v) => ({ ...v, ...patch }));
  const setWorkout = (patch: Partial<WorkoutForm>) => setValue((v) => ({ ...v, workout: { ...v.workout, ...patch } }));

  const amountBad = (isNew || !sameWorkout(workout, start.workout)) && readWorkoutAmount(workout) === null;
  const amountError =
    amountBad && (submitted || workout.amount !== "")
      ? workout.kind === "km"
        ? t("plan.day.kmError")
        : t("plan.day.minError", { max: WORKOUT_FORM_LIMITS.min })
      : undefined;
  const dayError = coach ? coachDayError(value.day, coach.today, isNew ? undefined : start.day) : null;

  function chooseUnit(unit: string) {
    // An untouched description belongs to the previous unit: with a new unit the catalog's own text applies.
    const untouched = value.description === start.description || value.description === "";
    setValue((v) => ({ ...v, workout: { ...v.workout, unit }, description: untouched ? (unit === start.workout.unit ? start.description : "") : v.description }));
  }

  async function submit() {
    setSubmitted(true);
    setChanged(false);
    if (amountBad || dayError) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    await save.run(async () => {
      if ((await onSave({ ...value, note: value.note.trim(), description: value.description.trim() })) === "changed") setChanged(true);
    });
  }

  const paces = coach ? unitPaceText(workout.unit, coach.athlete.zones.t10k) : null;
  const hr = coach ? dayHrLimit(workout.unit, coach.athlete.zones.hr?.zones) : null;
  return (
    <form
      ref={form}
      noValidate
      tabIndex={-1}
      aria-label={isNew ? t("plan.day.add") : t("plan.day.edit")}
      className="flex flex-col gap-3 rounded-control border border-line p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {coach ? (
        <Field
          label={t("coachHub.plan.form.day")}
          type="date"
          value={value.day}
          min={coach.today}
          max={addDays(coach.today, COACH_PLAN_MAX_DAYS_AHEAD)}
          onChange={(e) => set({ day: e.target.value })}
          error={dayError ? t(`coachHub.plan.form.dayError.${dayError}`) : undefined}
        />
      ) : null}
      <UnitSelect value={workout.unit} noUnit={noUnit} onChange={chooseUnit} />
      {coach && (paces || hr) ? (
        <p className="font-numeric text-sm text-ink">
          <span className="font-sans text-muted">{t("coachHub.plan.form.paces")} </span>
          {[paces, hr ? t("plan.day.hrLimit", { bpm: hr }) : null].filter(Boolean).join(" · ")}
        </p>
      ) : coach && workout.unit !== "" && (getUnit(workout.unit)?.paceZones.length ?? 0) > 0 ? (
        <p className="text-sm text-muted">{t(coach.zonesShared ? "coachHub.plan.form.noResult" : "coachHub.plan.form.noZones")}</p>
      ) : null}
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-ink">{t("plan.day.amountKind")}</span>
          <Segmented
            label={t("plan.day.amountKind")}
            value={workout.kind}
            options={[
              { value: "km", label: t("plan.day.kindKm") },
              { value: "min", label: t("plan.day.kindMin") },
            ]}
            onChange={(kind) => setWorkout({ kind, amount: kind === start.workout.kind ? start.workout.amount : "" })}
          />
        </div>
        <Field
          className="min-w-32 flex-1"
          label={t(workout.kind === "km" ? "plan.day.km" : "plan.day.min")}
          inputMode={workout.kind === "km" ? "decimal" : "numeric"}
          numeric
          value={workout.amount}
          onChange={(e) => setWorkout({ amount: e.target.value })}
          error={amountError}
        />
      </div>
      {coach ? (
        <div className="flex flex-col gap-1">
          <TextAreaField
            label={t("coachHub.plan.form.description")}
            value={value.description}
            rows={4}
            maxLength={COACH_DESCRIPTION_MAX_LENGTH}
            onChange={(e) => set({ description: e.target.value })}
          />
          <p className="text-sm text-muted">{t(workout.unit === "" ? "coachHub.plan.form.descriptionHintNoUnit" : "coachHub.plan.form.descriptionHint")}</p>
        </div>
      ) : (
        <Field label={t("plan.day.note")} value={value.note} onChange={(e) => set({ note: e.target.value })} />
      )}
      {changed ? (
        <Notice tone="warn">
          <p>{t(coach ? "coachHub.plan.form.changed" : "plan.day.changedMeanwhile", { now: currentText ?? "" })}</p>
        </Notice>
      ) : null}
      {save.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("plan.day.changeError")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={save.busy}>
          {t("plan.day.save")}
        </Button>
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("plan.day.cancel")}
        </Button>
      </div>
    </form>
  );
}
