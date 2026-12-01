"use client";

import { useState } from "react";
import { formatDecimal, formatDistance, parseDecimal } from "@wydolni/core/calculators";
import { loopLaps, LOOP_LAPS_RANGE } from "@wydolni/core/loop-laps";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Ile pętli”: długość pętli + dystans docelowy → liczba okrążeń i przebiegnięty dystans. Liczy @wydolni/core. */
export function LoopLapsCalc() {
  const base = "calc.calculators.loopLaps";
  const R = LOOP_LAPS_RANGE;
  const [loop, setLoop] = useState("");
  const [target, setTarget] = useState("");

  const loopN = rangedNumber(loop, R.loopKm.min, R.loopKm.max);
  const targetN = rangedNumber(target, R.targetKm.min, R.targetKm.max);
  const r = loopN !== null && targetN !== null ? loopLaps(loopN, targetN) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.loopLabel`)} hint={t(`${base}.loopHint`)} value={loop} onChange={setLoop} error={t(`${base}.loopError`)} valid={loopN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.targetLabel`)} hint={t(`${base}.targetHint`)} value={target} onChange={setTarget} error={t(`${base}.targetError`)} valid={targetN !== null} inputMode="decimal" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.lapsToReach, 0)} unit={t(`${base}.lapsUnit`)} />
            <ResultList
              items={[
                { label: t(`${base}.distanceToReach`), value: formatDistance(r.distanceToReachKm, 2), unit: "km" },
                { label: t(`${base}.overshoot`), value: formatDistance(r.overshootKm, 2), unit: "km" },
                { label: t(`${base}.lapsBelow`), value: formatDecimal(r.lapsBelow, 0), unit: `${t(`${base}.lapsUnit`)} (${formatDistance(r.distanceBelowKm, 2)} km)` },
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
