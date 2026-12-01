"use client";

import { useState } from "react";
import { trackSplits } from "@wydolni/core/track-splits";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

/** „Czasy odcinków na bieżni”: tempo → czasy 200–1600 m. Liczy @wydolni/core. */
export function TrackSplitsCalc() {
  const base = "calc.calculators.trackSplits";
  const [pace, setPace] = useState("");
  const paceS = paceValue(pace, "km");
  const rows = paceS !== null ? trackSplits(paceS) : null;
  const lap = rows?.find((r) => r.distanceM === 400);

  return (
    <CalcLayout
      inputs={<PaceField value={pace} onChange={setPace} unit="km" />}
      result={
        rows && lap ? (
          <div className="flex flex-col gap-6">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(lap.seconds)} unit="" />
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[{ label: t(`${base}.colDistance`) }, { label: t(`${base}.colTime`), numeric: true }]}
              rows={rows.map((r) => [`${r.distanceM} m`, formatDuration(r.seconds)])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
