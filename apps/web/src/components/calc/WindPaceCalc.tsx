"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { windPaceAdjust, WIND_RANGE } from "@wydolni/core/wind-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";
import { rangeValue } from "./OutfitCalc";

const DIRECTIONS = { head: 0, headSide: 45, side: 90, tailSide: 135, tail: 180 } as const;
type Direction = keyof typeof DIRECTIONS;

/** „Tempo na wietrze”: planowane tempo + prędkość i kierunek wiatru → orientacyjne tempo na ten sam wysiłek. Liczy @wydolni/core. */
export function WindPaceCalc() {
  const base = "calc.calculators.wind";
  const [pace, setPace] = useState("");
  const [wind, setWind] = useState("");
  const [direction, setDirection] = useState<Direction>("head");

  const paceSec = paceValue(pace, "km");
  const windMs = rangeValue(wind, WIND_RANGE.speedMs.min, WIND_RANGE.speedMs.max);
  const result = paceSec !== null && windMs !== null ? windPaceAdjust(paceSec, windMs, DIRECTIONS[direction]) : null;
  const sign = result && result.changePct > 0 ? "+" : "";
  const headLabel = result ? (result.headwindMs < 0 ? t(`${base}.headwindBack`) : t(`${base}.headwindFront`)) : "";

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.windLabel`)} hint={t(`${base}.windHint`)} value={wind} onChange={setWind} error={t(`${base}.windError`)} valid={windMs !== null} inputMode="decimal" />
          <Segmented
            label={t(`${base}.directionLabel`)}
            value={direction}
            onChange={setDirection}
            options={[
              { value: "head", label: t(`${base}.dirHead`) },
              { value: "headSide", label: t(`${base}.dirHeadSide`) },
              { value: "side", label: t(`${base}.dirSide`) },
              { value: "tailSide", label: t(`${base}.dirTailSide`) },
              { value: "tail", label: t(`${base}.dirTail`) },
            ]}
          />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.change`), value: `${sign}${formatDecimal(result.changePct, 1)}%` },
                { label: t(`${base}.headwind`), value: `${formatDecimal(Math.abs(result.headwindMs), 1)} m/s ${headLabel}` },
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
