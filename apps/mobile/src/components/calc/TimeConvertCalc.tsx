import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { fromDecimalMinutes, toDecimalMinutes } from "@wydolni/core/time-convert";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, Chips, clockValue, ResultEmpty, ResultHero } from "./parts";

// Wzór: apps/web/src/components/calc/TimeConvertCalc.tsx (bez trybu sumy listy czasów; ten zostaje na stronie).

type Mode = "toDecimal" | "fromDecimal";

export function TimeConvertCalc() {
  const base = "calc.calculators.timeConvert";
  const [mode, setMode] = useState<Mode>("toDecimal");
  const [time, setTime] = useState("");
  const [decimal, setDecimal] = useState("");

  const timeSeconds = clockValue(time);
  const decimalNumber = parseDecimal(decimal);
  const toDecimal = timeSeconds !== null ? toDecimalMinutes(timeSeconds) : null;
  const fromDecimal = decimalNumber !== null ? fromDecimalMinutes(decimalNumber) : null;

  return (
    <>
      <Card>
        <Chips
          label={t(`${base}.modeLabel`)}
          value={mode}
          onChange={setMode}
          options={[
            { value: "toDecimal", label: t(`${base}.modeToDecimal`) },
            { value: "fromDecimal", label: t(`${base}.modeFromDecimal`) },
          ]}
          scroll
        />
        {mode === "toDecimal" ? (
          <CalcInput label={t(`${base}.timeLabel`)} hint={t(`${base}.timeHint`)} value={time} onChange={setTime} error={t(`${base}.timeError`)} valid={toDecimal !== null} />
        ) : (
          <CalcInput label={t(`${base}.decimalLabel`)} hint={t(`${base}.decimalHint`)} value={decimal} onChange={setDecimal} error={t(`${base}.decimalError`)} valid={fromDecimal !== null} keyboard="decimal" />
        )}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {mode === "toDecimal" && toDecimal !== null ? (
          <ResultHero label={t(`${base}.resultDecimal`)} value={formatDecimal(toDecimal, 2)} unit={t(`${base}.unitMin`)} />
        ) : mode === "fromDecimal" && fromDecimal !== null ? (
          <ResultHero label={t(`${base}.resultTime`)} value={formatDuration(fromDecimal)} />
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )}
      </Card>
    </>
  );
}
