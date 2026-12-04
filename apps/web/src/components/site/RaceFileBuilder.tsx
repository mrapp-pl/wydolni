"use client";

import { useEffect, useId, useRef, useState } from "react";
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
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { newRaceFileUrl } from "@/lib/help-paths";

const PRESET_KEY = { 5: "d5", 10: "d10", 21.0975: "d21", 42.195: "d42" } as const;
const CONTROL = "min-h-10 w-full rounded-control border bg-surface px-3 text-md text-ink placeholder:text-muted pointer-coarse:min-h-11 focus-visible:border-accent focus-visible:outline-offset-0";

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  marker?: string;
} & Omit<React.ComponentProps<"input">, "className">;

// Local field: the shared `Field` imports the global dictionary, which would add ~77 KB gzip to this page (#1347).
function TextField({ label, hint, error, marker, ...props }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {marker ? <span className="font-normal text-muted"> ({marker})</span> : null}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={props.required || undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className={`${CONTROL} ${error ? "border-bad" : "border-line-strong"}`}
        {...props}
      />
      {hint ? <p id={hintId} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={errorId} role="alert" className="text-sm text-bad">{error}</p> : null}
    </div>
  );
}

function SelectBox({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${CONTROL} border-line-strong`}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}


/** Form → `content/starty/<id>.json`, validated by the core catalogue validator. Runs fully in the browser. */
export function RaceFileBuilder({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const tp = createScopedTp(messages);
  const [form, setForm] = useState<RaceFormInput>(EMPTY_RACE_FORM);
  const [result, setResult] = useState<RaceFileResult | null>(null);
  const errors = result && !result.ok ? result.errors : {};
  const errorCount = Object.keys(errors).length;
  const ref = useRef<HTMLFormElement>(null);
  const [attempts, setAttempts] = useState(0);
  const attempt = () => setAttempts((n) => n + 1);
  useEffect(() => {
    // Focus the first invalid field only after a submit attempt, not on every edit.
    if (attempts > 0) {
      const el = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"],[data-invalid="true"]');
      el?.scrollIntoView?.({ block: "center" });
      el?.focus({ preventScroll: true });
    }
  }, [attempts]);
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
        <TextField label={t("help.builder.fields.name")} marker={t("common.required")} required value={form.name} error={err("name")} onChange={(e) => set("name", e.target.value)} />
        <TextField label={t("help.builder.fields.city")} marker={t("common.required")} required value={form.city} error={err("city")} onChange={(e) => set("city", e.target.value)} />
        <TextField label={t("help.builder.fields.date")} marker={t("common.required")} required type="date" value={form.date} error={err("date")} onChange={(e) => set("date", e.target.value)} />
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
              {t(`help.builder.presets.${PRESET_KEY[km]}`)}
            </label>
          ))}
          {err("distancesKm") ? (
            <p role="alert" className="text-sm text-bad">
              {err("distancesKm")}
            </p>
          ) : null}
        </fieldset>
        <TextField label={t("help.builder.fields.other")} hint={t("help.builder.fields.otherHint")} inputMode="decimal" value={form.otherDistances} error={err("otherDistances")} onChange={(e) => set("otherDistances", e.target.value)} />
        <TextField label={t("help.builder.fields.source")} marker={t("common.required")} required hint={t("help.builder.fields.sourceHint")} type="url" inputMode="url" value={form.sourceUrl} error={err("sourceUrl")} onChange={(e) => set("sourceUrl", e.target.value)} />

        <fieldset className="flex flex-col gap-4">
          <legend className="text-md font-semibold text-ink">{t("help.builder.optionalTitle")}</legend>
          <TextField label={t("help.builder.fields.regDate")} type="date" value={form.registrationDate} error={err("registrationDate")} onChange={(e) => set("registrationDate", e.target.value)} />
          <TextField label={t("help.builder.fields.regTime")} hint={t("help.builder.fields.regTimeHint")} autoComplete="off" spellCheck={false} placeholder={t("help.builder.fields.regTimeExample")} value={form.registrationTime} error={err("registrationTime")} onChange={(e) => set("registrationTime", e.target.value)} />
          <TextField label={t("help.builder.fields.limit")} autoComplete="off" spellCheck={false} inputMode="numeric" value={form.timeLimitMinutes} error={err("timeLimitMinutes")} onChange={(e) => set("timeLimitMinutes", e.target.value)} />
          <SelectBox
            label={t("help.builder.fields.surface")}
            value={form.surface}
            options={[{ value: "", label: t("help.builder.fields.none") }, ...RACE_SURFACES.map((v) => ({ value: v, label: t(`help.builder.surfaces.${v}`) }))]}
            onChange={(v) => set("surface", v)}
          />
          <SelectBox
            label={t("help.builder.fields.profile")}
            value={form.profile}
            options={[{ value: "", label: t("help.builder.fields.none") }, ...RACE_PROFILES.map((v) => ({ value: v, label: t(`help.builder.profiles.${v}`) }))]}
            onChange={(v) => set("profile", v)}
          />
          <TextField label={t("help.builder.fields.note")} hint={t("help.builder.fields.noteHint")} maxLength={280} value={form.courseNote} error={err("courseNote")} onChange={(e) => set("courseNote", e.target.value)} />
        </fieldset>

        {errorCount > 0 ? <p role="alert" className="text-md font-semibold text-bad">{tp("common.fixFields", errorCount)}</p> : null}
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
            <a href={newRaceFileUrl(result.filename, result.json)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t("help.builder.github")}
              <span className="sr-only"> {t("common.newTab")}</span>
            </a>
          </p>
          <p className="text-sm text-muted">{t("help.builder.githubNote")}</p>
        </section>
      ) : null}
    </div>
  );
}
