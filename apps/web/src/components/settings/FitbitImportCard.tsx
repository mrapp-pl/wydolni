"use client";

import { useMemo, useRef, useState } from "react";
import { classifyFitbitFile } from "@wydolni/core/fitbit-takeout";
import { previewFitbitTexts, type HealthImportPreview } from "@wydolni/core/health-import-preview";
import { readZipEntries } from "@wydolni/data/xlsx-import";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Select } from "@/components/ui/Select";
import { getStore } from "@/lib/data";
import { ImportPreview } from "./GarminImportCard";

const P = "settings.connections.fitbitImport";
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_ZIP_BYTES = 200 * 1024 * 1024;
const isZip = (f: File) => /\.zip$/i.test(f.name);

type State =
  | { kind: "idle" }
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

/** Preview-and-confirm import of Fitbit Google Takeout JSON files (#2106). Read in the browser; nothing is written before the click. */
export function FitbitImportCard() {
  const repo = useMemo(() => createWellnessRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [state, setState] = useState<State>({ kind: "idle" });

  /** Fitbit JSON files from a Takeout ZIP (only the three kinds we read are extracted). */
  async function zipTexts(file: File): Promise<Array<{ name: string; text: string }> | null> {
    if (file.size > MAX_ZIP_BYTES) {
      setState({ kind: "error", message: t(`${P}.zipTooBig`) });
      return null;
    }
    try {
      const entries = await readZipEntries(new Uint8Array(await file.arrayBuffer()), {
        match: (name) => classifyFitbitFile(name) !== null,
        maxFileBytes: MAX_ZIP_BYTES,
        maxTotalBytes: 100 * 1024 * 1024,
      });
      return [...entries].map(([name, text]) => ({ name, text }));
    } catch {
      setState({ kind: "error", message: t(`${P}.zipUnreadable`) });
      return null;
    }
  }

  async function pick(files: File[]) {
    if (files.length === 0) return;
    const plain = files.filter((f) => !isZip(f));
    const total = plain.reduce((sum, f) => sum + f.size, 0);
    if (total > MAX_BYTES) {
      setState({ kind: "error", message: t(`${P}.tooBig`) });
      return;
    }
    try {
      const texts = await Promise.all(plain.map(async (f) => ({ name: f.name, text: await readText(f) })));
      for (const zip of files.filter(isZip)) {
        const inner = await zipTexts(zip);
        if (inner === null) return;
        texts.push(...inner);
      }
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const { preview, unrecognized, unreadable } = previewFitbitTexts(texts, existing, unit);
      setState({ kind: "preview", preview, unrecognized, unreadable });
    } catch {
      setState({ kind: "error", message: t("settings.connections.wellnessCsvImport.unreadable") });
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
        // 'health' is the existing data_source value for user-supplied health files (no schema change).
        await repo.saveDay(row.day, values, "health");
      }
      setState({ kind: "saved", days: preview.days });
    } catch {
      setState({ kind: "error", message: t("settings.connections.garminImport.saveError") });
    }
  }

  const busy = state.kind === "saving";
  return (
    <Card aria-labelledby="fitbit-import-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="fitbit-import-title">{t(`${P}.title`)}</SectionTitle>
        <p className="text-sm text-muted">{t(`${P}.lead`)}</p>
        <Select
          className="sm:max-w-xs"
          label={t(`${P}.unit`)}
          hint={t(`${P}.unitHint`)}
          value={unit}
          disabled={busy}
          onChange={(e) => {
            setUnit(e.target.value === "lb" ? "lb" : "kg");
            setState({ kind: "idle" });
          }}
        >
          <option value="kg">{t(`${P}.unitKg`)}</option>
          <option value="lb">{t(`${P}.unitLb`)}</option>
        </Select>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t(`${P}.choose`)}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".json,.zip,application/json,application/zip"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="fitbit-file-input"
            onChange={(event) => {
              const files = event.currentTarget.files;
              if (files) void pick(Array.from(files));
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t("settings.connections.garminImport.saved", { days: state.days })}</Notice> : null}
          {state.kind === "preview" ? (
            <>
              {state.unreadable.length > 0 ? (
                <Notice tone="warn">{t("settings.connections.garminImport.unreadable", { names: state.unreadable.join(", ") })}</Notice>
              ) : null}
              <ImportPreview
                preview={state.preview}
                unrecognized={state.unrecognized}
                fieldsLine={t(`${P}.fields`, {
                  sleep: state.preview.fieldCounts.sleep_minutes,
                  rhr: state.preview.fieldCounts.resting_hr,
                  weight: state.preview.fieldCounts.weight_kg,
                })}
                onConfirm={() => void confirm(state.preview)}
                onCancel={() => setState({ kind: "idle" })}
              />
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
