"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatDistance, parseDecimal } from "@wydolni/core/calculators";
import { progressionRange } from "@wydolni/core/rules";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

const WEEKS = 4;
const MAX_KM = 500;

/** Liczba km tygodnia: 0 jest dozwolone (przerwa), puste i błędne to null. */
export function weekKm(text: string): number | null {
  if (text.trim() === "") return null;
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= MAX_KM ? n : null;
}

/** Tygodnie od najstarszego; puste pola z przodu pomijamy, puste lub błędne dalej = brak wyniku. */
export function parseWeeks(fields: string[]): number[] | null {
  const first = fields.findIndex((f) => f.trim() !== "");
  if (first === -1) return null;
  const values = fields.slice(first).map(weekKm);
  return values.every((v): v is number => v !== null) ? values : null;
}

const fromUrl = (raw: string | null): string[] => {
  const parts = (raw ?? "").split(",").slice(0, WEEKS);
  return Array.from({ length: WEEKS }, (_, i) => parts[i]?.slice(0, 6) ?? "");
};

/** „Progresja tygodnia”: km z ostatnich tygodni → widełki na kolejny. Stan w adresie (?w=30,32,35,38). */
export function ProgressionCalc() {
  const params = useSearchParams();
  const [fields, setFields] = useState<string[]>(() => fromUrl(params.get("w")));

  const update = (i: number, value: string) => {
    const next = fields.map((f, j) => (j === i ? value : f));
    setFields(next);
    const query = next.some((f) => f.trim() !== "") ? `?w=${encodeURIComponent(next.map((f) => f.trim()).join(","))}` : window.location.pathname;
    window.history.replaceState(null, "", query);
  };

  const weeks = parseWeeks(fields);
  const result = weeks ? progressionRange(weeks) : null;
  const started = fields.some((f) => f.trim() !== "");

  return (
    <CalcLayout
      inputs={
        <>
          {fields.map((value, i) => (
            <CalcField
              key={i}
              label={i === WEEKS - 1 ? t("calc.calculators.progression.lastWeek") : t("calc.calculators.progression.weekAgo", { n: WEEKS - 1 - i })}
              hint={i === 0 ? t("calc.calculators.progression.hint") : undefined}
              value={value}
              onChange={(v) => update(i, v)}
              error={t("calc.calculators.progression.error")}
              valid={weekKm(value) !== null}
              inputMode="decimal"
            />
          ))}
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t("calc.calculators.progression.result")}
              value={result.minKm === result.maxKm ? formatDistance(result.maxKm, 1) : `${formatDistance(result.minKm, 1)}–${formatDistance(result.maxKm, 1)}`}
              unit={t("calc.common.km")}
              note={result.reason}
            />
            <ResultNote>{result.note}</ResultNote>
          </div>
        ) : started ? (
          weeks ? <ResultNote>{t("calc.calculators.progression.noRuns")}</ResultNote> : <ResultNote>{t("calc.calculators.progression.incomplete")}</ResultNote>
        ) : (
          <ResultEmpty text={t("calc.calculators.progression.empty")} />
        )
      }
    />
  );
}
