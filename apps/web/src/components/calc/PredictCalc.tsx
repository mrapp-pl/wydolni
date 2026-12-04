"use client";

import { Disclosure } from "@/components/ui/Disclosure";
import { useState } from "react";
import { encodeCalcState } from "@wydolni/core/calc-state";
import {
  formatDecimal,
  PREDICTION_RANGE_KM,
  PREDICTION_TARGETS,
  predictionTable,
  RACE_DISTANCES,
  raceDistanceKm,
  type DistanceUnit,
} from "@wydolni/core/calculators";
import { fitnessIndex } from "@wydolni/core/paces";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { formatPaceRange, formatTimeRange } from "./format";
import { NextStepPlan } from "./NextStepPlan";
import { ShareResult, useLinkState } from "./share";
import { predictExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

const nameOf = (km: number) => {
  const d = RACE_DISTANCES.find((r) => Math.abs(r.km - km) < 1e-6);
  return d ? t(`calc.distances.${d.id}`) : "";
};

export function PredictCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");

  useLinkState("predict", (s) => {
    setUnit(s.unit as DistanceUnit);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
  });

  const fromKm = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const index = fromKm !== null && seconds !== null ? fitnessIndex(fromKm, seconds) : null;
  const rows =
    fromKm !== null && seconds !== null ? predictionTable(seconds, fromKm, PREDICTION_TARGETS.map(raceDistanceKm)) : [];
  const outOfRange = fromKm !== null && (fromKm < PREDICTION_RANGE_KM.min - 1e-9 || fromKm > PREDICTION_RANGE_KM.max + 1e-9);
  const shareState = { unit, distance: distance.choice, distanceCustom: distance.custom, time };
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <CalcLayout
      inputs={
        <>
          <Disclosure summary={t("calc.common.advanced")}>
            <UnitSwitch value={unit} onChange={setUnit} />
          </Disclosure>
          <DistanceField label={t("calc.calculators.predict.fromResult")} value={distance} onChange={setDistance} unit={unit} />
          <TimeField value={time} onChange={setTime} />
        </>
      }
      result={
        index !== null && rows.length > 0 ? (
          <>
            <ResultHero label={t("calc.calculators.predict.index")} value={formatDecimal(index, 1)} note={t("calc.calculators.predict.indexHint")} />
            {outOfRange ? <ResultNote tone="warn">{t("calc.calculators.predict.outOfRange")}</ResultNote> : null}
            <ResultTable
              label={t("calc.calculators.predict.name")}
              columns={[
                { label: t("calc.common.distance") },
                { label: t("calc.calculators.predict.range"), numeric: true },
                { label: `${t("calc.common.pace")} ${paceUnit}`, numeric: true },
                { label: t("calc.calculators.predict.riegel"), numeric: true, wideOnly: true },
                { label: t("calc.calculators.predict.formula"), numeric: true, wideOnly: true },
              ]}
              rows={rows.map(({ distanceKm: km, prediction: p }) => [
                <span key="d" className="font-medium whitespace-nowrap">
                  {nameOf(km)}
                </span>,
                <span key="r" className="font-semibold">
                  {formatTimeRange(p.range.fast, p.range.slow)}
                </span>,
                formatPaceRange({ fast: p.range.fast / km, slow: p.range.slow / km }, unit),
                <span key="ri" className="text-muted">
                  {formatDuration(p.riegel)}
                </span>,
                <span key="f" className="text-muted">
                  {formatDuration(p.formula)}
                </span>,
              ])}
            />
            <NextStepPlan distanceKm={fromKm} />
            <ShareResult id="predict" state={shareState} />
            <a
              href={`/kalkulatory/prognoza-wyniku/karta?${encodeCalcState("predict", shareState)}`}
              download="prognoza-wyniku.png"
              className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
            >
              {t("calc.common.downloadCard")}
            </a>
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.predict.empty")} example={{ id: "predict", value: predictExample() }} />
        )
      }
    />
  );
}
