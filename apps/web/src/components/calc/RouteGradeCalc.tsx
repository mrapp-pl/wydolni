"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { routeGrade, ROUTE_GRADE_RANGE } from "@wydolni/core/route-grade";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

/** Liczba z pola w zakresie [min, max]; null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Nachylenie trasy”: długość + suma podbiegów → średnie nachylenie w % i stopniach. Liczy @wydolni/core. */
export function RouteGradeCalc() {
  const base = "calc.calculators.routeGrade";
  const [distance, setDistance] = useState("");
  const [climb, setClimb] = useState("");

  const km = rangedNumber(distance, ROUTE_GRADE_RANGE.distanceKm.min, ROUTE_GRADE_RANGE.distanceKm.max);
  const gain = rangedNumber(climb, ROUTE_GRADE_RANGE.climbM.min, ROUTE_GRADE_RANGE.climbM.max);
  const ready = km !== null && gain !== null;
  const result = ready ? routeGrade(km, gain) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.distanceLabel`)} hint={t(`${base}.distanceHint`)} value={distance} onChange={setDistance} error={t(`${base}.distanceError`)} valid={km !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.climbLabel`)} hint={t(`${base}.climbHint`)} value={climb} onChange={setClimb} error={t(`${base}.climbError`)} valid={gain !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(result.gradePct, 1)} unit="%" />
            <ResultList
              items={[
                { label: t(`${base}.angle`), value: formatDecimal(result.angleDeg, 1), unit: t(`${base}.degrees`) },
                { label: t(`${base}.perKm`), value: formatDecimal(result.climbPerKm, 1), unit: t(`${base}.mPerKm`) },
              ]}
            />
            {result.steep ? <ResultNote>{t(`${base}.steep`)}</ResultNote> : null}
          </div>
        ) : (
          <ResultEmpty text={ready ? t(`${base}.tooSteep`) : t(`${base}.empty`)} />
        )
      }
    />
  );
}
