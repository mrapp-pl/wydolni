"use client";

import { useState } from "react";
import { isIsoDate } from "@wydolni/core/calendar";
import type { StoredPaceZones, ZonesRow } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { dayMonth } from "./format";
import { checkLabForm, hasLabData, type LabForm, labFormZones, reportFieldError } from "./lab-form";
import { ZonesTable } from "./ZonesTable";

const ERROR_KEY = {
  hr: "plan.profile.hrError",
  labOrder: "plan.profile.labError",
  pace: "plan.profile.lt2PaceError",
  date: "plan.profile.validFromError",
} as const;

/**
 * Heart-rate and lab fields: HRmax, LTHR, valid-from date, LT1/LT2, LT2 pace and the five zones copied from a report.
 * Presentational: holds no data and saves nothing. The caller keeps the `LabForm`, builds the version with
 * `labFormToZonesInput` and saves it for whoever is edited.
 */
export function LabFields({
  form,
  onChange,
  current,
  submitted,
  hints,
}: {
  form: LabForm;
  onChange: (form: LabForm) => void;
  /** version valid today — only to warn that an earlier date will not replace it */
  current: Pick<ZonesRow, "valid_from"> | null;
  /** true after a save attempt: show missing fields too */
  submitted: boolean;
  /** hint texts for HRmax and LTHR; the default ones speak to the runner */
  hints?: { hrmax?: string; lthr?: string };
}) {
  const [open, setOpen] = useState(() => hasLabData(form));
  const check = checkLabForm(form);
  const { errors } = check;
  const field = (key: "hrmax" | "lthr" | "lt1" | "lt2" | "lt2Pace" | "validFrom") => {
    const code = errors[key];
    // Tempo w trakcie pisania („4:”) nie jest jeszcze błędem.
    const shown = code && (code !== "pace" || submitted);
    return {
      value: form[key],
      onChange: (e: { target: { value: string } }) => onChange({ ...form, [key]: e.target.value }),
      error: shown ? t(ERROR_KEY[code]) : undefined,
    };
  };
  const labInvalid = Boolean(errors.lt1 || errors.lt2) || (submitted && Boolean(errors.lt2Pace || check.report.kind === "error"));

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("plan.profile.hrmax")} hint={hints?.hrmax ?? t("plan.profile.hrmaxHint")} inputMode="numeric" numeric {...field("hrmax")} />
        <Field label={t("plan.profile.lthr")} hint={hints?.lthr ?? t("plan.profile.lthrHint")} inputMode="numeric" numeric {...field("lthr")} />
        <Field label={t("plan.profile.validFrom")} hint={open ? t("plan.profile.validFromLabHint") : undefined} type="date" {...field("validFrom")} />
      </div>
      {current && isIsoDate(form.validFrom) && form.validFrom < current.valid_from ? (
        <Notice tone="warn">
          {t("plan.profile.validFromOlder", { date: `${dayMonth(current.valid_from)} ${current.valid_from.slice(0, 4)}` })}
        </Notice>
      ) : null}
      <details className="rounded-control border border-line px-4 py-2" open={open || labInvalid} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="min-h-10 pointer-coarse:min-h-11 cursor-pointer content-center text-md font-medium text-ink">{t("plan.profile.labResults")}</summary>
        <div className="grid gap-4 pt-2 pb-4 sm:grid-cols-3">
          <Field label={t("plan.profile.lt1")} inputMode="numeric" numeric {...field("lt1")} />
          <Field label={t("plan.profile.lt2")} inputMode="numeric" numeric {...field("lt2")} />
          <Field label={t("plan.profile.lt2Pace")} hint={t("plan.profile.lt2PaceHint")} numeric {...field("lt2Pace")} />
        </div>
        <fieldset className="flex flex-col gap-3 border-t border-line pt-4 pb-2">
          <legend className="sr-only">{t("plan.profile.report.title")}</legend>
          <p aria-hidden="true" className="text-md font-medium text-ink">
            {t("plan.profile.report.title")}
          </p>
          <p className="max-w-prose text-sm text-muted">{t("plan.profile.report.lead")}</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {form.report.map((value, i) => {
              const code = reportFieldError(form, check, i, submitted);
              return (
                <Field
                  key={i}
                  label={t(`plan.profile.report.field${i}` as MessageKey)}
                  inputMode="numeric"
                  numeric
                  value={value}
                  onChange={(e) => onChange({ ...form, report: form.report.map((v, k) => (k === i ? e.target.value : v)) })}
                  error={code ? t(`plan.profile.report.${code}` as MessageKey) : undefined}
                />
              );
            })}
          </div>
        </fieldset>
      </details>
    </>
  );
}

/** Live preview of the zones this form would save. */
export function LabPreview({ form, pace, noPaces }: { form: LabForm; pace: StoredPaceZones; noPaces?: string }) {
  return (
    <>
      <h3 className="text-md font-semibold text-ink">{t("plan.profile.preview")}</h3>
      {checkLabForm(form).report.kind === "error" ? <p className="max-w-prose text-sm text-muted">{t("plan.profile.report.incomplete")}</p> : null}
      <ZonesTable zones={labFormZones(form, pace)} noPaces={noPaces} />
    </>
  );
}
