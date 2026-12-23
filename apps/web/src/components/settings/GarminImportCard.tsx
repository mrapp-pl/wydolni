"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useMemo, useRef, useState } from "react";
import { previewedFields, previewGarminTexts, wellnessValuesFromRow, type HealthImportPreview, type PreviewField } from "@wydolni/core/health-import-preview";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t, tp, type MessageKey, type PluralKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { getStore } from "@/lib/data";

const MAX_LISTED_DAYS = 5;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: HealthImportPreview; unrecognized: string[]; unreadable: string[] }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

const readText = (file: File): Promise<string> =>
  typeof file.text === "function"
    ? file.text()
    : new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
      });

const fieldName = (f: PreviewField) => t(`settings.connections.garminImport.field.${f}` as MessageKey);

/** Preview-and-confirm import of Garmin wellness files. Parsing happens in the browser; nothing is written before the click. */
export function GarminImportCard() {
  const repo = useMemo(() => createWellnessRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(files: File[]) {
    if (files.length === 0) return;
    setState({ kind: "reading" });
    try {
      const texts: { name: string; text: string }[] = [];
      const damaged: string[] = [];
      for (const file of files) {
        if (!/\.zip$/i.test(file.name)) texts.push({ name: file.name, text: await readText(file) });
        else {
          const [{ garminTextsFromZip }, { pickedFromFile }] = await Promise.all([import("./garmin-archive"), import("../journal/batch-import")]);
          const archive = await garminTextsFromZip(pickedFromFile(file));
          texts.push(...archive.texts);
          damaged.push(...archive.unreadable);
        }
      }
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const read = previewGarminTexts(texts, existing);
      setState({ kind: "preview", ...read, unreadable: [...damaged, ...read.unreadable] });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.readError") });
    }
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      // Everything the preview shows is saved (#2248). 'garmin' is the existing data_source value for Garmin-origin data (no schema change).
      await repo.saveDays(preview.rows.map((row) => ({ day: row.day, values: wellnessValuesFromRow(row) })), "garmin");
      setState({ kind: "saved", days: preview.days });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.saveError") });
    }
  }

  const busy = state.kind === "saving" || state.kind === "reading";
  return (
    <Card aria-labelledby="garmin-import-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="garmin-import-title">{t("settings.connections.garminImport.title")}</SectionTitle>
        <p className="text-sm text-muted">{t("settings.connections.garminImport.lead")}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t("settings.connections.garminImport.choose")}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".zip,.json,application/zip,application/json"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="garmin-file-input"
            onChange={(event) => {
              const files = event.currentTarget.files;
              if (files) void pick(Array.from(files));
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {busy ? <p className="text-sm text-muted">{t(state.kind === "saving" ? "settings.connections.garminImport.saving" : "settings.connections.garminImport.reading")}</p> : null}
          {state.kind === "preview" && state.unreadable.length > 0 ? (
            <Notice tone="warn">{t("settings.connections.garminImport.unreadable", { names: state.unreadable.join(", ") })}</Notice>
          ) : null}
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t("settings.connections.garminImport.saved", { days: state.days })}</Notice> : null}
          {state.kind === "preview" ? <ImportPreview preview={state.preview} unrecognized={state.unrecognized} onConfirm={() => void confirm(state.preview)} onCancel={() => setState({ kind: "idle" })} /> : null}
        </div>
      </div>
    </Card>
  );
}

/** Preview-and-confirm block shared by the Garmin and Apple Health import cards. */
export function ImportPreview({ preview, unrecognized, onConfirm, onCancel }: { preview: HealthImportPreview; unrecognized: string[]; onConfirm: () => void; onCancel: () => void }) {
  const p = "settings.connections.garminImport";
  const skippedLines = Object.entries(preview.skipped).map(([reason, count]) => `${t(`${p}.reason.${reason}` as MessageKey)}: ${count}`);
  const implausibleLines = (Object.entries(preview.implausible) as [PreviewField, number][]).map(([f, count]) => t(`${p}.implausible` as MessageKey, { field: fieldName(f), count }));
  const listed = preview.overwrites.slice(0, MAX_LISTED_DAYS).map((o) => `${o.day} (${o.fields.map(fieldName).join(", ")})`);
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-md font-semibold text-ink">{t(`${p}.previewTitle` as MessageKey)}</h3>
      {preview.days === 0 ? (
        <Notice tone="warn">{t(`${p}.noData` as MessageKey)}</Notice>
      ) : (
        <>
          <p className="text-sm text-ink">{t(`${p}.summary` as MessageKey, { days: preview.days, from: preview.from ?? "", to: preview.to ?? "", newDays: preview.newDays })}</p>
          <p className="text-sm text-muted">{t(`${p}.fields` as MessageKey, { list: previewedFields(preview).map((f) => `${fieldName(f.field)}: ${f.days}`).join(" · ") })}</p>
        </>
      )}
      {preview.overwrites.length > 0 ? (
        <Notice tone="warn">
          {tp(`${p}.overwrites` as PluralKey, preview.overwrites.length, { list: listed.join("; ") })}
          {preview.overwrites.length > MAX_LISTED_DAYS ? t(`${p}.overwritesMore` as MessageKey) : ""}
        </Notice>
      ) : null}
      {preview.skippedTotal > 0 ? (
        <details className="text-sm text-muted">
          <summary className="min-h-11 cursor-pointer py-2">{t(`${p}.skippedTitle` as MessageKey, { count: preview.skippedTotal })}</summary>
          <ul className="list-disc pl-5">
            {[...skippedLines, ...implausibleLines].map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {unrecognized.length > 0 ? <Notice tone="info">{t(`${p}.unrecognized` as MessageKey, { names: unrecognized.join(", ") })}</Notice> : null}
      <div className="flex flex-wrap gap-2">
        {preview.days > 0 ? <Button onClick={onConfirm}>{t(`${p}.confirm` as MessageKey, { days: preview.days })}</Button> : null}
        <Button variant="ghost" onClick={onCancel}>
          {t(`${p}.cancel` as MessageKey)}
        </Button>
      </div>
    </div>
  );
}
