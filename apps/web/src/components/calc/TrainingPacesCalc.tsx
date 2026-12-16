"use client";

import { Disclosure } from "@/components/ui/Disclosure";
import { useState } from "react";
import { encodeCalcState } from "@wydolni/core/calc-state";
import { paceInUnit, t10kFromAnyResult, type DistanceUnit } from "@wydolni/core/calculators";
import { fitnessIndex, PACE_ZONES, t10kFromResult, thresholdPace, trainingPaces } from "@wydolni/core/paces";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import {
  CalcField,
  CalcLayout,
  clockValue,
  DistanceField,
  distanceKm,
  numberValue,
  Segmented,
  TimeField,
  UnitSwitch,
  type DistanceValue,
} from "./fields";
import { formatPaceRange } from "./format";
import { ShareResult, useLinkState } from "./share";
import { trainingPacesExample } from "@wydolni/core/calc-examples";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";

type Source = "race" | "test30";

export function TrainingPacesCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [source, setSource] = useState<Source>("race");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [testKm, setTestKm] = useState("");
  const [beginner, setBeginner] = useState(false);

  useLinkState("trainingPaces", (s) => {
    setUnit(s.unit as DistanceUnit);
    setSource(s.source as Source);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setTestKm(s.testKm ?? "");
    setBeginner(s.beginner === "1");
  });
  const shareState = { unit, source, distance: distance.choice, distanceCustom: distance.custom, time, testKm, beginner: beginner ? "1" : "0" };

  const km = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const test = numberValue(testKm, 0, 15);
  const t10k =
    source === "race"
      ? km !== null && seconds !== null
        ? t10kFromAnyResult(km, seconds)
        : null
      : test !== null
        ? t10kFromResult({ kind: "test30", distanceKm: test, beginner })
        : null;
  const paces = t10k !== null ? trainingPaces(t10k) : null;
  // Indeks formy z tego samego wyniku — do progu wg wzoru Danielsa–Gilberta.
  const index =
    source === "race" ? (km !== null && seconds !== null ? fitnessIndex(km, seconds) : null) : test !== null ? fitnessIndex(test, 30 * 60) : null;
  const threshold = t10k !== null && index !== null ? thresholdPace({ t10k, fitnessIndex: index }) : null;
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.trainingPaces.basedOn")}
            value={source}
            onChange={setSource}
            options={(["race", "test30"] as const).map((v) => ({ value: v, label: t(`calc.calculators.trainingPaces.sources.${v}`) }))}
          />
          {source === "race" ? (
            <>
              <DistanceField value={distance} onChange={setDistance} unit={unit} />
              <TimeField value={time} onChange={setTime} />
            </>
          ) : (
            <>
              <CalcField
                label={t("calc.calculators.trainingPaces.test30Distance")}
                hint={t("calc.calculators.trainingPaces.test30Hint")}
                value={testKm}
                onChange={setTestKm}
                error={t("calc.common.errors.distance")}
                valid={test !== null}
                inputMode="decimal"
              />
              <label className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-3 text-md text-ink">
                <input
                  type="checkbox"
                  checked={beginner}
                  onChange={(event) => setBeginner(event.target.checked)}
                  className="size-5 accent-[var(--accent)]"
                />
                {t("calc.calculators.trainingPaces.beginner")}
              </label>
            </>
          )}
          <Disclosure summary={t("calc.common.advanced")}>
            <UnitSwitch value={unit} onChange={setUnit} />
          </Disclosure>
        </>
      }
      result={
        paces && t10k !== null ? (
          <>
            <ResultHero label={t("calc.calculators.trainingPaces.t10k")} value={formatPace(paceInUnit(t10k, unit))} unit={paceUnit} />
            <ResultTable
              label={t("calc.calculators.trainingPaces.name")}
              columns={[
                { label: t("calc.common.zone") },
                { label: `${t("calc.common.pace")} ${paceUnit}`, numeric: true },
                { label: t("calc.common.use"), wideOnly: true },
              ]}
              rows={PACE_ZONES.map((zone) => [
                // The zone name wraps under its code on a 320 px phone, so the pace column stays in view (#926).
                <span key="z" className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-numeric font-semibold whitespace-nowrap">{zone}</span>
                  <span className="text-muted">{t(`calc.zones.${zone}.name`)}</span>
                </span>,
                <span key="p" className="font-semibold">
                  {formatPaceRange(paces[zone], unit)}
                </span>,
                <span key="u" className="text-sm text-muted">
                  {t(`calc.zones.${zone}.use`)}
                </span>,
              ])}
            />
            {threshold ? (
              <>
                <ResultList
                  items={[
                    {
                      label: t("calc.calculators.trainingPaces.thresholdFormula"),
                      value: formatPaceRange(threshold.pace, unit),
                      unit: paceUnit,
                    },
                  ]}
                />
                <p className="text-sm text-muted">{t("calc.calculators.trainingPaces.thresholdNote")}</p>
              </>
            ) : null}
            <ShareResult id="trainingPaces" state={shareState} />
            <a
              href={`/kalkulatory/tempa-treningowe/karta?${encodeCalcState("trainingPaces", shareState)}`}
              download="tempa-treningowe.png"
              className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
            >
              {t("calc.common.downloadCard")}
            </a>
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.trainingPaces.empty")} example={{ id: "trainingPaces", value: trainingPacesExample() }} />
        )
      }
    />
  );
}
