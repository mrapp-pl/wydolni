"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { stopsPace, STOPS_RANGE } from "@wydolni/core/stops-pace";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Liczba z pola w zakresie [min, max] (0 dozwolone); `integer` wymusza liczbę całkowitą. null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Tempo z postojami”: dystans + czas celu + postoje → tempo „w ruchu” potrzebne do celu. Liczy @wydolni/core. */
export function StopsPaceCalc() {
  const base = "calc.calculators.stopsPace";
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [goal, setGoal] = useState("");
  const [stops, setStops] = useState("");
  const [stopLen, setStopLen] = useState("");

  const km = distanceKm(distance, "km");
  const goalS = clockValue(goal);
  const count = rangedNumber(stops, STOPS_RANGE.stops.min, STOPS_RANGE.stops.max, true);
  const len = rangedNumber(stopLen, STOPS_RANGE.stopS.min, STOPS_RANGE.stopS.max);
  const ready = km !== null && goalS !== null && count !== null && len !== null;
  const result = ready ? stopsPace({ distanceKm: km, goalSeconds: goalS, stops: count, stopSeconds: len }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <TimeField label={t(`${base}.goalLabel`)} value={goal} onChange={setGoal} />
          <CalcField label={t(`${base}.stopsLabel`)} hint={t(`${base}.stopsHint`)} value={stops} onChange={setStops} error={t(`${base}.stopsError`)} valid={count !== null} inputMode="numeric" />
          <CalcField label={t(`${base}.stopLenLabel`)} hint={t(`${base}.stopLenHint`)} value={stopLen} onChange={setStopLen} error={t(`${base}.stopLenError`)} valid={len !== null} inputMode="decimal" />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatPace(result.movingPaceSPerKm)} unit="/km" />
            <ResultList
              items={[
                { label: t(`${base}.goalPace`), value: formatPace(result.goalPaceSPerKm), unit: "/km" },
                { label: t(`${base}.extra`), value: formatDecimal(result.extraSecondsPerKm, 1), unit: t(`${base}.secPerKm`) },
                { label: t(`${base}.totalStops`), value: formatDuration(result.totalStopSeconds) },
              ]}
            />
          </div>
        ) : (
          <ResultEmpty text={ready ? t(`${base}.tooMany`) : t(`${base}.empty`)} />
        )
      }
    />
  );
}
