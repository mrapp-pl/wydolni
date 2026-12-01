"use client";

import { useState } from "react";
import { naismithTime, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, DistanceField, distanceKm, type DistanceValue } from "./fields";
import { gainMeters } from "./KmEffortCalc";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Czas marszu w górach wg reguły Naismitha (dystans + podejścia). Liczy @wydolni/core. */
export function NaismithCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "custom", custom: "" });
  const [gain, setGain] = useState("");
  const [speed, setSpeed] = useState("");
  const base = "calc.calculators.naismith";

  const km = distanceKm(distance, "km");
  const gainM = gainMeters(gain);
  const speedKmh = speed.trim() === "" ? undefined : parseDecimal(speed);
  const result = km !== null && gainM !== null && speedKmh !== null ? naismithTime(km, gainM, speedKmh) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <CalcField label={t(`${base}.gainLabel`)} value={gain} onChange={setGain} error={t(`${base}.gainError`)} valid={gainM !== null} inputMode="numeric" />
          <CalcField
            label={t(`${base}.speedLabel`)}
            hint={t(`${base}.speedHint`)}
            value={speed}
            onChange={setSpeed}
            error={t(`${base}.speedError`)}
            valid={speedKmh !== null && (speedKmh === undefined || (speedKmh >= 0.5 && speedKmh <= 8))}
            inputMode="decimal"
          />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(Math.round(result.totalSeconds))} note={t(`${base}.resultNote`)} />
            <ResultList
              items={[
                { label: t(`${base}.distancePart`), value: formatDuration(Math.round(result.distanceSeconds)) },
                { label: t(`${base}.ascentPart`), value: formatDuration(Math.round(result.ascentSeconds)) },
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
