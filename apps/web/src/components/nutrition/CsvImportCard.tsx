"use client";

import { useRef, useState } from "react";
import { dedupeNutritionCsvEntries, mapNutritionCsv, NUTRITION_CSV_MAX_BYTES, saveNutritionCsvEntries, type NutritionCsvResult } from "@wydolni/core/nutrition-csv";
import type { FoodLogEntry } from "@wydolni/core/food-log";
import { MEAL_TYPES } from "@wydolni/data/nutrition";
import { t, tp, type MessageKey, type PluralKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import type { Repos } from "./model";
import { SectionTitle } from "./ui";

const p = "nutrition.csvImport";
const LISTED_ROWS = 5;
const LISTED_ERRORS = 10;

type State =
  | { kind: "idle" }
  | { kind: "preview"; result: NutritionCsvResult; fresh: FoodLogEntry[]; duplicates: number }
  | { kind: "saving" }
  | { kind: "saved"; count: number }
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

/** Preview-and-confirm import of a food-diary CSV. Parsing happens in the browser; nothing is written before the click. */
export function CsvImportCard({ repos, onSaved }: { repos: Repos; onSaved?: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(file: File) {
    if (file.size > NUTRITION_CSV_MAX_BYTES) return setState({ kind: "error", message: t(`${p}.tooBig` as MessageKey) });
    try {
      const result = mapNutritionCsv(await readText(file));
      if (result.fileError) return setState({ kind: "error", message: t(`${p}.fileError.${result.fileError}` as MessageKey) });
      const existing = await repos.nutrition.meals.list();
      const { fresh, duplicates } = dedupeNutritionCsvEntries(result.entries, existing.map((m) => ({ day: m.day, name: m.name, kcal: m.kcal })));
      setState({ kind: "preview", result, fresh, duplicates });
    } catch {
      setState({ kind: "error", message: t(`${p}.unreadable` as MessageKey) });
    }
  }

  async function confirm(fresh: FoodLogEntry[]) {
    setState({ kind: "saving" });
    const outcome = await saveNutritionCsvEntries(fresh, (e) =>
      repos.nutrition.addMeal({
        day: e.day,
        meal_type: MEAL_TYPES.find((m) => m === e.mealType) ?? "snack",
        name: e.name,
        grams: e.grams,
        kcal: e.kcal,
        protein_g: e.proteinG ?? null,
        carbs_g: e.carbsG ?? null,
        fat_g: e.fatG ?? null,
        eaten_at: e.eatenAt ?? null,
        note: t(`${p}.note` as MessageKey),
      }),
    );
    if (outcome.saved > 0) onSaved?.();
    if (!outcome.failed) return setState({ kind: "saved", count: outcome.saved });
    setState({
      kind: "error",
      message: outcome.saved > 0 ? t(`${p}.partialError` as MessageKey, { saved: outcome.saved, total: outcome.total }) : t(`${p}.saveError` as MessageKey),
    });
  }

  const busy = state.kind === "saving";
  return (
    <Card className="flex flex-col gap-3" aria-labelledby="csv-import-title">
      <SectionTitle id="csv-import-title">{t(`${p}.title` as MessageKey)}</SectionTitle>
      <p className="text-sm text-muted">{t(`${p}.lead` as MessageKey)}</p>
      <div>
        <Button variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
          {t(`${p}.choose` as MessageKey)}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="csv-file-input"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void pick(file);
            event.currentTarget.value = "";
          }}
        />
      </div>
      <div aria-live="polite" className="flex flex-col gap-3">
        {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
        {state.kind === "saving" ? <p className="text-sm text-muted">{t(`${p}.saving` as MessageKey)}</p> : null}
        {state.kind === "saved" ? <Notice tone="ok">{tp(`${p}.saved` as PluralKey, state.count)}</Notice> : null}
        {state.kind === "preview" ? <Preview state={state} onConfirm={() => void confirm(state.fresh)} onCancel={() => setState({ kind: "idle" })} /> : null}
      </div>
    </Card>
  );
}

function Preview({ state, onConfirm, onCancel }: { state: Extract<State, { kind: "preview" }>; onConfirm: () => void; onCancel: () => void }) {
  const { result, fresh, duplicates } = state;
  const days = new Set(fresh.map((e) => e.day)).size;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-md font-semibold text-ink">{t(`${p}.previewTitle` as MessageKey)}</h3>
      {fresh.length === 0 ? (
        <Notice tone="info">{t(`${p}.nothingNew` as MessageKey)}</Notice>
      ) : (
        <>
          <p className="text-sm text-ink">{t(`${p}.summary` as MessageKey, { days, meals: fresh.length })}</p>
          {result.timeColumn ? (
            <p className="text-sm text-muted">{t(`${p}.timeColumn` as MessageKey, { count: fresh.filter((e) => e.eatenAt).length })}</p>
          ) : null}
          <div>
            <p className="text-sm font-semibold text-ink">{t(`${p}.firstRows` as MessageKey)}</p>
            <ul className="list-disc pl-5 text-sm text-muted">
              {fresh.slice(0, LISTED_ROWS).map((e, i) => (
                <li key={`${e.day}-${e.name}-${i}`}>{t(`${p}.rowLine` as MessageKey, { day: e.day, name: e.name, kcal: e.kcal })}</li>
              ))}
            </ul>
          </div>
        </>
      )}
      {duplicates > 0 ? <p className="text-sm text-muted">{tp(`${p}.duplicates` as PluralKey, duplicates)}</p> : null}
      {result.errors.length > 0 ? (
        <details className="text-sm text-muted">
          <summary className="min-h-11 cursor-pointer py-2">{t(`${p}.skippedTitle` as MessageKey, { count: result.errors.length })}</summary>
          <ul className="list-disc pl-5">
            {result.errors.slice(0, LISTED_ERRORS).map((e) => (
              <li key={`${e.line}-${e.reason}`}>{t(`${p}.skippedLine` as MessageKey, { line: e.line, reason: t(`${p}.reason.${e.reason}` as MessageKey) })}</li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {fresh.length > 0 ? <Button onClick={onConfirm}>{tp(`${p}.confirm` as PluralKey, fresh.length)}</Button> : null}
        <Button variant="ghost" onClick={onCancel}>
          {t(`${p}.cancel` as MessageKey)}
        </Button>
      </div>
    </div>
  );
}
