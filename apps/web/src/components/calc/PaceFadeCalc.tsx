"use client";

import { useState } from "react";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { paceFade, PACE_FADE_RANGE } from "@wydolni/core/pace-fade";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Zwalnianie tempa”: tempo startowe, dystans i spadek tempa co 5 km → czas mety, średnie tempo, strata. Liczy @wydolni/core. */
export function PaceFadeCalc() {
  const base = "calc.calculators.paceFade";
  const [pace, setPace] = useState("");
  const [distance, setDistance] = useState("");
  const [fade, setFade] = useState("");

  const paceS = paceValue(pace, "km");
  const km = numberValue(distance, PACE_FADE_RANGE.distanceKm.min, PACE_FADE_RANGE.distanceKm.max);
  const fadeS = numberValue(fade, PACE_FADE_RANGE.fadeSPerKmPer5Km.min, PACE_FADE_RANGE.fadeSPerKmPer5Km.max);
  const result = paceS !== null && km !== null && fadeS !== null ? paceFade(paceS, km, fadeS) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.distanceLabel`)} hint={t(`${base}.distanceHint`)} value={distance} onChange={setDistance} error={t(`${base}.distanceError`)} valid={km !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.fadeLabel`)} hint={t(`${base}.fadeHint`)} value={fade} onChange={setFade} error={t(`${base}.fadeError`)} valid={fadeS !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(result.totalSeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.average`), value: formatPace(result.averagePaceSPerKm), unit: "/km" },
                { label: t(`${base}.last`), value: formatPace(result.lastKmPaceSPerKm), unit: "/km" },
                { label: t(`${base}.lost`), value: formatDuration(result.lostSeconds) },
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
