"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { intervalSession, INTERVAL_SESSION_RANGE } from "@wydolni/core/interval-session";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Liczba z pola w zakresie [min, max]; `integer` wymusza liczbę całkowitą. null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Sesja interwałowa”: powtórzenia × odcinek + tempo + przerwa → dystans, czas pracy, przerw i całej serii. Liczy @wydolni/core. */
export function IntervalSessionCalc() {
  const base = "calc.calculators.intervalSession";
  const R = INTERVAL_SESSION_RANGE;
  const [reps, setReps] = useState("");
  const [segment, setSegment] = useState("");
  const [pace, setPace] = useState("");
  const [rest, setRest] = useState("");

  const repsN = rangedNumber(reps, R.reps.min, R.reps.max, true);
  const segmentN = rangedNumber(segment, R.segmentM.min, R.segmentM.max);
  const paceS = paceValue(pace, "km");
  const restN = rangedNumber(rest, R.restS.min, R.restS.max);
  const r = repsN !== null && segmentN !== null && paceS !== null && restN !== null ? intervalSession({ reps: repsN, segmentM: segmentN, paceSPerKm: paceS, restSeconds: restN }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.repsLabel`)} hint={t(`${base}.repsHint`)} value={reps} onChange={setReps} error={t(`${base}.repsError`)} valid={repsN !== null} inputMode="numeric" />
          <CalcField label={t(`${base}.segmentLabel`)} hint={t(`${base}.segmentHint`)} value={segment} onChange={setSegment} error={t(`${base}.segmentError`)} valid={segmentN !== null} inputMode="decimal" />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.restLabel`)} hint={t(`${base}.restHint`)} value={rest} onChange={setRest} error={t(`${base}.restError`)} valid={restN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(r.totalSeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.workKm`), value: formatDecimal(r.workKm, 2), unit: "km" },
                { label: t(`${base}.segmentTime`), value: formatDuration(r.segmentSeconds) },
                { label: t(`${base}.workTime`), value: formatDuration(r.workSeconds) },
                { label: t(`${base}.restTime`), value: formatDuration(r.restSeconds) },
                ...(r.workToRest !== null ? [{ label: t(`${base}.ratio`), value: `1 : ${formatDecimal(1 / r.workToRest, 1)}` }] : []),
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
