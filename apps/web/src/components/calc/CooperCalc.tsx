"use client";

import { useState } from "react";
import { COOPER_RANGE_M, formatDecimal, vo2maxCooper } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue } from "./fields";
import { ResultEmpty, ResultHero } from "./results";

export function CooperCalc() {
  const [distance, setDistance] = useState("");
  const meters = numberValue(distance, COOPER_RANGE_M.min - 1, COOPER_RANGE_M.max);
  const vo2 = meters !== null ? vo2maxCooper(meters) : null;

  return (
    <CalcLayout
      inputs={
        <CalcField
          label={t("calc.calculators.cooper.distance")}
          hint={t("calc.calculators.cooper.distanceHint")}
          value={distance}
          onChange={setDistance}
          error={t("calc.calculators.cooper.distanceError")}
          valid={vo2 !== null}
          inputMode="numeric"
        />
      }
      result={
        vo2 !== null ? (
          <ResultHero label={t("calc.calculators.cooper.result")} value={formatDecimal(vo2, 1)} unit={t("calc.calculators.cooper.unit")} />
        ) : (
          <ResultEmpty text={t("calc.calculators.cooper.empty")} />
        )
      }
    />
  );
}
