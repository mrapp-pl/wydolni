"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { criticalSpeed } from "@wydolni/core/critical-speed";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

/** „Prędkość krytyczna”: dwa maksymalne wysiłki (2–30 min) → tempo krytyczne i zapas D′. Liczy @wydolni/core. */
export function CriticalSpeedCalc() {
  const base = "calc.calculators.criticalSpeed";
  const [distA, setDistA] = useState<DistanceValue>({ choice: "custom", custom: "3" });
  const [timeA, setTimeA] = useState("");
  const [distB, setDistB] = useState<DistanceValue>({ choice: "5k", custom: "" });
  const [timeB, setTimeB] = useState("");

  const kmA = distanceKm(distA, "km");
  const kmB = distanceKm(distB, "km");
  const secA = clockValue(timeA);
  const secB = clockValue(timeB);
  const filled = kmA !== null && kmB !== null && secA !== null && secB !== null;
  const result = filled ? criticalSpeed({ km: kmA, seconds: secA }, { km: kmB, seconds: secB }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField label={t(`${base}.distanceA`)} value={distA} onChange={setDistA} />
          <TimeField label={t(`${base}.timeA`)} value={timeA} onChange={setTimeA} />
          <DistanceField label={t(`${base}.distanceB`)} value={distB} onChange={setDistB} />
          <TimeField label={t(`${base}.timeB`)} value={timeB} onChange={setTimeB} />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.paceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.speed`), value: formatDecimal(result.speedMps * 3.6, 1), unit: t(`${base}.speedUnit`) },
                { label: t(`${base}.reserve`), value: String(result.reserveM), unit: t(`${base}.meters`) },
              ]}
            />
          </div>
        ) : filled ? (
          <ResultNote tone="warn">{t(`${base}.invalid`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
