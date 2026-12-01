"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { altitudePace, ALTITUDE_PACE_RANGE } from "@wydolni/core/altitude-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";
import { rangeValue } from "./OutfitCalc";

/** „Tempo na wysokości”: planowane tempo + wysokość → orientacyjne tempo na ten sam wysiłek. Liczy @wydolni/core. */
export function AltitudePaceCalc() {
  const base = "calc.calculators.altitudePace";
  const [pace, setPace] = useState("");
  const [altitude, setAltitude] = useState("");

  const paceSec = paceValue(pace, "km");
  const altitudeM = rangeValue(altitude, ALTITUDE_PACE_RANGE.altitudeM.min, ALTITUDE_PACE_RANGE.altitudeM.max);
  const result = paceSec !== null && altitudeM !== null ? altitudePace(paceSec, altitudeM) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.altitudeLabel`)} hint={t(`${base}.altitudeHint`)} value={altitude} onChange={setAltitude} error={t(`${base}.altitudeError`)} valid={altitudeM !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.change`), value: `${result.changePct > 0 ? "+" : ""}${formatDecimal(result.changePct, 1)}%` },
                { label: t(`${base}.extra`), value: formatDecimal(result.extraSecPerKm, 0), unit: t(`${base}.extraUnit`) },
              ]}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
