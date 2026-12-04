import { useState } from "react";
import { formatDecimal, paceFromSpeedKmh, paceFromSpeedMs, paceInUnit, speedKmh, speedMph, speedMs, type DistanceUnit } from "@wydolni/core/calculators";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { AdvancedOptions, CalcInput, Chips, numberValue, PaceInput, paceValue, ResultEmpty, ResultHero, ResultRow, UnitChips } from "./parts";

// Wzór: apps/web/src/components/calc/SpeedCalc.tsx (bez tabel; tabele zostają na stronie).

type Mode = "pace" | "speed" | "ms";

export function SpeedCalc() {
  const [mode, setMode] = useState<Mode>("pace");
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [pace, setPace] = useState("");
  const [speed, setSpeed] = useState("");

  const paceSec = mode === "pace" ? paceValue(pace, "km") : null;
  const kmhInput = mode === "speed" ? numberValue(speed, 3 - 1e-9, 40) : null;
  const msInput = mode === "ms" ? numberValue(speed, 0.8 - 1e-9, 11) : null;
  const secPerKm = mode === "pace" ? paceSec : mode === "ms" ? (msInput !== null ? paceFromSpeedMs(msInput) : null) : kmhInput !== null ? paceFromSpeedKmh(kmhInput) : null;
  const kmh = secPerKm !== null ? speedKmh(secPerKm) : null;
  const mph = secPerKm !== null ? speedMph(secPerKm) : null;
  const ms = secPerKm !== null ? speedMs(secPerKm) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  const speedLabel = t("calc.calculators.speed.resultSpeed");
  // Wiersze pod wynikiem głównym: to, czego nie ma w nagłówku wyniku.
  const rows: string[][] =
    kmh === null || mph === null || ms === null || secPerKm === null
      ? []
      : [
          ...(mode === "pace" ? [] : [[speedLabel, `${formatDecimal(kmh, 1)} ${t("calc.common.kmh")}`]]),
          ...(mode === "pace" && unit === "mi" ? [[t("calc.common.pace"), `${formatPace(paceInUnit(secPerKm, "mi"))} ${t("calc.common.perMi")}`]] : []),
          ...(mode === "ms" ? [] : [[t("calc.calculators.speed.ms"), `${formatDecimal(ms, 2)} ${t("calc.common.ms")}`]]),
          [t("calc.calculators.speed.mph"), `${formatDecimal(mph, 2)} ${t("calc.common.mph")}`],
        ];

  return (
    <>
      <Card>
        <Chips
          label={t("calc.calculators.speed.mode")}
          value={mode}
          onChange={setMode}
          options={[
            { value: "pace", label: t("calc.calculators.speed.modePace") },
            { value: "speed", label: t("calc.calculators.speed.modeSpeed") },
            { value: "ms", label: t("calc.calculators.speed.modeMs") },
          ]}
          scroll
        />
        {mode === "pace" ? (
          <PaceInput value={pace} onChange={setPace} unit="km" />
        ) : (
          <CalcInput
            label={t(mode === "ms" ? "calc.calculators.speed.msLabel" : "calc.calculators.speed.speedLabel")}
            hint={t(mode === "ms" ? "calc.calculators.speed.msHint" : "calc.calculators.speed.speedHint")}
            value={speed}
            onChange={setSpeed}
            error={t(mode === "ms" ? "calc.calculators.speed.msError" : "calc.calculators.speed.speedError")}
            valid={mode === "ms" ? msInput !== null : kmhInput !== null}
            keyboard="decimal"
          />
        )}
        <AdvancedOptions>
          <UnitChips value={unit} onChange={setUnit} />
        </AdvancedOptions>
      </Card>

      <Card accessibilityLiveRegion="polite">
        {secPerKm === null || kmh === null || mph === null || ms === null ? (
          <ResultEmpty text={t("calc.calculators.speed.empty")} />
        ) : (
          <>
            {mode === "pace" ? (
              <ResultHero label={speedLabel} value={formatDecimal(kmh, 1)} unit={t("calc.common.kmh")} />
            ) : (
              <ResultHero label={t("calc.calculators.speed.resultPace")} value={formatPace(paceInUnit(secPerKm, unit))} unit={paceUnit} />
            )}
            {rows.map((cells, i) => (
              <ResultRow key={i} first={i === 0} cells={cells} />
            ))}
          </>
        )}
      </Card>
    </>
  );
}
