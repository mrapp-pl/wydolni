import { useState } from "react";
import { formatDistance } from "@wydolni/core/calculators";
import { parseProgressionWeeks, progressionRange, progressionWeekKm } from "@wydolni/core/rules";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, ResultEmpty, ResultHero, ResultNote } from "./parts";

// Wzór: apps/web/src/components/calc/ProgressionCalc.tsx (bez stanu w adresie). Walidacja i widełki liczy @wydolni/core.

const WEEKS = 4;

export function ProgressionCalc() {
  const base = "calc.calculators.progression";
  const [fields, setFields] = useState<string[]>(() => Array.from({ length: WEEKS }, () => ""));

  const update = (i: number, value: string) => setFields((prev) => prev.map((f, j) => (j === i ? value : f)));

  const weeks = parseProgressionWeeks(fields);
  const result = weeks ? progressionRange(weeks) : null;
  const started = fields.some((f) => f.trim() !== "");

  return (
    <>
      <Card>
        {fields.map((value, i) => (
          <CalcInput
            key={i}
            label={i === WEEKS - 1 ? t(`${base}.lastWeek`) : t(`${base}.weekAgo`, { n: WEEKS - 1 - i })}
            hint={i === 0 ? t(`${base}.hint`) : undefined}
            value={value}
            onChange={(v) => update(i, v)}
            error={t(`${base}.error`)}
            valid={progressionWeekKm(value) !== null}
            keyboard="decimal"
          />
        ))}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result ? (
          <>
            <ResultHero
              label={t(`${base}.result`)}
              value={result.minKm === result.maxKm ? formatDistance(result.maxKm, 1) : `${formatDistance(result.minKm, 1)}–${formatDistance(result.maxKm, 1)}`}
              unit={t("calc.common.km")}
              note={result.reason}
            />
            <ResultNote text={result.note} />
          </>
        ) : started ? (
          <ResultNote text={weeks ? t(`${base}.noRuns`) : t(`${base}.incomplete`)} />
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )}
      </Card>
    </>
  );
}
