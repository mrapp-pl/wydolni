import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { carboLoading } from "@wydolni/core/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CalcInput, clockValue, numberValue, ResultEmpty, ResultHero, ResultNote, ResultRow, TimeInput } from "./parts";

// Wzór: apps/web/src/components/calc/CarboCalc.tsx. Masa ciała nie wychodzi z urządzenia (brak zapisu).

/** Gramy zaokrąglone do 10 g — dokładniej i tak nie da się zjeść. */
const grams = (g: number) => String(Math.round(g / 10) * 10);

export function CarboCalc() {
  const [weight, setWeight] = useState("");
  const [time, setTime] = useState("");

  const weightKg = numberValue(weight, 29.9, 200);
  const seconds = clockValue(time);
  const plan = weightKg !== null && seconds !== null ? carboLoading({ weightKg, expectedMinutes: seconds / 60 }) : null;
  // carboLoading rozróżnia bieg długi (≥ 90 min, ładowanie 1–3 dni) od krótszego (1 dzień).
  const long = plan !== null && plan.days.max > 1;

  return (
    <>
      <Card>
        <CalcInput
          label={t("calc.calculators.carbo.weight")}
          hint={t("calc.calculators.carbo.weightHint")}
          value={weight}
          onChange={setWeight}
          error={t("calc.calculators.carbo.weightError")}
          valid={weightKg !== null}
          keyboard="decimal"
        />
        <TimeInput label={t("calc.calculators.carbo.expected")} value={time} onChange={setTime} />
      </Card>

      <Card accessibilityLiveRegion="polite">
        {plan ? (
          <>
            <ResultHero
              label={t("calc.calculators.carbo.perDay")}
              value={t("calc.calculators.carbo.grams", { min: grams(plan.dailyG.min), max: grams(plan.dailyG.max) })}
            />
            <ResultRow
              first
              cells={[
                t("calc.calculators.carbo.daysLabel"),
                plan.days.max > 1 ? t("calc.calculators.carbo.days", { min: plan.days.min, max: plan.days.max }) : t("calc.calculators.carbo.oneDay"),
              ]}
            />
            <ResultRow
              cells={[
                t("calc.calculators.carbo.perKgLabel"),
                t("calc.calculators.carbo.perKg", { min: formatDecimal(plan.gPerKg.min, 0), max: formatDecimal(plan.gPerKg.max, 0) }),
              ]}
            />
            <ResultNote text={long ? t("calc.calculators.carbo.long") : t("calc.calculators.carbo.short")} />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.carbo.empty")} />
        )}
      </Card>
    </>
  );
}
