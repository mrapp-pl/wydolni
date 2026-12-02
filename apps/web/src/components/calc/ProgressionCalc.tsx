"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { formatDistance } from "@wydolni/core/calculators";
import { parseProgressionWeeks, progressionRange, progressionWeekKm } from "@wydolni/core/rules";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

const WEEKS = 4;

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

  const weeks = parseProgressionWeeks(fields);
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
              valid={progressionWeekKm(value) !== null}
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
