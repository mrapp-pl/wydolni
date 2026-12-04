"use client";

import { useEffect, useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import {
  buildCityFile,
  CITY_FORM_MAX_PLACES,
  CITY_FORM_MAX_SOURCES,
  EMPTY_CITY_FORM,
  type CityFileResult,
  type CityFormInput,
} from "@wydolni/core/city-file-builder";
import { CITY_PLACE_FEATURES, type CityPlaceFeature } from "@wydolni/core/city-pages";
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { newCityFileUrl } from "@/lib/help-paths";
import { TextAreaField, TextField } from "./builder-fields";

const replaceAt = <T,>(list: readonly T[], i: number, item: T): T[] => list.map((x, j) => (j === i ? item : x));

/** Form → `content/miasta/<slug>.json`, validated by the core city-pages validator. Runs fully in the browser. */
export function CityFileBuilder({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const tp = createScopedTp(messages);
  const [form, setForm] = useState<CityFormInput>(EMPTY_CITY_FORM);
  const [result, setResult] = useState<CityFileResult | null>(null);
  const errors = result && !result.ok ? result.errors : {};
  const errorCount = Object.keys(errors).length;
  const ref = useRef<HTMLFormElement>(null);
  const [attempts, setAttempts] = useState(0);
  const downloadRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // Focus the first invalid field only after a submit attempt, not on every edit.
    if (attempts > 0) {
      const el = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"],[data-invalid="true"]');
      el?.scrollIntoView?.({ block: "center" });
      el?.focus({ preventScroll: true });
    }
  }, [attempts]);

  const update = (patch: Partial<CityFormInput>) => {
    setForm((f) => ({ ...f, ...patch }));
    setResult(null);
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const r = buildCityFile(form, todayLocal());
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
  const toggleFeature = (i: number, f: CityPlaceFeature, on: boolean) => {
    const place = form.places[i];
    if (!place) return;
    update({ places: replaceAt(form.places, i, { ...place, features: on ? [...place.features, f] : place.features.filter((x) => x !== f) }) });
  };
  const required = t("common.required");

  return (
    <div className="flex max-w-prose flex-col gap-6">
      <form ref={ref} onSubmit={submit} noValidate className="flex flex-col gap-4">
        <TextField label={t("help.cityBuilder.fields.name")} marker={required} required value={form.name} error={errors.name} onChange={(e) => update({ name: e.target.value })} />
        <TextField label={t("help.cityBuilder.fields.locative")} marker={required} required hint={t("help.cityBuilder.fields.locativeHint")} value={form.locative} error={errors.locative} onChange={(e) => update({ locative: e.target.value })} />
        <TextAreaField label={t("help.cityBuilder.fields.intro")} marker={required} required hint={t("help.cityBuilder.fields.introHint")} maxLength={600} value={form.intro} error={errors.intro} onChange={(e) => update({ intro: e.target.value })} />

        <fieldset className="flex flex-col gap-4">
          <legend className="text-md font-semibold text-ink">{t("help.cityBuilder.placesTitle")}</legend>
          {errors.places ? <p role="alert" data-invalid="true" tabIndex={-1} className="text-sm text-bad">{errors.places}</p> : null}
          {form.places.map((p, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-control border border-line p-3">
              <TextField label={t("help.cityBuilder.fields.placeName", { n: i + 1 })} value={p.name} error={errors[`places.${i}.name`]} onChange={(e) => update({ places: replaceAt(form.places, i, { ...p, name: e.target.value }) })} />
              <TextField label={t("help.cityBuilder.fields.placeNote", { n: i + 1 })} hint={t("help.cityBuilder.fields.placeNoteHint")} maxLength={220} value={p.note} error={errors[`places.${i}.note`]} onChange={(e) => update({ places: replaceAt(form.places, i, { ...p, note: e.target.value }) })} />
              <fieldset className="flex flex-col" data-invalid={errors[`places.${i}.features`] ? "true" : undefined} tabIndex={errors[`places.${i}.features`] ? -1 : undefined}>
                <legend className="text-sm font-medium text-ink">{t("help.cityBuilder.fields.features", { n: i + 1 })}</legend>
                <div className="flex flex-wrap gap-x-4">
                  {CITY_PLACE_FEATURES.map((f) => (
                    <label key={f} className="flex min-h-11 items-center gap-2 text-md text-ink">
                      <input type="checkbox" className="size-5" checked={p.features.includes(f)} onChange={(e) => toggleFeature(i, f, e.target.checked)} />
                      {t(`help.cityBuilder.features.${f}`)}
                    </label>
                  ))}
                </div>
                {errors[`places.${i}.features`] ? <p role="alert" className="text-sm text-bad">{errors[`places.${i}.features`]}</p> : null}
              </fieldset>
            </div>
          ))}
          {form.places.length < CITY_FORM_MAX_PLACES ? (
            <div>
              <Button type="button" variant="secondary" className="min-h-11" onClick={() => update({ places: [...form.places, { name: "", note: "", features: [] }] })}>
                {t("help.cityBuilder.addPlace")}
              </Button>
            </div>
          ) : null}
        </fieldset>

        <fieldset className="flex flex-col gap-4">
          <legend className="text-md font-semibold text-ink">{t("help.cityBuilder.sourcesTitle")}</legend>
          {errors.sources ? <p role="alert" data-invalid="true" tabIndex={-1} className="text-sm text-bad">{errors.sources}</p> : null}
          {form.sources.map((s, i) => (
            <div key={i} className="flex flex-col gap-3 rounded-control border border-line p-3">
              <TextField label={t("help.cityBuilder.fields.sourceLabel", { n: i + 1 })} value={s.label} error={errors[`sources.${i}.label`]} onChange={(e) => update({ sources: replaceAt(form.sources, i, { ...s, label: e.target.value }) })} />
              <TextField label={t("help.cityBuilder.fields.sourceUrl", { n: i + 1 })} hint={t("help.cityBuilder.fields.sourceUrlHint")} type="url" inputMode="url" value={s.url} error={errors[`sources.${i}.url`]} onChange={(e) => update({ sources: replaceAt(form.sources, i, { ...s, url: e.target.value }) })} />
            </div>
          ))}
          {form.sources.length < CITY_FORM_MAX_SOURCES ? (
            <div>
              <Button type="button" variant="secondary" className="min-h-11" onClick={() => update({ sources: [...form.sources, { label: "", url: "" }] })}>
                {t("help.cityBuilder.addSource")}
              </Button>
            </div>
          ) : null}
        </fieldset>

        <label className="flex min-h-11 items-center gap-2 text-md text-ink">
          <input type="checkbox" className="size-5" checked={form.verifiedToday} onChange={(e) => update({ verifiedToday: e.target.checked })} />
          {t("help.cityBuilder.fields.verified")}
        </label>

        {errors.form ? <p role="alert" className="text-sm text-bad">{errors.form}</p> : null}
        {errorCount > 0 ? <p role="alert" className="text-md font-semibold text-bad">{tp("common.fixFields", errorCount)}</p> : null}
        <div>
          <Button type="submit">{t("help.cityBuilder.submit")}</Button>
        </div>
      </form>

      {result?.ok ? (
        <section aria-labelledby="city-builder-result" className="flex flex-col gap-3">
          <h2 id="city-builder-result" className="text-lg font-semibold text-ink">
            {t("help.cityBuilder.resultTitle")}
          </h2>
          <p className="text-md text-ink">{t("help.cityBuilder.resultFile", { file: result.filename })}</p>
          <CodeBlock label={t("help.cityBuilder.codeLabel")}>{result.json}</CodeBlock>
          <div className="flex flex-wrap items-center gap-3">
            <CopyCodeButton code={result.json} label={t("help.cityBuilder.copy")} copied={t("help.cityBuilder.copied")} failed={t("help.cityBuilder.copyFailed")} />
            <Button type="button" variant="secondary" className="min-h-11" onClick={() => download(result)}>
              {t("help.cityBuilder.download")}
            </Button>
            <a ref={downloadRef} className="hidden" aria-hidden="true" tabIndex={-1} />
          </div>
          <p className="text-md text-ink">
            <a href={newCityFileUrl(result.slug, result.json)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t("help.cityBuilder.github")}
              <span className="sr-only"> {t("common.newTab")}</span>
            </a>
          </p>
          <p className="text-sm text-muted">{t("help.cityBuilder.githubNote")}</p>
        </section>
      ) : null}
    </div>
  );
}
