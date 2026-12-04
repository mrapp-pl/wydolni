"use client";

import { useState } from "react";
import { encodeCalcState } from "@wydolni/core/calc-state";
import { formatDecimal, marathonPrediction, PREDICTION_RANGE_KM, type DistanceUnit } from "@wydolni/core/calculators";
import { fitnessIndex } from "@wydolni/core/paces";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, UnitSwitch, type DistanceValue } from "./fields";
import { formatPaceRange, formatTimeRange } from "./format";
import { ShareResult, useLinkState } from "./share";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

/** Prognoza maratonu: ta sama logika co „Prognoza wyniku” (@wydolni/core), z jednym dystansem docelowym. */
export function MarathonCalc() {
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");

  useLinkState("marathon", (s) => {
    setUnit(s.unit as DistanceUnit);
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
  });

  const fromKm = distanceKm(distance, unit);
  const seconds = clockValue(time);
  const ready = fromKm !== null && seconds !== null;
  const row = ready ? marathonPrediction(seconds, fromKm) : null;
  const index = ready ? fitnessIndex(fromKm, seconds) : null;
  const outOfRange = fromKm !== null && (fromKm < PREDICTION_RANGE_KM.min - 1e-9 || fromKm > PREDICTION_RANGE_KM.max + 1e-9);
  const paceUnit = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  let result;
  if (row) {
    const p = row.prediction;
    result = (
      <>
        <ResultHero
          label={t("calc.calculators.marathon.forecast")}
          value={formatTimeRange(p.range.fast, p.range.slow)}
          note={t("calc.calculators.marathon.forecastHint")}
        />
        {outOfRange ? <ResultNote tone="warn">{t("calc.calculators.marathon.outOfRange")}</ResultNote> : null}
        <ResultTable
          label={t("calc.calculators.marathon.name")}
          columns={[{ label: t("calc.calculators.marathon.colMeasure") }, { label: t("calc.calculators.marathon.colValue"), numeric: true }]}
          rows={[
            [t("calc.calculators.marathon.pace") + ` ${paceUnit}`, formatPaceRange({ fast: p.range.fast / row.distanceKm, slow: p.range.slow / row.distanceKm }, unit)],
            [t("calc.calculators.marathon.riegel"), formatDuration(p.riegel)],
            [t("calc.calculators.marathon.formula"), formatDuration(p.formula)],
            ...(index !== null ? [[t("calc.calculators.predict.index"), formatDecimal(index, 1)]] : []),
          ]}
        />
        <ShareResult id="marathon" state={{ unit, distance: distance.choice, distanceCustom: distance.custom, time }} />
        <a
          href={`/kalkulatory/prognoza-maratonu/karta?${encodeCalcState("marathon", { unit, distance: distance.choice, distanceCustom: distance.custom, time })}`}
          download="prognoza-maratonu.png"
          className="inline-flex min-h-11 items-center self-start text-md font-semibold text-accent underline print:hidden"
        >
          {t("calc.common.downloadCard")}
        </a>
      </>
    );
  } else if (ready) {
    result = <ResultEmpty text={t("calc.calculators.marathon.sameDistance")} />;
  } else {
    result = <ResultEmpty text={t("calc.calculators.marathon.empty")} />;
  }

  return (
    <CalcLayout
      inputs={
        <>
          <UnitSwitch value={unit} onChange={setUnit} />
          <DistanceField label={t("calc.calculators.marathon.fromResult")} value={distance} onChange={setDistance} unit={unit} />
          <TimeField value={time} onChange={setTime} />
        </>
      }
      result={result}
    />
  );
}
