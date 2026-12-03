import { useState } from "react";
import { formatDecimal, parseDecimalInRange } from "@wydolni/core/calculators";
import { heatPaceAdjust, HEAT_RANGE } from "@wydolni/core/heat-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, PaceInput, paceValue, ResultEmpty, ResultHero, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/HeatPaceCalc.tsx. Liczy wyłącznie heatPaceAdjust z @wydolni/core.

const base = "calc.calculators.heat";

export function HeatPaceCalc() {
  const [pace, setPace] = useState("");
  const [temp, setTemp] = useState("");
  const [humidity, setHumidity] = useState("");

  const paceSec = paceValue(pace, "km");
  const tempC = parseDecimalInRange(temp, HEAT_RANGE.tempC.min, HEAT_RANGE.tempC.max);
  const humidityPct = parseDecimalInRange(humidity, HEAT_RANGE.humidityPct.min, HEAT_RANGE.humidityPct.max);
  const result = paceSec !== null && tempC !== null && humidityPct !== null ? heatPaceAdjust(paceSec, tempC, humidityPct) : null;

  return (
    <>
      <Card>
        <PaceInput value={pace} onChange={setPace} unit="km" />
        <CalcInput label={t(`${base}.tempLabel`)} hint={t(`${base}.tempHint`)} value={temp} onChange={setTemp} error={t(`${base}.tempError`)} valid={tempC !== null} keyboard="decimal" />
        <CalcInput
          label={t(`${base}.humidityLabel`)}
          hint={t(`${base}.humidityHint`)}
          value={humidity}
          onChange={setHumidity}
          error={t(`${base}.humidityError`)}
          valid={humidityPct !== null}
          keyboard="decimal"
        />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit={t("calc.common.perKm")} />
            <ResultRow first cells={[t(`${base}.slowdown`), `${formatDecimal(result.slowdownPct, 1)}%`]} />
            <ResultRow cells={[t(`${base}.dewPoint`), `${formatDecimal(result.dewPointC, 1)} °C`]} />
          </>
        )}
      </Card>
    </>
  );
}
