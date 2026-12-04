"use client";

import { useState } from "react";
import { COOPER_RANGE_M, cooperEquivalents, formatDecimal, formatDistance, vo2maxCooper } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue } from "./fields";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

export function CooperCalc() {
  const [distance, setDistance] = useState("");
  useLinkState("cooper", (s) => setDistance(s.distance ?? ""));
  const meters = numberValue(distance, COOPER_RANGE_M.min - 1, COOPER_RANGE_M.max);
  const vo2 = meters !== null ? vo2maxCooper(meters) : null;
  const equivalents = meters !== null ? cooperEquivalents(meters) : null;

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
          <>
            <ResultHero label={t("calc.calculators.cooper.result")} value={formatDecimal(vo2, 1)} unit={t("calc.calculators.cooper.unit")} />
            {equivalents ? (
              <>
                <ResultTable
                  caption={t("calc.calculators.cooper.equivalents")}
                  columns={[
                    { label: t("calc.common.distance") },
                    { label: t("calc.common.time"), numeric: true },
                    { label: t("calc.common.pace") + " min/km", numeric: true },
                  ]}
                  rows={equivalents.map((e) => [
                    <span key="d" className="font-medium whitespace-nowrap">{`${formatDistance(e.distanceKm, 1)} km`}</span>,
                    <span key="t" className="font-semibold">{formatDuration(Math.round(e.timeSeconds))}</span>,
                    formatPace(e.paceSPerKm),
                  ])}
                />
                <ResultNote>{t("calc.calculators.cooper.equivalentsNote")}</ResultNote>
              </>
            ) : null}
            <ShareResult id="cooper" state={{ distance }} />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.cooper.empty")} />
        )
      }
    />
  );
}
