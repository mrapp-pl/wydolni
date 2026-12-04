"use client";

import { useState } from "react";
import { formatDecimal, kmEffort, parseDecimal } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { kmEffortExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Metry przewyższenia w górę: 0 lub więcej, do 20 000 (pusty tekst = brak wartości). */
export function gainMeters(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n <= 20000 ? n : null;
}

/** Km-effort (dystans + D+/100) i opcjonalnie tempo na km-effort. Liczy @wydolni/core. */
export function KmEffortCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "custom", custom: "" });
  const [gain, setGain] = useState("");
  const [time, setTime] = useState("");
  const base = "calc.calculators.kmEffort";

  const km = distanceKm(distance, "km");
  const gainM = gainMeters(gain);
  const timeS = time.trim() === "" ? undefined : clockValue(time);
  const result = km !== null && gainM !== null && timeS !== null ? kmEffort(km, gainM, timeS) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <CalcField
            label={t(`${base}.gainLabel`)}
            value={gain}
            onChange={setGain}
            error={t(`${base}.gainError`)}
            valid={gainM !== null}
            inputMode="numeric"
          />
          <TimeField label={t(`${base}.timeLabel`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} />
        </>
      }
      result={
        result && km !== null ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={formatDecimal(result.effortKm, 1)}
              unit="km-effort"
              note={t(`${base}.resultNote`, { km: formatDecimal(km, 1), gain: formatDecimal(result.fromGainKm, 1) })}
            />
            {result.paceSecPerEffortKm !== null ? (
              <ResultList
                items={[{ label: t(`${base}.paceLabel`), value: formatPace(Math.round(result.paceSecPerEffortKm)), unit: t("calc.common.perKm") }]}
              />
            ) : null}
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} example={{ id: "kmEffort", value: kmEffortExample() }} />
        )
      }
    />
  );
}
