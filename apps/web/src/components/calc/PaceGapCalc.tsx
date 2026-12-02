"use client";

import { useState } from "react";
import { parseDecimal } from "@wydolni/core/calculators";
import { paceGap, PACE_GAP_RANGE } from "@wydolni/core/pace-gap";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Sekundy na metry”: tempo + strata w sekundach → strata w metrach. Liczy @wydolni/core. */
export function PaceGapCalc() {
  const base = "calc.calculators.paceGap";
  const [pace, setPace] = useState("");
  const [gap, setGap] = useState("");

  const paceS = paceValue(pace, "km");
  const parsed = parseDecimal(gap);
  const gapS = parsed !== null && parsed >= PACE_GAP_RANGE.gapSeconds.min && parsed <= PACE_GAP_RANGE.gapSeconds.max ? parsed : null;
  const result = paceS !== null && gapS !== null ? paceGap(paceS, gapS) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.gapLabel`)} hint={t(`${base}.gapHint`)} value={gap} onChange={setGap} error={t(`${base}.gapError`)} valid={gapS !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={String(result.gapMeters)} unit={t(`${base}.meters`)} />
            <ResultList items={[{ label: t(`${base}.per100`), value: String(result.secondsPer100m), unit: t(`${base}.seconds`) }]} />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
