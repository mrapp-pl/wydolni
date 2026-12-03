import { useState } from "react";
import { formatDecimal, parseDecimalInRange } from "@wydolni/core/calculators";
import { altitudePace, ALTITUDE_PACE_RANGE } from "@wydolni/core/altitude-pace";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, PaceInput, paceValue, ResultEmpty, ResultHero, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/AltitudePaceCalc.tsx. Liczy wyłącznie altitudePace z @wydolni/core.

const base = "calc.calculators.altitudePace";

export function AltitudePaceCalc() {
  const [pace, setPace] = useState("");
  const [altitude, setAltitude] = useState("");

  const paceSec = paceValue(pace, "km");
  const altitudeM = parseDecimalInRange(altitude, ALTITUDE_PACE_RANGE.altitudeM.min, ALTITUDE_PACE_RANGE.altitudeM.max);
  const result = paceSec !== null && altitudeM !== null ? altitudePace(paceSec, altitudeM) : null;

  return (
    <>
      <Card>
        <PaceInput value={pace} onChange={setPace} unit="km" />
        <CalcInput
          label={t(`${base}.altitudeLabel`)}
          hint={t(`${base}.altitudeHint`)}
          value={altitude}
          onChange={setAltitude}
          error={t(`${base}.altitudeError`)}
          valid={altitudeM !== null}
          keyboard="decimal"
        />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {result === null ? (
          <ResultEmpty text={t(`${base}.empty`)} />
        ) : (
          <>
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.adjustedPaceSPerKm)} unit={t("calc.common.perKm")} />
            <ResultRow first cells={[t(`${base}.change`), `${result.changePct > 0 ? "+" : ""}${formatDecimal(result.changePct, 1)}%`]} />
            <ResultRow cells={[t(`${base}.extra`), `${formatDecimal(result.extraSecPerKm, 0)} ${t(`${base}.extraUnit`)}`]} />
          </>
        )}
      </Card>
    </>
  );
}
