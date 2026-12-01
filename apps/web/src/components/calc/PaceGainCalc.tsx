"use client";

import { useState } from "react";
import { paceGainTable, PACE_GAIN_RANGE } from "@wydolni/core/pace-gain";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

/** „Ile zyskam szybszym tempem”: tempo + zmiana (s/km) → czas przed, po i oszczędność na 5 km…maratonie. Liczy @wydolni/core. */
export function PaceGainCalc() {
  const base = "calc.calculators.paceGain";
  const [pace, setPace] = useState("");
  const [delta, setDelta] = useState("");

  const paceS = paceValue(pace, "km");
  const deltaS = numberValue(delta, PACE_GAIN_RANGE.deltaSPerKm.min - 1e-9, PACE_GAIN_RANGE.deltaSPerKm.max);
  const rows = paceS !== null && deltaS !== null ? paceGainTable(paceS, Math.round(deltaS)) : null;
  const marathon = rows?.find((r) => r.id === "marathon");

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.deltaLabel`)} hint={t(`${base}.deltaHint`)} value={delta} onChange={setDelta} error={t(`${base}.deltaError`)} valid={deltaS !== null} inputMode="numeric" />
        </>
      }
      result={
        rows && marathon && deltaS !== null ? (
          <div className="flex flex-col gap-6">
            <ResultHero label={t(`${base}.result`)} value={formatPace(paceS! - Math.round(deltaS))} unit="/km" />
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[{ label: t(`${base}.colDistance`) }, { label: t(`${base}.colBefore`), numeric: true }, { label: t(`${base}.colAfter`), numeric: true }, { label: t(`${base}.colSaved`), numeric: true }]}
              rows={rows.map((r) => [t(`${base}.distance.${r.id}`), formatDuration(r.beforeSeconds), formatDuration(r.afterSeconds), formatDuration(r.savedSeconds)])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
