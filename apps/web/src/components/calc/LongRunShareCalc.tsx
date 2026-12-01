"use client";

import { useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import { longRunShare, LONG_RUN_SHARE_RANGE } from "@wydolni/core/long-run-share";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote } from "./results";

/** Number from a field within [min, max]; null = empty or invalid. */
function rangedNumber(text: string, min: number, max: number): number | null {
  const n = parseDecimal(text);
  return n !== null && n >= min && n <= max ? n : null;
}

/** „Długi bieg w tygodniu”: kilometry tygodnia + długi bieg → udział %, reszta tygodnia, pasmo. Liczy @wydolni/core. */
export function LongRunShareCalc() {
  const base = "calc.calculators.longRunShare";
  const R = LONG_RUN_SHARE_RANGE;
  const [weekly, setWeekly] = useState("");
  const [long, setLong] = useState("");

  const weeklyN = rangedNumber(weekly, R.weeklyKm.min, R.weeklyKm.max);
  const longN = rangedNumber(long, R.longRunKm.min, R.longRunKm.max);
  const r = weeklyN !== null && longN !== null ? longRunShare(weeklyN, longN) : null;
  const longValid = longN !== null && (weeklyN === null || longN <= weeklyN);
  const kindKey = r ? (r.kind === "below" ? "kindBelow" : r.kind === "within" ? "kindWithin" : "kindAbove") : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.weeklyLabel`)} hint={t(`${base}.weeklyHint`)} value={weekly} onChange={setWeekly} error={t(`${base}.weeklyError`)} valid={weeklyN !== null} inputMode="decimal" />
          <CalcField label={t(`${base}.longLabel`)} hint={t(`${base}.longHint`)} value={long} onChange={setLong} error={t(`${base}.longError`)} valid={longValid} inputMode="decimal" />
        </>
      }
      result={
        r && kindKey ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(r.sharePercent, 0)} unit="%" />
            <ResultList
              items={[
                { label: t(`${base}.other`), value: formatDecimal(r.otherKm, 1), unit: "km" },
                { label: t(`${base}.bandRange`), value: `${formatDecimal(r.bandMinKm, 1)}–${formatDecimal(r.bandMaxKm, 1)}`, unit: "km" },
              ]}
            />
            <ResultNote>{t(`${base}.${kindKey}`)}</ResultNote>
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
