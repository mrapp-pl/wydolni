"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { intensitySplit, INTENSITY_SPLIT_RANGE } from "@wydolni/core/intensity-split";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** Number from a field within [min, max]; `integer` forces a whole number. null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number, integer = false): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}

/** „Spokojnie i mocno w tygodniu”: km w tygodniu + udział mocnego biegania + liczba mocnych jednostek → podział kilometrów. Liczy @wydolni/core. */
export function IntensitySplitCalc() {
  const base = "calc.calculators.intensitySplit";
  const R = INTENSITY_SPLIT_RANGE;
  const [km, setKm] = useState("");
  const [percent, setPercent] = useState("20");
  const [sessions, setSessions] = useState("");

  const kmN = rangedNumber(km, R.weeklyKm.min, R.weeklyKm.max);
  const pctN = rangedNumber(percent, R.hardPercent.min, R.hardPercent.max);
  const sessN = rangedNumber(sessions, R.hardSessions.min, R.hardSessions.max, true);
  const r = kmN !== null && pctN !== null && sessN !== null ? intensitySplit(kmN, pctN, sessN) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.kmLabel`)} hint={t(`${base}.kmHint`)} value={km} onChange={setKm} error={t(`${base}.kmError`)} valid={kmN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.percentLabel`)} hint={t(`${base}.percentHint`)} value={percent} onChange={setPercent} error={t(`${base}.percentError`)} valid={pctN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.sessionsLabel`)} hint={t(`${base}.sessionsHint`)} value={sessions} onChange={setSessions} error={t(`${base}.sessionsError`)} valid={sessN !== null} inputMode="numeric" />
        </>
      }
      result={
        r ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.easyKm, 1)} unit="km" />
            <ResultList
              items={[
                { label: t(`${base}.hardKm`), value: formatDecimal(r.hardKm, 1), unit: "km" },
                { label: t(`${base}.perSession`), value: formatDecimal(r.kmPerHardSession, 1), unit: "km" },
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
