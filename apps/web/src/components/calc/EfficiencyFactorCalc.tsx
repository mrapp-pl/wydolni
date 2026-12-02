"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { compareEfficiency, efficiencyFactor, EFFICIENCY_RANGE } from "@wydolni/core/efficiency-factor";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";

/** „Współczynnik efektywności”: tempo i średnie tętno biegu (opcjonalnie drugiego) → prędkość na uderzenie serca. Liczy @wydolni/core. */
export function EfficiencyFactorCalc() {
  const base = "calc.calculators.efficiencyFactor";
  const [paceA, setPaceA] = useState("");
  const [hrA, setHrA] = useState("");
  const [paceB, setPaceB] = useState("");
  const [hrB, setHrB] = useState("");

  const range = EFFICIENCY_RANGE.heartRateBpm;
  const a = { pace: paceValue(paceA, "km"), hr: numberValue(hrA, range.min, range.max) };
  const b = { pace: paceValue(paceB, "km"), hr: numberValue(hrB, range.min, range.max) };
  const ef = a.pace !== null && a.hr !== null ? efficiencyFactor(a.pace, a.hr) : null;
  const comparison =
    a.pace !== null && a.hr !== null && b.pace !== null && b.hr !== null
      ? compareEfficiency({ paceSPerKm: a.pace, heartRateBpm: a.hr }, { paceSPerKm: b.pace, heartRateBpm: b.hr })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <PaceField value={paceA} onChange={setPaceA} unit="km" />
          <CalcField label={t(`${base}.hrLabel`)} hint={t(`${base}.hrHint`)} value={hrA} onChange={setHrA} error={t(`${base}.hrError`)} valid={a.hr !== null} inputMode="numeric" />
          <p className="text-md font-semibold text-ink">{t(`${base}.secondRun`)}</p>
          <PaceField value={paceB} onChange={setPaceB} unit="km" />
          <CalcField label={t(`${base}.hrLabelB`)} hint={t(`${base}.hrHint`)} value={hrB} onChange={setHrB} error={t(`${base}.hrError`)} valid={b.hr !== null || hrB.trim() === ""} inputMode="numeric" />
        </>
      }
      result={
        ef !== null ? (
          <div className="flex flex-col gap-4">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(ef, 2)} unit={t(`${base}.unit`)} />
            {comparison ? (
              <ResultList
                items={[
                  { label: t(`${base}.efSecond`), value: formatDecimal(comparison.efficiencyB, 2), unit: t(`${base}.unit`) },
                  { label: t(`${base}.change`), value: `${comparison.changePercent > 0 ? "+" : ""}${formatDecimal(comparison.changePercent, 1)}`, unit: "%" },
                ]}
              />
            ) : null}
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}
