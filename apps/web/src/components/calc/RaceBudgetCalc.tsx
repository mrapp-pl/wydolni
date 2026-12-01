"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { raceBudget, RACE_BUDGET_RANGE } from "@wydolni/core/race-budget";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Budżet startu”: wpisowe + dojazd + nocleg + reszta → koszt startu, zł/km i suma na sezon. Liczy @wydolni/core. */
export function RaceBudgetCalc() {
  const base = "calc.calculators.raceBudget";
  const R = RACE_BUDGET_RANGE;
  const [entry, setEntry] = useState("");
  const [travel, setTravel] = useState("0");
  const [stay, setStay] = useState("0");
  const [extras, setExtras] = useState("0");
  const [distance, setDistance] = useState("");
  const [starts, setStarts] = useState("1");

  const entryN = rangedNumber(entry, R.entryZl.min, R.entryZl.max);
  const travelN = rangedNumber(travel, R.travelZl.min, R.travelZl.max);
  const stayN = rangedNumber(stay, R.stayZl.min, R.stayZl.max);
  const extrasN = rangedNumber(extras, R.extrasZl.min, R.extrasZl.max);
  const distanceN = rangedNumber(distance, R.distanceKm.min, R.distanceKm.max);
  const startsN = rangedNumber(starts, R.starts.min, R.starts.max);
  const startsOk = startsN !== null && Number.isInteger(startsN);
  const r =
    entryN !== null && travelN !== null && stayN !== null && extrasN !== null && distanceN !== null && startsOk
      ? raceBudget(entryN, travelN, stayN, extrasN, distanceN, startsN)
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.entryLabel`)} hint={t(`${base}.entryHint`)} value={entry} onChange={setEntry} error={t(`${base}.entryError`)} valid={entryN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.travelLabel`)} hint={t(`${base}.travelHint`)} value={travel} onChange={setTravel} error={t(`${base}.travelError`)} valid={travelN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.stayLabel`)} hint={t(`${base}.stayHint`)} value={stay} onChange={setStay} error={t(`${base}.stayError`)} valid={stayN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.extrasLabel`)} hint={t(`${base}.extrasHint`)} value={extras} onChange={setExtras} error={t(`${base}.extrasError`)} valid={extrasN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.distanceLabel`)} hint={t(`${base}.distanceHint`)} value={distance} onChange={setDistance} error={t(`${base}.distanceError`)} valid={distanceN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.startsLabel`)} hint={t(`${base}.startsHint`)} value={starts} onChange={setStarts} error={t(`${base}.startsError`)} valid={startsOk} inputMode="numeric" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.totalZl, 0)} unit="zł" />
            <ResultList
              items={[
                { label: t(`${base}.perKm`), value: formatDecimal(r.zlPerKm, 2), unit: t(`${base}.perKmUnit`) },
                { label: t(`${base}.entryShare`), value: formatDecimal(r.entryPercent, 0), unit: "%" },
                { label: t(`${base}.season`), value: formatDecimal(r.seasonZl, 0), unit: "zł" },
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
