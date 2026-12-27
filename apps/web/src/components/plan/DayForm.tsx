"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { CATALOG, getUnit, UNIT_CATEGORIES, type UnitCategory } from "@wydolni/core/catalog";
import { dayHrLimit, formatKm, isFittedDay, parseWorkKm } from "@wydolni/core/plan-week";
import { COACH_DESCRIPTION_MAX_LENGTH, coachDayError, COACH_PLAN_MAX_DAYS_AHEAD, readWorkoutAmount, sameWorkout, unitForTyped, WORKOUT_FORM_LIMITS, type WorkoutForm } from "@wydolni/core/workout-form";
import { addDays } from "@wydolni/core/calendar";
import { resizedPlanDay, type PlanDayRow, type WorkoutAthlete } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { TextAreaField } from "@/components/journal/controls";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { FilterChip } from "@/components/ui/FilterChip";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import type { Athlete } from "./data";
import { dayLabel, dayPaceText, weekdayShort } from "./format";
import { Segmented, Select } from "./ui";

const CATEGORY_ORDER: UnitCategory[] = ["E", "P", "V", "S", "K", "D", "G"];

/** Pause after which the next key starts a new code. */
const TYPE_AHEAD_MS = 1000;

/** Catalog unit picker; `noUnit` = name of a workout without a catalog unit (e.g. run-walk), kept as the first option; `session` = the chosen
 * unit's session as the plan sized it ("5×1 km" where the catalog says 8×1 km). */
