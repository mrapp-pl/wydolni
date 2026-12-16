"use client";

import { useId, useState } from "react";
import { parseStrengthHistoryCsv, type StrengthHistoryResult, type WeightUnit } from "@wydolni/core/strength-history-csv";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayLabel } from "@/components/plan/format";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FilterChip } from "@/components/ui/FilterChip";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useModules } from "@/lib/modules";
import { strengthRepo } from "./data";

const MAX_BYTES = 10 * 1024 * 1024;
const FORMAT_NAME = { strong: "Strong", hevy: "Hevy" } as const;

/**
 * "Importuj historię (CSV)" (#2177): a Strong or Hevy per-set export → preview → saved as logged sessions of an
 * archived program, so exercise history and the next-load suggestion start from the user's past training.
 * Parsing is in @wydolni/core/strength-history-csv; the file is read in the browser only.
 */
export function StrengthHistoryImport() {
  const inputId = useId();
  const modules = useModules();
  const [text, setText] = useState<string | null>(null);
  const [unit, setUnit] = useState<WeightUnit>("kg");
  const [state, setState] = useState<"idle" | "reading" | "toobig" | "saving" | "saveerror">("idle");
  const [saved, setSaved] = useState<{ added: number; skipped: number } | null>(null);
  if (!(modules?.includes("strength") ?? false)) return null;

  const result: StrengthHistoryResult | null = text === null ? null : parseStrengthHistoryCsv(text, { unit });

  async function onFile(file: File | undefined) {
    setSaved(null);
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setState("toobig");
      return;
    }
    setState("reading");
    setText(await file.text());
    setState("idle");
  }

  async function save() {
    if (!result?.ok) return;
    setState("saving");
    try {
      setSaved(await strengthRepo().importHistory(t("strength.history.programTitle"), result.value.sessions));
      setText(null);
      setState("idle");
    } catch {
      setState("saveerror");
    }
  }

  const v = result?.ok ? result.value : null;
  const exercises = v ? [...new Map(v.sessions.flatMap((s) => s.exercises).map((e) => [e.name, e])).values()] : [];
  const matched = exercises.filter((e) => e.catalogKey !== null).length;

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("strength.history.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("strength.history.lead")}</p>
      <div className="flex flex-col gap-1">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">{t("strength.history.pick")}</label>
        <input
          id={inputId}
          type="file"
          accept=".csv,text/csv"
          className="min-h-11 text-md text-ink file:mr-3 file:min-h-10 file:rounded-control file:border-0 file:bg-lane file:px-3 file:text-md file:text-ink"
          onChange={(e) => {
            void onFile(e.target.files?.[0]);
            // Picking the same file again (e.g. after saving) must fire onChange again.
            e.target.value = "";
          }}
        />
      </div>
      <div role="group" aria-label={t("strength.history.unit")} className="flex flex-col gap-1">
        <span className="text-sm font-medium text-ink">{t("strength.history.unit")}</span>
        <div className="flex gap-2">
          <FilterChip pressed={unit === "kg"} onClick={() => setUnit("kg")}>{t("strength.history.kg")}</FilterChip>
          <FilterChip pressed={unit === "lbs"} onClick={() => setUnit("lbs")}>{t("strength.history.lbs")}</FilterChip>
        </div>
        <p className="text-sm text-muted">{t("strength.history.unitHint")}</p>
      </div>

      <div aria-live="polite" className="flex flex-col gap-2">
        {state === "reading" ? <p className="text-md text-muted">{t("strength.history.reading")}</p> : null}
        {state === "toobig" ? <p className="text-md text-bad">{t("strength.history.tooBig")}</p> : null}
        {result && !result.ok ? <p className="text-md text-bad">{t(result.error === "format" ? "strength.history.errorFormat" : "strength.history.errorEmpty")}</p> : null}
        {v ? (
          <div className="flex flex-col gap-1 rounded-control border border-line p-3 text-md text-ink">
            <p>{t("strength.history.summary", { format: FORMAT_NAME[v.format], sessions: v.sessions.length, sets: v.sets, from: dayLabel(v.sessions[0]!.date), to: dayLabel(v.sessions[v.sessions.length - 1]!.date) })}</p>
            <p className="text-sm text-muted">{t("strength.history.skipped", { skipped: v.skipped, duplicates: v.duplicates })}</p>
            <p>{t("strength.history.matched", { matched, total: exercises.length })}</p>
            {v.unknownExercises.length > 0 ? <p className="text-sm text-muted">{t("strength.history.unknown", { names: v.unknownExercises.join(", ") })}</p> : null}
          </div>
        ) : null}
        {saved ? <p className="text-md text-ok">{t("strength.history.saved", saved)}</p> : null}
        {state === "saveerror" ? <p className="text-md text-bad">{t("strength.history.saveError")}</p> : null}
      </div>
      {v ? (
        <div>
          <Button onClick={() => void save()} disabled={state === "saving"}>{state === "saving" ? t("strength.history.saving") : t("strength.history.save")}</Button>
        </div>
      ) : null}
      <p className="text-sm text-muted">{t("strength.history.note")}</p>
    </Card>
  );
}
