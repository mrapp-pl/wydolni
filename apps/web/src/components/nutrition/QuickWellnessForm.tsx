"use client";

import { useEffect, useState, type FormEvent } from "react";
import { QUICK_WELLNESS_RANGE, quickWellnessValues } from "@wydolni/core/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { checkNumber, toField } from "./format";
import type { Repos } from "./model";

type Check = ReturnType<typeof checkNumber>;

function message(check: Check, range: { min: number; max: number }): string | undefined {
  if (check.error === "range") return t("nutrition.errors.range", range);
  if (check.error) return t("nutrition.errors.number");
  return undefined;
}

/** Weight and sleep of one day in the calendar day sheet; writes the same `wellness_days` row as the nutrition screen. */
export function QuickWellnessForm({ repos, day, onSaved }: { repos: Repos; day: string; onSaved: () => void }) {
  const [weight, setWeight] = useState("");
  const [sleep, setSleep] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void repos.wellness.getDay(day).then((row) => {
      if (cancelled) return;
      setWeight(toField(row?.weight_kg));
      setSleep(toField(row?.sleep_minutes === null || row?.sleep_minutes === undefined ? null : row.sleep_minutes / 60, 2));
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, day]);

  const w = checkNumber(weight, QUICK_WELLNESS_RANGE.weightKg.min, QUICK_WELLNESS_RANGE.weightKg.max);
  const s = checkNumber(sleep, QUICK_WELLNESS_RANGE.sleepHours.min, QUICK_WELLNESS_RANGE.sleepHours.max);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setSaved(false);
    if (w.error || s.error) return;
    await repos.wellness.saveDay(day, quickWellnessValues({ weightKg: w.value, sleepHours: s.value }));
    setSubmitted(false);
    setSaved(true);
    onSaved();
  }

  if (!loaded) return null;
  return (
    <form onSubmit={(e) => void save(e)} noValidate className="flex flex-col gap-3 border-t border-line pt-3" aria-label={t("nutrition.calendar.quick.title")}>
      <h3 className="text-md font-semibold text-ink">{t("nutrition.calendar.quick.title")}</h3>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label={t("nutrition.calendar.quick.weight")} inputMode="decimal" numeric value={weight} onChange={(e) => { setWeight(e.target.value); setSaved(false); }} error={submitted ? message(w, QUICK_WELLNESS_RANGE.weightKg) : undefined} />
        <Field label={t("nutrition.calendar.quick.sleep")} inputMode="decimal" numeric value={sleep} onChange={(e) => { setSleep(e.target.value); setSaved(false); }} error={submitted ? message(s, QUICK_WELLNESS_RANGE.sleepHours) : undefined} />
      </div>
      <p className="text-sm text-muted">{t("nutrition.calendar.quick.hint")}</p>
      <div className="flex items-center gap-3">
        <Button type="submit" variant="secondary" size="sm">
          {t("nutrition.calendar.quick.save")}
        </Button>
        {saved ? (
          <span role="status" className="text-sm text-ok">
            {t("nutrition.calendar.quick.saved")}
          </span>
        ) : null}
      </div>
    </form>
  );
}
