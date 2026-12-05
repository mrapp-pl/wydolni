"use client";

import { useEffect, useId, useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import {
  buildRecurringFile,
  EMPTY_RECURRING_FORM,
  type RecurringFileResult,
  type RecurringFormField,
  type RecurringFormInput,
} from "@wydolni/core/recurring-file-builder";
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { newRecurringFileUrl } from "@/lib/help-paths";
import { CONTROL, TextField } from "./builder-fields";

const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

/** Form → `content/cykliczne/<id>.json`, validated by the core recurring-run validator. Runs fully in the browser. */
export function RecurringFileBuilder({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const tp = createScopedTp(messages);
  const [form, setForm] = useState<RecurringFormInput>(EMPTY_RECURRING_FORM);
  const [result, setResult] = useState<RecurringFileResult | null>(null);
  const errors: Partial<Record<RecurringFormField, string>> = result && !result.ok ? result.errors : {};
  const errorCount = Object.keys(errors).length;
  const ref = useRef<HTMLFormElement>(null);
  const [attempts, setAttempts] = useState(0);
  const weekdayId = useId();
  const downloadRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // Focus the first invalid field only after a submit attempt, not on every edit.
    if (attempts > 0) {
      const el = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      el?.scrollIntoView?.({ block: "center" });
      el?.focus({ preventScroll: true });
    }
  }, [attempts]);

  const set = <K extends keyof RecurringFormInput>(key: K, value: RecurringFormInput[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setResult(null);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = buildRecurringFile(form, todayLocal());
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

  return (
    <div className="flex max-w-prose flex-col gap-6">
      <form ref={ref} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={t("help.recurringBuilder.fields.name")} marker={t("common.required")} required value={form.name} error={errors.name} onChange={(e) => set("name", e.target.value)} />
        <TextField label={t("help.recurringBuilder.fields.city")} marker={t("common.required")} required value={form.city} error={errors.city} onChange={(e) => set("city", e.target.value)} />
        <div className="flex flex-col gap-1">
          <label htmlFor={weekdayId} className="text-sm font-medium text-ink">
            {t("help.recurringBuilder.fields.weekday")} <span className="font-normal text-muted">({t("common.required")})</span>
          </label>
          <select
            id={weekdayId}
            required
            aria-required="true"
            aria-invalid={errors.weekday ? true : undefined}
            value={form.weekday}
            onChange={(e) => set("weekday", e.target.value)}
            className={`${CONTROL} ${errors.weekday ? "border-bad" : "border-line-strong"}`}
          >
            <option value="">{t("help.recurringBuilder.fields.weekdayChoose")}</option>
            {WEEKDAYS.map((d) => <option key={d} value={d}>{t(`help.recurringBuilder.weekdays.${d}`)}</option>)}
          </select>
          {errors.weekday ? <p role="alert" className="text-sm text-bad">{errors.weekday}</p> : null}
        </div>
        <TextField label={t("help.recurringBuilder.fields.time")} marker={t("common.required")} required hint={t("help.recurringBuilder.fields.timeHint")} autoComplete="off" spellCheck={false} placeholder={t("help.recurringBuilder.fields.timeExample")} value={form.time} error={errors.time} onChange={(e) => set("time", e.target.value)} />
        <TextField label={t("help.recurringBuilder.fields.place")} marker={t("common.required")} required hint={t("help.recurringBuilder.fields.placeHint")} maxLength={120} value={form.startPlace} error={errors.startPlace} onChange={(e) => set("startPlace", e.target.value)} />
        <TextField label={t("help.recurringBuilder.fields.source")} marker={t("common.required")} required hint={t("help.recurringBuilder.fields.sourceHint")} type="url" inputMode="url" value={form.sourceUrl} error={errors.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} />
        <label className="flex min-h-11 items-center gap-2 text-md text-ink">
          <input type="checkbox" className="size-5" checked={form.free} onChange={(e) => set("free", e.target.checked)} />
          {t("help.recurringBuilder.fields.free")}
        </label>

        {errorCount > 0 ? <p role="alert" className="text-md font-semibold text-bad">{tp("common.fixFields", errorCount)}</p> : null}
        <div>
          <Button type="submit">{t("help.recurringBuilder.submit")}</Button>
        </div>
      </form>

      {result?.ok ? (
        <section aria-labelledby="recurring-result" className="flex flex-col gap-3">
          <h2 id="recurring-result" className="text-lg font-semibold text-ink">{t("help.recurringBuilder.resultTitle")}</h2>
          <p className="text-md text-ink">{t("help.recurringBuilder.resultFile", { file: result.filename })}</p>
          <CodeBlock label={t("help.recurringBuilder.codeLabel")}>{result.json}</CodeBlock>
          <div className="flex flex-wrap items-center gap-3">
            <CopyCodeButton code={result.json} label={t("help.recurringBuilder.copy")} copied={t("help.recurringBuilder.copied")} failed={t("help.recurringBuilder.copyFailed")} />
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => download(result)}>
              {t("help.recurringBuilder.download")}
            </Button>
            <a ref={downloadRef} className="hidden" aria-hidden="true" tabIndex={-1} />
          </div>
          <p className="text-md text-ink">
            <a href={newRecurringFileUrl(result.filename, result.json)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t("help.recurringBuilder.github")}
              <span className="sr-only"> {t("common.newTab")}</span>
            </a>
          </p>
          <p className="text-sm text-muted">{t("help.recurringBuilder.githubNote")}</p>
        </section>
      ) : null}
    </div>
  );
}
