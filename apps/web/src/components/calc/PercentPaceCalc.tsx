"use client";

import { useState } from "react";
import { formatPace } from "@wydolni/core/time";
import { paceAtPercent, percentPaceTable, PERCENT_PACE_RANGE } from "@wydolni/core/percent-pace";
import { formatDecimal } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

/** „Procent tempa”: tempo odniesienia → tempa przy 80–110% prędkości i przy własnym procencie. Liczy @wydolni/core. */
export function PercentPaceCalc() {
  const base = "calc.calculators.percentPace";
  const [pace, setPace] = useState("");
  const [percent, setPercent] = useState("");

  const paceS = paceValue(pace, "km");
  const customPercent = numberValue(percent, PERCENT_PACE_RANGE.percent.min, PERCENT_PACE_RANGE.percent.max);
  const custom = paceS !== null && customPercent !== null ? paceAtPercent(paceS, customPercent) : null;
  const rows = paceS !== null ? percentPaceTable(paceS) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField
            label={t(`${base}.percentLabel`)}
            hint={t(`${base}.percentHint`)}
            value={percent}
            onChange={setPercent}
            error={t(`${base}.percentError`)}
            valid={customPercent !== null || percent.trim() === ""}
            inputMode="decimal"
          />
        </>
      }
      result={
        rows ? (
          <div className="flex flex-col gap-6">
            {custom ? <ResultHero label={t(`${base}.result`)} value={formatPace(custom.paceSPerKm)} unit="/km" /> : null}
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[{ label: t(`${base}.colPercent`) }, { label: t(`${base}.colPace`), numeric: true }, { label: t(`${base}.colSpeed`), numeric: true }]}
              rows={rows.map((r) => [`${r.percent}%`, `${formatPace(r.paceSPerKm)}/km`, `${formatDecimal(r.speedKmh, 1)} km/h`])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
