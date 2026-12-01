"use client";

import { useState } from "react";
import { RUN_KCAL_RANGE, runKcalEstimate } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue } from "./fields";
import { ResultEmpty, ResultHero, ResultNote } from "./results";

export function RunKcalCalc() {
  const [weight, setWeight] = useState("");
  const [distance, setDistance] = useState("");
  const weightKg = numberValue(weight, RUN_KCAL_RANGE.weightKg.min - 1e-9, RUN_KCAL_RANGE.weightKg.max);
  const distanceKm = numberValue(distance, RUN_KCAL_RANGE.distanceKm.min - 1e-9, RUN_KCAL_RANGE.distanceKm.max);
  const result = weightKg !== null && distanceKm !== null ? runKcalEstimate(weightKg, distanceKm) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField
            label={t("calc.calculators.runKcal.weight")}
            hint={t("calc.calculators.runKcal.weightHint")}
            value={weight}
            onChange={setWeight}
            error={t("calc.calculators.runKcal.weightError")}
            valid={weightKg !== null}
            inputMode="decimal"
          />
          <CalcField
            label={t("calc.calculators.runKcal.distance")}
            hint={t("calc.calculators.runKcal.distanceHint")}
            value={distance}
            onChange={setDistance}
            error={t("calc.calculators.runKcal.distanceError")}
            valid={distanceKm !== null}
            inputMode="decimal"
          />
        </>
      }
      result={
        result ? (
          <>
            <ResultHero label={t("calc.calculators.runKcal.result")} value={String(result.kcal)} unit={t("calc.calculators.runKcal.unit")} />
            <p className="text-sm text-muted">
              {t("calc.calculators.runKcal.perKm")}: <span className="font-numeric font-semibold">{result.kcalPerKm}</span> {t("calc.calculators.runKcal.unit")}
            </p>
            <ResultNote>{t("calc.calculators.runKcal.estimate")}</ResultNote>
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.runKcal.empty")} />
        )
      }
    />
  );
}
