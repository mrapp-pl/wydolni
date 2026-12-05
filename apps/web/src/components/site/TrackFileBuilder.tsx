"use client";

import { useEffect, useId, useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import {
  buildTrackFile,
  TRACK_ACCESS,
  TRACK_LAP_LENGTHS_M,
  TRACK_SURFACES,
  EMPTY_TRACK_FORM,
  type TrackFileResult,
  type TrackFormField,
  type TrackFormInput,
} from "@wydolni/core/track-file-builder";
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { newTrackFileUrl } from "@/lib/help-paths";
import { CONTROL, TextField } from "./builder-fields";

function SelectField({ label, marker, choose, value, error, options, onChange }: { label: string; marker: string; choose: string; value: string; error?: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label} <span className="font-normal text-muted">({marker})</span>
      </label>
      <select id={id} required aria-required="true" aria-invalid={error ? true : undefined} value={value} onChange={(e) => onChange(e.target.value)} className={`${CONTROL} ${error ? "border-bad" : "border-line-strong"}`}>
        <option value="">{choose}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error ? <p role="alert" className="text-sm text-bad">{error}</p> : null}
    </div>
  );
}

/** Form → `content/bieznie/<city>/<id>.json`, validated by the core track validator. Runs fully in the browser. */
export function TrackFileBuilder({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages) as unknown as (key: string, params?: Record<string, string | number>) => string; // `help.trackBuilder.*` live outside the global dictionary (bundle budget)
  const tp = createScopedTp(messages);
  const [form, setForm] = useState<TrackFormInput>(EMPTY_TRACK_FORM);
  const [result, setResult] = useState<TrackFileResult | null>(null);
  const errors: Partial<Record<TrackFormField, string>> = result && !result.ok ? result.errors : {};
  const errorCount = Object.keys(errors).length;
  const ref = useRef<HTMLFormElement>(null);
  const [attempts, setAttempts] = useState(0);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // Focus the first invalid field only after a submit attempt, not on every edit.
    if (attempts > 0) {
      const el = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      el?.scrollIntoView?.({ block: "center" });
      el?.focus({ preventScroll: true });
    }
  }, [attempts]);

  const set = <K extends keyof TrackFormInput>(key: K, value: TrackFormInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = buildTrackFile(form, todayLocal());
    setResult(r);
    if (!r.ok) setAttempts((n) => n + 1);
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

  const T = "help.trackBuilder";
  const req = t("common.required");
  const choose = t(`${T}.fields.choose`);
  return (
    <div className="flex max-w-prose flex-col gap-6">
      <form ref={ref} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={t(`${T}.fields.name`)} marker={req} required maxLength={80} value={form.name} error={errors.name} onChange={(e) => set("name", e.target.value)} />
        <TextField label={t(`${T}.fields.city`)} marker={req} required value={form.city} error={errors.city} onChange={(e) => set("city", e.target.value)} />
        <SelectField label={t(`${T}.fields.lap`)} marker={req} choose={choose} value={form.lapM} error={errors.lapM} options={TRACK_LAP_LENGTHS_M.map((m) => ({ value: String(m), label: t(`${T}.lapUnit`, { m }) }))} onChange={(v) => set("lapM", v)} />
        <SelectField label={t(`${T}.fields.surface`)} marker={req} choose={choose} value={form.surface} error={errors.surface} options={TRACK_SURFACES.map((v) => ({ value: v, label: t(`${T}.surfaces.${v}`) }))} onChange={(v) => set("surface", v)} />
        <SelectField label={t(`${T}.fields.access`)} marker={req} choose={choose} value={form.access} error={errors.access} options={TRACK_ACCESS.map((v) => ({ value: v, label: t(`${T}.access.${v}`) }))} onChange={(v) => set("access", v)} />
        <label className="flex min-h-11 items-center gap-2 text-md text-ink">
          <input type="checkbox" className="size-5" checked={form.lit} onChange={(e) => set("lit", e.target.checked)} />
          {t(`${T}.fields.lit`)}
        </label>
        <TextField label={t(`${T}.fields.sourceLabel`)} marker={req} required hint={t(`${T}.fields.sourceLabelHint`)} maxLength={120} value={form.sourceLabel} error={errors.sourceLabel} onChange={(e) => set("sourceLabel", e.target.value)} />
        <TextField label={t(`${T}.fields.sourceUrl`)} marker={req} required hint={t(`${T}.fields.sourceUrlHint`)} type="url" inputMode="url" value={form.sourceUrl} error={errors.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} />
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-2 text-md text-ink">
            <input type="checkbox" className="size-5" checked={form.verified} aria-invalid={errors.verified ? true : undefined} aria-describedby={errors.verified ? "track-verified-error" : undefined} onChange={(e) => set("verified", e.target.checked)} />
            {t(`${T}.fields.verified`)}
          </label>
          {errors.verified ? <p id="track-verified-error" role="alert" className="text-sm text-bad">{errors.verified}</p> : null}
        </div>

        {errorCount > 0 ? <p role="alert" className="text-md font-semibold text-bad">{tp("common.fixFields", errorCount)}</p> : null}
        <div>
          <Button type="submit">{t(`${T}.submit`)}</Button>
        </div>
      </form>

      {result?.ok ? (
        <section aria-labelledby="track-result" className="flex flex-col gap-3">
          <h2 id="track-result" className="text-lg font-semibold text-ink">{t(`${T}.resultTitle`)}</h2>
          <p className="text-md text-ink">{t(`${T}.resultFile`, { file: result.path })}</p>
          <CodeBlock label={t(`${T}.codeLabel`)}>{result.json}</CodeBlock>
          <div className="flex flex-wrap items-center gap-3">
            <CopyCodeButton code={result.json} label={t(`${T}.copy`)} copied={t(`${T}.copied`)} failed={t(`${T}.copyFailed`)} />
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => download(result)}>
              {t(`${T}.download`)}
            </Button>
            <a ref={downloadRef} className="hidden" aria-hidden="true" tabIndex={-1} />
          </div>
          <p className="text-md text-ink">
            <a href={newTrackFileUrl(result.citySlug, result.filename, result.json)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t(`${T}.github`)}
              <span className="sr-only"> {t("common.newTab")}</span>
            </a>
          </p>
          <p className="text-sm text-muted">{t(`${T}.githubNote`)}</p>
        </section>
      ) : null}
    </div>
  );
}
