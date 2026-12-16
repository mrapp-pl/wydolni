"use client";

import { useMemo, useRef, useState } from "react";
import { previewWellnessCsv, type WellnessCsvLayout, type WellnessCsvRowError } from "@wydolni/core/wellness-csv";
import type { HealthImportPreview } from "@wydolni/core/health-import-preview";
import type { WellnessRow } from "@wydolni/core/wellness";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Select } from "@/components/ui/Select";
import { getStore } from "@/lib/data";
import { ImportPreview } from "./GarminImportCard";

const P = "settings.connections.wellnessCsvImport";
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_LISTED_ERRORS = 20;

type State =
  | { kind: "idle" }
  | {
      kind: "preview";
      preview: HealthImportPreview;
      errors: WellnessCsvRowError[];
      layout: WellnessCsvLayout;
      ignoredColumns: string[];
      needsWeightUnit: boolean;
      unit: "kg" | "lb";
      text: string;
      existing: WellnessRow[];
    }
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

/** Preview-and-confirm import of a wellness CSV (weight, sleep, resting HR, HRV by day). Read in the browser; nothing is written before the click. */
export function WellnessCsvImportCard() {
  const repo = useMemo(() => createWellnessRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(file: File) {
    if (file.size > MAX_BYTES) {
      setState({ kind: "error", message: t(`${P}.tooBig` as MessageKey) });
      return;
    }
    try {
      const text = await readText(file);
      const existing = await repo.range("0000-01-01", "9999-12-31");
      show(text, existing, "kg");
    } catch {
      setState({ kind: "error", message: t(`${P}.unreadable` as MessageKey) });
    }
  }

  /** Preview for the file; `unit` matters only when the file does not say (Fitbit). */
  function show(text: string, existing: WellnessRow[], unit: "kg" | "lb") {
    const result = previewWellnessCsv(text, existing, { weightUnit: unit });
    if (result.fileError) {
      setState({ kind: "error", message: t(`${P}.fileError.${result.fileError}` as MessageKey) });
      return;
    }
    setState({
      kind: "preview",
      preview: result.preview,
      errors: result.errors,
      layout: result.layout,
      ignoredColumns: result.ignoredColumns,
      needsWeightUnit: result.needsWeightUnit,
      unit,
      text,
      existing,
    });
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      for (const row of preview.rows) {
        const values: Parameters<typeof repo.saveDay>[1] = {};
        if (row.sleep_minutes != null) values.sleep_minutes = row.sleep_minutes;
        if (row.resting_hr != null) values.resting_hr = row.resting_hr;
        if (row.hrv_ms != null) values.hrv_ms = row.hrv_ms;
        if (row.weight_kg != null) values.weight_kg = row.weight_kg;
        // 'health' is an existing data_source value for user-supplied health files (no schema change).
        await repo.saveDay(row.day, values, "health");
      }
      setState({ kind: "saved", days: preview.days });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.saveError") });
    }
  }

  const busy = state.kind === "saving";
  return (
    <Card aria-labelledby="wellness-csv-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="wellness-csv-title">{t(`${P}.title` as MessageKey)}</SectionTitle>
        <p className="text-sm text-muted">{t(`${P}.lead` as MessageKey)}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t(`${P}.choose` as MessageKey)}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="wellness-csv-input"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void pick(file);
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t("settings.connections.garminImport.saved", { days: state.days })}</Notice> : null}
          {state.kind === "preview" ? (
            <>
              {state.layout !== "generic" || state.ignoredColumns.length > 0 ? (
                <p className="text-sm text-muted" data-testid="wellness-csv-source">
                  {[
                    state.layout !== "generic" ? t(`${P}.recognized` as MessageKey, { source: t(`${P}.layout.${state.layout}` as MessageKey) }) : "",
                    state.ignoredColumns.length > 0 ? t(`${P}.ignoredColumns` as MessageKey, { names: state.ignoredColumns.join(", ") }) : "",
                  ]
                    .filter((x) => x !== "")
                    .join(" ")}
                </p>
              ) : null}
              {state.needsWeightUnit ? (
                <Select
                  className="sm:max-w-xs"
                  label={t(`${P}.weightUnit` as MessageKey)}
                  hint={t(`${P}.weightUnitHint` as MessageKey)}
                  value={state.unit}
                  onChange={(e) => show(state.text, state.existing, e.target.value === "lb" ? "lb" : "kg")}
                >
                  <option value="kg">{t(`${P}.weightUnitKg` as MessageKey)}</option>
                  <option value="lb">{t(`${P}.weightUnitLb` as MessageKey)}</option>
                </Select>
              ) : null}
              <ImportPreview
                preview={state.preview}
                unrecognized={[]}
                fieldsLine={t(`${P}.fields` as MessageKey, {
                  weight: state.preview.fieldCounts.weight_kg,
                  sleep: state.preview.fieldCounts.sleep_minutes,
                  rhr: state.preview.fieldCounts.resting_hr,
                  hrv: state.preview.fieldCounts.hrv_ms,
                })}
                onConfirm={() => void confirm(state.preview)}
                onCancel={() => setState({ kind: "idle" })}
              />
              {state.errors.length > 0 ? (
                <details className="text-sm text-muted">
                  <summary className="min-h-11 cursor-pointer py-2">{t(`${P}.rowsTitle` as MessageKey, { count: state.errors.length })}</summary>
                  <ul className="list-disc pl-5">
                    {state.errors.slice(0, MAX_LISTED_ERRORS).map((e) => (
                      <li key={`${e.line}-${e.column ?? e.reason}`}>
                        {t(`${P}.rowLine` as MessageKey, { line: e.line, reason: t(`${P}.rowReason.${e.reason}` as MessageKey) })}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
