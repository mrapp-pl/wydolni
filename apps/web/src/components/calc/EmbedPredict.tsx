"use client";

import { useState } from "react";
import {
  PREDICTION_TARGETS,
  predictionTable,
  RACE_DISTANCES,
  raceDistanceKm,
  type RaceDistanceId,
} from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";
import { clockValue, SelectField, TimeField } from "./fields";
import { formatTimeRange } from "./format";
import { ResultEmpty, ResultTable } from "./results";

const EMBED_DISTANCES: RaceDistanceId[] = ["5k", "10k", "hm", "marathon"];

const nameOf = (km: number) => {
  const d = RACE_DISTANCES.find((r) => Math.abs(r.km - km) < 1e-6);
  return d ? t(`calc.distances.${d.id}`) : "";
};

/** Prognoza wyniku do osadzenia: ta sama logika co `/kalkulatory/prognoza-wyniku`, bez zapisów i udostępniania. */
export function EmbedPredict() {
  const [distance, setDistance] = useState<RaceDistanceId>("10k");
  const [time, setTime] = useState("");

  const fromKm = RACE_DISTANCES.find((d) => d.id === distance)!.km;
  const seconds = clockValue(time);
  const rows = seconds !== null ? predictionTable(seconds, fromKm, PREDICTION_TARGETS.map(raceDistanceKm)) : [];

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t("embed.fromResult")}
        value={distance}
        onChange={setDistance}
        options={EMBED_DISTANCES.map((id) => ({ value: id, label: t(`calc.distances.${id}`) }))}
      />
      <TimeField value={time} onChange={setTime} />
      <div aria-live="polite" className="flex flex-col gap-3">
        {rows.length > 0 ? (
          <ResultTable
            label={t("embed.predictTitle")}
            columns={[{ label: t("calc.common.distance") }, { label: t("calc.calculators.predict.range"), numeric: true }]}
            rows={rows.map(({ distanceKm: km, prediction: p }) => [
              <span key="d" className="font-medium whitespace-nowrap">
                {nameOf(km)}
              </span>,
              <span key="r" className="font-semibold" title={formatDuration(p.formula)}>
                {formatTimeRange(p.range.fast, p.range.slow)}
              </span>,
            ])}
          />
        ) : (
          <ResultEmpty text={t("calc.calculators.predict.empty")} />
        )}
      </div>
    </div>
  );
}
