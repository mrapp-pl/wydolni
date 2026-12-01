"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { splitBalance, SPLIT_BALANCE_RANGE } from "@wydolni/core/split-balance";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, TimeField, clockValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Pierwsza i druga połowa”: dystans + dwa czasy → rodzaj podziału, tempa połówek, różnica. Liczy @wydolni/core. */
export function SplitBalanceCalc() {
  const base = "calc.calculators.splitBalance";
  const R = SPLIT_BALANCE_RANGE;
  const [distance, setDistance] = useState("");
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");

  const distanceN = rangedNumber(distance, R.distanceKm.min, R.distanceKm.max);
  const firstS = clockValue(first);
  const secondS = clockValue(second);
  const r = distanceN !== null && firstS !== null && secondS !== null ? splitBalance(distanceN, firstS, secondS) : null;
  const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.distanceLabel`)} hint={t(`${base}.distanceHint`)} value={distance} onChange={setDistance} error={t(`${base}.distanceError`)} valid={distanceN !== null} inputMode="decimal" />
          <TimeField label={t(`${base}.firstLabel`)} value={first} onChange={setFirst} />
          <TimeField label={t(`${base}.secondLabel`)} value={second} onChange={setSecond} />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero
              label={t(`${base}.result`)}
              value={t(r.kind === "negative" ? `${base}.kindNegative` : r.kind === "even" ? `${base}.kindEven` : `${base}.kindPositive`)}
            />
            <ResultList
              items={[
                { label: t(`${base}.total`), value: formatDuration(r.totalSeconds) },
                { label: t(`${base}.firstPace`), value: formatPace(r.firstPaceSecPerKm), unit: "/km" },
                { label: t(`${base}.secondPace`), value: formatPace(r.secondPaceSecPerKm), unit: "/km" },
                { label: t(`${base}.difference`), value: `${sign(r.differenceSeconds)}${formatDuration(Math.abs(r.differenceSeconds))}` },
                { label: t(`${base}.differencePercent`), value: `${sign(r.differencePercent)}${formatDecimal(Math.abs(r.differencePercent), 1)}`, unit: "%" },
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
