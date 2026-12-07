"use client";

import { Disclosure } from "@/components/ui/Disclosure";
import { useState } from "react";
import { encodeCalcState } from "@wydolni/core/calc-state";
import {
  formatDecimal,
  PREDICTION_RANGE_KM,
  PREDICTION_TARGETS,
  predictionHeadlineTarget,
  predictionTable,
  RACE_DISTANCES,
  raceDistanceKm,
  type DistanceUnit,
} from "@wydolni/core/calculators";
import { fitnessIndex } from "@wydolni/core/paces";
import { effortCrossCheck } from "@wydolni/core/personal-exponent";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { formatPaceRange, formatTimeRange } from "./format";
import { NextStepPlan } from "./NextStepPlan";
import { ShareResult, useLinkState } from "./share";
import { predictExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultList, ResultNote, ResultTable } from "./results";
import { SectionTitle } from "@/components/ui/SectionTitle";

const nameOf = (km: number) => {
  const d = RACE_DISTANCES.find((r) => Math.abs(r.km - km) < 1e-6);
  return d ? t(`calc.distances.${d.id}`) : "";
};

export function PredictCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [distance2, setDistance2] = useState<DistanceValue>({ choice: "5k", custom: "" });
  const [time2, setTime2] = useState("");

  useLinkState("predict", (s) => {
    setUnit(s.unit as DistanceUnit);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setDistance2({ choice: (s.distance2 ?? "5k") as DistanceValue["choice"], custom: s.distance2Custom ?? "" });
    setTime2(s.time2 ?? "");
  });

  const fromKm = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const index = fromKm !== null && seconds !== null ? fitnessIndex(fromKm, seconds) : null;
  const rows =
    fromKm !== null && seconds !== null ? predictionTable(seconds, fromKm, PREDICTION_TARGETS.map(raceDistanceKm)) : [];
  const headTarget = fromKm !== null ? predictionHeadlineTarget(fromKm) : null;
  const headRow = headTarget !== null ? rows.find((r) => Math.abs(r.distanceKm - raceDistanceKm(headTarget)) < 1e-6) : undefined;
  const outOfRange = fromKm !== null && (fromKm < PREDICTION_RANGE_KM.min - 1e-9 || fromKm > PREDICTION_RANGE_KM.max + 1e-9);
  const fromKm2 = distanceKm(distance2, unit);
  const seconds2 = clockValue(time2);
  const cross =
    fromKm !== null && seconds !== null && fromKm2 !== null && seconds2 !== null
      ? effortCrossCheck({ km: fromKm, seconds }, { km: fromKm2, seconds: seconds2 })
      : null;
  const shareState = { unit, distance: distance.choice, distanceCustom: distance.custom, time, distance2: distance2.choice, distance2Custom: distance2.custom, time2 };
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
          <Disclosure summary={t("calc.calculators.predict.cross.summary")} defaultOpen={time2 !== ""}>
            <div className="flex flex-col gap-4">
              <DistanceField label={t("calc.calculators.predict.cross.distance")} value={distance2} onChange={setDistance2} unit={unit} />
              <TimeField label={t("calc.calculators.predict.cross.time")} value={time2} onChange={setTime2} />
            </div>
          </Disclosure>
        </>
      }
      result={
        index !== null && rows.length > 0 ? (
          <>
            {headRow && headTarget ? (
              <ResultHero
                label={t("calc.calculators.predict.headline", { distance: t(`calc.distances.${headTarget}`) })}
                value={formatTimeRange(headRow.prediction.range.fast, headRow.prediction.range.slow)}
                note={t("calc.calculators.predict.headlineNote")}
              />
            ) : (
              <ResultHero label={t("calc.calculators.predict.index")} value={formatDecimal(index, 1)} note={t("calc.calculators.predict.indexHint")} />
            )}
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
            {headRow ? (
              <ResultList items={[{ label: t("calc.calculators.predict.index"), value: formatDecimal(index, 1) }]} />
            ) : null}
            {cross ? (
              <div aria-live="polite" className="flex flex-col gap-3">
                <SectionTitle>{t("calc.calculators.predict.cross.title")}</SectionTitle>
                <ResultNote tone={cross.agreement === "wide" ? "warn" : "muted"}>
                  {t("calc.calculators.predict.cross.spread").replace("{value}", formatDecimal(cross.spreadPct, 1))}
                  {" — "}
                  {t(`calc.calculators.predict.cross.${cross.agreement}`)}
                </ResultNote>
                <ResultTable
                  label={t("calc.calculators.predict.cross.title")}
                  columns={[
                    { label: t("calc.common.distance") },
                    { label: t("calc.calculators.predict.cross.colFirst"), numeric: true },
                    { label: t("calc.calculators.predict.cross.colSecond"), numeric: true },
                    ...(cross.exponent !== null ? [{ label: t("calc.calculators.predict.cross.colPersonal"), numeric: true }] : []),
                  ]}
                  rows={cross.rows.map((r) => [
                    t(`calc.calculators.personalExponent.distance.${r.id}`),
                    formatDuration(r.fromASeconds),
                    formatDuration(r.fromBSeconds),
                    ...(r.personalSeconds !== null ? [<span key="p" className="font-semibold">{formatDuration(r.personalSeconds)}</span>] : []),
                  ])}
                />
                {cross.exponent === null ? <ResultNote>{t("calc.calculators.predict.cross.noPersonal")}</ResultNote> : null}
              </div>
            ) : null}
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
