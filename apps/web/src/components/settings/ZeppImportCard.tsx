"use client";

import { useMemo, useRef, useState } from "react";
import { listZipEntries, extractZipEntry } from "@wydolni/core/activity-zip";
import { type HealthImportPreview } from "@wydolni/core/health-import-preview";
import { classifyZeppFile, previewZeppTexts } from "@wydolni/core/zepp-export";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { browserInflateRaw } from "@/components/journal/batch-import";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { getStore } from "@/lib/data";
import { ImportPreview } from "./GarminImportCard";

const P = "settings.connections.zeppImport";

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: HealthImportPreview; unrecognized: string[] }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

/** Text of the Zepp CSV files from a picked ZIP export and/or loose CSV files (other files in the ZIP are not read). */
async function readFiles(files: File[]): Promise<{ name: string; text: string }[]> {
  const out: { name: string; text: string }[] = [];
  const decoder = new TextDecoder("utf-8");
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      const bytes = new Uint8Array(await file.arrayBuffer());
      for (const entry of listZipEntries(bytes)) {
        if (entry.isDirectory || classifyZeppFile(entry.name) === null) continue;
        out.push({ name: entry.name, text: decoder.decode(await extractZipEntry(bytes, entry, browserInflateRaw)) });
      }
    } else {
      out.push({ name: file.name, text: await file.text() });
    }
  }
  return out;
}

/** Preview-and-confirm import of a Zepp / Amazfit export (#2167): parsed in the browser, nothing written before the click. */
export function ZeppImportCard() {
  const repo = useMemo(() => createWellnessRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(files: File[]) {
    if (files.length === 0) return;
    setState({ kind: "reading" });
    try {
      const texts = await readFiles(files);
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const { preview, unrecognized } = previewZeppTexts(texts, existing);
      setState({ kind: "preview", preview, unrecognized });
    } catch {
      setState({ kind: "error", message: t(`${P}.badFile`) });
    }
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      for (const row of preview.rows) {
        const values: Parameters<typeof repo.saveDay>[1] = {};
        if (row.sleep_minutes != null) values.sleep_minutes = row.sleep_minutes;
        if (row.resting_hr != null) values.resting_hr = row.resting_hr;
        if (row.weight_kg != null) values.weight_kg = row.weight_kg;
        // 'health' is the existing data_source value for device-exported body data (no schema change), as in the CSV import.
        await repo.saveDay(row.day, values, "health");
      }
      setState({ kind: "saved", days: preview.days });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.saveError") });
    }
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card aria-labelledby="zepp-import-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="zepp-import-title">{t(`${P}.title`)}</SectionTitle>
        <p className="text-sm text-muted">{t(`${P}.lead`)}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t(`${P}.choose`)}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".zip,.csv,application/zip,text/csv"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="zepp-file-input"
            onChange={(event) => {
              const files = event.currentTarget.files;
              if (files) void pick(Array.from(files));
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {state.kind === "reading" ? <p className="text-sm text-muted">{t(`${P}.reading`)}</p> : null}
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t("settings.connections.garminImport.saved", { days: state.days })}</Notice> : null}
          {state.kind === "preview" ? (
            <ImportPreview
              preview={state.preview}
              unrecognized={state.unrecognized}
              fieldsLine={t(`${P}.fields`, { sleep: state.preview.fieldCounts.sleep_minutes, rhr: state.preview.fieldCounts.resting_hr, weight: state.preview.fieldCounts.weight_kg })}
              onConfirm={() => void confirm(state.preview)}
              onCancel={() => setState({ kind: "idle" })}
            />
          ) : null}
        </div>
      </div>
    </Card>
  );
}
