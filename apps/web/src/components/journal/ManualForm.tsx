"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { parseDecimal, parseManualDuration, parseWholeNumber } from "@wydolni/core/activity-format";
import { todayLocal } from "@wydolni/core/calendar";
import { isFormDirty } from "@wydolni/core/form-dirty";
import { isRunLike, startIsLater, warsawDateTimeToIso, warsawLocalDate, warsawLocalTime, type ActivitySport } from "@wydolni/core/activity-model";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import type { PlanLinks } from "@wydolni/data/plan-link";
import { suggestShoeId } from "@wydolni/data/shoes";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { ErrorSummary, useFocusFirstError } from "@/components/ui/FormErrors";
import { CatalogUnitOptions, SelectField, ShoeSelect, TextAreaField } from "./controls";
import { sportLabel } from "./format";
import { RpePicker } from "./RpePicker";
import { useJournalShoes } from "./useJournal";

const SPORTS: ActivitySport[] = ["run", "trail_run", "treadmill", "walk", "hike", "ride", "swim", "strength", "other"];

type Errors = Partial<Record<"date" | "time" | "distance" | "duration" | "hr" | "rpe", string>>;

export function ManualForm({
  repo,
  links,
  day = null,
  onSaved,
  onCancel,
}: {
  repo: ActivitiesRepo;
  links?: Pick<PlanLinks, "afterSave">;
  /** date to start with; today when omitted */
  day?: string | null;
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const now = new Date().toISOString();
  const headingRef = useRef<HTMLHeadingElement>(null);
  // Formularz otwiera się po kliknięciu — przenieś fokus na jego nagłówek (czytnik i klawiatura).
  useEffect(() => {
    headingRef.current?.focus();
  }, []);
  const [initialValues] = useState(() => ({
    date: day ?? warsawLocalDate(now),
    time: warsawLocalTime(now),
    sport: "run" as ActivitySport,
    title: "",
    distance: "",
    duration: "",
    hr: "",
    rpe: "",
    unit: "",
    notes: "",
  }));
  const [values, setValues] = useState(initialValues);
  const dirty = isFormDirty(initialValues, values);
  // Zamknięcie karty albo odświeżenie z wpisanymi danymi pyta o potwierdzenie; po zapisie formularz znika, więc strażnik też.
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const cancel = () => (dirty ? setConfirmingDiscard(true) : onCancel());
  const { shoes, history } = useJournalShoes(repo);
  // Para podpowiadana wg sportu i jednostki, dopóki biegacz sam jej nie wybierze.
  const [pickedShoe, setPickedShoe] = useState<{ id: string | null } | null>(null);
  // Catalogue units and shoes belong to runs, walks and hikes; a ride must not add its kilometres to a pair of shoes.
  const onFoot = isRunLike(values.sport);
  const shoeId = !onFoot
    ? null
    : pickedShoe
    ? pickedShoe.id
    : shoes
      ? suggestShoeId(shoes, history, { sport: values.sport, catalog_unit_code: values.unit || null })
      : null;
  const [errors, setErrors] = useState<Errors>({});
  const errorCount = Object.keys(errors).length;
  const { ref: formRef, attempt } = useFocusFirstError(errorCount);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [showMore, setShowMore] = useState(false);
  // Wartość czytamy od razu — w funkcji aktualizującej stan zdarzenie już nie ma currentTarget.
  const set = (key: keyof typeof values) => (event: { currentTarget: { value: string } }) => {
    const value = event.currentTarget.value;
    setValues((v) => ({ ...v, [key]: value }));
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    const startedAt = warsawDateTimeToIso(values.date, values.time || "12:00");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(values.date)) next.date = t("journal.manual.errors.date");
    else if (values.date > todayLocal()) next.date = t("journal.manual.errors.future");
    else if (!startedAt) next.time = t("journal.manual.errors.time");
    const km = values.distance.trim() ? parseDecimal(values.distance) : null;
    if (values.distance.trim() && (km === null || km <= 0 || km > 1000)) next.distance = t("journal.manual.errors.distance");
    const parsed = values.duration.trim() ? parseManualDuration(values.duration) : null;
    const seconds = parsed && "seconds" in parsed ? parsed.seconds : null;
    if (parsed && "error" in parsed) {
      next.duration = t(parsed.error === "tooLong" ? "journal.manual.errors.durationMax" : "journal.manual.errors.duration");
    }
    if (!values.distance.trim() && !values.duration.trim()) next.distance = t("journal.manual.errors.required");
    const hr = values.hr.trim() ? parseWholeNumber(values.hr) : undefined;
    if (hr !== undefined && (hr === null || hr < 30 || hr > 230)) next.hr = t("journal.manual.errors.hr");
    const rpe = values.rpe.trim() ? parseWholeNumber(values.rpe) : undefined;
    if (rpe !== undefined && (rpe === null || rpe < 1 || rpe > 10)) next.rpe = t("journal.manual.errors.rpe");
    setErrors(next);
    // Błąd w polu ukrytym pod „Więcej szczegółów” — rozwiń, żeby było go widać.
    if (next.hr || next.rpe) setShowMore(true);
    if (Object.keys(next).length || !startedAt) {
      attempt();
      return;
    }

    setSaving(true);
    setSaveError(false);
    let row;
    try {
      row = await repo.addManual({
        started_at: startedAt,
        local_date: values.date,
        sport: values.sport,
        title: values.title.trim() || null,
        distance_m: km === null ? null : Math.round(km * 10_000) / 10,
        duration_s: seconds === null ? null : Math.round(seconds),
        avg_hr: hr ?? null,
        rpe: rpe ?? null,
        notes: values.notes.trim() || null,
        catalog_unit_code: onFoot ? values.unit || null : null,
        shoe_id: shoeId,
      });
      // The workout is saved; a plan that could not be read or written is no reason to ask for the entry again.
      await links?.afterSave(row).catch(() => undefined);
    } catch {
      // Wpisane wartości zostają w formularzu — biegacz może spróbować ponownie.
      setSaveError(true);
      return;
    } finally {
      setSaving(false);
    }
    onSaved(row.id);
  }

  return (
    <Card>
      <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <h2 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-ink focus:outline-none">
          {t("journal.manual.title")}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("journal.manual.date")} type="date" value={values.date} onChange={set("date")} error={errors.date} numeric />
          <Field label={t("journal.manual.time")} type="time" value={values.time} onChange={set("time")} error={errors.time} hint={startIsLater(values.date, values.time) ? t("journal.manual.futureTime") : undefined} numeric />
          <SelectField label={t("journal.manual.sport")} value={values.sport} onChange={set("sport")}>
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {sportLabel(s)}
              </option>
            ))}
          </SelectField>
          <Field
            label={t("journal.manual.distance")}
            hint={t("journal.manual.distanceHint")}
            inputMode="decimal"
            value={values.distance}
            onChange={set("distance")}
            error={errors.distance}
            numeric
          />
          <Field
            label={t("journal.manual.duration")}
            hint={t("journal.manual.durationHint")}
            inputMode="text"
            enterKeyHint="done"
            value={values.duration}
            onChange={set("duration")}
            error={errors.duration}
            numeric
          />
        </div>
        <div className="flex flex-col gap-4">
          <Button variant="secondary" aria-expanded={showMore} aria-controls="manual-more" onClick={() => setShowMore((v) => !v)} className="self-start">
            {showMore ? t("journal.manual.moreClose") : t("journal.manual.moreOpen")}
          </Button>
          {!showMore ? <p className="-mt-2 text-sm text-muted">{t("journal.manual.moreHint")}</p> : null}
          <div id="manual-more" className={showMore ? "grid gap-4 sm:grid-cols-2" : "hidden"}>
          <Field
            label={t("journal.manual.name")} marker="optional"
            placeholder={t("journal.manual.namePlaceholder")}
            value={values.title}
            onChange={set("title")}
            maxLength={120}
          />
            <Field label={t("journal.manual.avgHr")} marker="optional" inputMode="numeric" value={values.hr} onChange={set("hr")} error={errors.hr} numeric />
            <div className="sm:col-span-2">
              <RpePicker
                value={values.rpe ? Number(values.rpe) : null}
                onChange={(v) => setValues((s) => ({ ...s, rpe: v === null ? "" : String(v) }))}
              />
            </div>
            {onFoot ? (
              <SelectField label={t("journal.manual.unitLabel")} value={values.unit} onChange={set("unit")} className="sm:col-span-2">
                <CatalogUnitOptions />
              </SelectField>
            ) : null}
            {shoes && onFoot ? (
              <ShoeSelect shoes={shoes} value={shoeId} onChange={(id) => setPickedShoe({ id })} hint className="sm:col-span-2" />
            ) : null}
            <TextAreaField label={t("journal.manual.notes")} value={values.notes} onChange={set("notes")} className="sm:col-span-2" maxLength={2000} />
          </div>
        </div>
        {saveError ? (
          <p role="alert" className="text-md text-bad">
            {t("journal.manual.saveError")}
          </p>
        ) : null}
        <ErrorSummary count={errorCount} />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>
            {t("journal.manual.save")}
          </Button>
          <Button variant="secondary" onClick={cancel}>
            {t("journal.manual.cancel")}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirmingDiscard}
        message={t("journal.manual.discardConfirm")}
        confirmLabel={t("journal.manual.discardAction")}
        onCancel={() => setConfirmingDiscard(false)}
        onConfirm={onCancel}
      />
    </Card>
  );
}
