"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { WEIGHT_RANGE_KG, parseWeightSleep, sleepFieldText } from "@wydolni/core/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { InlineError, focusInvalidSoon } from "@/components/ui/FormErrors";
import { useSave } from "@/components/ui/useSave";
import { toField } from "./format";
import type { Repos } from "./model";

/**
 * Weight and sleep of one day in the calendar day sheet. Writes the same `wellness_days` row as the "Waga i regeneracja"
 * card; only a changed field is saved. Rendered only with the health-data consent (the caller checks it).
 */
export function WeightSleepForm({
  repos,
  day,
  body,
  onSaved,
  onCancel,
}: {
  repos: Repos;
  day: string;
  body: { weightKg: number | null; sleepMinutes: number | null };
  /** the day's values after the save, as stored */
  onSaved: (stored: { weightKg: number | null; sleepMinutes: number | null }) => void;
  onCancel: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [initial] = useState(() => ({ weight: toField(body.weightKg, 2), sleep: sleepFieldText(body.sleepMinutes) }));
  const [texts, setTexts] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const saving = useSave();
  const { values, errors } = parseWeightSleep(texts, initial);

  // The form opens on a button press inside the sheet: move the focus to its first field.
  useEffect(() => {
    formRef.current?.querySelector("input")?.focus();
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(formRef.current);
    if (errors.weight || errors.sleep) return;
    if (Object.keys(values).length === 0) return onCancel();
    const stored = { ...body };
    const ok = await saving.run(async () => {
      const row = await repos.wellness.saveDay(day, values);
      stored.weightKg = row.weight_kg;
      stored.sleepMinutes = row.sleep_minutes;
    });
    if (ok) onSaved(stored);
  }

  const set = (key: keyof typeof texts) => (e: { target: { value: string } }) => {
    const value = e.target.value;
    setTexts((v) => ({ ...v, [key]: value }));
  };
  const weightError = errors.weight === "range" ? t("nutrition.errors.range", WEIGHT_RANGE_KG) : errors.weight ? t("nutrition.errors.number") : undefined;

  return (
    <form ref={formRef} onSubmit={(e) => void save(e)} noValidate aria-label={t("nutrition.calendar.day.body")} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label={t("nutrition.wellness.weight")} inputMode="decimal" numeric value={texts.weight} onChange={set("weight")} error={submitted ? weightError : undefined} />
        <Field label={t("nutrition.calendar.day.sleepField")} inputMode="text" numeric enterKeyHint="done" value={texts.sleep} onChange={set("sleep")} error={submitted && errors.sleep ? t("nutrition.errors.sleep") : undefined} />
      </div>
      {body.weightKg !== null || body.sleepMinutes !== null ? <p className="text-sm text-muted">{t("nutrition.calendar.day.hint")}</p> : null}
      {saving.error ? <InlineError>{t("common.saveError")}</InlineError> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" className="min-h-11" disabled={saving.busy}>
          {t("nutrition.calendar.day.save")}
        </Button>
        <Button variant="ghost" size="sm" className="min-h-11" onClick={onCancel}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
  );
}
