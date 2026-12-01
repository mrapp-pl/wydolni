"use client";

import { useState } from "react";
import { formatDecimal, shortDistanceTimes, SHORT_DISTANCES, solvePaceTimeDistance, type ShortDistanceId } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, PaceField, paceValue, SelectField, Segmented, TimeField } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";

type Mode = "time" | "pace";

/** Tempo ↔ czas na 1000 m, 1500 m, mili i 3 km. Liczy @wydolni/core (solvePaceTimeDistance, shortDistanceTimes). */
export function ShortPaceCalc() {
  const base = "calc.calculators.shortPace";
  const [mode, setMode] = useState<Mode>("time");
  const [distance, setDistance] = useState<ShortDistanceId>("1000m");
  const [time, setTime] = useState("");
  const [pace, setPace] = useState("");

  const km = SHORT_DISTANCES.find((d) => d.id === distance)!.km;
  const timeS = clockValue(time);
  const paceS = paceValue(pace, "km");
  const result =
    mode === "time"
      ? solvePaceTimeDistance({ solveFor: "pace", distanceKm: km, timeSeconds: timeS })
      : solvePaceTimeDistance({ solveFor: "time", distanceKm: km, paceSecPerKm: paceS });
  const table = result ? shortDistanceTimes(result.paceSecPerKm) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.modeLabel`)}
            value={mode}
            onChange={setMode}
            options={[
              { value: "time", label: t(`${base}.modeTime`) },
              { value: "pace", label: t(`${base}.modePace`) },
            ]}
          />
          <SelectField label={t("calc.common.distance")} value={distance} onChange={setDistance} options={SHORT_DISTANCES.map((d) => ({ value: d.id, label: t(`calc.distances.${d.id}`) }))} />
          {mode === "time" ? <TimeField value={time} onChange={setTime} /> : <PaceField value={pace} onChange={setPace} unit="km" />}
        </>
      }
      result={
        result && table ? (
          <div className="flex flex-col gap-6">
            {mode === "time" ? (
              <ResultHero label={t(`${base}.resultPace`)} value={formatPace(result.paceSecPerKm)} unit={t("calc.common.perKm")} />
            ) : (
              <ResultHero label={t(`${base}.resultTime`)} value={formatDuration(result.timeSeconds)} />
            )}
            <ResultList items={[{ label: t(`${base}.speed`), value: formatDecimal(result.speedKmh, 1), unit: t("calc.common.kmh") }]} />
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[{ label: t("calc.common.distance") }, { label: t("calc.common.time"), numeric: true }]}
              rows={table.map((r) => [t(`calc.distances.${r.id}`), formatDuration(r.timeSeconds)])}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
