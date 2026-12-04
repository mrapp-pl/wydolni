"use client";

import { useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import {
  buildRaceFile,
  EMPTY_RACE_FORM,
  RACE_FORM_PRESET_DISTANCES,
  RACE_PROFILES,
  RACE_SURFACES,
  type RaceFileResult,
  type RaceFormField,
  type RaceFormInput,
} from "@wydolni/core/race-file-builder";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Field } from "@/components/ui/Field";
import { ErrorSummary, useFocusFirstError } from "@/components/ui/FormErrors";
import { SelectField } from "@/components/calc/fields-base";
import { newRaceFileUrl } from "@/lib/help-paths";

const PRESET_LABEL: Record<(typeof RACE_FORM_PRESET_DISTANCES)[number], string> = {
  5: t("help.builder.presets.d5"),
  10: t("help.builder.presets.d10"),
  21.0975: t("help.builder.presets.d21"),
  42.195: t("help.builder.presets.d42"),
};

/** Form → `content/starty/<id>.json`, validated by the core catalogue validator. Runs fully in the browser. */
export function RaceFileBuilder() {
  const [form, setForm] = useState<RaceFormInput>(EMPTY_RACE_FORM);
  const [result, setResult] = useState<RaceFileResult | null>(null);
  const errors = result && !result.ok ? result.errors : {};
  const errorCount = Object.keys(errors).length;
  const { ref, attempt } = useFocusFirstError<HTMLFormElement>(errorCount);
  const downloadRef = useRef<HTMLAnchorElement>(null);

  const set = <K extends keyof RaceFormInput>(key: K, value: RaceFormInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };
  const err = (f: RaceFormField) => (errors as Partial<Record<RaceFormField, string>>)[f];
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = buildRaceFile(form, todayLocal());
    setResult(r);
    if (!r.ok) attempt();
  };
  const download = (r: { filename: string; json: string }) => {
    const url = URL.createObjectURL(new Blob([r.json], { type: "application/json" }));
    const a = downloadRef.current;
    if (a) {
      a.href = url;
      a.download = r.filename;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex max-w-prose flex-col gap-6">
      <form ref={ref} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label={t("help.builder.fields.name")} marker="required" value={form.name} error={err("name")} onChange={(e) => set("name", e.target.value)} />
        <Field label={t("help.builder.fields.city")} marker="required" value={form.city} error={err("city")} onChange={(e) => set("city", e.target.value)} />
        <Field label={t("help.builder.fields.date")} marker="required" type="date" value={form.date} error={err("date")} onChange={(e) => set("date", e.target.value)} />
        <fieldset
          className="flex flex-col gap-2"
          data-invalid={err("distancesKm") ? "true" : undefined}
          tabIndex={err("distancesKm") ? -1 : undefined}
        >
          <legend className="text-sm font-medium text-ink">{t("help.builder.fields.distances")}</legend>
          {RACE_FORM_PRESET_DISTANCES.map((km) => (
            <label key={km} className="flex min-h-11 items-center gap-2 text-md text-ink">
              <input
                type="checkbox"
                className="size-5"
                checked={form.presetDistances.includes(km)}
                onChange={(e) => set("presetDistances", e.target.checked ? [...form.presetDistances, km] : form.presetDistances.filter((d) => d !== km))}
              />
              {PRESET_LABEL[km]}
            </label>
          ))}
          {err("distancesKm") ? (
            <p role="alert" className="text-sm text-bad">
              {err("distancesKm")}
            </p>
          ) : null}
        </fieldset>
        <Field label={t("help.builder.fields.other")} hint={t("help.builder.fields.otherHint")} inputMode="decimal" value={form.otherDistances} error={err("otherDistances")} onChange={(e) => set("otherDistances", e.target.value)} />
        <Field label={t("help.builder.fields.source")} marker="required" hint={t("help.builder.fields.sourceHint")} type="url" inputMode="url" value={form.sourceUrl} error={err("sourceUrl")} onChange={(e) => set("sourceUrl", e.target.value)} />

        <fieldset className="flex flex-col gap-4">
          <legend className="text-md font-semibold text-ink">{t("help.builder.optionalTitle")}</legend>
          <Field label={t("help.builder.fields.regDate")} type="date" value={form.registrationDate} error={err("registrationDate")} onChange={(e) => set("registrationDate", e.target.value)} />
          <Field label={t("help.builder.fields.regTime")} hint={t("help.builder.fields.regTimeHint")} numeric placeholder={t("help.builder.fields.regTimeExample")} value={form.registrationTime} error={err("registrationTime")} onChange={(e) => set("registrationTime", e.target.value)} />
          <Field label={t("help.builder.fields.limit")} numeric inputMode="numeric" value={form.timeLimitMinutes} error={err("timeLimitMinutes")} onChange={(e) => set("timeLimitMinutes", e.target.value)} />
          <SelectField
            label={t("help.builder.fields.surface")}
            value={form.surface}
            options={[{ value: "", label: t("help.builder.fields.none") }, ...RACE_SURFACES.map((v) => ({ value: v, label: t(`help.builder.surfaces.${v}`) }))]}
            onChange={(v) => set("surface", v)}
          />
          <SelectField
            label={t("help.builder.fields.profile")}
            value={form.profile}
            options={[{ value: "", label: t("help.builder.fields.none") }, ...RACE_PROFILES.map((v) => ({ value: v, label: t(`help.builder.profiles.${v}`) }))]}
            onChange={(v) => set("profile", v)}
          />
          <Field label={t("help.builder.fields.note")} hint={t("help.builder.fields.noteHint")} maxLength={280} value={form.courseNote} error={err("courseNote")} onChange={(e) => set("courseNote", e.target.value)} />
        </fieldset>

        <ErrorSummary count={errorCount} />
        <div>
          <Button type="submit">{t("help.builder.submit")}</Button>
        </div>
      </form>

      {result?.ok ? (
        <section aria-labelledby="builder-result" className="flex flex-col gap-3">
          <h2 id="builder-result" className="text-lg font-semibold text-ink">
            {t("help.builder.resultTitle")}
          </h2>
          <p className="text-md text-ink">{t("help.builder.resultFile", { file: result.filename })}</p>
          <CodeBlock label={t("help.builder.codeLabel")}>{result.json}</CodeBlock>
          <div className="flex flex-wrap items-center gap-3">
            <CopyCodeButton code={result.json} label={t("help.builder.copy")} copied={t("help.builder.copied")} failed={t("help.builder.copyFailed")} />
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => download(result)}>
              {t("help.builder.download")}
            </Button>
            <a ref={downloadRef} className="hidden" aria-hidden="true" tabIndex={-1} />
          </div>
          <p className="text-md text-ink">
            <ExternalLink href={newRaceFileUrl(result.filename, result.json)} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t("help.builder.github")}
            </ExternalLink>
          </p>
          <p className="text-sm text-muted">{t("help.builder.githubNote")}</p>
        </section>
      ) : null}
    </div>
  );
}
