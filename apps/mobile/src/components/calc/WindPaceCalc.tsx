import { useState } from "react";
import { formatDecimal, parseDecimalInRange } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { windPaceAdjust, WIND_RANGE } from "@wydolni/core/wind-pace";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, Chips, PaceInput, paceValue, ResultEmpty, ResultHero, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/WindPaceCalc.tsx. Liczy wyłącznie windPaceAdjust z @wydolni/core.

const base = "calc.calculators.wind";

const DIRECTIONS = { head: 0, headSide: 45, side: 90, tailSide: 135, tail: 180 } as const;
type Direction = keyof typeof DIRECTIONS;

export function WindPaceCalc() {
  const [pace, setPace] = useState("");
  const [wind, setWind] = useState("");
  const [direction, setDirection] = useState<Direction>("head");

  const paceSec = paceValue(pace, "km");
  const windMs = parseDecimalInRange(wind, WIND_RANGE.speedMs.min, WIND_RANGE.speedMs.max);
  const result = paceSec !== null && windMs !== null ? windPaceAdjust(paceSec, windMs, DIRECTIONS[direction]) : null;
  const sign = result && result.changePct > 0 ? "+" : "";
  const headLabel = result ? (result.headwindMs < 0 ? t(`${base}.headwindBack`) : t(`${base}.headwindFront`)) : "";

  return (
    <>
      <Card>
        <PaceInput value={pace} onChange={setPace} unit="km" />
        <CalcInput label={t(`${base}.windLabel`)} hint={t(`${base}.windHint`)} value={wind} onChange={setWind} error={t(`${base}.windError`)} valid={windMs !== null} keyboard="decimal" />
        <Chips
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
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit={t("calc.common.perKm")} />
            <ResultRow first cells={[t(`${base}.change`), `${sign}${formatDecimal(result.changePct, 1)}%`]} />
            <ResultRow cells={[t(`${base}.headwind`), `${formatDecimal(Math.abs(result.headwindMs), 1)} m/s ${headLabel}`]} />
          </>
        )}
      </Card>
    </>
  );
}
