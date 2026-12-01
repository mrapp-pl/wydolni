"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { runCommute, RUN_COMMUTE_RANGE } from "@wydolni/core/run-commute";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Liczba z pola w zakresie [min, max]; `integer` wymusza liczbę całkowitą. null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Bieganie do pracy”: dystans w jedną stronę + tempo + dni i tygodnie → czas dnia, km w tygodniu i w roku. Liczy @wydolni/core. */
export function RunCommuteCalc() {
  const base = "calc.calculators.runCommute";
  const R = RUN_COMMUTE_RANGE;
  const [km, setKm] = useState("");
  const [pace, setPace] = useState("");
  const [days, setDays] = useState("");
  const [weeks, setWeeks] = useState("");

  const kmN = rangedNumber(km, R.oneWayKm.min, R.oneWayKm.max);
  const paceS = paceValue(pace, "km");
  const daysN = rangedNumber(days, R.daysPerWeek.min, R.daysPerWeek.max, true);
  const weeksN = rangedNumber(weeks, R.weeksPerYear.min, R.weeksPerYear.max, true);
  const r = kmN !== null && paceS !== null && daysN !== null && weeksN !== null ? runCommute({ oneWayKm: kmN, paceSPerKm: paceS, daysPerWeek: daysN, weeksPerYear: weeksN }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.kmLabel`)} hint={t(`${base}.kmHint`)} value={km} onChange={setKm} error={t(`${base}.kmError`)} valid={kmN !== null} inputMode="decimal" />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.daysLabel`)} hint={t(`${base}.daysHint`)} value={days} onChange={setDays} error={t(`${base}.daysError`)} valid={daysN !== null} inputMode="numeric" />
          <CalcField label={t(`${base}.weeksLabel`)} hint={t(`${base}.weeksHint`)} value={weeks} onChange={setWeeks} error={t(`${base}.weeksError`)} valid={weeksN !== null} inputMode="numeric" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(r.dailySeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.oneWay`), value: formatDuration(r.oneWaySeconds) },
                { label: t(`${base}.weeklyKm`), value: formatDecimal(r.weeklyKm, 1), unit: "km" },
                { label: t(`${base}.yearlyKm`), value: formatDecimal(r.yearlyKm, 0), unit: "km" },
                { label: t(`${base}.yearlyHours`), value: formatDecimal(r.yearlySeconds / 3600, 0), unit: t(`${base}.hours`) },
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
