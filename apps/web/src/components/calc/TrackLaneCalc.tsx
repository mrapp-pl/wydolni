"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import { trackLane, TRACK_LANE_RANGE } from "@wydolni/core/track-lane";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Whole number from a field within [min, max]; null = empty, fractional or out of range. */
function wholeValue(text: string, min: number, max: number): number | null {
  const n = numberValue(text, min, max);
  return n !== null && Number.isInteger(n) ? n : null;
}

/** „Tor na bieżni”: numer toru, liczba okrążeń i tempo → ile metrów więcej niż na torze 1 i ile to sekund. Liczy @wydolni/core. */
export function TrackLaneCalc() {
  const base = "calc.calculators.trackLane";
  const R = TRACK_LANE_RANGE;
  const [lane, setLane] = useState("");
  const [laps, setLaps] = useState("");
  const [pace, setPace] = useState("");

  const laneN = wholeValue(lane, R.lane.min, R.lane.max);
  const lapsN = wholeValue(laps, R.laps.min, R.laps.max);
  const paceS = paceValue(pace, "km");
  const result = laneN !== null && lapsN !== null && paceS !== null ? trackLane(laneN, lapsN, paceS) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.laneLabel`)} hint={t(`${base}.laneHint`)} value={lane} onChange={setLane} error={t(`${base}.laneError`)} valid={laneN !== null} inputMode="numeric" />
          <CalcField label={t(`${base}.lapsLabel`)} hint={t(`${base}.lapsHint`)} value={laps} onChange={setLaps} error={t(`${base}.lapsError`)} valid={lapsN !== null} inputMode="numeric" />
          <PaceField value={pace} onChange={setPace} unit="km" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(result.extraTotalM, 1)} unit="m" />
            <ResultList
              items={[
                { label: t(`${base}.perLap`), value: formatDecimal(result.extraPerLapM, 1), unit: "m" },
                { label: t(`${base}.lap`), value: formatDecimal(result.lapM, 1), unit: "m" },
                { label: t(`${base}.time`), value: formatDuration(result.extraSeconds) },
              ]}
            />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
