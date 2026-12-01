"use client";

import { useState } from "react";
import { climbTime, formatDecimal, MAX_VERTICAL_SPEED_M_PER_H, verticalSpeed } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, numberValue, TimeField } from "./fields";
import { gainMeters } from "./KmEffortCalc";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Prędkość pionowa (m/h) z przewyższenia i czasu podbiegu. Liczy @wydolni/core. */
export function VerticalSpeedCalc() {
  const [gain, setGain] = useState("");
  const [time, setTime] = useState("");
  const [vam, setVam] = useState("");
  const base = "calc.calculators.verticalSpeed";

  const gainM = gainMeters(gain);
  const timeS = clockValue(time);
  const result = gainM !== null && timeS !== null ? verticalSpeed(gainM, timeS) : null;
  const vamValue = numberValue(vam, 0, MAX_VERTICAL_SPEED_M_PER_H);
  const climbS = result === null && gainM !== null && vamValue !== null && vamValue > 0 ? climbTime(gainM, vamValue) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.gainLabel`)} value={gain} onChange={setGain} error={t(`${base}.gainError`)} valid={gainM !== null && gainM > 0} inputMode="numeric" />
          <TimeField label={t(`${base}.timeLabel`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} />
          <CalcField label={t(`${base}.vamLabel`)} hint={t(`${base}.vamHint`)} value={vam} onChange={setVam} error={t(`${base}.vamError`)} valid={vam.trim() === "" || (vamValue !== null && vamValue > 0)} inputMode="numeric" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(result.metersPerHour, 0)} unit="m/h" note={t(`${base}.resultNote`)} />
            <ResultList items={[{ label: t(`${base}.per1000Label`), value: formatDuration(Math.round(result.secondsPer1000m)) }]} />
          </div>
        ) : climbS !== null ? (
          <ResultHero label={t(`${base}.climbResult`)} value={formatDuration(Math.round(climbS))} note={t(`${base}.climbNote`)} />
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