export function UnitSelect({ value, noUnit, session, onChange }: { value: string; noUnit?: string; session?: string; onChange: (code: string) => void }) {
  // The browser's own type-ahead goes to E10 for "E1" when E1 is already chosen, so codes are matched here.
  const typed = useRef({ text: "", at: 0 });
  function onKeyDown(e: KeyboardEvent<HTMLSelectElement>) {
    if (e.key.length !== 1 || !/[a-z0-9]/i.test(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    const now = Date.now();
    const text = (now - typed.current.at < TYPE_AHEAD_MS ? typed.current.text : "") + e.key;
    const code = unitForTyped(text) ?? unitForTyped(e.key);
    typed.current = { text: unitForTyped(text) ? text : e.key, at: now };
    if (!code) return;
    e.preventDefault();
    if (code !== value) onChange(code);
  }
  return (
    <Select label={t("plan.day.unit")} value={value} onKeyDown={onKeyDown} onChange={(e) => onChange(e.target.value)}>
      {noUnit !== undefined ? <option value="">{noUnit}</option> : null}
      {CATEGORY_ORDER.map((cat) => (
        <optgroup key={cat} label={UNIT_CATEGORIES[cat].name}>
          {CATALOG.filter((u) => u.category === cat).map((u) => (
            <option key={u.code} value={u.code}>
              {u.code} — {session && u.code === value ? session : u.name}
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

/** The coach's side of the form: whose paces, and which days of a week are free (offered as one-tap dates). */
export interface CoachForm {
  today: string;
  athlete: Athlete;
  /** the athlete shares zones and results */
  zonesShared: boolean;
  /** Free days, from today on, of the week with this date. */
  freeDays?: (day: string) => string[];
}

/** `changed`: the day was changed by someone else since it was opened; nothing was saved, the form stays open. */
export type DayFormOutcome = "saved" | "changed";

const EMPTY: DayFormValue = { workout: { unit: "E1", kind: "km", amount: "" }, note: "", day: "", description: "" };

/**
 * The one editor of a plan day: catalog unit and distance or time. The athlete adds their own note; a coach (`coach`)
 * sets the date and a description instead and sees the paces of the ATHLETE for the chosen unit. A coach adding
 * sessions types them one after another: focus starts on the unit, Enter saves and asks for the next one (`another`).
 */
export function DayForm({
  initial,
  isNew = false,
  noUnit,
  coach,
  row,
  currentText,
  onSave,
  onCancel,
  onDirty,
}: {
  initial?: Partial<DayFormValue>;
  isNew?: boolean;
  /** Name of the edited workout when it has no catalog unit. */
  noUnit?: string;
  coach?: CoachForm;
  /** The edited or copied day: a session of a level-based plan keeps its structure and paces when only the km change. */
  row?: PlanDayRow;
  /** What the plan holds for this day now — shown after a `changed` outcome. */
  currentText?: string;
  /** `another`: a coach adds one more session after this one. */
  onSave: (value: DayFormValue, another: boolean) => Promise<DayFormOutcome>;
  onCancel: () => void;
  /** Does the form hold something typed and not saved? Lets the screen ask before it opens another one. */
  onDirty?: (dirty: boolean) => void;
}) {
  // The first values stay the reference for "untouched", also when the day behind the form is reloaded.
  const [start] = useState<DayFormValue>({ ...EMPTY, ...initial });
  const [value, setValue] = useState(start);
  const [submitted, setSubmitted] = useState(false);
  const [changed, setChanged] = useState(false);
  const save = useSave();
  const form = useRef<HTMLFormElement>(null);
  // The button that opened the form is gone: move focus here, so keyboard and screen reader do not start from the top.
  const adding = isNew && coach !== undefined;
  useEffect(() => (adding ? form.current?.querySelector("select") : form.current)?.focus(), [adding]);
  const { workout } = value;
  const dirty = !sameWorkout(workout, start.workout) || value.day !== start.day || value.description !== start.description || value.note !== start.note;
  useEffect(() => {
    onDirty?.(dirty);
    return () => onDirty?.(false);
  }, [dirty, onDirty]);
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

  async function submit(another: boolean) {
    setSubmitted(true);
    setChanged(false);
    if (amountBad || dayError) {
      focusInvalidSoon(form.current);
      return;
    }
    await save.run(async () => {
      if ((await onSave({ ...value, note: value.note.trim(), description: value.description.trim() }, another)) === "changed") setChanged(true);
    });
  }

  const dayChips = coach?.freeDays && dayError !== "invalid" ? [...new Set([...coach.freeDays(value.day), value.day])].sort() : [];
  const fitted = row && isFittedDay(row.intensity) && workout.unit === start.workout.unit ? row : null;
  const untouched = sameWorkout(workout, start.workout);
  const resized = fitted && resizedPlanDay(workout, fitted);
  // A coach's own words replace the plan's name, text and paces.
  const ownWords = value.description.trim() !== "";
  // The km (or a time) do not hold the session of the plan: say what will be saved instead and let the person decide.
  const replaced = fitted?.title && !ownWords && !untouched && !resized?.fits && readWorkoutAmount(workout) !== null && Object.keys(parseWorkKm(fitted.intensity)).length > 0;
  const kept = fitted && (untouched || resized?.fits) ? fitted : null;
  const intensity = kept && !ownWords ? kept.intensity : null;
  const paces = coach ? dayPaceText(intensity, workout.unit, coach.athlete.zones.t10k) : null;
  const hr = coach ? dayHrLimit(workout.unit, coach.athlete.zones.hr?.zones, intensity) : null;
  return (
    <form
      ref={form}
      noValidate
      tabIndex={-1}
      aria-label={isNew ? t("plan.day.add") : t("plan.day.edit")}
      className="flex flex-col gap-3 rounded-control border border-line p-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit(adding);
      }}
    >
      {coach ? (
        <div className="flex flex-col gap-2">
          <Field
            label={t("coachHub.plan.form.day")}
            type="date"
            value={value.day}
            min={coach.today}
            max={addDays(coach.today, COACH_PLAN_MAX_DAYS_AHEAD)}
            onChange={(e) => set({ day: e.target.value })}
            error={dayError ? t(`coachHub.plan.form.dayError.${dayError}`) : undefined}
          />
          {dayChips.length > 1 ? (
            <div role="group" aria-label={t("coachHub.plan.form.freeDays")} className="flex flex-wrap gap-1.5">
              {dayChips.map((date) => (
                <FilterChip key={date} pressed={date === value.day} className="px-3" aria-label={dayLabel(date)} onClick={() => set({ day: date })}>
                  {weekdayShort(date)} {Number(date.slice(8))}
                </FilterChip>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <UnitSelect value={workout.unit} noUnit={noUnit} session={(!ownWords && (resized?.fits ? resized.title : kept?.title)) || undefined} onChange={chooseUnit} />
      {coach && (paces || hr) ? (
        <p className="font-numeric text-sm text-ink">
          <span className="font-sans text-muted">{t("coachHub.plan.form.paces")} </span>
          {[paces, hr ? t("plan.day.hrLimit", { bpm: hr }) : null].filter(Boolean).join(" · ")}
        </p>
      ) : coach && workout.unit !== "" && (getUnit(workout.unit)?.paceZones.length ?? 0) > 0 ? (
        <p className="text-sm text-muted">{t(coach.zonesShared ? "coachHub.plan.form.noResult" : "coachHub.plan.form.noZones")}</p>
      ) : null}
      <div className="flex flex-wrap items-start gap-3">
        <Field
          className="min-w-32 flex-1"
          label={t(workout.kind === "km" ? "plan.day.km" : "plan.day.min")}
          inputMode={workout.kind === "km" ? "decimal" : "numeric"}
          numeric
          value={workout.amount}
          onChange={(e) => setWorkout({ amount: e.target.value })}
          error={amountError}
        />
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
      </div>
      {replaced ? (
        <Notice tone="warn">
          <p>
            {t(resized ? "plan.day.fitMin" : "plan.day.fitOther", {
              session: fitted.title!,
              min: resized && !resized.fits ? formatKm(resized.minKm) : "",
              unit: `${workout.unit} — ${getUnit(workout.unit)?.name ?? ""}`,
            })}
          </p>
        </Notice>
      ) : null}
      {coach ? (
        <div className="flex flex-col gap-1">
          <TextAreaField
            label={t("coachHub.plan.form.description")}
            value={value.description}
            rows={4}
            maxLength={COACH_DESCRIPTION_MAX_LENGTH}
            onChange={(e) => set({ description: e.target.value })}
          />
          <p className="text-sm text-muted">{t(workout.unit === "" ? "coachHub.plan.form.descriptionHintNoUnit" : kept ? "coachHub.plan.form.descriptionHintPlan" : "coachHub.plan.form.descriptionHint")}</p>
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
          {t(adding ? "coachHub.plan.form.saveNext" : "plan.day.save")}
        </Button>
        {adding ? (
          <Button type="button" variant="secondary" disabled={save.busy} onClick={() => void submit(false)}>
            {t("coachHub.plan.form.saveClose")}
          </Button>
        ) : null}
        <Button type="button" variant={adding ? "ghost" : "secondary"} onClick={onCancel}>
          {t(adding ? "coachHub.plan.form.close" : "plan.day.cancel")}
        </Button>
      </div>
    </form>
  );
}
