"use client";

import { useMemo, useRef, useState } from "react";
import { previewAppleHealth, type HealthImportPreview } from "@wydolni/core/health-import-preview";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { getStore } from "@/lib/data";
import { AppleFileError, parseAppleHealthFile } from "./apple-health-file";
import { ImportPreview } from "./GarminImportCard";

const P = "settings.connections.appleImport";

type State =
  | { kind: "idle" }
  | { kind: "reading"; percent: number }
  | { kind: "preview"; preview: HealthImportPreview }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

/** Preview-and-confirm import of an Apple Health export. Parsed in chunks in the browser; nothing is written before the click. */
export function AppleHealthImportCard() {
  const repo = useMemo(() => createWellnessRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(file: File) {
    setState({ kind: "reading", percent: 0 });
    try {
      let last = -1;
      const parsed = await parseAppleHealthFile(file, (fraction) => {
        const percent = Math.floor(fraction * 100);
        if (percent !== last) {
          last = percent;
          setState({ kind: "reading", percent });
        }
      });
      if (parsed.error) {
        setState({ kind: "error", message: t(`${P}.parseErrors.${parsed.error}` as MessageKey) });
        return;
      }
      const existing = await repo.range("0000-01-01", "9999-12-31");
      setState({ kind: "preview", preview: previewAppleHealth(parsed, existing) });
    } catch (error) {
      const code = error instanceof AppleFileError ? error.code : "CORRUPT";
      setState({ kind: "error", message: t(`${P}.errors.${code}` as MessageKey) });
    }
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
        if (row.steps != null) values.steps = row.steps;
        // 'health' is the existing data_source value for Apple Health / Health Connect data (no schema change).
        await repo.saveDay(row.day, values, "health");
      }
      setState({ kind: "saved", days: preview.days });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.saveError") });
    }
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card aria-labelledby="apple-import-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="apple-import-title">{t(`${P}.title` as MessageKey)}</SectionTitle>
        <p className="text-sm text-muted">{t(`${P}.lead` as MessageKey)}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t(`${P}.choose` as MessageKey)}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".zip,.xml,application/zip,text/xml,application/xml"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="apple-file-input"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) void pick(file);
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {state.kind === "reading" ? <p className="text-sm text-muted">{t(`${P}.reading` as MessageKey, { percent: state.percent })}</p> : null}
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t("settings.connections.garminImport.saved", { days: state.days })}</Notice> : null}
          {state.kind === "preview" ? (
            <ImportPreview
              preview={state.preview}
              unrecognized={[]}
              fieldsLine={t(`${P}.fields` as MessageKey, {
                steps: state.preview.fieldCounts.steps,
                sleep: state.preview.fieldCounts.sleep_minutes,
                rhr: state.preview.fieldCounts.resting_hr,
                hrv: state.preview.fieldCounts.hrv_ms,
                weight: state.preview.fieldCounts.weight_kg,
              })}
              onConfirm={() => void confirm(state.preview)}
              onCancel={() => setState({ kind: "idle" })}
            />
          ) : null}
        </div>
      </div>
    </Card>
  );
}
