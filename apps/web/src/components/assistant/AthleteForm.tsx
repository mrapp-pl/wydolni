"use client";

import { TEXTAREA_CLASS } from "@/components/ui/layout";
import { useId, useState, type FormEvent } from "react";
import { COACH_LIMITS, type AthleteInput, type AthleteSex, type CoachAthlete } from "@wydolni/data/coach";
import { t } from "@wydolni/ui-tokens/i18n";
import { checkNumber, toField, type NumberCheck } from "@/components/nutrition/format";
import { Select } from "@/components/nutrition/ui";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { SectionTitle } from "@/components/ui/SectionTitle";

// Formularz karty podopiecznego (nowa karta i edycja). Zakresy liczb jak w bazie (migracja 20261112190000).

const RANGES = {
  birthYear: [1920, 2100],
  weight: [25, 250],
  height: [120, 230],
  hrmax: [100, 240],
  lthr: [80, 230],
} as const;

const errorText = (check: NumberCheck, [min, max]: readonly [number, number]) =>
  check.error === "range"
    ? t("assistant.coach.form.range", { min, max })
    : check.error === "number"
      ? t("assistant.coach.form.number")
      : undefined;

function TextArea({ label, hint, value, onChange, rows, maxLength }: { label: string; hint: string; value: string; onChange: (value: string) => void; rows: number; maxLength: number }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        maxLength={maxLength}
        aria-describedby={`${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        className={`resize-y ${TEXTAREA_CLASS}`}
      />
      <p id={`${id}-hint`} className="text-sm text-muted">
        {hint}
      </p>
    </div>
  );
}

export function AthleteForm({ athlete, onSave, onCancel }: { athlete?: CoachAthlete; onSave: (input: AthleteInput) => Promise<void>; onCancel: () => void }) {
  const [v, setV] = useState({
    name: athlete?.name ?? "",
    birthYear: toField(athlete?.birth_year, 0),
    sex: (athlete?.sex ?? "") as AthleteSex | "",
    weight: toField(athlete?.weight_kg),
    height: toField(athlete?.height_cm, 0),
    hrmax: toField(athlete?.hrmax, 0),
    lthr: toField(athlete?.lthr, 0),
    goal: athlete?.goal ?? "",
    notes: athlete?.notes ?? "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const birthYear = checkNumber(v.birthYear, ...RANGES.birthYear);
  const weight = checkNumber(v.weight, ...RANGES.weight);
  const height = checkNumber(v.height, ...RANGES.height);
  const hrmax = checkNumber(v.hrmax, ...RANGES.hrmax);
  const lthr = checkNumber(v.lthr, ...RANGES.lthr);
  const whole = (check: NumberCheck) => (check.value === null ? null : Math.round(check.value));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(event.currentTarget as HTMLFormElement);
    if (!v.name.trim() || birthYear.error || weight.error || height.error || hrmax.error || lthr.error) return;
    setSaving(true);
    try {
      await onSave({
        name: v.name,
        birth_year: whole(birthYear),
        sex: v.sex || null,
        weight_kg: weight.value,
        height_cm: whole(height),
        hrmax: whole(hrmax),
        lthr: whole(lthr),
        goal: v.goal,
        notes: v.notes,
      });
    } finally {
      setSaving(false);
    }
  }

  const title = athlete ? t("assistant.coach.form.titleEdit") : t("assistant.coach.form.titleNew");
  return (
    <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4" noValidate aria-label={title}>
      <SectionTitle>{title}</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          className="sm:col-span-2"
          label={t("assistant.coach.form.name")}
          value={v.name}
          maxLength={COACH_LIMITS.name}
          onChange={(event) => setV({ ...v, name: event.target.value })}
          hint={t("assistant.coach.form.nameHint")}
          error={submitted && !v.name.trim() ? t("assistant.coach.form.required") : undefined}
        />
        <Field
          label={t("assistant.coach.form.birthYear")}
          inputMode="numeric"
          numeric
          value={v.birthYear}
          onChange={(event) => setV({ ...v, birthYear: event.target.value })}
          hint={t("common.optional")}
          error={submitted ? errorText(birthYear, RANGES.birthYear) : undefined}
        />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Select label={t("assistant.coach.form.sex")} value={v.sex} onChange={(event) => setV({ ...v, sex: event.target.value as AthleteSex | "" })}>
          <option value="">{t("assistant.coach.form.sexNone")}</option>
          <option value="female">{t("assistant.coach.form.female")}</option>
          <option value="male">{t("assistant.coach.form.male")}</option>
        </Select>
        <Field
          label={t("assistant.coach.form.weight")}
          inputMode="decimal"
          numeric
          value={v.weight}
          onChange={(event) => setV({ ...v, weight: event.target.value })}
          error={submitted ? errorText(weight, RANGES.weight) : undefined}
        />
        <Field
          label={t("assistant.coach.form.height")}
          inputMode="numeric"
          numeric
          value={v.height}
          onChange={(event) => setV({ ...v, height: event.target.value })}
          error={submitted ? errorText(height, RANGES.height) : undefined}
        />
        <Field
          label={t("assistant.coach.form.hrmax")}
          inputMode="numeric"
          numeric
          value={v.hrmax}
          onChange={(event) => setV({ ...v, hrmax: event.target.value })}
          error={submitted ? errorText(hrmax, RANGES.hrmax) : undefined}
        />
        <Field
          label={t("assistant.coach.form.lthr")}
          inputMode="numeric"
          numeric
          value={v.lthr}
          onChange={(event) => setV({ ...v, lthr: event.target.value })}
          error={submitted ? errorText(lthr, RANGES.lthr) : undefined}
        />
      </div>
      <Field
        label={t("assistant.coach.form.goal")}
        value={v.goal}
        maxLength={COACH_LIMITS.goal}
        onChange={(event) => setV({ ...v, goal: event.target.value })}
        hint={t("assistant.coach.form.goalHint")}
      />
      <TextArea
        label={t("assistant.coach.form.notes")}
        hint={t("assistant.coach.form.notesHint")}
        value={v.notes}
        rows={5}
        maxLength={COACH_LIMITS.notes}
        onChange={(notes) => setV({ ...v, notes })}
      />
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={saving}>
          {athlete ? t("assistant.coach.form.save") : t("assistant.coach.form.add")}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {t("assistant.coach.form.cancel")}
        </Button>
      </div>
    </form>
  );
}
