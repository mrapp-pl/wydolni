"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { weeklyVolume, WEEKLY_VOLUME_RANGE } from "@wydolni/core/weekly-volume";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Liczba z pola w zakresie [min, max]; `integer` wymusza liczbę całkowitą. null = puste lub błędne. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Czas biegania w tygodniu”: kilometry + tempo + liczba biegów → czas w tygodniu, jeden bieg i sumy roczne. Liczy @wydolni/core. */
export function WeeklyVolumeCalc() {
  const base = "calc.calculators.weeklyVolume";
  const R = WEEKLY_VOLUME_RANGE;
  const [km, setKm] = useState("");
  const [pace, setPace] = useState("");
  const [runs, setRuns] = useState("");

  const kmN = rangedNumber(km, R.weeklyKm.min, R.weeklyKm.max);
  const paceS = paceValue(pace, "km");
  const runsN = rangedNumber(runs, R.runs.min, R.runs.max, true);
  const r = kmN !== null && paceS !== null && runsN !== null ? weeklyVolume(kmN, paceS, runsN) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.kmLabel`)} hint={t(`${base}.kmHint`)} value={km} onChange={setKm} error={t(`${base}.kmError`)} valid={kmN !== null} inputMode="decimal" />
          <PaceField value={pace} onChange={setPace} unit="km" />
          <CalcField label={t(`${base}.runsLabel`)} hint={t(`${base}.runsHint`)} value={runs} onChange={setRuns} error={t(`${base}.runsError`)} valid={runsN !== null} inputMode="numeric" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDuration(r.weeklySeconds)} />
            <ResultList
              items={[
                { label: t(`${base}.kmPerRun`), value: formatDecimal(r.kmPerRun, 1), unit: "km" },
                { label: t(`${base}.timePerRun`), value: formatDuration(r.secondsPerRun) },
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
