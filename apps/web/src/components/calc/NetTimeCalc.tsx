"use client";

import { useState } from "react";
import { netGunTime, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

/** Sekundy opóźnienia z pola (0 dozwolone); null = puste lub błędne. */
export function delaySeconds(text: string): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= 0 && n <= 3600 ? n : null;
}

/** Czas netto z czasu oficjalnego (brutto) i opóźnienia przekroczenia linii. Liczy @wydolni/core. */
export function NetTimeCalc() {
  const base = "calc.calculators.netTime";
  const [gross, setGross] = useState("");
  const [delay, setDelay] = useState("");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });

  const grossS = clockValue(gross);
  const delayS = delaySeconds(delay);
  const km = distanceKm(distance, "km");
  const result = grossS !== null && delayS !== null ? netGunTime(grossS, delayS, km ?? undefined) : null;
  const tooLong = grossS !== null && delayS !== null && result === null;

  return (
    <CalcLayout
      inputs={
        <>
          <TimeField label={t(`${base}.grossLabel`)} hint={t(`${base}.grossHint`)} value={gross} onChange={setGross} />
          <CalcField label={t(`${base}.delayLabel`)} hint={t(`${base}.delayHint`)} value={delay} onChange={setDelay} error={t(`${base}.delayError`)} valid={delayS !== null} inputMode="decimal" />
          <DistanceField value={distance} onChange={setDistance} />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(Math.round(result.netSeconds))} note={t(`${base}.resultNote`)} />
            <ResultList
              items={[
                { label: t(`${base}.saved`), value: formatDuration(Math.round(result.savedSeconds)) },
                ...(result.paceSecPerKm !== null ? [{ label: t(`${base}.pace`), value: formatPace(result.paceSecPerKm), unit: t("calc.common.perKm") }] : []),
              ]}
            />
          </div>
        ) : tooLong ? (
          <ResultNote tone="warn">{t(`${base}.tooLong`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
