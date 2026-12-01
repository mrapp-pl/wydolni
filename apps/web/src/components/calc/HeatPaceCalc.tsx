"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { heatPaceAdjust, HEAT_RANGE } from "@wydolni/core/heat-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";
import { rangeValue } from "./OutfitCalc";

/** „Tempo na upał”: planowane tempo + temperatura + wilgotność → orientacyjne tempo po korekcie. Liczy @wydolni/core. */
export function HeatPaceCalc() {
  const [pace, setPace] = useState("");
  const [temp, setTemp] = useState("");
  const [humidity, setHumidity] = useState("");

  const base = "calc.calculators.heat";
  const paceSec = paceValue(pace, "km");
  const tempC = rangeValue(temp, HEAT_RANGE.tempC.min, HEAT_RANGE.tempC.max);
  const humidityPct = rangeValue(humidity, HEAT_RANGE.humidityPct.min, HEAT_RANGE.humidityPct.max);
  const result = paceSec !== null && tempC !== null && humidityPct !== null ? heatPaceAdjust(paceSec, tempC, humidityPct) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.tempLabel`)} hint={t(`${base}.tempHint`)} value={temp} onChange={setTemp} error={t(`${base}.tempError`)} valid={tempC !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.humidityLabel`)} hint={t(`${base}.humidityHint`)} value={humidity} onChange={setHumidity} error={t(`${base}.humidityError`)} valid={humidityPct !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.slowdown`), value: `${formatDecimal(result.slowdownPct, 1)}%` },
                { label: t(`${base}.dewPoint`), value: `${formatDecimal(result.dewPointC, 1)} °C` },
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
