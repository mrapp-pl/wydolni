"use client";

import { useState } from "react";
import { formatDecimal, fitnessIndexSummary, formatDistance, paceInUnit, type DistanceUnit } from "@wydolni/core/calculators";
import { PACE_ZONES, trainingPaces } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { formatPaceRange } from "./format";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

/** Indeks formy z wyniku: równoważne czasy i tempa stref. Liczy wyłącznie @wydolni/core. */
export function FitnessIndexCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");

  const km = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const summary = km !== null && seconds !== null ? fitnessIndexSummary(km, seconds) : null;
  const paces = summary ? trainingPaces(summary.t10k) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  const base = "calc.calculators.fitnessIndex";

  return (
    <CalcLayout
      inputs={
        <>
          <UnitSwitch value={unit} onChange={setUnit} />
          <DistanceField value={distance} onChange={setDistance} unit={unit} />
          <TimeField value={time} onChange={setTime} />
        </>
      }
      result={
        summary && paces ? (
          <>
            <ResultHero label={t(`${base}.indexLabel`)} value={formatDecimal(summary.index, 1)} unit={t(`${base}.indexUnit`)} />
            <ResultTable
              caption={t(`${base}.equivalentsCaption`)}
              columns={[
                { label: t(`${base}.colDistance`) },
                { label: t(`${base}.colTime`), numeric: true },
                { label: t(`${base}.colPace`), numeric: true, wideOnly: true },
              ]}
              rows={summary.equivalents.map((e) => {
                const t0 = Math.round(e.seconds);
                return [
                  `${formatDistance(e.distanceKm, 3)} ${t("calc.common.km")}`,
                  formatDuration(t0),
                  `${formatPace(paceInUnit(e.seconds / e.distanceKm, unit))} ${paceUnit}`,
                ];
              })}
            />
            <ResultTable
              caption={t(`${base}.zonesCaption`)}
              columns={[{ label: t("calc.common.zone") }, { label: `${t("calc.common.pace")} ${paceUnit}`, numeric: true }]}
              rows={PACE_ZONES.map((zone) => [
                // The zone name wraps under its code on a 320 px phone, so the value column stays in view (#926).
                <span key="z" className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-numeric font-semibold whitespace-nowrap">{zone}</span>
                  <span className="text-muted">{t(`calc.zones.${zone}.name`)}</span>
                </span>,
                <span key="p" className="font-semibold">
                  {formatPaceRange(paces[zone], unit)}
                </span>,
              ])}
            />
          </>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
