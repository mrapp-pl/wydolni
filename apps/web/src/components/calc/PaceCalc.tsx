"use client";

import { Disclosure } from "@/components/ui/Disclosure";
import { useState } from "react";
import {
    formatDecimal,
  formatDistance,
  lapTimeSeconds,
  paceBand,
  fromKm,
  paceInUnit,
  solvePaceTimeDistance,
  toKm,
  TRACK_LAPS_M,
  type DistanceUnit,
  type SolveFor,
} from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { encodeCalcState } from "@wydolni/core/calc-state";
import { useLinkState, ShareResult } from "./share";
import { CalcLayout, clockValue, DistanceField, distanceKm, PaceField, paceValue, Segmented, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { NextStepPlan } from "./NextStepPlan";
import { paceExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultList, ResultNote, ResultTable } from "./results";
import { SectionTitle } from "@/components/ui/SectionTitle";

export function PaceCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [solveFor, setSolveFor] = useState<SolveFor>("pace");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [pace, setPace] = useState("");
  const [step, setStep] = useState<"1" | "5">("1");
  const [negative, setNegative] = useState<"0" | "2" | "4">("0");

  useLinkState("pace", (s) => {
    setUnit(s.unit as DistanceUnit);
    setSolveFor(s.solveFor as SolveFor);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setPace(s.pace ?? "");
    setStep(s.step as "1" | "5");
    setNegative(s.negative as "0" | "2" | "4");
  });

  const result = solvePaceTimeDistance({
    solveFor,
    distanceKm: solveFor === "distance" ? null : distanceKm(distance, unit),
    timeSeconds: solveFor === "time" ? null : clockValue(time),
    paceSecPerKm: solveFor === "pace" ? null : paceValue(pace, unit),
  });

  const unitLabel = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  const otherUnit: DistanceUnit = unit === "km" ? "mi" : "km";
  const splits = result ? paceBand({ distanceKm: result.distanceKm, timeSeconds: result.timeSeconds, stepKm: toKm(Number(step), unit), negativePercent: Number(negative) }) : [];

  const hero = result
    ? solveFor === "pace"
      ? { label: t("calc.calculators.pace.solve.pace"), value: formatPace(paceInUnit(result.paceSecPerKm, unit)), unit: unitLabel }
      : solveFor === "time"
        ? { label: t("calc.calculators.pace.solve.time"), value: formatDuration(result.timeSeconds) }
        : {
            label: t("calc.calculators.pace.solve.distance"),
            value: formatDistance(fromKm(result.distanceKm, unit)),
            unit: unit === "mi" ? t("calc.common.mi") : t("calc.common.km"),
          }
    : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.pace.solveFor")}
            value={solveFor}
            onChange={setSolveFor}
            options={(["pace", "time", "distance"] as const).map((v) => ({ value: v, label: t(`calc.calculators.pace.solve.${v}`) }))}
          />
          {solveFor !== "distance" ? <DistanceField value={distance} onChange={setDistance} unit={unit} /> : null}
          {solveFor !== "time" ? <TimeField value={time} onChange={setTime} /> : null}
          {solveFor !== "pace" ? <PaceField value={pace} onChange={setPace} unit={unit} /> : null}
          <Disclosure summary={t("calc.common.advanced")}>
            <UnitSwitch value={unit} onChange={setUnit} />
          </Disclosure>
        </>
      }
      result={
        result && hero ? (
          <>
            <ResultHero label={hero.label} value={hero.value} unit={hero.unit} />
            <ResultList
              items={[
                ...(solveFor !== "pace"
                  ? [{ label: t("calc.common.pace"), value: formatPace(paceInUnit(result.paceSecPerKm, unit)), unit: unitLabel }]
                  : []),
                {
                  label: t("calc.calculators.pace.otherUnit"),
                  value: formatPace(paceInUnit(result.paceSecPerKm, otherUnit)),
                  unit: otherUnit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm"),
                },
              ]}
            />
            <Disclosure summary={t("calc.calculators.pace.moreFigures")}>
              <ResultList
                items={[
                  { label: t("calc.calculators.pace.speed"), value: formatDecimal(result.speedKmh, 1), unit: t("calc.common.kmh") },
                  { label: t("calc.calculators.pace.speed"), value: formatDecimal(result.speedMph, 2), unit: t("calc.common.mph") },
                  ...TRACK_LAPS_M.map((m) => ({ label: t("calc.calculators.pace.lap", { m }), value: formatDuration(lapTimeSeconds(result.paceSecPerKm, m) ?? Number.NaN) })),
                ]}
              />
            </Disclosure>
            <div className="flex max-w-md flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SectionTitle>{t("calc.calculators.pace.splits")}</SectionTitle>
                <Segmented
                  label={t("calc.calculators.pace.splitsStep")}
                  hideLabel
                  value={step}
                  onChange={setStep}
                  options={[
                    { value: "1", label: t("calc.calculators.pace.splitStep1", { unit: unit === "mi" ? "mi" : "km" }) },
                    { value: "5", label: t("calc.calculators.pace.splitStep5", { unit: unit === "mi" ? "mi" : "km" }) },
                  ]}
                />
              </div>
              <Segmented
                label={t("calc.calculators.pace.splitsStrategy")}
                value={negative}
                onChange={setNegative}
                options={[
                  { value: "0", label: t("calc.calculators.pace.strategyEven") },
                  { value: "2", label: t("calc.calculators.pace.strategyNegative", { percent: "2" }) },
                  { value: "4", label: t("calc.calculators.pace.strategyNegative", { percent: "4" }) },
                ]}
              />
              {splits.length > 0 && result ? (
                <div className="pace-band flex flex-col gap-3">
                  <p className="hidden print:block">
                    {t("calc.calculators.pace.bandTitle", {
                      distance: `${formatDistance(fromKm(result.distanceKm, unit))} ${unit === "mi" ? "mi" : "km"}`,
                      time: formatDuration(result.timeSeconds),
                    })}
                    {Number(negative) > 0 ? ` — ${t("calc.calculators.pace.strategyNegative", { percent: negative })}` : ""}
                  </p>
                  <ResultTable
                    label={t("calc.calculators.pace.name")}
                    columns={[
                      { label: t("calc.common.distance") },
                      { label: t("calc.common.time"), numeric: true },
                      { label: `${t("calc.common.pace")} ${unitLabel}`, numeric: true },
                    ]}
                    rows={splits.map((s) => [
                      <span key="d" className="font-numeric">{`${formatDistance(fromKm(s.distanceKm, unit))} ${unit === "mi" ? "mi" : "km"}`}</span>,
                      formatDuration(s.elapsedSeconds),
                      formatPace(paceInUnit(s.paceSecPerKm, unit)),
                    ])}
                  />
                </div>
              ) : (
                <ResultNote>{t("calc.calculators.pace.splitsTooMany")}</ResultNote>
              )}
              {splits.length > 0 ? (
                <Button variant="secondary" size="sm" onClick={() => window.print()} className="self-start print:hidden">
                  {t("calc.calculators.pace.print")}
                </Button>
              ) : null}
            </div>
            <NextStepPlan distanceKm={result.distanceKm} />
            <ShareResult
              id="pace"
              state={{ unit, solveFor, distance: distance.choice, distanceCustom: distance.custom, time, pace, step, negative }}
            />
            <a
              href={`/kalkulatory/tempo-czas-dystans/karta?${encodeCalcState("pace", { unit, solveFor, distance: distance.choice, distanceCustom: distance.custom, time, pace, step, negative })}`}
              download="tempo-czas-dystans.png"
              className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
            >
              {t("calc.common.downloadCard")}
            </a>
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.pace.empty")} example={{ id: "pace", value: paceExample() }} />
        )
      }
    />
  );
}
